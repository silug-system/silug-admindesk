import { healthPollingDelay, healthPollingAllowed } from '../lib/health-polling'
import type { Dependencies } from '../types/directory'
import type { AdminContext } from '../lib/context'
export function useServiceHealth(api: AdminContext['api'], session: AdminContext['session']) {
 const health = shallowRef<Dependencies | null>(null), offline = ref(false), stale = ref(false)
 let timer: ReturnType<typeof setTimeout> | undefined, ageTimer: ReturnType<typeof setInterval> | undefined, version = 0, lastAttempt = 0, busyVersion = -1
 const active = () => healthPollingAllowed(!!session.value, document.visibilityState === 'visible', document.hasFocus())
 async function refresh() {
  clearTimeout(timer)
  if (!active() || busyVersion === version) return
  const delay = healthPollingDelay(Date.now(), lastAttempt, health.value?.refreshAfterMs)
  if (delay > 0) { timer = setTimeout(refresh, delay); return }
  const current = ++version; busyVersion = current; lastAttempt = Date.now()
  try { const result = await api.request<Dependencies>('/admin/dependencies'); if (current === version && session.value) { health.value = result; offline.value = false; stale.value = Date.now() - new Date(result.checkedAt).getTime() > result.staleAfterMs } }
  catch { if (current === version) { offline.value = true; stale.value = true } }
  finally { if (busyVersion === current) busyVersion = -1; if (current === version && active()) timer = setTimeout(refresh, Math.max(60000, health.value?.refreshAfterMs || 60000)) }
 }
 function visibility() { clearTimeout(timer); if (active()) void refresh() }
 watch(session, value => { version++; lastAttempt = 0; clearTimeout(timer); health.value = null; offline.value = false; stale.value = false; if (value) void refresh() })
 onMounted(() => { document.addEventListener('visibilitychange', visibility); window.addEventListener('focus', visibility); window.addEventListener('blur', visibility); ageTimer = setInterval(() => { if (health.value) stale.value = Date.now() - new Date(health.value.checkedAt).getTime() > health.value.staleAfterMs }, 15000) })
 onBeforeUnmount(() => { version++; clearTimeout(timer); clearInterval(ageTimer); document.removeEventListener('visibilitychange',visibility); window.removeEventListener('focus',visibility); window.removeEventListener('blur',visibility) })
 return { health, offline, stale }
}
