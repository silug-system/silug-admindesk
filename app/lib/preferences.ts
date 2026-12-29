export interface Preferences { appearance: 'dark' | 'light' | 'system'; minimize: boolean; maximize: boolean; close: boolean }
export const preferenceKey = 'silug.admindesk.preferences.v1'
export const defaultPreferences: Preferences = { appearance: 'dark', minimize: true, maximize: true, close: true }
export function parsePreferences(raw: string | null): Preferences {
  try { const value = JSON.parse(raw || '{}'); return { appearance: ['dark','light','system'].includes(value?.appearance) ? value.appearance : 'dark', minimize: typeof value?.minimize === 'boolean' ? value.minimize : true, maximize: typeof value?.maximize === 'boolean' ? value.maximize : true, close: typeof value?.close === 'boolean' ? value.close : true } } catch { return { ...defaultPreferences } }
}
export function serializePreferences(value: Preferences): string { return JSON.stringify(parsePreferences(JSON.stringify(value))) }
export function resolveAppearance(value: Preferences['appearance'], systemDark: boolean) { return value === 'system' ? systemDark ? 'dark' : 'light' : value }
