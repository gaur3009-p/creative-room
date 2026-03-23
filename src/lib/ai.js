import { ragQuery } from '@/lib/rag'

/**
 * ROOKUS AI ENGINE — Model Router + RAG Integration
 * All HF calls: /hf/... → Vite proxy → localhost:4000 → HF API
 * Key lives only in server/proxy.js process.env. Never touches browser.
 */

const PROXY = '/hf'

export const MODELS = {
  STUDIO:             'Qwen/Qwen2.5-72B-Instruct',
  STRATEGY:           'mistralai/Mixtral-8x22B-Instruct-v0.1',
  STRATEGY_FAST:      'mistralai/Mistral-7B-Instruct-v0.3',
  CREATIVES:          'meta-llama/Meta-Llama-3.1-70B-Instruct',
  CREATIVES_FAST:     'meta-llama/Meta-Llama-3-8B-Instruct',
  ANALYTICS:          'deepseek-ai/DeepSeek-R1',
  ANALYTICS_FALLBACK: 'Qwen/Qwen2.5-72B-Instruct',
  EMBED:              'sentence-transformers/all-MiniLM-L6-v2',
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function withRetry(fn, { retries = 3, delayMs = 2000, fallbackFn } = {}) {
  let lastErr
  for (let i = 0; i < retries; i++) {
    try   { return await fn() }
    catch (err) {
      lastErr = err
      if ((err.status === 503 || err.message?.includes('loading')) && i < retries - 1) {
        await sleep((i + 1) * delayMs); continue
      }
      if ((err.status === 429 || err.message?.includes('Rate limit')) && fallbackFn) {
        console.warn('[AI] quota → fallback'); return await fallbackFn()
      }
      if (i < retries - 1) await sleep(delayMs)
    }
  }
  throw lastErr
}

async function hfChat(model, messages, { maxTokens = 2048, temperature = 0.7, top_p = 0.9 } = {}) {
  const res = await fetch(`${PROXY}/models/${model}/v1/chat/completions`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature, top_p, stream: false }),
  })
  if (!res.ok) {
    const t = await res.text()
    const e = new Error(`[${model}] HTTP ${res.status}: ${t.slice(0,200)}`)
    e.status = res.status
    throw e
  }
  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}

const stripThink = t => t.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()

function parseJSON(raw) {
  const clean = stripThink(raw).replace(/```json|```/g, '').trim()
  try { return JSON.parse(clean) } catch {}
  const m = clean.match(/\{[\s\S]*\}/)
  if (m) { try { return JSON.parse(m[0]) } catch {} }
  console.error('[AI] JSON parse failed:', clean.slice(0,300))
  return null
}

// ── ① Studio Chat — Qwen2.5-72B + RAG ────────────────────────────────────────
export async function studioChat(messages, systemPrompt, brandContext = '') {
  const lastUser = [...messages].reverse().find(m => m.role === 'user')?.content || ''
  const { context } = await ragQuery(lastUser, { k: 5 })
  const system = systemPrompt + (brandContext ? `\n\n${brandContext}` : '') + context

  return withRetry(
    () => hfChat(MODELS.STUDIO, [{ role:'system', content:system }, ...messages], { maxTokens:2048, temperature:0.75 }),
    { retries:3, delayMs:2000 }
  )
}

// ── ② Strategy — Mixtral-8x22B + RAG ─────────────────────────────────────────
export async function generateStrategy(prompt, campaignQuery = '') {
  const { context } = await ragQuery(campaignQuery || prompt.slice(0,200), { k:6 })
  const messages = [
    { role:'system', content:'You are an expert marketing strategist. Output ONLY valid JSON. No preamble, no markdown fences.' + context },
    { role:'user',   content:prompt },
  ]
  const text = await withRetry(
    ()  => hfChat(MODELS.STRATEGY,      messages, { maxTokens:1800, temperature:0.3 }),
    { retries:2, delayMs:2000, fallbackFn: () => hfChat(MODELS.STRATEGY_FAST, messages, { maxTokens:1800, temperature:0.3 }) }
  )
  return parseJSON(text)
}

