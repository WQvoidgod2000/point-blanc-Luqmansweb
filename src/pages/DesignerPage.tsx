import { useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Box, Circle, Cone, Cylinder, Copy, Download, Move3D, Rotate3D, Ruler, Scissors, Trash2, Undo2, Upload, RotateCcw } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { DesignEditorScene, type DesignEditorHandle, type DesignObjectInfo, type EditorTransform } from '../components/DesignEditorScene'
import type { PrintJoint, SplitAxis } from '../lib/printSplitter'
import type { DesignOptions } from '../components/DesignWorkbench'

const baseDesign: DesignOptions = { shape: 'soft', height: 140, diameter: 100, wall: 3, color: '#e9e5dc' }
const palette = ['#e9e5dc', '#99958e', '#b95f3e', '#41403e']
const jointOptions: { value: PrintJoint; label: string }[] = [
  { value: 'none', label: 'No joint' },
  { value: 'ball-socket', label: 'Ball and socket' },
  { value: 'hinge', label: 'Hinge' },
  { value: 'dovetail', label: 'Dovetail' },
  { value: 'peg-socket', label: 'Peg and socket' },
  { value: 'snap-fit', label: 'Snap-fit' },
  { value: 'threaded', label: 'Threaded connection' },
]
type Axis = 0 | 1 | 2

function getDesignOptions(search: URLSearchParams): DesignOptions {
  const shape = search.get('shape')
  const color = search.get('color')
  return {
    shape: shape === 'tapered' || shape === 'straight' ? shape : 'soft',
    height: clamp(Number(search.get('height')) || baseDesign.height, 80, 240),
    diameter: clamp(Number(search.get('diameter')) || baseDesign.diameter, 60, 160),
    wall: clamp(Number(search.get('wall')) || baseDesign.wall, 2, 6),
    color: color && /^#[0-9a-f]{6}$/i.test(color) ? color : baseDesign.color,
  }
}

function clamp(value: number, min: number, max: number) { return Math.min(max, Math.max(min, value)) }

function VectorFields({ label, values, onChange, step = 1, degree = false }: { label: string; values: [number, number, number]; onChange: (axis: Axis, value: number) => void; step?: number; degree?: boolean }) {
  return <fieldset className="vector-fields">
    <legend>{label}</legend>
    {(['X', 'Y', 'Z'] as const).map((axisName, axis) => {
      const displayValue = degree ? Number((values[axis] * 180 / Math.PI).toFixed(0)) : Number(values[axis].toFixed(1))
      return <label key={axisName}><span>{axisName}</span><input type="number" step={step} value={displayValue} onChange={(event) => onChange(axis as Axis, Number(event.target.value))} /></label>
    })}
  </fieldset>
}

