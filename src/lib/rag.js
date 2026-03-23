/**
 * ╔══════════════════════════════════════════════════════════════════════╗
 * ║              ROOKUS RAG ENGINE — In-Browser Vector Store            ║
 * ║                                                                      ║
 * ║  Advanced Retrieval-Augmented Generation for content creation.       ║
 * ║                                                                      ║
 * ║  How it works:                                                       ║
 * ║  1. INGEST  — brand data, past campaigns, creatives → chunks         ║
 * ║  2. EMBED   — each chunk → 384-dim vector (all-MiniLM-L6-v2)        ║
 * ║  3. STORE   — vectors saved in localStorage vector store             ║
 * ║  4. RETRIEVE— query → embed → cosine search → top-K chunks          ║
 * ║  5. AUGMENT — retrieved chunks injected into prompt as context       ║
 * ║                                                                      ║
 * ║  Embedding model: sentence-transformers/all-MiniLM-L6-v2            ║
 * ║    - 384 dimensions, fast, runs on HF free tier                     ║
 * ║    - Proxied via /hf/models/... route                               ║
 * ╚══════════════════════════════════════════════════════════════════════╝
 */

import DB from '@/lib/db'

const EMBED_MODEL = 'sentence-transformers/all-MiniLM-L6-v2'
const PROXY_BASE  = '/hf'
const STORE_KEY   = 'rag_vectors'
const TOP_K       = 5

