import crypto from 'node:crypto'
import { mkdir, rename, writeFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import multer from 'multer'
import 'dotenv/config'

const root = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const port = Number(process.env.PORT ?? 3001)
const uploadDirectory = path.resolve(process.env.MAKERX_UPLOAD_DIR ?? path.join(root, 'uploads', 'designs'))
const allowedExtensions = new Set(['.stl', '.obj', '.3mf'])
const allowedShapes = new Set(['soft', 'tapered', 'straight', 'custom'])
const allowedObjectKinds = new Set(['vessel', 'box', 'cylinder', 'sphere', 'cone', 'ring', 'pyramid', 'capsule', 'wedge', 'split'])
const allowedJoints = new Set(['none', 'ball-socket', 'hinge', 'pivot', 'saddle', 'condyloid', 'gliding'])

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 1, fields: 12, fieldSize: 10 * 1024 },
  fileFilter: (_request, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase()
    if (!allowedExtensions.has(extension)) return callback(new Error('Upload an STL, OBJ or 3MF file.'))
    callback(null, true)
  },
})

app.disable('x-powered-by')
app.use(express.json({ limit: '12kb' }))
app.get('/api/health', (_request, response) => response.json({ status: 'ok' }))

app.post('/api/designs', upload.single('design'), async (request, response, next) => {
  try {
    const { name, email, notes = '', shape, height, diameter, wall, finish, modelData } = request.body
    const numeric = { height: Number(height), diameter: Number(diameter), wall: Number(wall) }
    const validEmail = typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

    if (typeof name !== 'string' || !name.trim() || name.length > 120) return response.status(400).json({ error: 'Enter a name up to 120 characters.' })
    if (!validEmail) return response.status(400).json({ error: 'Enter a valid email address.' })
    if (!allowedShapes.has(shape)) return response.status(400).json({ error: 'Choose one of the supported form types.' })
    if (shape !== 'custom' && (!Object.values(numeric).every(Number.isFinite) || numeric.height < 80 || numeric.height > 240 || numeric.diameter < 60 || numeric.diameter > 160 || numeric.wall < 2 || numeric.wall > 6)) {
      return response.status(400).json({ error: 'The design dimensions are outside the supported range.' })
    }
    if (!request.file) return response.status(400).json({ error: 'A design model file is required.' })

    let customObjects = null
    let joint = 'none'
    if (shape === 'custom') {
      try {
        const parsedModelData = JSON.parse(modelData)
        customObjects = Array.isArray(parsedModelData) ? parsedModelData : parsedModelData.objects
        if (parsedModelData && typeof parsedModelData === 'object' && !Array.isArray(parsedModelData)) {
          joint = allowedJoints.has(parsedModelData.joint) ? parsedModelData.joint : 'none'
        }
      } catch {
        return response.status(400).json({ error: 'The custom design settings could not be read.' })
      }
      const validVector = (value, limit, allowZero = true) => Array.isArray(value) && value.length === 3 && value.every((item) => Number.isFinite(item) && Math.abs(item) <= limit && (allowZero || item > 0))
      const validObjects = Array.isArray(customObjects) && customObjects.length > 0 && customObjects.length <= 100 && customObjects.every((item) =>
        item && allowedObjectKinds.has(item.kind) && typeof item.name === 'string' && item.name.length <= 80 &&
        /^#[0-9a-fA-F]{6}$/.test(item.color) && validVector(item.position, 2000) && validVector(item.rotation, Math.PI * 8) &&
        validVector(item.scale, 100, false) && validVector(item.baseSize, 2000, false) && validVector(item.baseCenter, 2000),
      )
      if (!validObjects) return response.status(400).json({ error: 'The custom design contains unsupported object settings.' })

    }

    await mkdir(uploadDirectory, { recursive: true })
    const id = crypto.randomUUID()
    const extension = path.extname(request.file.originalname).toLowerCase()
    const modelPath = path.join(uploadDirectory, `${id}${extension}`)
    const metadataPath = path.join(uploadDirectory, `${id}.json`)
    const tempModelPath = `${modelPath}.tmp`
    const tempMetadataPath = `${metadataPath}.tmp`
    const metadata = {
      id,
      submittedAt: new Date().toISOString(),
      name: name.trim(),
      email: email.trim(),
      notes: typeof notes === 'string' ? notes.slice(0, 2000).trim() : '',
      design: customObjects
        ? { shape, finish: typeof finish === 'string' ? finish.slice(0, 40) : '', objects: customObjects, joint }
        : { shape, ...numeric, finish: typeof finish === 'string' ? finish.slice(0, 40) : '' },
      originalFileName: path.basename(request.file.originalname),
      storedFileName: path.basename(modelPath),
      bytes: request.file.size,
    }

    try {
      await writeFile(tempModelPath, request.file.buffer, { flag: 'wx' })
      await writeFile(tempMetadataPath, `${JSON.stringify(metadata, null, 2)}\n`, { flag: 'wx' })
      await rename(tempModelPath, modelPath)
      await rename(tempMetadataPath, metadataPath)
    } catch (error) {
      await Promise.allSettled([unlink(tempModelPath), unlink(tempMetadataPath), unlink(modelPath), unlink(metadataPath)])
      throw error
    }

    response.status(201).json({ id, message: 'Design uploaded successfully.' })
  } catch (error) {
    next(error)
  }
})

app.use((error, _request, response, _next) => {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return response.status(413).json({ error: 'The model file must be 50 MB or smaller.' })
  }
  if (error instanceof multer.MulterError) return response.status(400).json({ error: 'The uploaded form could not be processed.' })
  if (error.message === 'Upload an STL, OBJ or 3MF file.') return response.status(400).json({ error: error.message })
  console.error('Design upload failed:', error)
  response.status(500).json({ error: 'The design could not be saved. Please try again later.' })
})

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(root, 'dist')
  app.use(express.static(dist))
  app.get(/^(?!\/api(?:\/|$)).*/, (_request, response) => response.sendFile(path.join(dist, 'index.html')))
}

const host = process.env.HOST ?? (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1')
app.listen(port, host, () => {
  console.log(`MAKERX upload API listening on http://${host}:${port}`)
  console.log(`Design submissions are saved in ${uploadDirectory}`)
})
