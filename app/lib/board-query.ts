import type { BoardStatus } from '../types/inventory.ts'
export function boardListQuery(page: number, search: string, status: BoardStatus | '') {
 const query = new URLSearchParams({ page: String(page), pageSize: '25' })
 if (search.trim()) query.set('search', search.trim())
 if (status) query.set('status', status)
 return query
}
