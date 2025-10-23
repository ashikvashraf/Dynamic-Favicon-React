/* Simple Express server to accept favicon uploads, convert to 32x32 PNG, and serve publicly */
import express from 'express'
import multer from 'multer'
import sharp from 'sharp'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3001

const projectRoot = path.resolve(__dirname, '..')
const distDir = path.join(projectRoot, 'dist')
const uploadsDir = path.join(projectRoot, 'uploads')
const publicUploadsMount = '/uploads'
const customFaviconName = 'custom-favicon.png'
const customFaviconPath = path.join(uploadsDir, customFaviconName)

// Ensure uploads directory exists
fs.mkdirSync(uploadsDir, { recursive: true })

// Static: serve built app in production
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
}

// Serve uploads publicly
app.use(publicUploadsMount, express.static(uploadsDir, {
  maxAge: '1y',
  immutable: true
}))

// Multer in-memory storage (we process with sharp, then write)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'image/png' || file.mimetype === 'image/jpeg') cb(null, true)
    else cb(new Error('Only PNG or JPG images are allowed'))
  }
})

// Upload endpoint
app.post('/api/upload-favicon', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'File is required' })

    const buffer = await sharp(req.file.buffer)
      .resize(32, 32, { fit: 'cover' })
      .png({ quality: 90 })
      .toBuffer()

    await fs.promises.writeFile(customFaviconPath, buffer)

    const url = `${publicUploadsMount}/${customFaviconName}`
    return res.json({ url })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'Failed to process image' })
  }
})

// Return current favicon URL if exists
app.get('/api/favicon-url', (_req, res) => {
  if (fs.existsSync(customFaviconPath)) {
    return res.json({ url: `${publicUploadsMount}/${customFaviconName}` })
  }
  return res.json({ url: '' })
})

// Reset/delete custom favicon
app.post('/api/reset-favicon', async (_req, res) => {
  try {
    if (fs.existsSync(customFaviconPath)) await fs.promises.unlink(customFaviconPath)
    return res.json({ ok: true })
  } catch (e) {
    return res.status(500).json({ error: 'Failed to reset' })
  }
})

// Many browsers request /favicon.ico; serve custom if exists, else let frontend fallback handle
app.get('/favicon.ico', (req, res, next) => {
  if (fs.existsSync(customFaviconPath)) {
    res.sendFile(customFaviconPath)
  } else {
    next()
  }
})

// Fallback to SPA index.html in production (for any non-API route)
app.use((req, res, next) => {
  // Skip if request was already handled or is for API/uploads
  if (req.path.startsWith('/api') || req.path.startsWith(publicUploadsMount)) return next()
  const indexPath = path.join(distDir, 'index.html')
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath)
  } else {
    next()
  }
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
