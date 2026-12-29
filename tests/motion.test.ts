import assert from 'node:assert/strict'
import test from 'node:test'
import { createMotionController, createDeferredMotion, type MotionMedia, type MotionKind, type MotionHandle } from '../app/lib/motion-controller.ts'
function setup(reduced = false) {
 const listeners = new Set<() => void>(), played: MotionKind[] = [], completions: (() => void)[] = []
 let reverted = 0
 const media: MotionMedia = { matches: reduced, addEventListener(_type, fn) { listeners.add(fn) }, removeEventListener(_type, fn) { listeners.delete(fn) } }
 const controller = createMotionController(media, (kind, complete) => { played.push(kind); const handle: MotionHandle = { revert() { reverted++ } }; completions.push(() => complete(handle)); return handle })
 return { controller, media, played, completions, listeners, reverted: () => reverted, change(value: boolean) { media.matches = value; for (const fn of listeners) fn() } }
}
test('reduced motion skips transitions and live preference changes revert active animation immediately', () => {
 const state = setup(true); state.controller.run('signin'); assert.deepEqual(state.played, [])
 state.change(false); state.controller.run('page'); assert.deepEqual(state.played, ['page'])
 state.change(true); assert.equal(state.reverted(), 1); state.controller.run('feedback'); assert.deepEqual(state.played, ['page'])
 state.controller.dispose(); assert.equal(state.listeners.size, 0)
})
test('replacing a page transition cleans the prior instance; completion and unmount restore original styles', () => {
 const state = setup(); state.controller.run('signin'); state.controller.run('page'); assert.equal(state.reverted(), 1)
 state.completions.at(-1)?.(); assert.equal(state.reverted(), 2)
 state.controller.run('feedback'); state.controller.dispose(); assert.equal(state.reverted(), 3)
 state.controller.dispose(); state.controller.run('page'); assert.equal(state.reverted(), 3); assert.equal(state.played.length, 3); assert.equal(state.listeners.size, 0)
})

test('failed animation loading remains optional and unmount aborts a late load', async () => {
 const state = setup(); let plays = 0
 const failed = createDeferredMotion(state.media, async () => { throw new Error('chunk unavailable') })
 await failed.run('page'); failed.dispose(); assert.equal(state.listeners.size, 1)
 let resolveLoad: (value: import('../app/lib/motion-controller.ts').MotionPlayer) => void = () => {}
 const deferred = createDeferredMotion(state.media, () => new Promise(done => { resolveLoad = done }))
 const pending = deferred.run('signin'); deferred.dispose()
 resolveLoad(() => { plays++; return { revert() {} } }); await pending
 assert.equal(plays, 0); state.controller.dispose(); assert.equal(state.listeners.size, 0)
})
