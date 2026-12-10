import { useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, Upload } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageIntro } from '../components/PageIntro'
import { DesignWorkbench, createStlBlob, type DesignOptions } from '../components/DesignWorkbench'

const defaultDesign: DesignOptions = { shape: 'soft', height: 140, diameter: 100, wall: 3, color: '#e9e5dc' }
const finishNames: Record<string, string> = { '#e9e5dc': 'Chalk', '#99958e': 'Stone', '#b95f3e': 'Terracotta', '#41403e': 'Graphite' }

type UploadStatus = 'idle' | 'uploading' | 'success' | 'error'

export function CustomDesignPage() {
  const [design, setDesign] = useState(defaultDesign)
  const [modelFile, setModelFile] = useState<File | null>(null)
  const [status, setStatus] = useState<UploadStatus>('idle')
  const [statusMessage, setStatusMessage] = useState('')
  const formRef = useRef<HTMLFormElement>(null)

  const submitDesign = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (status === 'uploading') return

    const form = event.currentTarget
    const values = new FormData(form)
    const generatedModel = modelFile ? null : new File(
      [createStlBlob(design)],
      `makerx-${design.shape}-${design.height}mm.stl`,
      { type: 'model/stl' },
    )
    const data = new FormData()
    data.append('design', modelFile ?? generatedModel!)
    data.append('name', String(values.get('name') ?? ''))
    data.append('email', String(values.get('email') ?? ''))
    data.append('notes', String(values.get('notes') ?? ''))
    data.append('shape', design.shape)
    data.append('height', String(design.height))
    data.append('diameter', String(design.diameter))
    data.append('wall', String(design.wall))
    data.append('finish', finishNames[design.color] ?? 'Custom')

    setStatus('uploading')
    setStatusMessage('Uploading your design…')
    try {
      const response = await fetch('/api/designs', { method: 'POST', body: data })
      const result = await response.json() as { id?: string; error?: string }
      if (!response.ok) throw new Error(result.error || 'The design could not be uploaded.')
      setStatus('success')
      setStatusMessage(`Design received. Reference: ${result.id}`)
      formRef.current?.reset()
      setModelFile(null)
    } catch (error) {
      setStatus('error')
      setStatusMessage(error instanceof Error ? error.message : 'The design could not be uploaded. Please try again.')
    }
  }

  return <div className="inner-page section-wrap custom-design-page">
    <PageIntro eyebrow="MAKERX CUSTOM" title={<>Design your<br />own <span>form.</span></>} description="Shape a simple 3D concept in the browser, adjust its dimensions, then submit the model directly to the MAKERX server." />
    <div className="editor-launch-row"><div><span className="eyebrow-line" /><p>NEED MORE CONTROL?</p><span>Start with a blank workspace, then add forms, blocks and shapes. Move, rotate and reshape every piece.</span></div><Link reloadDocument target="_blank" rel="noreferrer" className="button button-primary" to="/designer">Open 3D studio <ArrowUpRight size={16} /></Link></div>
    <DesignWorkbench options={design} onChange={setDesign} />
    <div className="design-request-layout">
      <div className="design-request-intro">
        <p className="eyebrow"><span className="eyebrow-line" /> SEND YOUR DESIGN</p>
        <h2>Ready to make<br />it <span>real?</span></h2>
        <p>Your model and design settings will be saved together for the MAKERX team to review. Submit the form you made here or choose an existing 3D file.</p>
      </div>
      <form className="maker-form design-request-form" ref={formRef} onSubmit={submitDesign}>
        <label>Your name<input autoComplete="name" name="name" required maxLength={120} /></label>
        <label>Email address<input autoComplete="email" name="email" type="email" required /></label>
        <label>Project notes<textarea name="notes" rows={4} maxLength={2000} placeholder="What should we know about your idea?" /></label>
        <label className="upload-control"><span className="upload-label">MODEL FILE <small>OPTIONAL · 50 MB MAX</small></span><span className="upload-button"><Upload size={16} /> {modelFile?.name || 'Use this design or choose a file'}</span><input accept=".stl,.obj,.3mf,model/stl,model/obj,application/vnd.ms-package.3dmanufacturing-3dmodel+xml" name="model" type="file" onChange={(event) => setModelFile(event.target.files?.[0] ?? null)} /><span className="file-help">Leave empty to upload the STL generated from your preview.</span></label>
        <p className="form-note">STL, OBJ and 3MF files are saved privately on the MAKERX server. Generated designs are uploaded automatically.</p>
        <button className="button button-primary" type="submit" disabled={status === 'uploading'}>{status === 'uploading' ? 'Uploading…' : 'Send design'} <ArrowUpRight size={16} /></button>
        {statusMessage && <p className={`upload-status ${status}`} role="status" aria-live="polite">{statusMessage}</p>}
      </form>
    </div>
  </div>
}
