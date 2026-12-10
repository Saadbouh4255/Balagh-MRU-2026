/**
 * Deliberately *not* a production feature flag: a production build always
 * discloses seeded fictional reports, even if a VITE_ variable is set.
 */
export const hideDemoNotices = import.meta.env.DEV &&
  import.meta.env.VITE_PRIVATE_PREVIEW_HIDE_DEMO_NOTICES === 'true' &&
  typeof window !== 'undefined' &&
  ['localhost','127.0.0.1','[::1]'].includes(window.location.hostname)

export const discloseDemo = (batch?: string | null) => Boolean(batch && !hideDemoNotices)
