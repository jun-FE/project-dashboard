import { supabase } from './supabase'
import type { JejuShareView } from './jejuShare'
import { JejuShareClosed } from './jejuShare'

// 제주 매장 업무 보드 (테이블·함수: supabase/23_jeju_board.sql)
// - 나: 로그인해서 jeju_tasks 를 직접 읽고 쓴다 (RLS: 나만).
// - 같이 일하는 사람: 편집 링크 /jb/<token> 으로 jeju_board_* 함수만 부른다.

export const OWNERS = ['재희', '영준', '어머니', '같이'] as const
export type TaskOwner = (typeof OWNERS)[number]

export const STATUSES = [
  { id: 'todo', label: '할 일' },
  { id: 'doing', label: '진행 중' },
  { id: 'done', label: '완료' },
] as const
export type TaskStatus = (typeof STATUSES)[number]['id']

export interface BoardTask {
  id: string
  title: string
  owner: TaskOwner
  status: TaskStatus
  due: string | null // YYYY-MM-DD
  note: string | null
  sort: number
  created_at: string
  updated_at: string
  updated_by: string | null
}

export type TaskInput = Partial<Pick<BoardTask, 'title' | 'owner' | 'status' | 'due' | 'note' | 'sort'>>

// 보드 화면이 쓰는 저장 방법. 나와 편집 링크가 같은 화면을 쓰고, 저장만 다르다.
export interface BoardApi {
  me: TaskOwner // 수정한 사람으로 남는 이름
  list(): Promise<BoardTask[]>
  save(id: string | null, patch: TaskInput): Promise<BoardTask>
  remove(id: string): Promise<void>
}

const COLS = 'id, title, owner, status, due, note, sort, created_at, updated_at, updated_by'

// ---------------------------------------------------------------- 나 (로그인)

export const ownerBoardApi: BoardApi = {
  me: '영준',
  async list() {
    const { data, error } = await supabase.from('jeju_tasks').select(COLS).is('deleted_at', null).order('sort').order('created_at')
    if (error) throw error
    return data as BoardTask[]
  },
  async save(id, patch) {
    const row = { ...patch, updated_at: new Date().toISOString(), updated_by: '영준' }
    const q = id ? supabase.from('jeju_tasks').update(row).eq('id', id) : supabase.from('jeju_tasks').insert(row)
    const { data, error } = await q.select(COLS).single()
    if (error) throw error
    return data as BoardTask
  },
  async remove(id) {
    const { error } = await supabase
      .from('jeju_tasks')
      .update({ deleted_at: new Date().toISOString(), updated_at: new Date().toISOString(), updated_by: '영준' })
      .eq('id', id)
    if (error) throw error
  },
}

export interface DeletedTask {
  id: string
  title: string
  deleted_at: string
  updated_by: string | null
}

export async function fetchDeletedTasks(): Promise<DeletedTask[]> {
  const { data, error } = await supabase
    .from('jeju_tasks')
    .select('id, title, deleted_at, updated_by')
    .not('deleted_at', 'is', null)
    .order('deleted_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data as DeletedTask[]
}

export async function restoreTask(id: string) {
  const { error } = await supabase.from('jeju_tasks').update({ deleted_at: null, updated_at: new Date().toISOString(), updated_by: '영준' }).eq('id', id)
  if (error) throw error
}

// ---------------------------------------------------------------- 편집 링크 설정 (나만)

export interface BoardLink {
  token: string
  enabled: boolean
  holder: TaskOwner
  updated_at: string
}

export const boardLinkUrl = (token: string) => `${window.location.origin}/jb/${token}`

export async function fetchBoardLink(): Promise<BoardLink | null> {
  const { data, error } = await supabase.from('jeju_board_link').select('token, enabled, holder, updated_at').eq('id', 'main').maybeSingle()
  if (error) throw error
  return data as BoardLink | null
}

export async function updateBoardLink(patch: Partial<Pick<BoardLink, 'enabled' | 'holder'>>): Promise<BoardLink> {
  const { data, error } = await supabase
    .from('jeju_board_link')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', 'main')
    .select('token, enabled, holder, updated_at')
    .single()
  if (error) throw error
  return data as BoardLink
}

export async function rotateBoardLink(): Promise<string> {
  const { data, error } = await supabase.rpc('jeju_board_rotate')
  if (error) throw error
  return data as string
}

// ---------------------------------------------------------------- 편집 링크로 들어온 사람

export interface BoardLinkView extends JejuShareView {
  tasks: BoardTask[]
  holder: TaskOwner
}

const CLOSED = '이 링크는 지금 열 수 없어요. 링크를 보낸 사람에게 새 링크를 받아 주세요.'

export async function fetchBoardLinkView(token: string): Promise<BoardLinkView> {
  const { data, error } = await supabase.rpc('jeju_board_view', { p_token: token })
  if (error) throw error
  const body = data as BoardLinkView & { error?: string }
  if (body.error) throw new JejuShareClosed(CLOSED)
  return body
}

export function linkBoardApi(token: string, me: TaskOwner): BoardApi {
  return {
    me,
    async list() {
      return (await fetchBoardLinkView(token)).tasks
    },
    async save(id, patch) {
      const { data, error } = await supabase.rpc('jeju_board_save', { p_token: token, p_task: id ? { ...patch, id } : patch })
      if (error) throw error
      const body = data as BoardTask & { error?: string }
      if (body.error === 'closed') throw new JejuShareClosed(CLOSED)
      if (body.error) throw new Error('다른 사람이 이 업무를 지웠어요. 새로고침해 주세요.')
      return body
    },
    async remove(id) {
      const { data, error } = await supabase.rpc('jeju_board_delete', { p_token: token, p_id: id })
      if (error) throw error
      if ((data as { error?: string }).error) throw new JejuShareClosed(CLOSED)
    },
  }
}

// ---------------------------------------------------------------- 계산

// 마감일까지 남은 날. 오늘이 0, 지났으면 음수.
export function daysLeft(due: string, today: string) {
  return Math.round((Date.parse(due) - Date.parse(today)) / 86400_000)
}
