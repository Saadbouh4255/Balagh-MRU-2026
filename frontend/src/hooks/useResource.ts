import { useCallback, useEffect, useRef, useState } from 'react'
export function useResource<T>(loader: () => Promise<T>, deps: unknown[] = [], enabled = true) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState(false)
  const generation = useRef(0)
  const reload = useCallback(() => {
    if (!enabled) return
    const current = ++generation.current
    setLoading(true); setError(false)
    Promise.resolve().then(loader)
      .then(result => { if (generation.current === current) setData(result) })
      .catch(() => { if (generation.current === current) setError(true) })
      .finally(() => { if (generation.current === current) setLoading(false) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps])
  useEffect(() => {
    reload()
    const request = generation
    return () => { request.current++ }
  }, [reload])
  return { data, loading: enabled && (loading || (data === null && !error)), error, reload, setData }
}
