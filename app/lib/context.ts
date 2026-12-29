import { inject, type InjectionKey, type Ref } from 'vue'
import type { createAdminClient } from './admin-client'
import type { StaffSession } from '../types/inventory'
export interface AdminContext { api: Pick<ReturnType<typeof createAdminClient>, 'request' | 'withUpdateAuthorization'>; session: Ref<StaffSession | null> }
export const adminContextKey: InjectionKey<AdminContext> = Symbol('admindesk')
export function useAdminContext() { const context = inject(adminContextKey); if (!context) throw new Error('AdminDesk context unavailable'); return context }
export const readableError = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.'
export const formatDate = (value: string | null, time = false) => { if (!value) return '—'; const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en', { dateStyle: 'medium', ...(time ? { timeStyle: 'short' as const } : {}) }).format(date) }
