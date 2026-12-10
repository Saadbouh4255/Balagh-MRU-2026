import { useEffect, useState } from 'react'

/** Starts non-critical sections shortly before they enter the viewport. */
export function useNearViewport(id: string) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const element = document.getElementById(id)
    if (!element || near) return
    if (!('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setNear(true); observer.disconnect() }
    }, {rootMargin:'350px'})
    observer.observe(element)
    return () => observer.disconnect()
  }, [id, near])
  return near || typeof IntersectionObserver === 'undefined'
}
