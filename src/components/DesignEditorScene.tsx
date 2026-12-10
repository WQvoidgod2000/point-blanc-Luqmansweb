import { useEffect, useRef, type MutableRefObject } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'
import { createFormGeometry, type DesignOptions } from './DesignWorkbench'
import { splitForPrinter, type SplitSettings, type SplitResult } from '../lib/printSplitter'

export type EditorObjectKind = 'vessel' | 'box' | 'cylinder' | 'sphere' | 'cone' | 'ring' | 'pyramid' | 'capsule' | 'wedge' | 'split'
export type EditorTransform = 'translate' | 'rotate' | 'scale'
export type DesignObjectInfo = {
  id: string
  name: string
  kind: EditorObjectKind
  color: string
  position: [number, number, number]
  rotation: [number, number, number]
  scale: [number, number, number]
  baseSize: [number, number, number]
  baseCenter: [number, number, number]
  worldBounds: [[number, number, number], [number, number, number]]
}

export type SplitPreviewSummary = Omit<SplitResult, 'parts'> & { parts: { name: string; size: [number, number, number]; triangles: number }[] }

export type DesignEditorHandle = {
  addObject: (kind: EditorObjectKind) => void
  selectObject: (id: string | null) => void
  deleteSelected: () => void
  duplicateSelected: () => void
  updateTransform: (id: string, property: 'position' | 'rotation' | 'size', axis: 0 | 1 | 2, value: number) => void
  setColor: (id: string, color: string) => void
  setMode: (mode: EditorTransform) => void
  resetView: () => void
  previewSplit: (settings: SplitSettings) => Promise<SplitPreviewSummary>
  applySplitPreview: () => number
  cancelSplitPreview: () => void
  setPreviewPart: (index: number | null) => void
  undoSplit: () => boolean
  exportPart: (id: string) => Blob | null
  exportModel: () => Blob | null
}

type Props = {
  initialDesign: DesignOptions
  selectedId: string | null
  mode: EditorTransform
  apiRef: MutableRefObject<DesignEditorHandle | null>
  onSelect: (id: string | null) => void
  onObjectsChange: (objects: DesignObjectInfo[]) => void
}

const baseColors = ['#e9e5dc', '#99958e', '#b95f3e', '#41403e']

function createGeometry(kind: EditorObjectKind, design: DesignOptions) {
  switch (kind) {
    case 'vessel': return createFormGeometry(design)
    case 'box': return new THREE.BoxGeometry(40, 40, 40)
    case 'cylinder': return new THREE.CylinderGeometry(22, 22, 42, 40)
    case 'sphere': return new THREE.SphereGeometry(23, 32, 24)
    case 'cone': return new THREE.ConeGeometry(25, 48, 40)
    case 'ring': return new THREE.TorusGeometry(23, 8, 18, 48)
    case 'pyramid': return new THREE.ConeGeometry(27, 48, 4)
    case 'capsule': return new THREE.CapsuleGeometry(13, 25, 8, 24)
    case 'wedge': {
      const profile = new THREE.Shape()
      profile.moveTo(-24, 0)
      profile.lineTo(24, 0)
      profile.lineTo(24, 28)
      profile.closePath()
      const geometry = new THREE.ExtrudeGeometry(profile, { depth: 42, bevelEnabled: false })
      geometry.translate(0, -14, -21)
      return geometry
    }
    case 'split': return new THREE.BoxGeometry(40, 40, 40)
  }
}

