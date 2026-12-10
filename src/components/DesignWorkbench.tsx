import { useEffect, useRef, useState, type CSSProperties } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'
import { Download, Rotate3D } from 'lucide-react'

export type DesignShape = 'soft' | 'tapered' | 'straight'
export type DesignOptions = { shape: DesignShape; height: number; diameter: number; wall: number; color: string }

const shapeNames: Record<DesignShape, string> = {
  soft: 'Soft vessel',
  tapered: 'Tapered form',
  straight: 'Straight cylinder',
}

const colorOptions = [
  { name: 'Chalk', value: '#e9e5dc' },
  { name: 'Stone', value: '#99958e' },
  { name: 'Terracotta', value: '#b95f3e' },
  { name: 'Graphite', value: '#41403e' },
]

export function createFormGeometry(options: DesignOptions) {
  const { height, diameter, wall, shape } = options
  const topRadius = diameter / 2
  const baseRadius = shape === 'straight' ? topRadius : topRadius * (shape === 'soft' ? 0.7 : 0.66)
  let outer: [number, number][]

  if (shape === 'soft') {
    outer = [[baseRadius, 0], [baseRadius * 1.08, height * 0.13], [topRadius * 0.82, height * 0.43], [topRadius * 0.86, height * 0.72], [topRadius, height]]
  } else if (shape === 'tapered') {
    outer = [[baseRadius, 0], [baseRadius * 1.02, height * 0.12], [topRadius * 0.88, height * 0.55], [topRadius, height]]
  } else {
    outer = [[topRadius, 0], [topRadius, height]]
  }

  const inner = outer.slice(0, -1).reverse().map(([radius, y]) => [Math.max(radius - wall, 0.5), Math.max(y, wall)] as [number, number])
  const points = [
    new THREE.Vector2(0, 0),
    ...outer.map(([radius, y]) => new THREE.Vector2(radius, y)),
    new THREE.Vector2(Math.max(topRadius - wall, 0.5), height),
    ...inner.map(([radius, y]) => new THREE.Vector2(radius, y)),
    new THREE.Vector2(0, wall),
  ]

  return new THREE.LatheGeometry(points, 64)
}

export function createStlBlob(options: DesignOptions) {
  const geometry = createFormGeometry(options)
  const material = new THREE.MeshStandardMaterial()
  const mesh = new THREE.Mesh(geometry, material)
  const output = new STLExporter().parse(mesh, { binary: true })
  geometry.dispose()
  material.dispose()
  return new Blob([output], { type: 'model/stl' })
}

