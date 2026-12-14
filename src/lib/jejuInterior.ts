import { supabase } from './supabase'

// 제주 매장 인테리어 참고 핀 (테이블: supabase/18_jeju_interior.sql)

export interface InteriorPin {
  id: string
  url: string
  thumb: string | null
  title: string | null
  note: string | null
  created_at: string
}

export async function fetchInteriorPins(): Promise<InteriorPin[]> {
  const { data, error } = await supabase.from('jeju_interior').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return data as InteriorPin[]
}

// 핀 링크에서 썸네일을 받아 온다. 핀터레스트 링크가 아니면 에러,
// 썸네일만 못 받으면(서버 오류, 로컬 개발 등) 링크만으로 저장할 수 있게 thumb=null.
export async function lookupPin(link: string): Promise<{ url: string; thumb: string | null; title: string | null }> {
  try {
    const res = await fetch(`/api/pin?url=${encodeURIComponent(link)}`)
    const body = (await res.json()) as { url?: string; thumb?: string | null; title?: string | null; error?: string }
    if (res.status === 400) throw new PinLinkError(body.error ?? '핀터레스트 링크만 넣을 수 있어요')
    if (res.ok) return { url: body.url ?? link, thumb: body.thumb ?? null, title: body.title ?? null }
  } catch (e) {
    if (e instanceof PinLinkError) throw e
  }
  return { url: link, thumb: null, title: null }
}

export class PinLinkError extends Error {}

export async function addInteriorPin(pin: { url: string; thumb: string | null; title: string | null; note: string | null }): Promise<InteriorPin> {
  const { data, error } = await supabase.from('jeju_interior').insert(pin).select().single()
  if (error) throw error
  return data as InteriorPin
}

export async function updateInteriorPin(id: string, patch: Partial<Pick<InteriorPin, 'note' | 'thumb' | 'title'>>) {
  const { error } = await supabase.from('jeju_interior').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteInteriorPin(id: string) {
  const { error } = await supabase.from('jeju_interior').delete().eq('id', id)
  if (error) throw error
}

// 붙여 넣은 글에서 링크만 골라낸다 (여러 개를 한 번에 붙여도 된다).
export function pickLinks(text: string): string[] {
  const found = text.match(/https?:\/\/[^\s<>"']+/g) ?? []
  return [...new Set(found)]
}
