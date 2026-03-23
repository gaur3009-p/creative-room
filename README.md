# 🚀 Rookus Marketing OS

AI-powered creative campaign platform. Runs fully in **GitHub Codespaces** — no local setup needed.

---

## ⚡ Run in GitHub Codespaces (3 commands)

### Step 1 — Open in Codespaces
Click **Code → Codespaces → Create codespace on main** on the repo page.  
Dependencies install automatically (`npm install` runs on container create).

### Step 2 — Export your Hugging Face API key
In the Codespaces terminal:
```bash
export HF_API_KEY=hf_your_token_here
```
Get a free token at [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens) → **New token → Read**.

### Step 3 — Start the app
```bash
npm run dev
```

That's it. Codespaces will prompt you to **Open in Browser** on port 3000.

> Port 4000 (the HF proxy) runs silently alongside Vite. Your API key lives only in the terminal session — it never touches the browser or any file.

---

## 🏗 How the key flows (no `.env` needed)

```
Your terminal
  └─ export HF_API_KEY=hf_...          ← shell env var, never written to disk
       │
       ▼
  npm run dev
  ├─ node server/proxy.js (port 4000)  ← reads process.env.HF_API_KEY
  │    └─ forwards to api-inference.huggingface.co with Bearer token
  │
  └─ vite dev (port 3000)
       └─ /api/* → proxy to :4000      ← Vite proxies browser calls
```

The browser only ever calls `/api/models/...` (relative URL → same Codespace host).  
The actual `Bearer hf_...` header is attached by `server/proxy.js` on the server side.

---

## 🧠 Model Architecture

| Feature | Model | Why |
|---|---|---|
| **AI Studio Chat** | `Qwen/Qwen2.5-72B-Instruct` | Best open conversational model, 128k context |
| **Campaign Strategy** | `Mixtral-8x22B-Instruct-v0.1` | MoE excels at structured JSON output |
| **Creative Copy** | `Meta-Llama-3.1-70B-Instruct` | Top open model for creative writing benchmarks |
| **Analytics Insights** | `DeepSeek-R1` | Reasoning model — chain-of-thought data analysis |
| **Performance Scoring** | `BAAI/bge-large-en-v1.5` | Real semantic similarity, not LLM-guessed numbers |

Every model has an **automatic fallback** (e.g. Mixtral → Mistral-7B on quota/503) and **retry with backoff** for cold starts.

---

## 📁 Project Structure

```
rookus-marketing-os/
├── .devcontainer/
│   └── devcontainer.json      ← Codespaces config (Node 22, port forwarding)
│
├── server/
│   └── proxy.js               ← Express server: reads HF_API_KEY, proxies to HF
│
├── src/
│   ├── lib/
│   │   ├── ai.js              ← Model router (all 5 models + retry + fallbacks)
│   │   ├── prompts.js         ← Prompt templates tuned per model
│   │   ├── db.js              ← localStorage wrapper
│   │   └── design.js          ← Design tokens
│   │
│   ├── components/
│   │   ├── Sidebar.jsx
│   │   ├── ModelStatus.jsx    ← Live model health panel (sidebar footer)
│   │   └── ui/                ← Design system components
│   │
│   └── pages/
│       ├── Studio.jsx          → Qwen2.5-72B (chat)
│       ├── CampaignBuilder.jsx → Mixtral-8x22B (strategy) + Llama-3.1-70B (copy)
│       │                          + BGE embeddings (scoring)
│       ├── Analytics.jsx       → DeepSeek-R1 (reasoning insights)
│       ├── Campaigns.jsx
│       ├── Library.jsx
│       ├── Dashboard.jsx
│       └── BrandSetup.jsx
│
├── vite.config.js             ← /api proxy → localhost:4000
├── package.json               ← `npm run dev` starts proxy + vite together
└── .env.example               ← Reference only — not needed in Codespaces
```

---

## 🔄 npm scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts proxy (port 4000) + Vite (port 3000) together |
| `npm run proxy` | Starts only the HF proxy server |
| `npm run vite` | Starts only Vite (needs proxy already running) |
| `npm run build` | Production build → `dist/` |

---

## 🛠 Self-hosting models (optional)

To use local models instead of HF:

```bash
# Ollama
ollama pull qwen2.5:72b
ollama pull llama3.1:70b
ollama pull deepseek-r1
```

Then in `src/lib/ai.js`, change:
```js
const API_BASE = 'http://localhost:11434'
```
And update `MODELS` keys to match Ollama model names.

---

## 📄 License

MIT
