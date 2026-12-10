import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

type Toast = { id: number; message: string; error: boolean }
const Context = createContext<(message: string, error?: boolean) => void>(() => {})
export const useToast = () => useContext(Context)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const notify = useCallback((message: string, error = false) => {
    const id = ++nextId.current
    setToasts(items => [...items.slice(-2), { id, message, error }])
    timers.current.push(setTimeout(() => setToasts(items => items.filter(item => item.id !== id)), 3600))
  }, [])
  useEffect(() => () => { for (const timer of timers.current) clearTimeout(timer) }, [])
  return <Context.Provider value={notify}>{children}<div className="toast-stack" aria-live="polite" aria-atomic="true">
    {toasts.map(item => <div key={item.id} className={`toast ${item.error ? 'toast-error' : ''}`} role={item.error ? 'alert' : 'status'}>{item.message}</div>)}
  </div></Context.Provider>
}
