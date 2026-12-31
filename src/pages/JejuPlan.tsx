import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import JejuBoardOwner from '../components/jeju/JejuBoardOwner'
import JejuInterior from '../components/jeju/JejuInterior'
import JejuProducts from '../components/jeju/JejuProducts'
import JejuSharePanel from '../components/jeju/JejuSharePanel'
import { todayKst } from '../lib/trips'
import {
  budgetTotal,
  currentPhase,
  dDayTo,
  fetchJejuPlan,
  man,
  md,
  progress,
  saveJejuDone,
  type JejuPlanData,
  type JejuPlanRow,
  type PlanPhase,
  type PlanTask,
} from '../lib/jejuPlan'

// 제주 로컬 식품 매장 창업 계획 (/jeju). 위에서 한눈에 보고, 아래로 내려가며 자세히.
export default function JejuPlan() {
  const [row, setRow] = useState<JejuPlanRow | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  const [params] = useSearchParams()

  useEffect(() => {
    fetchJejuPlan().then(setRow, (e: Error) => setError(e.message))
  }, [])

  if (params.get('tab') === 'board') {
    return (
      <Shell title={row?.data.title}>
        <JejuBoardOwner />
      </Shell>
    )
  }

  if (params.get('tab') === 'products') {
    return (
      <Shell title={row?.data.title}>
        <JejuProducts />
      </Shell>
    )
  }

  if (params.get('tab') === 'interior') {
    return (
      <Shell title={row?.data.title}>
        <JejuInterior />
      </Shell>
    )
  }

  if (error) {
    return (
      <Shell>
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          불러오지 못했어요: {error}
          <span className="mt-1 block text-rose-500">supabase/17_jeju_plan.sql 이 적용됐는지 확인하세요.</span>
        </div>
      </Shell>
    )
  }
  if (row === undefined) return <Shell><p className="text-slate-400">불러오는 중…</p></Shell>
  if (row === null) return <Shell><p className="text-slate-400">아직 계획 내용이 없어요. 계획 내용 SQL 을 Supabase 에서 실행하면 보여요.</p></Shell>

  // 화면부터 바꾸고, 저장에 실패하면 되돌린다
  async function toggle(id: string) {
    if (!row) return
    const prev = row.done
    const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    setRow({ ...row, done: next })
    try {
      await saveJejuDone(next)
    } catch (e) {
      setRow((r) => r && { ...r, done: prev })
      alert(`저장하지 못했어요: ${(e as Error).message}`)
    }
  }

  return (
    <Shell title={row.data.title}>
      <PlanBody row={row} onToggle={toggle} />
    </Shell>
  )
}

