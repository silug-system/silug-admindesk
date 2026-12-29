import type { StaffRole } from './inventory'
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }
export interface MobileUser { id: string; name: string; email: string; emailVerified: boolean; createdAt: string; organizationCount: number; unitCount: number }
export interface Organization { id: string; name: string; address: string; description: string; createdAt: string; memberCount: number; unitCount: number }
export interface Staff { id: string; name: string; email: string; role: StaffRole; active: boolean; createdAt: string }
export interface DependencyService { key: 'neon'|'aws'|'firebase'; label: string; status: 'healthy'|'reachable'|'degraded'|'unavailable'|'unconfigured'; latencyMs: number|null; scope: string; detail: string }
export interface Dependencies { checkedAt: string; refreshAfterMs: number; staleAfterMs: number; services: DependencyService[] }