// ── Embedding via HF (proxied) ────────────────────────────────────────────────
async function embed(text) {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 512)
  try {
    const res = await fetch(`${PROXY_BASE}/models/${EMBED_MODEL}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ inputs: clean }),
    })
    if (!res.ok) return null
    const data = await res.json()
    // HF returns [[vec]] for single input
    return Array.isArray(data[0]) ? data[0] : (Array.isArray(data) ? data : null)
  } catch {
    return null
  }
}

// ── Cosine similarity ─────────────────────────────────────────────────────────
function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0
  let dot = 0, ma = 0, mb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    ma  += a[i] * a[i]
    mb  += b[i] * b[i]
  }
  return ma && mb ? dot / (Math.sqrt(ma) * Math.sqrt(mb)) : 0
}

// ── Vector store (localStorage) ───────────────────────────────────────────────
const VectorStore = {
  getAll: () => {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]') } catch { return [] }
  },
  save: (vectors) => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(vectors)) } catch {}
  },
  clear: () => { localStorage.removeItem(STORE_KEY) },
  add: (entry) => {
    const all = VectorStore.getAll()
    // Deduplicate by id
    const filtered = all.filter(e => e.id !== entry.id)
    filtered.push(entry)
    // Keep max 500 chunks to avoid localStorage overflow
    if (filtered.length > 500) filtered.splice(0, filtered.length - 500)
    VectorStore.save(filtered)
  },
  count: () => VectorStore.getAll().length,
}

// ── Chunker ───────────────────────────────────────────────────────────────────
function chunkText(text, size = 200, overlap = 40) {
  const words  = text.split(/\s+/)
  const chunks = []
  let i = 0
  while (i < words.length) {
    chunks.push(words.slice(i, i + size).join(' '))
    i += size - overlap
  }
  return chunks.filter(c => c.trim().length > 20)
}

// ── Source types ──────────────────────────────────────────────────────────────
export const SOURCE = {
  BRAND:          'brand',
  CAMPAIGN:       'campaign',
  CREATIVE:       'creative',
  MARKET_INTEL:   'market_intel',
  STYLE_GUIDE:    'style_guide',
  COMPETITOR:     'competitor',
}

// ── Ingest a document into the vector store ───────────────────────────────────
export async function ingestDocument(text, metadata = {}, onProgress) {
  const chunks  = chunkText(text)
  const results = []

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i]
    onProgress?.({ done: i, total: chunks.length, chunk: chunk.slice(0, 60) })

    const vector = await embed(chunk)
    const entry  = {
      id:       `${metadata.source || 'doc'}_${Date.now()}_${i}`,
      text:     chunk,
      vector,
      metadata: { ...metadata, chunkIndex: i },
      ts:       Date.now(),
    }
    VectorStore.add(entry)
    results.push(entry)

    // Small delay to avoid hammering HF free tier
    if (i < chunks.length - 1) await new Promise(r => setTimeout(r, 100))
  }

  return results
}

// ── Ingest all brand data from DB ─────────────────────────────────────────────
export async function ingestBrands(onProgress) {
  const brands = DB.getList('brands')
  for (const brand of brands) {
    const text = [
      `Brand: ${brand.name}`,
      `Industry: ${brand.industry}`,
      `Target Audience: ${brand.target_audience}`,
      `Brand Voice: ${brand.brand_voice}`,
      `Core Values: ${brand.core_values?.join(', ')}`,
      `Tagline: ${brand.tagline}`,
      `Unique Selling Points: ${brand.unique_selling_points?.join(', ')}`,
      `Competitors: ${brand.competitor_brands?.join(', ')}`,
      `Color Palette: ${brand.color_palette?.join(', ')}`,
    ].filter(l => !l.endsWith('undefined') && !l.endsWith(': ')).join('\n')

    await ingestDocument(text, {
      source:    SOURCE.BRAND,
      brandId:   brand.id,
      brandName: brand.name,
    }, onProgress)
  }
}

// ── Ingest past campaigns and creatives ───────────────────────────────────────
export async function ingestCampaigns(onProgress) {
  const campaigns = DB.getList('campaigns')
  const creatives = DB.getList('creatives')

  for (const c of campaigns) {
    const text = [
      `Campaign: ${c.name}`,
      `Product/Service: ${c.product_service}`,
      `Objective: ${c.objective}`,
      `Target Segment: ${c.target_segment}`,
      `Platforms: ${c.platforms?.join(', ')}`,
      `Key Message: ${c.strategy?.key_message}`,
      `Tone: ${c.strategy?.tone}`,
      `Content Pillars: ${c.strategy?.content_pillars?.join(', ')}`,
      `Status: ${c.status}`,
    ].filter(l => !l.endsWith('undefined') && !l.endsWith(': ')).join('\n')

    await ingestDocument(text, {
      source:     SOURCE.CAMPAIGN,
      campaignId: c.id,
      objective:  c.objective,
    }, onProgress)
  }

  // Ingest high-performing creatives as reference examples
  const highPerf = creatives.filter(c => (c.performance_score || 0) >= 80)
  for (const c of highPerf) {
    if (!c.content) continue
    await ingestDocument(
      `High-performing ${c.type} (score ${c.performance_score}/100):\n${c.content}\nAngle: ${c.angle || 'N/A'}\nTone: ${c.tone || 'N/A'}`,
      {
        source:     SOURCE.CREATIVE,
        type:       c.type,
        score:      c.performance_score,
        campaignId: c.campaign_id,
      }, onProgress
    )
  }
}

// ── Built-in marketing knowledge base ─────────────────────────────────────────
const MARKETING_KB = [
  {
    text: 'Headlines that include numbers (e.g. "7 ways", "3X faster") get 36% higher click-through rates. Odd numbers outperform even numbers by 20%.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'headlines' },
  },
  {
    text: 'Social proof is the #1 conversion driver. Including specific numbers ("10,000 customers", "98% satisfaction") increases conversions by 15-34%.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'social_proof' },
  },
  {
    text: 'Instagram captions under 125 characters get 23% more engagement than longer ones. Emojis in the first line increase open rates by 15%.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'instagram' },
  },
  {
    text: 'Email subject lines with personalization tokens ("Hey [Name]") increase open rates by 26%. Question-based subject lines outperform statements by 10%.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'email' },
  },
  {
    text: 'CTAs using first-person ("Start my free trial") convert 90% better than second-person ("Start your free trial"). Action verbs in CTAs increase clicks by 25%.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'cta' },
  },
  {
    text: 'LinkedIn posts with 3 or fewer hashtags get 3x more reach. Long-form posts (1300-2000 chars) outperform short posts for B2B by 40%.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'linkedin' },
  },
  {
    text: 'Scarcity messaging ("Only 3 left", "Ends tonight") increases conversions by 332%. FOMO-driven copy works best when specific timeframes are given.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'scarcity' },
  },
  {
    text: 'Video ad scripts need a hook in the first 3 seconds. Starting with a question or bold statement retains 65% more viewers past the 5-second mark.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'video' },
  },
  {
    text: 'Color psychology in ads: Blue builds trust (finance, healthcare). Orange creates urgency. Green signals sustainability and health. Red drives impulse action.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'design' },
  },
  {
    text: 'The PAS copywriting framework (Problem-Agitate-Solution) consistently outperforms other ad structures, with 20-40% higher conversion rates in A/B tests.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'copywriting' },
  },
  {
    text: 'Emotional advertising outperforms rational advertising by 2:1. Campaigns triggering happiness, nostalgia, or surprise get 3x more shares.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'psychology' },
  },
  {
    text: 'TikTok ads that look native (not polished) perform 43% better. Trending sounds increase reach by 300%. Vertical video is mandatory.',
    meta: { source: SOURCE.MARKET_INTEL, topic: 'tiktok' },
  },
]

export async function ingestKnowledgeBase(onProgress) {
  for (let i = 0; i < MARKETING_KB.length; i++) {
    const { text, meta } = MARKETING_KB[i]
    onProgress?.({ done: i, total: MARKETING_KB.length, chunk: text.slice(0, 60) })
    const vector = await embed(text)
    VectorStore.add({
      id:       `kb_${i}`,
      text,
      vector,
      metadata: meta,
      ts:       Date.now(),
    })
    await new Promise(r => setTimeout(r, 80))
  }
}

// ── Retrieve top-K relevant chunks for a query ────────────────────────────────
export async function retrieve(query, { k = TOP_K, minScore = 0.3, sourceFilter } = {}) {
  const queryVec = await embed(query)
  if (!queryVec) {
    // No embedding available — return text-based fallback
    return textSearch(query, k)
  }

  const all = VectorStore.getAll().filter(e => e.vector)

  const scored = all
    .filter(e => !sourceFilter || e.metadata?.source === sourceFilter)
    .map(e => ({ ...e, score: cosine(queryVec, e.vector) }))
    .filter(e => e.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)

  return scored
}

// ── Text-based fallback search (when embeddings unavailable) ──────────────────
function textSearch(query, k) {
  const terms = query.toLowerCase().split(/\s+/)
  const all   = VectorStore.getAll()

  return all
    .map(e => {
      const text   = e.text.toLowerCase()
      const hits   = terms.filter(t => text.includes(t)).length
      const score  = hits / terms.length
      return { ...e, score }
    })
    .filter(e => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
}

// ── Build RAG context block for prompt injection ──────────────────────────────
export function buildContext(chunks) {
  if (!chunks.length) return ''

  const sections = []

  const bySource = {}
  for (const c of chunks) {
    const src = c.metadata?.source || 'general'
    if (!bySource[src]) bySource[src] = []
    bySource[src].push(c)
  }

  const sourceLabels = {
    [SOURCE.BRAND]:        '🏢 Brand Knowledge',
    [SOURCE.CAMPAIGN]:     '📊 Past Campaign Patterns',
    [SOURCE.CREATIVE]:     '✨ High-Performing Examples',
    [SOURCE.MARKET_INTEL]: '📈 Marketing Intelligence',
    [SOURCE.STYLE_GUIDE]:  '🎨 Style Guidelines',
    [SOURCE.COMPETITOR]:   '🔍 Competitor Insights',
  }

  for (const [src, items] of Object.entries(bySource)) {
    const label = sourceLabels[src] || src
    sections.push(`### ${label}\n${items.map(i => `- ${i.text}`).join('\n')}`)
  }

  return `\n\n--- RETRIEVED CONTEXT (use this to inform your response) ---\n${sections.join('\n\n')}\n--- END CONTEXT ---`
}

// ── Full RAG query pipeline ───────────────────────────────────────────────────
export async function ragQuery(query, options = {}) {
  const chunks  = await retrieve(query, options)
  const context = buildContext(chunks)
  return { chunks, context, isEmpty: chunks.length === 0 }
}

// ── Stats ─────────────────────────────────────────────────────────────────────
export function ragStats() {
  const all = VectorStore.getAll()
  const bySource = {}
  all.forEach(e => {
    const src = e.metadata?.source || 'unknown'
    bySource[src] = (bySource[src] || 0) + 1
  })
  return { total: all.length, bySource, hasVectors: all.filter(e => e.vector).length }
}

export { VectorStore }
