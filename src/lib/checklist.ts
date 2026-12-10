import { supabase } from './supabase'

// 오늘 체크리스트 (테이블: supabase/16_checklist.sql). 메모봇 할 일(memos)과는 따로 둔다.

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
  position: number
  created_at: string
  done_at: string | null
}

export async function fetchChecklist(): Promise<ChecklistItem[]> {
  const { data, error } = await supabase.from('checklist_items').select('*').order('position').order('created_at')
  if (error) throw error
  return data as ChecklistItem[]
}

export async function addChecklistItem(text: string, position: number): Promise<ChecklistItem> {
  const { data, error } = await supabase.from('checklist_items').insert({ text, position }).select().single()
  if (error) throw error
  return data as ChecklistItem
}

export async function updateChecklistItem(id: string, patch: Partial<Pick<ChecklistItem, 'done' | 'done_at' | 'position'>>) {
  const { error } = await supabase.from('checklist_items').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteChecklistItem(id: string) {
  const { error } = await supabase.from('checklist_items').delete().eq('id', id)
  if (error) throw error
}

// ---------------------------------------------------------------- 날짜 (한국 시간)

const kst = (d: Date) => new Date(d.getTime() + 9 * 3600_000)
export const kstDate = (iso: string | Date) => kst(typeof iso === 'string' ? new Date(iso) : iso).toISOString().slice(0, 10)

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
// "12월 11일 (금)"
export function dayTitle(ymd: string) {
  const d = new Date(`${ymd}T00:00:00Z`)
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WEEK[d.getUTCDay()]})`
}

// ---------------------------------------------------------------- 나누기·순서

export function splitChecklist(items: ChecklistItem[], today = kstDate(new Date())) {
  const open = items.filter((i) => !i.done).sort((a, b) => a.position - b.position)
  const done = items.filter((i) => i.done).sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? ''))
  const doneToday = done.filter((i) => i.done_at && kstDate(i.done_at) === today)
  const past = new Map<string, ChecklistItem[]>()
  for (const i of done) {
    if (doneToday.includes(i)) continue
    const day = i.done_at ? kstDate(i.done_at) : '날짜 없음'
    past.set(day, [...(past.get(day) ?? []), i])
  }
  // 최근 날짜가 위
  const pastDays = [...past.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  return { open, doneToday, pastDays }
}

// list(정렬된 안 끝난 항목)에서 beforeId 앞에 놓을 position. beforeId 가 없으면 맨 끝.
export function positionBefore(list: ChecklistItem[], movingId: string, beforeId?: string) {
  const rest = list.filter((i) => i.id !== movingId)
  const at = beforeId ? rest.findIndex((i) => i.id === beforeId) : -1
  if (at < 0) return rest.length ? rest[rest.length - 1].position + 1 : 1
  if (at === 0) return rest[0].position - 1
  return (rest[at - 1].position + rest[at].position) / 2
}

// ↑↓ 한 칸 이동
export function positionNudge(list: ChecklistItem[], id: string, dir: -1 | 1) {
  const i = list.findIndex((x) => x.id === id)
  const j = i + dir
  if (i < 0 || j < 0 || j >= list.length) return null
  const far = list[j + dir]
  return far ? (list[j].position + far.position) / 2 : list[j].position + dir
}
