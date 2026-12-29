export type MotionKind = 'page' | 'signin' | 'feedback'
export interface MotionHandle { revert(): unknown }
export interface MotionMedia { matches: boolean; addEventListener(type: 'change', listener: () => void): void; removeEventListener(type: 'change', listener: () => void): void }
export type MotionPlayer = (kind: MotionKind, complete: (handle: MotionHandle) => void) => MotionHandle
export function createMotionController(media: MotionMedia, play: MotionPlayer) {
 let active: MotionHandle | null = null, disposed = false
 function stop() { const handle = active; active = null; handle?.revert() }
 function changed() { if (media.matches) stop() }
 media.addEventListener('change', changed)
 return {
  run(kind: MotionKind) {
   stop()
   if (disposed || media.matches) return
   let completed = false
   const handle = play(kind, current => { completed = true; if (active === current) active = null; current.revert() })
   if (!completed) active = handle
  },
  dispose() { if (disposed) return; disposed = true; stop(); media.removeEventListener('change', changed) },
 }
}

export function createDeferredMotion(media: MotionMedia, load: () => Promise<MotionPlayer | null>) {
 let controller: ReturnType<typeof createMotionController> | null = null, disposed = false, generation = 0
 return {
  async run(kind: MotionKind) {
   const current = ++generation
   try { const play = await load(); if (!play || disposed || current !== generation) return; controller ??= createMotionController(media, play); controller.run(kind) } catch { /* Progressive enhancement: leave the original content visible. */ }
  },
  dispose() { disposed = true; generation++; controller?.dispose(); controller = null },
 }
}