export function DesignWorkbench({ options, onChange }: { options: DesignOptions; onChange: (next: DesignOptions) => void }) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const meshRef = useRef<THREE.Mesh | null>(null)
  const [previewError, setPreviewError] = useState(false)

  useEffect(() => {
    const container = viewportRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    } catch {
      setPreviewError(true)
      return
    }

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#111111')
    const camera = new THREE.PerspectiveCamera(36, 1, 1, 2000)
    camera.position.set(235, 190, 300)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    rendererRef.current = renderer
    cameraRef.current = camera
    sceneRef.current = scene
    container.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xffffff, 0x282522, 2.2))
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.2)
    keyLight.position.set(-130, 220, 180)
    scene.add(keyLight)
    const fillLight = new THREE.DirectionalLight(0xf07832, 1.1)
    fillLight.position.set(150, 70, -110)
    scene.add(fillLight)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = false
    controls.minDistance = 180
    controls.maxDistance = 680
    controlsRef.current = controls

    let frame = 0
    const render = () => {
      frame = window.requestAnimationFrame(render)
      controls.update()
      renderer.render(scene, camera)
    }
    render()

    const resize = () => {
      const width = container.clientWidth
      const height = container.clientHeight
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)
    resize()

    return () => {
      window.cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      controls.dispose()
      meshRef.current?.geometry.dispose()
      if (meshRef.current) scene.remove(meshRef.current)
      renderer.dispose()
      renderer.domElement.remove()
      sceneRef.current = null
      rendererRef.current = null
      cameraRef.current = null
      controlsRef.current = null
      meshRef.current = null
    }
  }, [])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const geometry = createFormGeometry(options)
    if (!meshRef.current) {
      meshRef.current = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: options.color, roughness: 0.72, metalness: 0.02 }))
      scene.add(meshRef.current)
    } else {
      meshRef.current.geometry.dispose()
      meshRef.current.geometry = geometry
      ;(meshRef.current.material as THREE.MeshStandardMaterial).color.set(options.color)
    }

    const camera = cameraRef.current
    const controls = controlsRef.current
    if (camera && controls) {
      const distance = Math.max(options.height * 1.8, options.diameter * 2.6)
      camera.position.set(distance * 0.68, options.height * 0.72, distance)
      camera.near = Math.max(1, distance / 100)
      camera.far = distance * 8
      camera.updateProjectionMatrix()
      controls.target.set(0, options.height / 2, 0)
      controls.update()
    }
  }, [options])

  const downloadModel = () => {
    if (!meshRef.current) return
    const blob = createStlBlob(options)
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `makerx-${options.shape}-${options.height}mm.stl`
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const setValue = <K extends keyof DesignOptions>(key: K, value: DesignOptions[K]) => onChange({ ...options, [key]: value })

  return <div className="design-workbench">
    <div className="design-controls">
      <div className="design-control-group">
        <p className="design-control-label">01 / CHOOSE A FORM</p>
        <div className="shape-options">{(Object.keys(shapeNames) as DesignShape[]).map((shape) => <button key={shape} type="button" className={options.shape === shape ? 'shape-option selected' : 'shape-option'} aria-pressed={options.shape === shape} onClick={() => setValue('shape', shape)}>{shapeNames[shape]}</button>)}</div>
      </div>
      <div className="design-control-group">
        <p className="design-control-label">02 / SET THE DIMENSIONS <span>MM</span></p>
        <label className="range-control"><span>Height</span><input type="range" min="80" max="240" step="5" value={options.height} onChange={(event) => setValue('height', Number(event.target.value))} /><output>{options.height}</output></label>
        <label className="range-control"><span>Diameter</span><input type="range" min="60" max="160" step="5" value={options.diameter} onChange={(event) => setValue('diameter', Number(event.target.value))} /><output>{options.diameter}</output></label>
        <label className="range-control"><span>Wall</span><input type="range" min="2" max="6" step="1" value={options.wall} onChange={(event) => setValue('wall', Number(event.target.value))} /><output>{options.wall}</output></label>
      </div>
      <div className="design-control-group">
        <p className="design-control-label">03 / PREVIEW FINISH</p>
        <div className="finish-palette">{colorOptions.map((color) => <button key={color.name} type="button" className={options.color === color.value ? 'palette-swatch selected' : 'palette-swatch'} style={{ '--swatch': color.value } as CSSProperties} aria-label={`Preview ${color.name}`} aria-pressed={options.color === color.value} onClick={() => setValue('color', color.value)} />)}</div>
        <p className="preview-finish-note">Colour is for preview only. Final materials and finish will be confirmed later.</p>
      </div>
      <button className="button button-primary design-download" type="button" onClick={downloadModel}><Download size={16} /> Download STL</button>
      <p className="design-export-note">Exports a simple, hollow STL model based on these dimensions.</p>
    </div>
    <div className="design-preview-column">
      <div className="design-preview-heading"><span>LIVE PREVIEW</span><span><Rotate3D size={14} /> DRAG TO ROTATE</span></div>
      <div className="design-preview" ref={viewportRef} aria-label="Interactive 3D design preview">
        {previewError && <p className="preview-error">3D preview is unavailable in this browser.</p>}
      </div>
      <div className="preview-caption"><span>{shapeNames[options.shape].toUpperCase()}</span><span>{options.height} × {options.diameter} MM</span></div>
    </div>
  </div>
}
