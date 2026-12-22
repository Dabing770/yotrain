/**
 * A browser that keeps no site data at all throws as soon as localStorage is touched, which left the answer
 * pages and the simulations blank. It gets one that lasts as long as the page. IndexedDB has its own way around
 * this: see store.ts.
 */
for (const name of ['localStorage', 'sessionStorage'] as const) {
  try {
    window[name].getItem('')
  } catch {
    const kept = new Map<string, string>()
    const storage: Storage = {
      get length() {
        return kept.size
      },
      key: (i) => [...kept.keys()][i] ?? null,
      getItem: (k) => kept.get(k) ?? null,
      setItem: (k, v) => void kept.set(k, String(v)),
      removeItem: (k) => void kept.delete(k),
      clear: () => kept.clear(),
    }
    Object.defineProperty(window, name, { value: storage, configurable: true })
  }
}
export {}
