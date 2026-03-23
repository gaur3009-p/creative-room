/**
 * Lightweight localStorage wrapper that mimics a simple key-value store.
 * All keys are namespaced under "rookus_" to avoid collisions.
 */

const NS = 'rookus_'

const parse = (raw, fallback) => {
  try { return JSON.parse(raw) } catch { return fallback }
}

const DB = {
  get:     (key)         => parse(localStorage.getItem(NS + key), null),
  set:     (key, val)    => { try { localStorage.setItem(NS + key, JSON.stringify(val)) } catch {} },
  getList: (key)         => parse(localStorage.getItem(NS + key), []),

  /** Push a new item (auto-assigns id + created_date) and return it. */
  push: (key, item) => {
    const list = DB.getList(key)
    const record = {
      ...item,
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      created_date: new Date().toISOString(),
    }
    list.unshift(record)
    DB.set(key, list)
    return record
  },

  update: (key, id, updates) => {
    const list = DB.getList(key)
    const idx  = list.findIndex(i => i.id === id)
    if (idx !== -1) { list[idx] = { ...list[idx], ...updates }; DB.set(key, list) }
  },

  delete: (key, id) => DB.set(key, DB.getList(key).filter(i => i.id !== id)),
}

export default DB