export function DesignerPage() {
  const [searchParams] = useSearchParams()
  const initialDesign = useMemo(() => getDesignOptions(searchParams), [searchParams])
  const editorRef = useRef<DesignEditorHandle | null>(null)
  const [objects, setObjects] = useState<DesignObjectInfo[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mode, setMode] = useState<EditorTransform>('translate')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [joint, setJoint] = useState<PrintJoint>('none')
  const [splitting, setSplitting] = useState(false)
  const [splitStatus, setSplitStatus] = useState('')
  const [splitPreview, setSplitPreview] = useState<Awaited<ReturnType<DesignEditorHandle['previewSplit']>> | null>(null)
  const [cutAxis, setCutAxis] = useState<SplitAxis>('auto')
  const [cutOffsetMm, setCutOffsetMm] = useState(0)
  const [toleranceMm, setToleranceMm] = useState(0.4)
  const [previewPart, setPreviewPart] = useState<number | null>(null)
  const [availableJoints, setAvailableJoints] = useState<PrintJoint[]>(['none'])
  const selected = objects.find((object) => object.id === selectedId) ?? null
  const modelBounds = objects.reduce<[[number, number, number], [number, number, number]] | null>((bounds, object) => {
    if (!bounds) return [[...object.worldBounds[0]], [...object.worldBounds[1]]]
    for (let axis = 0; axis < 3; axis++) {
      bounds[0][axis] = Math.min(bounds[0][axis], object.worldBounds[0][axis])
      bounds[1][axis] = Math.max(bounds[1][axis], object.worldBounds[1][axis])
    }
    return bounds
  }, null)
  const modelSize = modelBounds ? modelBounds[1].map((value, axis) => value - modelBounds[0][axis]) : [0, 0, 0]
  const exceedsBuildVolume = modelSize.some((size) => size > 180.01)

  const exportModel = () => {
    const blob = editorRef.current?.exportModel()
    if (!blob) return null
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'makerx-custom-design.stl'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return blob
  }

  const submitDesign = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const model = editorRef.current?.exportModel()
    if (!model) { setStatus('Add at least one shape before uploading.'); return }

    const values = new FormData(event.currentTarget)
    const data = new FormData()
    data.append('design', new File([model], 'makerx-custom-design.stl', { type: 'model/stl' }))
    data.append('name', String(values.get('name') ?? ''))
    data.append('email', String(values.get('email') ?? ''))
    data.append('notes', String(values.get('notes') ?? ''))
    data.append('shape', 'custom')
    data.append('finish', 'Custom')
    data.append('modelData', JSON.stringify({ objects, joint }))

    setBusy(true)
    setStatus('Uploading your design…')
    try {
      const response = await fetch('/api/designs', { method: 'POST', body: data })
      const result = await response.json() as { id?: string; error?: string }
      if (!response.ok) throw new Error(result.error || 'The design could not be uploaded.')
      setStatus(`Design uploaded. Reference: ${result.id}`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The design could not be uploaded. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const updateVector = (property: 'position' | 'rotation' | 'size', axis: Axis, value: number) => {
    if (selected) editorRef.current?.updateTransform(selected.id, property, axis, value)
  }

  const previewPrinterSplit = async (jointChoice = joint) => {
    if (splitting) return
    setSplitting(true)
    setSplitStatus('Processing model geometry locally…')
    try {
      const result = await editorRef.current?.previewSplit({ joint: jointChoice, axis: cutAxis, offsetMm: cutOffsetMm, toleranceMm, maxSizeMm: 180 })
      if (!result) throw new Error('The split preview could not be created.')
      setSplitPreview(result)
      setAvailableJoints(result.suitableJoints)
      setPreviewPart(null)
      if (!result.required) setSplitStatus('This model already fits within the 180 × 180 × 180 mm build volume.')
      else {
        const cutText = result.cuts.map((cut) => `${cut.axis} ${cut.position.toFixed(1)} mm`).join(' · ')
        setSplitStatus(`${result.parts.length} closed parts previewed${cutText ? ` · Cuts: ${cutText}` : ''}.`)
      }
      if (!result.suitableJoints.includes(jointChoice)) setJoint('none')
    } catch (error) {
      setSplitPreview(null)
      setSplitStatus(error instanceof Error ? error.message : 'The model could not be split safely.')
    } finally {
      setSplitting(false)
    }
  }

  const applySplit = () => {
    try {
      const count = editorRef.current?.applySplitPreview()
      if (!count) throw new Error('Preview a split first.')
      setSplitStatus(`Applied ${count} parts. Select a part to preview or download its STL.`)
      setSplitPreview(null)
      setPreviewPart(null)
    } catch (error) {
      setSplitStatus(error instanceof Error ? error.message : 'The split could not be applied.')
    }
  }

  const cancelSplitPreview = () => {
    editorRef.current?.cancelSplitPreview()
    setSplitPreview(null)
    setPreviewPart(null)
    setSplitStatus('Split preview cancelled. The original model is unchanged.')
  }

  const downloadPart = (id: string, name: string) => {
    const blob = editorRef.current?.exportPart(id)
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.stl`
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const actualSize: [number, number, number] = selected ? selected.baseSize.map((size, axis) => size * selected.scale[axis]) as [number, number, number] : [0, 0, 0]

  return <div className="designer-app">
    <header className="designer-topbar">
      <div className="designer-brand"><Logo /><span>3D STUDIO</span></div>
      <div className="designer-top-actions"><button className="designer-export" type="button" onClick={exportModel}>Download STL</button><Link reloadDocument to="/custom-design"><ArrowLeft size={14} /> Exit studio</Link></div>
    </header>
    <div className="designer-toolbar">
      <div className="editor-mode-tabs" role="group" aria-label="Transform mode">
        <button className={mode === 'translate' ? 'selected' : ''} type="button" onClick={() => setMode('translate')}><Move3D size={15} /> Move</button>
        <button className={mode === 'rotate' ? 'selected' : ''} type="button" onClick={() => setMode('rotate')}><Rotate3D size={15} /> Rotate</button>
        <button className={mode === 'scale' ? 'selected' : ''} type="button" onClick={() => setMode('scale')}><Ruler size={15} /> Reshape</button>
      </div>
      <div className="designer-toolbar-actions"><span className="designer-hint">Select a shape, then drag its handles or edit exact values.</span><button type="button" onClick={() => editorRef.current?.resetView()}><RotateCcw size={13} /> Reset view</button></div>
    </div>
    {exceedsBuildVolume && <div className="print-split-bar">
      <label>CUT AXIS <select value={cutAxis} onChange={(event) => setCutAxis(event.target.value as SplitAxis)}><option value="auto">Automatic</option><option value="x">X first</option><option value="y">Y first</option><option value="z">Z first</option></select></label>
      <label>CUT OFFSET · MM <input type="range" min="-20" max="20" step="1" value={cutOffsetMm} onChange={(event) => setCutOffsetMm(Number(event.target.value))} /><output>{cutOffsetMm}</output></label>
      <label>PRINTER TOLERANCE <select value={toleranceMm} onChange={(event) => setToleranceMm(Number(event.target.value))}><option value="0.2">0.2 mm · tight</option><option value="0.4">0.4 mm · standard</option><option value="0.6">0.6 mm · loose</option><option value="0.8">0.8 mm · extra clearance</option></select></label>
      <label>JOINT STYLE <select value={joint} onChange={(event) => { const next = event.target.value as PrintJoint; setJoint(next); if (splitPreview?.required) void previewPrinterSplit(next) }}>{jointOptions.filter((option) => availableJoints.includes(option.value)).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <button className="button button-primary" type="button" onClick={() => void previewPrinterSplit()} disabled={splitting || !objects.length}><Scissors size={15} /> {splitting ? 'Processing…' : splitPreview?.required ? 'Update cut preview' : 'Preview split'}</button>
      {splitPreview?.required && <>
        <label>PREVIEW <select value={previewPart === null ? 'assembled' : String(previewPart)} onChange={(event) => { const value = event.target.value === 'assembled' ? null : Number(event.target.value); setPreviewPart(value); editorRef.current?.setPreviewPart(value) }}><option value="assembled">Assembled</option>{splitPreview.parts.map((part, index) => <option key={part.name} value={index}>{part.name} · {part.size.map((size) => size.toFixed(0)).join(' × ')} mm</option>)}</select></label>
        <button className="split-undo" type="button" onClick={applySplit}>Apply split</button>
        <button className="split-undo" type="button" onClick={cancelSplitPreview}>Cancel preview</button>
      </>}
      {objects.some((object) => object.kind === 'split') && <button className="split-undo" type="button" onClick={() => { if (editorRef.current?.undoSplit()) { setSplitPreview(null); setSplitStatus('Restored the original design.') } }}><Undo2 size={14} /> Restore original</button>}
      <span className="print-split-note">Local solid geometry · envelope {modelSize.map((size) => size.toFixed(1)).join(' × ')} mm · max 180 mm per axis</span>
      {splitStatus && <p role="status" aria-live="polite">{splitStatus}{splitPreview?.disconnectedComponents && splitPreview.disconnectedComponents > 1 ? ` Source contains ${splitPreview.disconnectedComponents} disconnected solids.` : ''}</p>}
    </div>}
    <div className="designer-workspace">
      <aside className="editor-left-panel">
        <div className="editor-panel-heading"><span>ADD TO DESIGN</span><small>01</small></div>
        <div className="add-shape-grid">
          <button type="button" onClick={() => editorRef.current?.addObject('vessel')}><Cylinder size={17} />Vessel</button>
          <button type="button" onClick={() => editorRef.current?.addObject('box')}><Box size={17} />Block</button>
          <button type="button" onClick={() => editorRef.current?.addObject('cylinder')}><Cylinder size={17} />Cylinder</button>
          <button type="button" onClick={() => editorRef.current?.addObject('sphere')}><Circle size={17} />Sphere</button>
          <button type="button" onClick={() => editorRef.current?.addObject('cone')}><Cone size={17} />Cone</button>
          <button type="button" onClick={() => editorRef.current?.addObject('ring')}><Circle size={17} />Ring</button>
          <button type="button" onClick={() => editorRef.current?.addObject('pyramid')}><Cone size={17} />Pyramid</button>
          <button type="button" onClick={() => editorRef.current?.addObject('capsule')}><Cylinder size={17} />Capsule</button>
          <button type="button" onClick={() => editorRef.current?.addObject('wedge')}><Cone size={17} />Wedge</button>
        </div>
        <div className="editor-panel-heading layer-heading"><span>OBJECTS</span><small>{String(objects.length).padStart(2, '0')}</small></div>
        <div className="object-list">{objects.length ? objects.map((object) => <button key={object.id} className={object.id === selectedId ? 'object-row selected' : 'object-row'} type="button" onClick={() => editorRef.current?.selectObject(object.id)}><span className="object-color" style={{ background: object.color }} />{object.name}<span className="object-kind">{object.kind.toUpperCase()}</span></button>) : <p className="object-empty">Your design is empty. Add a shape to start.</p>}</div>
        {selected && <div className="object-actions">{selected.kind === 'split' ? <button type="button" onClick={() => downloadPart(selected.id, selected.name)}><Download size={14} /> Download part</button> : <button type="button" onClick={() => editorRef.current?.duplicateSelected()}><Copy size={14} /> Duplicate</button>}<button type="button" onClick={() => editorRef.current?.deleteSelected()}><Trash2 size={14} /> Delete</button></div>}
      </aside>
      <main className="editor-stage">
        <DesignEditorScene initialDesign={initialDesign} selectedId={selectedId} mode={mode} apiRef={editorRef} onSelect={setSelectedId} onObjectsChange={(next) => { setObjects(next); setSplitPreview(null); setAvailableJoints(['none']) }} />
      </main>
      <aside className="editor-right-panel">
        <div className="editor-panel-heading"><span>PROPERTIES</span><small>{selected ? 'EDIT' : '—'}</small></div>
        {selected ? <>
          <p className="selected-object-name">{selected.name}</p>
          <VectorFields label="POSITION · MM" values={selected.position} onChange={(axis, value) => updateVector('position', axis, value)} />
          <VectorFields label="SIZE · MM" values={actualSize} step={1} onChange={(axis, value) => updateVector('size', axis, value)} />
          <VectorFields label="ROTATION · DEG" values={selected.rotation} step={5} degree onChange={(axis, value) => updateVector('rotation', axis, value)} />
          <div className="editor-color-group"><span>PREVIEW COLOR</span><div className="editor-palette">{palette.map((color) => <button key={color} type="button" className={selected.color.toLowerCase() === color ? 'selected' : ''} style={{ background: color }} aria-label={`Set color ${color}`} onClick={() => editorRef.current?.setColor(selected.id, color)} />)}</div></div>
        </> : <p className="properties-empty">Select an object in the scene or object list to edit its position, size and rotation.</p>}
      </aside>
    </div>
    <section className="designer-submit-bar">
      <div className="submit-copy"><p className="eyebrow"><span className="eyebrow-line" /> FINISHED YOUR FORM?</p><p>Your design is exported as an STL and saved with your contact details.</p></div>
      <form className="designer-submit-form" onSubmit={submitDesign}>
        <input aria-label="Your name" autoComplete="name" name="name" placeholder="Your name" required maxLength={120} />
        <input aria-label="Email address" autoComplete="email" name="email" type="email" placeholder="Email address" required />
        <input aria-label="Project notes" name="notes" placeholder="Project notes (optional)" maxLength={2000} />
        <button className="button button-primary" type="submit" disabled={busy || !objects.length}><Upload size={15} /> {busy ? 'Uploading STL…' : 'Send STL as print request'}</button>
        {status && <p className="designer-status" role="status" aria-live="polite">{status}</p>}
      </form>
    </section>
  </div>
}
