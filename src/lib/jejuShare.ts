import { supabase } from './supabase'
import type { JejuPlanRow } from './jejuPlan'
import type { InteriorPin } from './jejuInterior'
import type { Product } from './jejuProducts'
import type { BoardTask } from './jejuBoard'

// 제주 매장 공유 링크 (테이블·함수: supabase/21_jeju_share.sql)
// 링크를 받은 사람은 로그인 없이 /j/<token> 에서 제주 매장 화면만 본다 (읽기 전용).

export interface JejuShare {
  token: string
  enabled: boolean
  hide_benefit: boolean
  updated_at: string
}

export const jejuShareUrl = (token: string) => `${window.location.origin}/j/${token}`

export async function fetchJejuShare(): Promise<JejuShare | null> {
  const { data, error } = await supabase.from('jeju_share').select('token, enabled, hide_benefit, updated_at').eq('id', 'main').maybeSingle()
  if (error) throw error
  return data as JejuShare | null
}

export async function updateJejuShare(patch: Partial<Pick<JejuShare, 'enabled' | 'hide_benefit'>>): Promise<JejuShare> {
  const { data, error } = await supabase
    .from('jeju_share')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', 'main')
    .select('token, enabled, hide_benefit, updated_at')
    .single()
  if (error) throw error
  return data as JejuShare
}

// 새 링크로 바꾼다. 예전 링크는 바로 안 열린다.
export async function rotateJejuShare(): Promise<string> {
  const { data, error } = await supabase.rpc('jeju_share_rotate')
  if (error) throw error
  return data as string
}

export interface JejuShareView {
  plan: JejuPlanRow | null
  interior: InteriorPin[]
  products: Product[]
  tasks?: BoardTask[] // 업무 보드 (보기 전용). 23_jeju_board.sql 전에는 없다.
}

export class JejuShareClosed extends Error {}

// 공유 화면 데이터. 꺼져 있거나 링크가 틀리면 JejuShareClosed.
export async function fetchJejuShareView(token: string): Promise<JejuShareView> {
  const { data, error } = await supabase.rpc('jeju_share_view', { p_token: token })
  if (error) throw error
  const body = data as JejuShareView & { error?: string }
  if (body.error) throw new JejuShareClosed('이 링크는 지금 열 수 없어요. 링크를 보낸 사람에게 새 링크를 받아 주세요.')
  return body
}
