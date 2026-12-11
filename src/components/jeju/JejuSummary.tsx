import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { budgetTotal, currentPhase, dDayTo, fetchJejuPlan, man, progress, type JejuPlanRow } from '../../lib/jejuPlan'

// 대시보드 안 "제주 매장" 요약: 지금 단계, 준비 진행률, 사업자등록까지 남은 날. 자세한 건 /jeju 에서.
export default function JejuSummary() {
  const [row, setRow] = useState<JejuPlanRow | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // 테이블을 아직 안 만들었으면(17_jeju_plan.sql 실행 전) 카드를 숨긴다
    fetchJejuPlan().then(setRow, (e: Error & { code?: string }) =>
      e.code === 'PGRST205' || e.code === '42P01' ? setRow(null) : setError(e.message),
    )
  }, [])

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        제주 매장 계획: 불러오지 못했어요 ({error}). supabase/17_jeju_plan.sql 이 적용됐는지 확인하세요.
      </div>
    )
  }
  if (row === undefined) return <p className="text-sm text-slate-400">제주 매장 계획 불러오는 중…</p>
  if (row === null) return null

  const d = row.data
  const p = progress(d, row.done)
  const phase = currentPhase(d)
  const next = phase.tasks.filter((t) => !row.done.includes(t.id)).slice(0, 3)
  const total = budgetTotal(d)

  return (
    <Link to="/jeju" className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300">
      <div className="mb-3 flex items-baseline justify-between gap-2 px-1">
        <h3 className="text-sm font-semibold text-slate-700">🏪 {d.title}</h3>
        <span className="text-xs text-slate-400">계획 보기 →</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Tile label="지금 단계" value={phase.period} />
        <Tile label={`사업자등록 (${d.registerLabel})`} value={dDayTo(d.registerDate)} accent />
        <Tile label="초기 비용 (추정)" value={`${man(total.min)}~${man(total.max)}`} />
      </div>

      <div className="mt-3 px-1">
        <div className="mb-1 flex justify-between text-xs text-slate-500">
          <span>준비 진행</span>
          <span>
            {p.done}/{p.total} · {p.pct}%
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${p.pct}%` }} />
        </div>
      </div>

      {next.length > 0 && (
        <ul className="mt-3 space-y-1 px-1">
          {next.map((t) => (
            <li key={t.id} className="flex items-center gap-2 text-sm text-slate-700">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="min-w-0 truncate">{t.text}</span>
            </li>
          ))}
        </ul>
      )}
    </Link>
  )
}

function Tile({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-lg px-3 py-2 ${accent ? 'bg-emerald-50' : 'bg-slate-50'}`}>
      <p className="truncate text-[11px] text-slate-500">{label}</p>
      <p className={`truncate text-sm font-semibold ${accent ? 'text-emerald-700' : 'text-slate-900'}`}>{value}</p>
    </div>
  )
}