// ── ③ Creatives — Llama-3.1-70B + RAG ────────────────────────────────────────
export async function generateCreatives(prompt, creativeType = '') {
  const query = `${creativeType} best practices high converting copywriting ${prompt.slice(0,150)}`
  const { context } = await ragQuery(query, { k:6 })
  const messages = [
    { role:'system', content:'You are an elite advertising copywriter. Output ONLY valid JSON. No preamble, no markdown.' + context },
    { role:'user',   content:prompt },
  ]
  const text = await withRetry(
    ()  => hfChat(MODELS.CREATIVES,      messages, { maxTokens:2500, temperature:0.85, top_p:0.92 }),
    { retries:2, delayMs:2000, fallbackFn: () => hfChat(MODELS.CREATIVES_FAST, messages, { maxTokens:2500, temperature:0.85 }) }
  )
  return parseJSON(text)
}

// ── ④ Analytics — DeepSeek-R1 + RAG ──────────────────────────────────────────
export async function generateAnalyticsInsights(prompt) {
  const { context } = await ragQuery('marketing analytics performance metrics insights', { k:4 })
  const messages = [
    { role:'system', content:'You are a senior marketing data analyst. Think step by step. Reference exact numbers. Be specific and actionable.' + context },
    { role:'user',   content:prompt },
  ]
  const raw = await withRetry(
    ()  => hfChat(MODELS.ANALYTICS,          messages, { maxTokens:1500, temperature:0.4, top_p:0.85 }),
    { retries:2, delayMs:3000, fallbackFn: () => hfChat(MODELS.ANALYTICS_FALLBACK, messages, { maxTokens:1200, temperature:0.4 }) }
  )
  return stripThink(raw)
}

// ── ⑤ Poster Generation — Pollinations Flux (free, no key) ────────────────────
export async function generatePoster({ campaignName='', productService='', keyMessage='', tone='professional', platform='instagram', style='modern', colors=[] }) {
  const colorDesc = colors.length ? `color scheme: ${colors.slice(0,3).join(', ')}` : 'vibrant brand colors'

  const platformSpec = {
    instagram:'square 1:1 ratio, lifestyle marketing photography',
    facebook: 'landscape 16:9, clean trustworthy layout',
    linkedin: 'professional minimal business aesthetic',
    twitter:  'punchy eye-catching horizontal layout',
    tiktok:   'vertical 9:16 energetic youth-oriented',
    email:    'wide horizontal email banner clean modern',
  }[platform] || 'marketing poster'

  const styleDesc = {
    modern:     'clean modern design, sans-serif typography, geometric shapes, crisp',
    minimalist: 'ultra-minimal, abundant white space, elegant single focal point',
    bold:       'bold graphic design, high contrast, strong impactful typography',
    luxury:     'luxury premium aesthetic, gold accents, sophisticated editorial',
    playful:    'fun colorful rounded shapes, playful energetic typography',
    cinematic:  'cinematic wide-angle, dramatic lighting, photorealistic epic scale',
  }[style] || 'professional marketing design'

  const toneDesc = { professional:'corporate clean polished', friendly:'warm approachable inviting', bold:'powerful dynamic forceful', playful:'fun vibrant joyful', sophisticated:'elegant refined understated', inspirational:'motivational uplifting aspirational' }[tone] || 'professional'

  const prompt = [
    `Professional advertising poster for "${productService || campaignName}"`,
    keyMessage ? `with headline concept: ${keyMessage.slice(0,60)}` : '',
    styleDesc,
    `${toneDesc} mood and atmosphere`,
    colorDesc,
    platformSpec,
    `studio quality product photography, dramatic lighting, 4k sharp detail`,
    `award-winning commercial photography, professional advertising`,
  ].filter(Boolean).join(', ')

  const dims = { instagram:{w:1080,h:1080}, facebook:{w:1200,h:630}, linkedin:{w:1200,h:627}, twitter:{w:1200,h:675}, tiktok:{w:1080,h:1920}, email:{w:600,h:200} }[platform] || {w:1080,h:1080}
  const seed = Math.floor(Math.random() * 999999)
  const url  = `/img/prompt/${encodeURIComponent(prompt)}?width=${dims.w}&height=${dims.h}&seed=${seed}&model=flux&enhance=true&nologo=true`

  // Fetch through proxy and convert to blob URL
  try {
    const res = await fetch(url)
    if (res.ok) {
      const blob    = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      return { url: blobUrl, rawUrl: url, prompt, platform, dims, seed, style }
    }
  } catch (e) { console.warn('Poster fetch failed, returning URL directly:', e.message) }

  return { url, rawUrl: url, prompt, platform, dims, seed, style }
}

