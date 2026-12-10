import * as THREE from 'three'
import Module, { type Manifold as ManifoldSolid, type ManifoldToplevel } from 'manifold-3d'

export type PrintJoint = 'none' | 'ball-socket' | 'hinge' | 'dovetail' | 'peg-socket' | 'snap-fit' | 'threaded'
export type SplitAxis = 'auto' | 'x' | 'y' | 'z'
export type SplitSettings = { joint: PrintJoint; axis: SplitAxis; offsetMm: number; toleranceMm: number; maxSizeMm: number }
export type PrintPart = { geometry: THREE.BufferGeometry; name: string; size: [number, number, number]; triangles: number }
export type SplitResult = {
  parts: PrintPart[]
  dimensions: [number, number, number]
  required: boolean
  cuts: { axis: 'X' | 'Y' | 'Z'; position: number }[]
  suitableJoints: PrintJoint[]
  disconnectedComponents: number
}

let manifoldPromise: Promise<ManifoldToplevel> | undefined
const getManifold = () => {
  manifoldPromise ??= Module().then((wasm) => { wasm.setup(); return wasm })
  return manifoldPromise
}

const axisName = ['X', 'Y', 'Z'] as const
const jointLabels: Record<PrintJoint, string> = {
  none: 'No joint',
  'ball-socket': 'Ball and socket',
  hinge: 'Hinge',
  dovetail: 'Dovetail',
  'peg-socket': 'Peg and socket',
  'snap-fit': 'Snap-fit',
  threaded: 'Threaded connection',
}