// 계획 화면 본문. onToggle 이 없으면 읽기 전용 (공유 링크 화면 /j/:token).
export function PlanBody({ row, onToggle }: { row: JejuPlanRow; onToggle?: (id: string) => void }) {
  const d = row.data
  const done = row.done
  return (
    <>
      <p className="mb-6 text-sm text-slate-600">{d.summary}</p>
      <Overview d={d} done={done} />
      <Roadmap d={d} done={done} onToggle={onToggle} />
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <Card title="무엇을 파나요">
          <KeyList items={d.concept} />
        </Card>
        <Card title="누가 뭘 맡나요">
          <ul className="space-y-3">
            {d.roles.map((r) => (
              <li key={r.who} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-lg">{r.emoji}</span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{r.who}</p>
                  <p className="text-sm text-slate-600">{r.does}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <Budget d={d} />
        <Card title="상가 조건">
          <KeyList items={d.lease} />
        </Card>
      </div>
      {d.benefit && <Benefit d={d} benefit={d.benefit} />}
      <Permits d={d} />
      <Checks d={d} done={done} onToggle={onToggle} />
      <details className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <summary className="cursor-pointer text-sm font-semibold text-slate-500">출처 {d.sources.length}개</summary>
        <ul className="mt-3 space-y-1.5">
          {d.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer" className="text-sm text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}

// ---------------------------------------------------------------- 맨 위: 한눈에

function Overview({ d, done }: { d: JejuPlanData; done: string[] }) {
  const p = progress(d, done)
  const total = budgetTotal(d)
  const lease = d.lease[0]?.text.split('.')[0] ?? ''
  const tiles = [
    { label: '임대료', value: lease, sub: '3년 뒤 계속 또는 권리금' },
    { label: '초기 비용 (추정)', value: `${man(total.min)}~${man(total.max)}원`, sub: '인테리어·쇼케이스·무인카페' },
    { label: '사업자등록', value: d.registerLabel, sub: `${dDayTo(d.registerDate)}${d.benefit ? ' · 실업급여 끝난 뒤' : ''}`, accent: true },
    { label: '오픈 목표', value: d.openLabel, sub: '매장 + 플리마켓' },
  ]
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className={`rounded-lg px-4 py-3 ${t.accent ? 'bg-emerald-50' : 'bg-slate-50'}`}>
            <p className="text-xs text-slate-500">{t.label}</p>
            <p className={`mt-0.5 text-lg font-semibold ${t.accent ? 'text-emerald-700' : 'text-slate-900'}`}>{t.value}</p>
            <p className="mt-0.5 text-xs text-slate-400">{t.sub}</p>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <div className="mb-1 flex justify-between text-xs text-slate-500">
          <span>전체 준비</span>
          <span>
            {p.done}/{p.total}개 · {p.pct}%
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${p.pct}%` }} />
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- 단계별 일정

function Roadmap({ d, done, onToggle }: { d: JejuPlanData; done: string[]; onToggle?: (id: string) => void }) {
  const today = todayKst()
  const cur = currentPhase(d, today)
  const [open, setOpen] = useState<string>(cur.id)

  const state = (p: PlanPhase) => {
    const n = p.tasks.filter((t) => done.includes(t.id)).length
    if (n === p.tasks.length) return 'done'
    if (p.id === cur.id) return 'now'
    return p.end < today ? 'late' : 'later'
  }

  const selected = d.phases.find((p) => p.id === open) ?? cur

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 text-sm font-semibold text-slate-500">단계별 일정</h2>

      {/* 단계를 한 줄로: 누르면 아래에 그 단계 할 일이 열린다 */}
      <ol className="flex gap-2 overflow-x-auto pb-1">
        {d.phases.map((p, i) => {
          const s = state(p)
          const n = p.tasks.filter((t) => done.includes(t.id)).length
          const active = p.id === selected.id
          return (
            <li key={p.id} className="min-w-[8.5rem] flex-1">
              <button
                onClick={() => setOpen(p.id)}
                className={`w-full rounded-lg border px-3 py-2 text-left transition ${
                  active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <span className={`flex items-center gap-1.5 text-[11px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                  {i + 1}단계
                  {s === 'now' && <Dot className="bg-emerald-400" />}
                  {s === 'done' && <span>✓</span>}
                  {p.milestone && <span>★</span>}
                </span>
                <span className="block truncate text-sm font-semibold">{p.period}</span>
                <span className={`block text-xs ${active ? 'text-slate-300' : s === 'late' ? 'text-amber-600' : 'text-slate-500'}`}>
                  {n}/{p.tasks.length} {s === 'now' ? '· 지금' : s === 'late' ? '· 남음' : ''}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="mt-4 rounded-lg bg-slate-50 p-4">
        <p className="mb-2 text-sm font-semibold text-slate-800">
          {selected.period}
          <span className="ml-2 text-xs font-normal text-slate-400">
            {md(selected.start)} ~ {md(selected.end)}
          </span>
        </p>
        <TaskList tasks={selected.tasks} done={done} onToggle={onToggle} />
      </div>
    </section>
  )
}

function TaskList({ tasks, done, onToggle }: { tasks: PlanTask[]; done: string[]; onToggle?: (id: string) => void }) {
  return (
    <ul className="space-y-0.5">
      {tasks.map((t) => {
        const ok = done.includes(t.id)
        return (
          <li key={t.id}>
            <label className={`flex items-start gap-3 rounded-md px-1 py-1.5 ${onToggle ? 'cursor-pointer hover:bg-white' : ''}`}>
              <input
                type="checkbox"
                checked={ok}
                disabled={!onToggle}
                onChange={() => onToggle?.(t.id)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
              />
              <span className={`text-sm ${ok ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{t.text}</span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}

// ---------------------------------------------------------------- 예산: 항목별 범위 막대

function Budget({ d }: { d: JejuPlanData }) {
  const total = budgetTotal(d)
  const scale = Math.max(...d.budget.items.map((i) => i.max))
  return (
    <Card title="예산 (추정)">
      <ul className="space-y-3">
        {d.budget.items.map((i) => (
          <li key={i.name}>
            <div className="mb-1 flex justify-between gap-2 text-sm">
              <span className="text-slate-700">{i.name}</span>
              <span className="shrink-0 font-medium text-slate-900">
                {man(i.min)}~{man(i.max)}
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-slate-100">
              <div
                className="absolute h-full rounded-full bg-sky-400"
                style={{ left: `${(100 * i.min) / scale}%`, width: `${(100 * (i.max - i.min)) / scale}%` }}
              />
              <div className="absolute h-full rounded-l-full bg-sky-200" style={{ width: `${(100 * i.min) / scale}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-3">
        <span className="text-sm text-slate-500">합계</span>
        <span className="text-lg font-semibold text-slate-900">
          {man(total.min)}~{man(total.max)}원
        </span>
      </div>
      {d.budget.note && <p className="mt-1 text-xs text-slate-400">{d.budget.note}</p>}

      <p className="mb-2 mt-5 text-xs font-semibold text-slate-500">받을 수 있는 지원</p>
      <ul className="space-y-2">
        {d.funding.map((f) => (
          <li key={f.name} className="rounded-lg border border-slate-100 p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-slate-800">{f.name}</span>
              <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">{f.when}</span>
            </div>
            <p className="mt-1 text-xs text-slate-600">{f.text}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}

// ---------------------------------------------------------------- 실업급여: 날짜 막대

function Benefit({ d, benefit: b }: { d: JejuPlanData; benefit: NonNullable<JejuPlanData['benefit']> }) {
  const today = todayKst()
  const t0 = Date.parse(b.applied)
  const t1 = Date.parse(b.end)
  const pos = (ymd: string) => Math.min(100, Math.max(0, (100 * (Date.parse(ymd) - t0)) / (t1 - t0)))
  const marks = [
    { at: b.applied, label: '수급 신청', sub: md(b.applied) },
    { at: b.half, label: '절반 지점', sub: md(b.half) },
    { at: b.end, label: '종료 · 사업자등록', sub: `${d.registerLabel} (추정)` },
  ]
  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-5 text-sm font-semibold text-slate-500">실업급여와 사업자등록 시점</h2>
      <div className="relative mx-2 mb-12 mt-6 h-2 rounded-full bg-slate-100">
        <div className="absolute h-full rounded-full bg-emerald-400" style={{ width: `${pos(today)}%` }} />
        <div className="absolute -top-6 -translate-x-1/2 whitespace-nowrap text-[11px] font-semibold text-emerald-700" style={{ left: `${pos(today)}%` }}>
          오늘
        </div>
        {marks.map((m, i) => (
          <div
            key={m.at}
            className={`absolute top-1/2 -translate-y-1/2 ${i === 0 ? '' : i === marks.length - 1 ? '-translate-x-full' : '-translate-x-1/2'}`}
            style={{ left: `${pos(m.at)}%` }}
          >
            <span className="block h-4 w-4 rounded-full border-2 border-white bg-slate-700 shadow" />
            <span className={`absolute top-6 whitespace-nowrap text-xs ${i === 0 ? 'left-0' : i === marks.length - 1 ? 'right-0 text-right' : 'left-1/2 -translate-x-1/2 text-center'}`}>
              <span className="block font-medium text-slate-800">{m.label}</span>
              <span className="block text-slate-400">{m.sub}</span>
            </span>
          </div>
        ))}
      </div>
      <KeyList items={b.points} />
    </section>
  )
}

// ---------------------------------------------------------------- 인허가

function Permits({ d }: { d: JejuPlanData }) {
  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 text-sm font-semibold text-slate-500">인허가와 신고</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {d.permits.map((p, i) => (
          <div key={p.name} className="rounded-lg border border-slate-100 p-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">{i + 1}</span>
              <span className="text-sm font-semibold text-slate-900">{p.name}</span>
            </div>
            <p className="mt-2 text-xs text-slate-500">언제 · {p.when}</p>
            <p className="mt-0.5 text-sm text-slate-700">{p.text}</p>
          </div>
        ))}
      </div>
      {d.permitNote && <p className="mt-3 text-xs text-slate-500">{d.permitNote}</p>}
    </section>
  )
}

// ---------------------------------------------------------------- 확인할 일

function Checks({ d, done, onToggle }: { d: JejuPlanData; done: string[]; onToggle?: (id: string) => void }) {
  const left = d.checks.filter((c) => !done.includes(c.id)).length
  return (
    <section className="mt-6 rounded-xl border border-amber-200 bg-amber-50/50 p-5">
      <h2 className="mb-3 text-sm font-semibold text-amber-800">확인할 일 {left > 0 ? `${left}개 남음` : '모두 끝'}</h2>
      <TaskList tasks={d.checks} done={done} onToggle={onToggle} />
      {d.contacts.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {d.contacts.map((c) => (
            <a key={c.phone} href={`tel:${c.phone}`} className="rounded-full bg-white px-3 py-1 text-xs text-slate-700 ring-1 ring-amber-200 hover:ring-amber-400">
              📞 {c.name} {c.phone}
            </a>
          ))}
        </div>
      )}
    </section>
  )
}

// ---------------------------------------------------------------- 공통

// owner=false 는 공유 링크 화면: 대시보드로 가는 링크와 공유 설정이 없다.
export function Shell({
  title,
  children,
  owner = true,
  note = '공유받은 화면 · 보기 전용',
  defaultTab = 'plan',
}: {
  title?: string
  children: React.ReactNode
  owner?: boolean
  note?: string // 내 화면이 아닐 때 제목 위에 쓰는 말
  defaultTab?: string // 주소에 tab 이 없을 때 열리는 탭
}) {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? defaultTab
  const tabs = [
    { id: 'plan', label: '계획' },
    { id: 'board', label: '업무' },
    { id: 'products', label: '판매 예정 물품' },
    { id: 'interior', label: '인테리어' },
  ] as const
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-6 py-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              {owner ? (
                <Link to="/" className="text-sm text-slate-400 hover:text-slate-700">
                  ← 대시보드
                </Link>
              ) : (
                <p className="text-sm text-slate-400">{note}</p>
              )}
              <h1 className="mt-1 text-xl font-semibold">🏪 {title ?? '제주 매장 계획'}</h1>
            </div>
            {owner && <JejuSharePanel />}
          </div>
          <nav className="-mb-5 mt-4 flex gap-5">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setParams(t.id === defaultTab ? {} : { tab: t.id })}
                className={`border-b-2 pb-2.5 text-sm font-medium ${
                  tab === t.id ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="mb-4 text-sm font-semibold text-slate-500">{title}</h2>
      {children}
    </section>
  )
}

function KeyList({ items }: { items: { label: string; text: string }[] }) {
  return (
    <dl className="space-y-2.5">
      {items.map((i) => (
        <div key={i.label} className="grid grid-cols-[6.5rem_1fr] gap-3 text-sm">
          <dt className="font-medium text-slate-500">{i.label}</dt>
          <dd className="text-slate-800">{i.text}</dd>
        </div>
      ))}
    </dl>
  )
}

function Dot({ className }: { className: string }) {
  return <span className={`inline-block h-1.5 w-1.5 rounded-full ${className}`} />
}
