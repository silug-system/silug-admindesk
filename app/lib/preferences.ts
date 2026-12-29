export interface Preferences { appearance: 'dark' | 'light' | 'system' }
export const preferenceKey = 'silug.admindesk.preferences.v1'
export const defaultPreferences: Preferences = { appearance: 'dark' }
export function parsePreferences(raw: string | null): Preferences {
  try { const value = JSON.parse(raw || '{}'); return { appearance: ['dark','light','system'].includes(value?.appearance) ? value.appearance : 'dark' } } catch { return { ...defaultPreferences } }
}
export function serializePreferences(value: Preferences): string { return JSON.stringify(parsePreferences(JSON.stringify(value))) }
export function resolveAppearance(value: Preferences['appearance'], systemDark: boolean) { return value === 'system' ? systemDark ? 'dark' : 'light' : value }
