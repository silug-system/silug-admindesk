import type { Board, BoardInput } from '../types/inventory.ts'
export function boardWritePayload(form: BoardInput, existing: Pick<Board,'serialNumber'|'serialProvisional'> | null) {
 const body: Record<string,string> = { hardwareRevision: form.hardwareRevision.trim(), firmwareVersion: form.firmwareVersion.trim(), batch: form.batch.trim(), location: form.location.trim(), notes: form.notes.trim(), status: form.status }
 if (!existing || !existing.serialProvisional || form.serialNumber.trim() !== existing.serialNumber) body.serialNumber = form.serialNumber.trim()
 if (!existing) body.moduleId = form.moduleId.trim().toLowerCase()
 return body
}
