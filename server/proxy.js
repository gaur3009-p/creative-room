/**
 * Rookus Proxy Server
 * ─────────────────────────────────────────────────────────────────────────────
 * Run in Codespaces:
 *   export HF_API_KEY=hf_xxxx
 *   npm run dev
 *
 * Handles TWO HF endpoint formats:
 *   1. /hf/models/{model}/v1/chat/completions  → Serverless Inference (chat)
 *   2. /hf/models/{model}                      → Legacy feature-extraction (embeddings)
 *   3. /hf/v1/images/generations               → HF Image generation
 *
 * Also handles Pollinations (free image gen, no key needed):
 *   4. /img/...  → https://image.pollinations.ai/...
 */

import express  from 'express'
import cors     from 'cors'
import https    from 'https'
import http     from 'http'
import fs       from 'fs'
import path     from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ── Load .env.local as fallback ───────────────────────────────────────────────
const envPath = path.resolve(__dirname, '../.env.local')
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const t = line.trim()
    if (!t || t.startsWith('#')) return
    const [k, ...v] = t.split('=')
    if (k && v.length && !process.env[k]) process.env[k] = v.join('=').trim()
  })
  console.log('📄  Loaded .env.local')
}

const HF_KEY = process.env.HF_API_KEY
if (!HF_KEY) {
  console.error('\n❌  HF_API_KEY not set.\n    Run: export HF_API_KEY=hf_your_token\n    Then: npm run dev\n')
  process.exit(1)
}
console.log(`✅  HF_API_KEY ready  (${HF_KEY.slice(0, 10)}…)`)

const app  = express()
const PORT = parseInt(process.env.PROXY_PORT || '4000')

app.use(cors({ origin: '*' }))
app.use(express.json({ limit: '8mb' }))

// ── Health ────────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ ok: true, ts: Date.now() }))

// ── Generic upstream fetch helper ─────────────────────────────────────────────
function proxyTo(targetHost, targetPath, method, body, extraHeaders = {}, res) {
  const bodyStr = body ? JSON.stringify(body) : undefined
  const options = {
    hostname: targetHost,
    port: 443,
    path: targetPath,
    method,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
      ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
    },
  }

  const req = https.request(options, upstream => {
    // Collect all chunks
    const chunks = []
    upstream.on('data', c => chunks.push(c))
    upstream.on('end', () => {
      const raw = Buffer.concat(chunks)
      res.status(upstream.statusCode)
      // Try JSON, fallback to raw bytes (for image binary)
      const ct = upstream.headers['content-type'] || ''
      if (ct.includes('application/json')) {
        try { res.json(JSON.parse(raw.toString('utf8'))) } catch { res.send(raw) }
      } else if (ct.includes('image/')) {
        res.set('Content-Type', ct)
        res.send(raw)
      } else {
        try { res.json(JSON.parse(raw.toString('utf8'))) } catch { res.send(raw) }
      }
    })
  })

  req.on('error', err => {
    console.error('[proxy] error:', err.message)
    res.status(502).json({ error: err.message })
  })

  if (bodyStr) req.write(bodyStr)
  req.end()
}

// ── Route 1: HF Inference API (chat + embeddings) ────────────────────────────
// Browser calls /hf/models/Qwen/Qwen2.5-72B-Instruct/v1/chat/completions
// Proxy strips /hf prefix and forwards to api-inference.huggingface.co
app.all('/hf/*', (req, res) => {
  const hfPath = req.path.replace(/^\/hf/, '')  // /models/...
  proxyTo(
    'api-inference.huggingface.co',
    hfPath,
    req.method,
    req.body,
    {
      Authorization:    `Bearer ${HF_KEY}`,
      'x-wait-for-model': 'true',
    },
    res
  )
})

// ── Route 2: Pollinations image generation (free, no key) ────────────────────
// Browser calls /img/prompt/a+beautiful+sunset → proxied to image.pollinations.ai
app.get('/img/*', (req, res) => {
  const imgPath = req.path.replace(/^\/img/, '')
  const queryStr = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''

  const options = {
    hostname: 'image.pollinations.ai',
    port: 443,
    path: imgPath + queryStr,
    method: 'GET',
    headers: { 'User-Agent': 'Rookus/1.0' },
  }

  const imgReq = https.request(options, upstream => {
    const chunks = []
    upstream.on('data', c => chunks.push(c))
    upstream.on('end', () => {
      const raw = Buffer.concat(chunks)
      const ct  = upstream.headers['content-type'] || 'image/jpeg'
      res.status(upstream.statusCode).set('Content-Type', ct).send(raw)
    })
  })

  imgReq.on('error', err => res.status(502).json({ error: err.message }))
  imgReq.end()
})

app.listen(PORT, () => {
  console.log(`🚀  Proxy running → http://localhost:${PORT}`)
  console.log(`    /hf/*  → HF Inference API  (with your key)`)
  console.log(`    /img/* → Pollinations image gen (free)`)
})