export async function generatePosterVariants(campaignData, onProgress) {
  const platforms = (campaignData.platforms || ['instagram']).slice(0, 3)
  const styles    = ['modern', 'bold', 'minimalist']
  const results   = []
  for (let i = 0; i < platforms.length; i++) {
    onProgress?.({ done: i, total: platforms.length, platform: platforms[i] })
    const result = await generatePoster({
      campaignName:   campaignData.name,
      productService: campaignData.product_service,
      keyMessage:     campaignData.strategy?.key_message,
      tone:           campaignData.strategy?.tone || 'professional',
      platform:       platforms[i],
      style:          styles[i % styles.length],
      colors:         campaignData.brand?.color_palette || [],
    })
    results.push(result)
    if (i < platforms.length - 1) await sleep(600)
  }
  return results
}

// ── ⑥ Semantic Scoring — MiniLM embeddings ────────────────────────────────────
const REF_PHRASES = [
  'powerful call to action that creates urgency and drives immediate conversions',
  'emotionally resonant headline that stops scrolling and grabs attention',
  'crystal clear value proposition addressing customer pain points directly',
]

let _refVecs = null
async function getRefVecs() {
  if (_refVecs) return _refVecs
  try {
    const res  = await fetch(`${PROXY}/models/${MODELS.EMBED}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ inputs: REF_PHRASES }) })
    if (!res.ok) return null
    const data = await res.json()
    _refVecs   = Array.isArray(data[0]) ? data : null
    return _refVecs
  } catch { return null }
}

function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0.72
  let dot=0, ma=0, mb=0
  for (let i=0; i<a.length; i++) { dot+=a[i]*b[i]; ma+=a[i]*a[i]; mb+=b[i]*b[i] }
  return ma&&mb ? dot/(Math.sqrt(ma)*Math.sqrt(mb)) : 0
}

export async function scoreCreative(text) {
  try {
    const res = await fetch(`${PROXY}/models/${MODELS.EMBED}`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ inputs: text.slice(0,512) }) })
    if (!res.ok) return heuristicScore(text)
    const data = await res.json()
    const vec  = Array.isArray(data[0]) ? data[0] : data
    const refs = await getRefVecs()
    if (!vec || !refs) return heuristicScore(text)
    const avg = refs.reduce((s, r) => s + cosine(vec, r), 0) / refs.length
    return Math.max(45, Math.min(97, Math.round((avg - 0.5) * 200)))
  } catch { return heuristicScore(text) }
}

export async function scoreCreativesBatch(texts) {
  const results = []
  for (let i = 0; i < texts.length; i += 3) {
    const scores = await Promise.all(texts.slice(i, i+3).map(t => scoreCreative(t)))
    results.push(...scores)
  }
  return results
}

function heuristicScore(text) {
  if (!text) return 50
  let s=60, t=text.toLowerCase()
  if (text.length>20&&text.length<300)   s+=5
  if (/\?/.test(text))                   s+=4
  if (/!/.test(text))                    s+=3
  if (/you|your/i.test(text))            s+=5
  if (/free|save|exclusive|limited/i.test(t)) s+=4
  if (/\d+%|\d+x|\$\d+/i.test(text))   s+=5
  if (text.split(' ').length>=8)         s+=3
  if (text.length>500)                   s-=5
  return Math.max(45, Math.min(96, s+(Math.random()*8|0)-4))
}

// ── ⑦ Model status check ──────────────────────────────────────────────────────
export async function checkModelStatus() {
  const checks = [
    { key:'STUDIO',    model:MODELS.STUDIO,    type:'chat'  },
    { key:'STRATEGY',  model:MODELS.STRATEGY,  type:'chat'  },
    { key:'CREATIVES', model:MODELS.CREATIVES,  type:'chat'  },
    { key:'ANALYTICS', model:MODELS.ANALYTICS,  type:'chat'  },
    { key:'EMBED',     model:MODELS.EMBED,       type:'embed' },
  ]
  const results = {}
  await Promise.allSettled(checks.map(async ({ key, model, type }) => {
    const start = Date.now()
    try {
      const url  = type==='chat' ? `${PROXY}/models/${model}/v1/chat/completions` : `${PROXY}/models/${model}`
      const body = type==='chat' ? { model, messages:[{role:'user',content:'hi'}], max_tokens:3 } : { inputs:'test' }
      const res  = await fetch(url, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) })
      results[key] = { model, status: res.ok ? 'online' : (res.status===503 ? 'loading' : 'error'), latency: Date.now()-start }
    } catch(e) {
      results[key] = { model, status:'offline', latency: Date.now()-start, error: e.message }
    }
  }))
  return results
}