function manifoldFromThreeMesh(wasm: ManifoldToplevel, source: THREE.Mesh): ManifoldSolid {
  source.updateWorldMatrix(true, false)
  const geometry = source.geometry.clone()
  geometry.applyMatrix4(source.matrixWorld)
  const position = geometry.getAttribute('position')
  if (!position || position.count < 4) throw new Error('A model part has no usable vertices.')
  const sourceIndices = geometry.index?.array
  const triangleIndices = sourceIndices ? Array.from(sourceIndices) : Array.from({ length: position.count }, (_, index) => index)
  const vertices: number[] = []
  const triangles: number[] = []
  const vertexMap = new Map<string, number>()

  for (let index = 0; index + 2 < triangleIndices.length; index += 3) {
    const triangle: number[] = []
    for (let corner = 0; corner < 3; corner++) {
      const vertexIndex = triangleIndices[index + corner]
      const x = position.getX(vertexIndex)
      const y = position.getY(vertexIndex)
      const z = position.getZ(vertexIndex)
      const key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)}`
      let uniqueIndex = vertexMap.get(key)
      if (uniqueIndex === undefined) {
        uniqueIndex = vertices.length / 3
        vertexMap.set(key, uniqueIndex)
        vertices.push(x, y, z)
      }
      triangle.push(uniqueIndex)
    }
    if (triangle[0] !== triangle[1] && triangle[1] !== triangle[2] && triangle[2] !== triangle[0]) triangles.push(...triangle)
  }
  geometry.dispose()
  if (triangles.length < 12) throw new Error('A model part must contain at least four solid faces.')
  const mesh = new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(vertices), triVerts: new Uint32Array(triangles) })
  try {
    const manifold = new wasm.Manifold(mesh)
    if (manifold.status() !== 'NoError') {
      manifold.delete()
      throw new Error('A model part is not a closed, consistently oriented solid.')
    }
    return manifold
  } finally {
    // getMesh returns a plain JavaScript view; its manifold owns the WASM memory.
  }
}

function getRanges(min: number, max: number, count: number, offset: number) {
  const step = (max - min) / count
  const cuts = Array.from({ length: count - 1 }, (_, index) => min + step * (index + 1))
  if (cuts.length && offset) {
    const lower = cuts[0] - step * 0.3
    const upper = cuts[0] + step * 0.3
    cuts[0] = THREE.MathUtils.clamp(cuts[0] + offset, lower, upper)
  }
  const edges = [min, ...cuts, max]
  return { ranges: edges.slice(0, -1).map((start, index) => [start, edges[index + 1]] as const), cuts }
}

function geometryFromManifold(manifold: ManifoldSolid): { geometry: THREE.BufferGeometry; triangles: number; size: [number, number, number] } {
  if (manifold.status() !== 'NoError') throw new Error('Manifold rejected the resulting split surface.')
  if (manifold.isEmpty() || manifold.numTri() < 4 || manifold.volume() <= 1e-7) throw new Error('A split would create an empty or zero-volume piece.')
  const mesh = manifold.getMesh()
  const positions = new Float32Array(mesh.numVert * 3)

  for (let vertex = 0; vertex < mesh.numVert; vertex++) {
    positions[vertex * 3] = mesh.vertProperties[vertex * mesh.numProp]
    positions[vertex * 3 + 1] = mesh.vertProperties[vertex * mesh.numProp + 1]
    positions[vertex * 3 + 2] = mesh.vertProperties[vertex * mesh.numProp + 2]
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(mesh.triVerts), 1))
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()

  const dimensions = geometry.boundingBox!.getSize(new THREE.Vector3())

  return {
    geometry,
    triangles: mesh.numTri,
    size: [dimensions.x, dimensions.y, dimensions.z]
  }
}

function orientAlongAxis(manifold: ManifoldSolid, axis: number) {
  if (axis === 0) return manifold.rotate(0, 90, 0)
  if (axis === 1) return manifold.rotate(90, 0, 0)
  return manifold
}

function makeThread(wasm: ManifoldToplevel, radius: number, length: number, tolerance: number) {
  const coreRadius = radius + tolerance * 0.25
  const outerRadius = radius + 1.05 + tolerance
  const core = wasm.Manifold.cylinder(length, coreRadius, coreRadius, 32, true)
  const crossSection = new wasm.CrossSection([[
    [coreRadius - 0.2, -0.48], [outerRadius, -0.18], [outerRadius, 0.18], [coreRadius - 0.2, 0.48],
  ]])
  try {
    const ridge = crossSection.extrude(length, 36, 1080, 1, true)
    const thread = wasm.Manifold.union([core, ridge])
    core.delete()
    ridge.delete()
    return thread
  } finally {
    crossSection.delete()
  }
}

function createJoint(wasm: ManifoldToplevel, joint: PrintJoint, tolerance: number, normalAxis: number, hingeAxis: number) {
  if (joint === 'ball-socket') return wasm.Manifold.sphere(6 + tolerance, 32)
  if (joint === 'hinge') return orientAlongAxis(wasm.Manifold.cylinder(16, 4.5 + tolerance, 4.5 + tolerance, 32, true), hingeAxis)
  if (joint === 'peg-socket') return orientAlongAxis(wasm.Manifold.cylinder(14, 4 + tolerance, 4 + tolerance, 32, true), normalAxis)
  if (joint === 'threaded') return orientAlongAxis(makeThread(wasm, 3.3, 14, tolerance), normalAxis)
  if (joint === 'dovetail') {
    const section = new wasm.CrossSection([[[-7, -4], [7, -4], [4.5, 4], [-4.5, 4]]])
    try { return orientAlongAxis(section.extrude(14, 0, 0, 1, true), normalAxis) }
    finally { section.delete() }
  }
  if (joint === 'snap-fit') {
    const arm = wasm.Manifold.cube([4, 4, 12], true)
    const head = wasm.Manifold.cube([6, 4.5, 3], true).translate([0, 0, 5.5])
    try { return orientAlongAxis(wasm.Manifold.union([arm, head]), normalAxis) }
    finally { arm.delete(); head.delete() }
  }
  return wasm.Manifold.cube([10, 10, 14], true)
}

function jointFitsFace(joint: PrintJoint, tangentSize: [number, number]) {
  if (joint === 'none') return true
  const minimum = joint === 'threaded' ? 13 : joint === 'hinge' ? 18 : 16
  return Math.min(...tangentSize) >= minimum
}

type CellPiece = { manifold: ManifoldSolid; cell: [number, number, number]; name: string }
type Seam = { a: CellPiece; b: CellPiece; axis: number; position: number; tangentSize: [number, number]; center: [number, number, number] }

function findSeamAnchor(a: ManifoldSolid, b: ManifoldSolid, axis: number, center: [number, number, number], tangentRanges: [readonly [number, number], readonly [number, number]]) {
  const tangents = [0, 1, 2].filter((value) => value !== axis)
  for (const offsetA of [-0.25, 0, 0.25]) for (const offsetB of [-0.25, 0, 0.25]) {
    const candidate = [...center] as [number, number, number]
    candidate[tangents[0]] += (tangentRanges[0][1] - tangentRanges[0][0]) * offsetA
    candidate[tangents[1]] += (tangentRanges[1][1] - tangentRanges[1][0]) * offsetB
    const pointA = [...candidate] as [number, number, number]
    const pointB = [...candidate] as [number, number, number]
    pointA[axis] -= 0.75
    pointB[axis] += 0.75
    if ((a.windingNumber([pointA])[0] ?? 0) > 0 && (b.windingNumber([pointB])[0] ?? 0) > 0) return candidate
  }
  return null
}

function applyJointToSeam(wasm: ManifoldToplevel, seam: Seam, joint: PrintJoint, tolerance: number) {
  const normal = [0, 0, 0] as [number, number, number]
  normal[seam.axis] = 1
  const anchor = [...seam.center] as [number, number, number]
  const tangentAxis = seam.axis === 0 ? 1 : 0
  const male = createJoint(wasm, joint, 0, seam.axis, tangentAxis)
  const female = createJoint(wasm, joint, tolerance, seam.axis, tangentAxis)
  const inset = joint === 'ball-socket' ? 2 : joint === 'dovetail' || joint === 'snap-fit' ? 5 : 2
  anchor[seam.axis] -= inset
  try {
    const malePlaced = male.translate(anchor)
    const femalePlaced = female.translate(anchor)
    try {
      const nextA = seam.a.manifold.add(malePlaced)
      const nextB = seam.b.manifold.subtract(femalePlaced)
      if (nextA.status() !== 'NoError' || nextB.status() !== 'NoError') {
        nextA.delete(); nextB.delete()
        throw new Error(`Could not construct the ${jointLabels[joint].toLowerCase()} connector at a cut.`)
      }
      seam.a.manifold.delete()
      seam.b.manifold.delete()
      seam.a.manifold = nextA
      seam.b.manifold = nextB
    } finally {
      malePlaced.delete()
      femalePlaced.delete()
    }
  } finally {
    male.delete()
    female.delete()
  }
}

export async function splitForPrinter(meshes: THREE.Mesh[], settings: SplitSettings): Promise<SplitResult> {
  if (!meshes.length) throw new Error('Add or import a model before splitting.')
  const wasm = await getManifold()
  const sourceParts = meshes.map((mesh) => manifoldFromThreeMesh(wasm, mesh))
  let model: ManifoldSolid | undefined
  const cutCells: CellPiece[] = []
  const results: PrintPart[] = []

  try {
    model = wasm.Manifold.union(sourceParts)
    sourceParts.forEach((part) => part.delete())
    if (model.status() !== 'NoError' || model.isEmpty()) throw new Error('The model contains invalid or open geometry and cannot be split safely.')
    const bounds = model.boundingBox()
    const dimensions: [number, number, number] = [bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]]
    const maxSize = settings.maxSizeMm
    if (!Number.isFinite(maxSize) || maxSize <= 0) throw new Error('Choose a valid printer build volume.')
    const required = dimensions.some((size) => size > maxSize + 0.01)
    const disconnectedComponents = model.decompose().length
    if (!required) {
      const copy = geometryFromManifold(model)
      return { parts: [{ geometry: copy.geometry, name: 'Whole model', size: copy.size, triangles: copy.triangles }], dimensions, required: false, cuts: [], suitableJoints: ['none'], disconnectedComponents }
    }

    const preferredAxis = settings.axis === 'auto' ? dimensions.indexOf(Math.max(...dimensions)) : ({ x: 0, y: 1, z: 2 } as const)[settings.axis]
    const targetSize = settings.joint === 'none' ? maxSize - 0.5 : maxSize - 18
    const counts = dimensions.map((size) => Math.max(1, Math.ceil(size / targetSize)))
    const totalCells = counts.reduce((total, count) => total * count, 1)
    if (totalCells > 64) throw new Error('This model would need more than 64 pieces. Reduce its size or split it in stages.')
    const rangeInfo = dimensions.map((_size, axis) => getRanges(bounds.min[axis], bounds.max[axis], counts[axis], axis === preferredAxis ? settings.offsetMm : 0))
    const ranges = rangeInfo.map((info) => info.ranges)
    const cuts = rangeInfo.flatMap((info, axis) => info.cuts.map((position) => ({ axis: axisName[axis], position })))
    const cells: (CellPiece[] | undefined)[] = new Array(totalCells)
    const cellIndex = (x: number, y: number, z: number) => (x * counts[1] + y) * counts[2] + z
    let cellName = 1

    for (let x = 0; x < counts[0]; x++) for (let y = 0; y < counts[1]; y++) for (let z = 0; z < counts[2]; z++) {
      const low = [ranges[0][x][0], ranges[1][y][0], ranges[2][z][0]] as [number, number, number]
      const high = [ranges[0][x][1], ranges[1][y][1], ranges[2][z][1]] as [number, number, number]
      const box = wasm.Manifold.cube(high.map((value, axis) => value - low[axis] + 0.002) as [number, number, number], true)
      const cutter = box.translate(low.map((value, axis) => (value + high[axis]) / 2) as [number, number, number])
      const clipped = model.intersect(cutter)
      box.delete(); cutter.delete()
      const components = clipped.isEmpty() ? [] : clipped.decompose()
      clipped.delete()
      const pieces: CellPiece[] = []
      for (const component of components) {
        if (component.status() !== 'NoError' || component.volume() <= 1e-7) { component.delete(); continue }
        pieces.push({ manifold: component, cell: [x, y, z], name: `Print part ${cellName++}` })
      }
      cells[cellIndex(x, y, z)] = pieces
    }
    model.delete(); model = undefined

    const seams: Seam[] = []
    let suitable = new Set<PrintJoint>(['none'])
    const possibleJoints: PrintJoint[] = ['ball-socket', 'hinge', 'dovetail', 'peg-socket', 'snap-fit', 'threaded']

    for (let x = 0; x < counts[0]; x++) for (let y = 0; y < counts[1]; y++) for (let z = 0; z < counts[2]; z++) {
      const neighbors = [
        x + 1 < counts[0] ? { at: [x + 1, y, z] as [number, number, number], axis: 0 } : null,
        y + 1 < counts[1] ? { at: [x, y + 1, z] as [number, number, number], axis: 1 } : null,
        z + 1 < counts[2] ? { at: [x, y, z + 1] as [number, number, number], axis: 2 } : null,
      ].filter((item): item is { at: [number, number, number]; axis: number } => item !== null)
      for (const neighbor of neighbors) {
        const aPieces = cells[cellIndex(x, y, z)] ?? []
        const bPieces = cells[cellIndex(...neighbor.at)] ?? []
        const axis = neighbor.axis
        const tangents = [0, 1, 2].filter((value) => value !== axis)
        const tangentRanges = [ranges[tangents[0]][[x, y, z][tangents[0]]], ranges[tangents[1]][[x, y, z][tangents[1]]]] as [readonly [number, number], readonly [number, number]]
        const position: [number, number, number] = [
          (ranges[0][x][0] + ranges[0][x][1]) / 2,
          (ranges[1][y][0] + ranges[1][y][1]) / 2,
          (ranges[2][z][0] + ranges[2][z][1]) / 2,
        ]
        position[axis] = ranges[axis][[x, y, z][axis]][1]
        const tangentSize: [number, number] = [tangentRanges[0][1] - tangentRanges[0][0], tangentRanges[1][1] - tangentRanges[1][0]]
        let found = false
        for (const a of aPieces) for (const b of bPieces) {
          const center = [...position] as [number, number, number]
          const anchor = findSeamAnchor(a.manifold, b.manifold, axis, center, tangentRanges)
          if (!anchor) continue
          const seam = { a, b, axis, position: position[axis], tangentSize, center: anchor }
          seams.push(seam)
          found = true
        }
        if (!found) suitable = new Set<PrintJoint>(['none'])
        else {
          for (const joint of [...suitable, ...possibleJoints]) {
            if (joint !== 'none' && !jointFitsFace(joint, tangentSize)) suitable.delete(joint)
            else suitable.add(joint)
          }
        }
      }
    }

    if (suitable.size === 0) suitable.add('none')
    if (!suitable.has(settings.joint)) throw new Error(`That joint does not fit every cut face. Suitable options: ${Array.from(suitable, (joint) => jointLabels[joint]).join(', ')}.`)
    if (settings.joint !== 'none') {
      for (const seam of seams) applyJointToSeam(wasm, seam, settings.joint, settings.toleranceMm)
    }

    for (const piece of cutCells) piece.manifold.delete()
    for (const cell of cells) for (const piece of cell ?? []) {
      const output = geometryFromManifold(piece.manifold)
      if (output.size.some((size) => size > maxSize + 0.01)) {
        output.geometry.dispose()
        throw new Error(`Generated ${piece.name} exceeds the ${maxSize} mm build volume after adding its joint.`)
      }
      results.push({ geometry: output.geometry, name: piece.name, size: output.size, triangles: output.triangles })
      piece.manifold.delete()
    }

    return {
      parts: results,
      dimensions,
      required: true,
      cuts,
      suitableJoints: Array.from(suitable),
      disconnectedComponents,
    }
  } catch (error) {
    for (const part of sourceParts) { try { part.delete() } catch { /* already freed */ } }
    model?.delete()
    for (const cell of cutCells) { try { cell.manifold.delete() } catch { /* already freed */ } }
    results.forEach((part) => part.geometry.dispose())
    throw error instanceof Error ? error : new Error('The model could not be split.')
  }
}

export function toManifoldMeshArrays(geometry: THREE.BufferGeometry, transform?: THREE.Matrix4) {
  const clone = geometry.clone()
  if (transform) clone.applyMatrix4(transform)
  const position = clone.getAttribute('position')
  const indices = clone.index?.array ?? Array.from({ length: position.count }, (_, index) => index)
  const vertices: number[] = []
  const triangles: number[] = []
  const map = new Map<string, number>()
  for (let index = 0; index + 2 < indices.length; index += 3) {
    const tri: number[] = []
    for (let corner = 0; corner < 3; corner++) {
      const source = indices[index + corner]
      const point = [position.getX(source), position.getY(source), position.getZ(source)]
      const key = point.map((value) => Math.round(value * 1e5)).join(',')
      let target = map.get(key)
      if (target === undefined) { target = vertices.length / 3; map.set(key, target); vertices.push(...point) }
      tri.push(target)
    }
    if (new Set(tri).size === 3) triangles.push(...tri)
  }
  clone.dispose()
  return { numProp: 3, vertProperties: new Float32Array(vertices), triVerts: new Uint32Array(triangles) }
}
