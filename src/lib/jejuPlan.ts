import { supabase } from './supabase'
import { todayKst } from './trips'

// 제주 로컬 식품 매장 창업 계획 (테이블: supabase/17_jeju_plan.sql).
// 내용은 data(jsonb) 한 덩어리로 두고, 체크한 할 일 id 만 done 에 모은다.

export interface PlanTask {
  id: string
  text: string
}

export interface PlanPhase {
  id: string
  period: string // "2027년 1월"
  start: string // YYYY-MM-DD
  end: string
  milestone?: boolean // 사업자등록·오픈처럼 꼭 짚을 단계
  tasks: PlanTask[]
}

export interface JejuPlanData {
  title: string
  summary: string
  registerDate: string // 사업자등록 목표일 (추정)
  registerLabel: string // "4월 중순"
  openLabel: string // "4월 말~5월"
  concept: { label: string; text: string }[]
  roles: { who: string; emoji: string; does: string }[]
  lease: { label: string; text: string }[]
  phases: PlanPhase[]
  budget: { items: { name: string; min: number; max: number }[]; note?: string }
  funding: { name: string; when: string; text: string }[]
  permits: { name: string; when: string; text: string }[]
  permitNote?: string
  // 공유 링크 화면에서는 숨길 수 있어서 없을 수도 있다
  benefit?: {
    applied: string
    half: string
    end: string // 끝나는 날 (추정)
    points: { label: string; text: string }[]
  }
  checks: PlanTask[]
  contacts: { name: string; phone: string }[]
  sources: { title: string; url: string }[]
}

export interface JejuPlanRow {
  data: JejuPlanData
  done: string[]
  updated_at: string
}

export async function fetchJejuPlan(): Promise<JejuPlanRow | null> {
  const { data, error } = await supabase.from('jeju_plan').select('data, done, updated_at').eq('id', 'main').maybeSingle()
  if (error) throw error
  return data as JejuPlanRow | null
}

export async function saveJejuDone(done: string[]) {
  const { error } = await supabase.from('jeju_plan').update({ done, updated_at: new Date().toISOString() }).eq('id', 'main')
  if (error) throw error
}

// ---------------------------------------------------------------- 계산

export const allTasks = (d: JejuPlanData) => d.phases.flatMap((p) => p.tasks)

export function progress(d: JejuPlanData, done: string[]) {
  const tasks = allTasks(d)
  const n = tasks.filter((t) => done.includes(t.id)).length
  return { done: n, total: tasks.length, pct: tasks.length ? Math.round((100 * n) / tasks.length) : 0 }
}

// 오늘이 들어 있는 단계. 없으면 다음 단계, 다 지났으면 마지막 단계.
export function currentPhase(d: JejuPlanData, today = todayKst()) {
  return d.phases.find((p) => p.start <= today && today <= p.end) ?? d.phases.find((p) => p.start > today) ?? d.phases[d.phases.length - 1]
}

export function dDayTo(ymd: string, today = todayKst()) {
  const diff = Math.round((Date.parse(ymd) - Date.parse(today)) / 86400_000)
  return diff > 0 ? `D-${diff}` : diff === 0 ? 'D-DAY' : `D+${-diff}`
}

// 10000000 → "1,000만"
export const man = (won: number) => `${Math.round(won / 10000).toLocaleString('ko-KR')}만`

export const budgetTotal = (d: JejuPlanData) =>
  d.budget.items.reduce((s, i) => ({ min: s.min + i.min, max: s.max + i.max }), { min: 0, max: 0 })

// "2026-10-09" → "10월 9일"
export const md = (ymd: string) => {
  const [, m, day] = ymd.split('-').map(Number)
  return `${m}월 ${day}일`
}