export function DesignEditorScene({ initialDesign, selectedId, mode, apiRef, onSelect, onObjectsChange }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const selectedIdRef = useRef(selectedId)
  const onSelectRef = useRef(onSelect)
  const onObjectsChangeRef = useRef(onObjectsChange)

  useEffect(() => { selectedIdRef.current = selectedId }, [selectedId])
  useEffect(() => { onSelectRef.current = onSelect }, [onSelect])
  useEffect(() => { onObjectsChangeRef.current = onObjectsChange }, [onObjectsChange])

  useEffect(() => {
    const container = viewportRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
    } catch {
      container.dataset.previewError = 'true'
      return
    }

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#10100f')
    const camera = new THREE.PerspectiveCamera(38, 1, 1, 4000)
    camera.position.set(260, 240, 360)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    container.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xffffff, 0x272321, 2))
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.7)
    keyLight.position.set(-200, 320, 240)
    scene.add(keyLight)
    const fillLight = new THREE.DirectionalLight(0xf07832, 0.9)
    fillLight.position.set(180, 90, -140)
    scene.add(fillLight)

    const grid = new THREE.GridHelper(500, 25, 0x49413b, 0x282624)
    grid.position.y = -0.2
    scene.add(grid)

    const sceneRoot = new THREE.Group()
    scene.add(sceneRoot)
    const splitPreviewGroup = new THREE.Group()
    scene.add(splitPreviewGroup)
    const orbit = new OrbitControls(camera, renderer.domElement)
    orbit.enableDamping = true
    orbit.dampingFactor = 0.08
    orbit.target.set(0, 0, 0)
    orbit.minDistance = 55
    orbit.maxDistance = 1400

    const transform = new TransformControls(camera, renderer.domElement)
    transform.setMode(mode)
    scene.add(transform.getHelper())
    transform.addEventListener('dragging-changed', (event) => { orbit.enabled = !event.value })

    const meshMap = new Map<string, THREE.Mesh>()
    const splitHistory: THREE.Mesh[][] = []
    let preparedSplit: SplitResult | null = null
    let preparedPreviewMeshes: THREE.Mesh[] = []
    let nextNumber = 1
    let disposed = false

    const getSnapshot = (): DesignObjectInfo[] => Array.from(meshMap.entries()).map(([id, mesh]) => {
      const base = mesh.userData.baseSize as [number, number, number]
      return {
        id,
        name: mesh.name,
        kind: mesh.userData.kind as EditorObjectKind,
        color: `#${(mesh.material as THREE.MeshStandardMaterial).color.getHexString()}`,
        position: [mesh.position.x, mesh.position.y, mesh.position.z],
        rotation: [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z],
        scale: [mesh.scale.x, mesh.scale.y, mesh.scale.z],
        baseSize: base,
        baseCenter: (mesh.userData.baseCenter as [number, number, number]) ?? [0, 0, 0],
        worldBounds: (() => {
          const bounds = new THREE.Box3().setFromObject(mesh)
          return [bounds.min.toArray(), bounds.max.toArray()]
        })(),
      }
    })

    const publishObjects = () => onObjectsChangeRef.current(getSnapshot())

    const select = (id: string | null) => {
      const mesh = id ? meshMap.get(id) : undefined
      if (mesh) transform.attach(mesh)
      else transform.detach()
      selectedIdRef.current = mesh ? id : null
      onSelectRef.current(mesh ? id : null)
    }

    const addObject = (kind: EditorObjectKind, source?: THREE.Mesh) => {
      const geometry = source ? source.geometry.clone() : createGeometry(kind, initialDesign)
      const material = source
        ? (source.material as THREE.MeshStandardMaterial).clone()
        : new THREE.MeshStandardMaterial({ color: baseColors[(nextNumber - 1) % baseColors.length], roughness: 0.7, metalness: 0.02 })
      const mesh = new THREE.Mesh(geometry, material)
      const id = crypto.randomUUID()
      mesh.userData.id = id
      geometry.computeBoundingBox()
      const dimensions = geometry.boundingBox?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(40, 40, 40)
      const baseSize: [number, number, number] = [dimensions.x, dimensions.y, dimensions.z]
      mesh.userData.baseSize = baseSize
      const center = geometry.boundingBox?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3()
      mesh.userData.baseCenter = [center.x, center.y, center.z]
      mesh.userData.kind = kind
      mesh.name = `${kind[0].toUpperCase()}${kind.slice(1)} ${nextNumber}`

      if (source) {
        mesh.position.copy(source.position)
        mesh.rotation.copy(source.rotation)
        mesh.scale.copy(source.scale)
        mesh.position.x += 45
      } else if (kind === 'vessel') {
        mesh.position.set(0, 0, 0)
      } else {
        const index = nextNumber - 1
        const angle = index === 0 ? 0 : (index - 1) * Math.PI / 4
        const offset = index === 0 ? 0 : 78
        mesh.position.set(Math.cos(angle) * offset, baseSize[1] / 2, Math.sin(angle) * offset)
      }

      sceneRoot.add(mesh)
      meshMap.set(id, mesh)
      nextNumber += 1
      select(id)
      publishObjects()
    }

    const deleteSelected = () => {
      const id = selectedIdRef.current
      const mesh = id ? meshMap.get(id) : undefined
      if (!mesh || !id) return
      transform.detach()
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
      sceneRoot.remove(mesh)
      meshMap.delete(id)
      select(null)
      publishObjects()
    }

    const duplicateSelected = () => {
      const source = selectedIdRef.current ? meshMap.get(selectedIdRef.current) : undefined
      if (source) addObject(source.userData.kind as EditorObjectKind, source)
    }

    const updateTransform = (id: string, property: 'position' | 'rotation' | 'size', axis: 0 | 1 | 2, value: number) => {
      const mesh = meshMap.get(id)
      if (!mesh || !Number.isFinite(value)) return
      if (property === 'position') mesh.position.setComponent(axis, value)
      if (property === 'rotation') {
        const radians = THREE.MathUtils.degToRad(value)
        if (axis === 0) mesh.rotation.x = radians
        if (axis === 1) mesh.rotation.y = radians
        if (axis === 2) mesh.rotation.z = radians
      }
      if (property === 'size') {
        const base = mesh.userData.baseSize as [number, number, number]
        mesh.scale.setComponent(axis, Math.max(2, value) / base[axis])
      }
      mesh.updateMatrixWorld(true)
      publishObjects()
    }

    const setColor = (id: string, color: string) => {
      const mesh = meshMap.get(id)
      if (!mesh) return
      ;(mesh.material as THREE.MeshStandardMaterial).color.set(color)
      publishObjects()
    }

    const exportModel = () => {
      if (!meshMap.size) return null
      sceneRoot.updateMatrixWorld(true)
      const output = new STLExporter().parse(sceneRoot, { binary: true })
      return new Blob([output], { type: 'model/stl' })
    }

    const exportPart = (id: string) => {
      const mesh = meshMap.get(id)
      if (!mesh) return null
      mesh.updateMatrixWorld(true)
      const output = new STLExporter().parse(mesh, { binary: true })
      return new Blob([output], { type: 'model/stl' })
    }

    const cancelSplitPreview = () => {
      if (preparedPreviewMeshes.length) {
        preparedPreviewMeshes.forEach((mesh) => {
          splitPreviewGroup.remove(mesh)
          mesh.geometry.dispose()
          ;(mesh.material as THREE.Material).dispose()
        })
      }
      preparedPreviewMeshes = []
      preparedSplit = null
      splitPreviewGroup.clear()
      splitPreviewGroup.visible = false
      sceneRoot.visible = true
    }

    const previewSplit = async (settings: SplitSettings): Promise<SplitPreviewSummary> => {
      cancelSplitPreview()
      const result = await splitForPrinter(Array.from(meshMap.values()), settings)
      if (!result.required) {
        result.parts.forEach((part) => part.geometry.dispose())
        return { ...result, parts: result.parts.map(({ name, size, triangles }) => ({ name, size, triangles })) }
      }
      preparedSplit = result
      preparedPreviewMeshes = result.parts.map((part, index) => {
        const mesh = new THREE.Mesh(part.geometry, new THREE.MeshStandardMaterial({ color: baseColors[index % baseColors.length], roughness: 0.72, metalness: 0.01, transparent: true, opacity: 0.92 }))
        mesh.name = part.name
        mesh.userData.partIndex = index
        splitPreviewGroup.add(mesh)
        return mesh
      })
      sceneRoot.visible = false
      splitPreviewGroup.visible = true
      return { ...result, parts: result.parts.map(({ name, size, triangles }) => ({ name, size, triangles })) }
    }

    const setPreviewPart = (index: number | null) => {
      preparedPreviewMeshes.forEach((mesh, partIndex) => { mesh.visible = index === null || index === partIndex })
    }

    const applySplitPreview = () => {
      if (!preparedSplit || !preparedPreviewMeshes.length) throw new Error('Preview a split before applying it.')
      const backup = Array.from(meshMap.values()).map((mesh) => {
        const copy = mesh.clone()
        copy.geometry = mesh.geometry.clone()
        copy.material = Array.isArray(mesh.material) ? mesh.material.map((material) => material.clone()) : mesh.material.clone()
        return copy
      })
      transform.detach()
      meshMap.forEach((mesh) => {
        mesh.geometry.dispose()
        ;(mesh.material as THREE.Material).dispose()
        sceneRoot.remove(mesh)
      })
      meshMap.clear()
      splitHistory.push(backup)
      preparedPreviewMeshes.forEach((mesh, index) => {
        const part = preparedSplit!.parts[index]
        const bounds = part.geometry.boundingBox
        const dimensions = bounds?.getSize(new THREE.Vector3()) ?? new THREE.Vector3(...part.size)
        const center = bounds?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3()
        splitPreviewGroup.remove(mesh)
        ;(mesh.material as THREE.Material).dispose()
        mesh.material = new THREE.MeshStandardMaterial({ color: baseColors[index % baseColors.length], roughness: 0.7, metalness: 0.02 })
        const id = crypto.randomUUID()
        mesh.userData.id = id
        mesh.userData.baseSize = [dimensions.x, dimensions.y, dimensions.z]
        mesh.userData.baseCenter = [center.x, center.y, center.z]
        mesh.userData.kind = 'split'
        mesh.userData.partNumber = index + 1
        mesh.name = part.name
        sceneRoot.add(mesh)
        meshMap.set(id, mesh)
      })
      const appliedCount = preparedPreviewMeshes.length
      preparedPreviewMeshes = []
      preparedSplit = null
      splitPreviewGroup.clear()
      sceneRoot.visible = true
      nextNumber = appliedCount + 1
      select(null)
      publishObjects()
      resetView()
      return appliedCount
    }

    const undoSplit = () => {
      cancelSplitPreview()
      const backup = splitHistory.pop()
      if (!backup) return false
      transform.detach()
      meshMap.forEach((mesh) => {
        mesh.geometry.dispose()
        if (Array.isArray(mesh.material)) mesh.material.forEach((material) => material.dispose())
        else mesh.material.dispose()
        sceneRoot.remove(mesh)
      })
      meshMap.clear()
      backup.forEach((mesh) => {
        sceneRoot.add(mesh)
        meshMap.set(mesh.userData.id, mesh)
      })
      select(null)
      publishObjects()
      return true
    }

    const resetView = () => {
      camera.position.set(260, 240, 360)
      orbit.target.set(0, 0, 0)
      camera.updateProjectionMatrix()
      orbit.update()
    }

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let downPoint: { x: number; y: number } | null = null
    const onPointerDown = (event: PointerEvent) => { downPoint = { x: event.clientX, y: event.clientY } }
    const onPointerUp = (event: PointerEvent) => {
      if (!downPoint || Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y) > 4) { downPoint = null; return }
      downPoint = null
      const bounds = renderer.domElement.getBoundingClientRect()
      pointer.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1)
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(Array.from(meshMap.values()), false)[0]
      select(hit?.object.userData.kind ? hit.object.userData.id ?? Array.from(meshMap.entries()).find(([, mesh]) => mesh === hit.object)?.[0] ?? null : null)
    }
    const onTransform = () => publishObjects()
    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointerup', onPointerUp)
    transform.addEventListener('objectChange', onTransform)

    const api: DesignEditorHandle = { addObject: (kind) => addObject(kind), selectObject: select, deleteSelected, duplicateSelected, updateTransform, setColor, setMode: (nextMode) => transform.setMode(nextMode), resetView, previewSplit, applySplitPreview, cancelSplitPreview, setPreviewPart, undoSplit, exportPart, exportModel }
    apiRef.current = api
    publishObjects()

    let frame = 0
    const render = () => {
      if (disposed) return
      frame = window.requestAnimationFrame(render)
      orbit.update()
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
      disposed = true
      cancelSplitPreview()
      window.cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      transform.removeEventListener('objectChange', onTransform)
      transform.detach()
      transform.dispose()
      orbit.dispose()
      meshMap.forEach((mesh) => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose() })
      splitHistory.flat().forEach((mesh) => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose() })
      scene.clear()
      renderer.dispose()
      renderer.domElement.remove()
      apiRef.current = null
    }
  }, [initialDesign, apiRef])

  useEffect(() => { apiRef.current?.selectObject(selectedId) }, [selectedId, apiRef])
  useEffect(() => { apiRef.current?.setMode(mode) }, [mode, apiRef])

  return <div className="editor-viewport-wrap"><div className="editor-viewport" ref={viewportRef} aria-label="3D editor viewport" /><div className="editor-axis-note">X · Y · Z&nbsp;&nbsp; / &nbsp;&nbsp;MM</div></div>
}
