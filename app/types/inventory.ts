export const boardStatuses = ['produced', 'tested', 'stocked', 'shipped', 'retired'] as const
export type BoardStatus = typeof boardStatuses[number]
export const staffRoles = ['administrator', 'viewer'] as const
export type StaffRole = typeof staffRoles[number]
export const isStaffRole = (value: unknown): value is StaffRole => staffRoles.some(role => role === value)
export const staffRoleLabel = (value: unknown): string => value === 'administrator' ? 'Admin' : value === 'viewer' ? 'Viewer' : 'Unsupported role'
export interface StaffSession { user: { id: string; name: string; email: string }; role: StaffRole }
export interface Board {
  moduleId: string
  source: 'manual' | 'mobile'
  serialProvisional: boolean
  registeredInMobile: boolean
  mobileRegisteredAt: string | null
  serialNumber: string | null
  hardwareRevision: string | null
  firmwareVersion: string | null
  batch: string | null
  location: string | null
  notes: string | null
  status: BoardStatus | null
  createdAt: string | null
  updatedAt: string | null
}
export interface BoardInput {
  moduleId: string
  serialNumber: string
  hardwareRevision: string
  firmwareVersion: string
  batch: string
  location: string
  notes: string
  status: BoardStatus
}
export interface InventoryPage {
  items: Board[]; total: number; page: number; pageSize: number
  summary: Record<'total' | BoardStatus, number>
}
export interface AuditEntry {
  id: string; actorEmail: string; action: string; moduleId: string | null
  createdAt: string; details: Record<string, unknown>
}
export interface AuditPage { items: AuditEntry[]; total: number; page: number; pageSize: number }
