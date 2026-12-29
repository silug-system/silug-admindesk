import type { ObjectDirective } from 'vue'
declare module 'vue' { interface GlobalDirectives { vDeskMotion: ObjectDirective<HTMLElement, string | undefined> } }
export {}
