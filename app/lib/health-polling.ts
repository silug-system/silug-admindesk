export function healthPollingDelay(now: number, lastAttempt: number, refreshMs = 60000) { return lastAttempt ? Math.max(0, Math.max(60000, refreshMs) - (now - lastAttempt)) : 0 }
export function healthPollingAllowed(authenticated: boolean, visible: boolean, focused: boolean) { return authenticated && visible && focused }
