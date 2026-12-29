import { createDeferredMotion, type MotionKind } from '../lib/motion-controller'

export default defineNuxtPlugin(app => {
 const controllers = new WeakMap<HTMLElement, ReturnType<typeof createDeferredMotion>>()
 let modulePromise: Promise<typeof import('animejs') | null> | undefined
 const load = () => modulePromise ??= import('animejs').catch(() => null)
 const kind = (modifiers: Partial<Record<string, boolean>>): MotionKind => modifiers.signin ? 'signin' : modifiers.feedback ? 'feedback' : 'page'
 app.vueApp.directive('desk-motion', {
  mounted(element: HTMLElement, binding) {
   const media = window.matchMedia('(prefers-reduced-motion: reduce)')
   const controller = createDeferredMotion(media, async () => {
    const module = await load()
    if (!module) return null
    return (variant, complete) => {
     const original = { opacity: element.style.opacity, transform: element.style.transform }
     const restore = () => { element.style.opacity = original.opacity; element.style.transform = original.transform }
     try {
      return module.animate(element, {
       opacity: [variant === 'feedback' ? 0.8 : 0.94, 1],
       y: [variant === 'feedback' ? 2 : 5, 0],
       duration: variant === 'feedback' ? 150 : variant === 'signin' ? 200 : 180,
       ease: 'out(3)',
       onComplete: complete,
      })
     } catch { restore(); return { revert: restore } }
    }
   })
   controllers.set(element, controller)
   void controller.run(kind(binding.modifiers))
  },
  updated(element: HTMLElement, binding) { if (binding.value !== binding.oldValue) void controllers.get(element)?.run(kind(binding.modifiers)) },
  beforeUnmount(element: HTMLElement) { controllers.get(element)?.dispose(); controllers.delete(element) },
 })
})
