import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  addChecklistItem,
  dayTitle,
  deleteChecklistItem,
  fetchChecklist,
  kstDate,
  positionBefore,
  positionNudge,
  splitChecklist,
  updateChecklistItem,
  type ChecklistItem,
} from '../lib/checklist'

// 오늘 체크리스트 (/checklist). 안 끝난 것 → 오늘 끝낸 것 → 지난 날짜별로 접은 완료 순서.
export default function Checklist() {
  const [items, setItems] = useState<ChecklistItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [today, setToday] = useState(() => kstDate(new Date()))
  const dragging = useRef(false)

  const load = useCallback(() => fetchChecklist().then(setItems, (e: Error) => setError(e.message)), [])
  useEffect(() => {
    load()
    // 다른 기기에서 바꾼 것과 날짜가 바뀐 것을 반영하려고, 화면으로 돌아올 때 다시 불러온다
    const onFocus = () => {
      if (document.visibilityState !== 'visible' || dragging.current) return
      setToday(kstDate(new Date()))
      load()
    }
    document.addEventListener('visibilitychange', onFocus)
    return () => document.removeEventListener('visibilitychange', onFocus)
  }, [load])

  if (error) {
    return (
      <Shell today={today}>
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          불러오지 못했어요: {error}
          <span className="mt-1 block text-rose-500">supabase/16_checklist.sql 이 적용됐는지 확인하세요.</span>
        </div>
      </Shell>
    )
  }
  if (!items) return <Shell today={today}><p className="text-slate-400">불러오는 중…</p></Shell>

  const list = items
  const { open, doneToday, pastDays } = splitChecklist(list, today)

  // 화면부터 바꾸고, 저장에 실패하면 되돌린다
  async function optimistic(next: ChecklistItem[], save: () => Promise<unknown>, what: string) {
    const prev = list
    setItems(next)
    try {
      await save()
    } catch (e) {
      setItems(prev)
      alert(`${what} 못했어요: ${(e as Error).message}`)
    }
  }
  const patch = (id: string, p: Partial<ChecklistItem>) => list.map((i) => (i.id === id ? { ...i, ...p } : i))

  function toggle(item: ChecklistItem) {
    const p = item.done ? { done: false, done_at: null } : { done: true, done_at: new Date().toISOString() }
    optimistic(patch(item.id, p), () => updateChecklistItem(item.id, p), '저장하지')
  }
  function move(id: string, position: number | null) {
    if (position === null) return
    optimistic(patch(id, { position }), () => updateChecklistItem(id, { position }), '순서를 바꾸지')
  }
  function remove(item: ChecklistItem) {
    optimistic(
      list.filter((i) => i.id !== item.id),
      () => deleteChecklistItem(item.id),
      '지우지',
    )
  }
  async function add(text: string) {
    const position = open.length ? open[open.length - 1].position + 1 : Date.now()
    const row = await addChecklistItem(text, position)
    setItems((cur) => (cur ? [...cur, row] : [row]))
  }
  const drop = (e: React.DragEvent, beforeId?: string) => {
    e.preventDefault()
    e.stopPropagation()
    dragging.current = false
    const id = e.dataTransfer.getData('text/plain')
    if (id && id !== beforeId && open.some((i) => i.id === id)) move(id, positionBefore(open, id, beforeId))
  }

  return (
    <Shell today={today} left={open.length} total={open.length + doneToday.length}>
      <div className="space-y-4">
        <AddForm onAdd={add} />

        <section className="rounded-xl border border-slate-200 bg-white p-2" onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e)}>
          {open.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-400">
              {doneToday.length ? '다 했어요 🎉' : '할 일을 위에 적어 보세요.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {open.map((item, n) => (
                <Row
                  key={item.id}
                  item={item}
                  onToggle={() => toggle(item)}
                  onDelete={() => remove(item)}
                  drag={{
                    onDragStart: (e) => {
                      e.dataTransfer.setData('text/plain', item.id)
                      e.dataTransfer.effectAllowed = 'move'
                      dragging.current = true
                    },
                    onDragEnd: () => (dragging.current = false),
                    onDrop: (e) => drop(e, item.id),
                  }}
                  nudge={{
                    up: n > 0 ? () => move(item.id, positionNudge(open, item.id, -1)) : undefined,
                    down: n < open.length - 1 ? () => move(item.id, positionNudge(open, item.id, 1)) : undefined,
                  }}
                />
              ))}
            </ul>
          )}
        </section>

        {doneToday.length > 0 && (
          <section>
            <h2 className="mb-1 px-1 text-xs font-semibold text-slate-500">오늘 끝낸 것 {doneToday.length}</h2>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white p-2">
              {doneToday.map((item) => (
                <Row key={item.id} item={item} onToggle={() => toggle(item)} onDelete={() => remove(item)} />
              ))}
            </ul>
          </section>
        )}

        {pastDays.length > 0 && (
          <section className="space-y-2">
            <h2 className="px-1 text-xs font-semibold text-slate-500">지난 완료</h2>
            {pastDays.map(([day, done]) => (
              <details key={day} className="rounded-xl border border-slate-200 bg-white">
                <summary className="cursor-pointer px-4 py-2.5 text-sm text-slate-600">
                  {day.length === 10 ? dayTitle(day) : day} <span className="text-xs text-slate-400">· {done.length}개</span>
                </summary>
                <ul className="divide-y divide-slate-100 border-t border-slate-100 p-2">
                  {done.map((item) => (
                    <Row key={item.id} item={item} onToggle={() => toggle(item)} onDelete={() => remove(item)} />
                  ))}
                </ul>
              </details>
            ))}
          </section>
        )}
      </div>
    </Shell>
  )
}

function Row({
  item,
  onToggle,
  onDelete,
  drag,
  nudge,
}: {
  item: ChecklistItem
  onToggle: () => void
  onDelete: () => void
  drag?: Pick<React.HTMLAttributes<HTMLLIElement>, 'onDragStart' | 'onDragEnd' | 'onDrop'>
  nudge?: { up?: () => void; down?: () => void }
}) {
  const [armed, setArmed] = useState(false)
  return (
    <li
      draggable={!!drag}
      {...drag}
      onDragOver={drag ? (e) => e.preventDefault() : undefined}
      className={`group flex items-center gap-3 rounded-md px-2 py-2 ${drag ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      <input type="checkbox" checked={item.done} onChange={onToggle} aria-label={item.done ? '체크 풀기' : '체크'} className="h-4 w-4 shrink-0 accent-slate-900" />
      <span className={`min-w-0 flex-1 break-words text-sm ${item.done ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{item.text}</span>
      {nudge && (
        <span className="flex shrink-0 items-center text-slate-400">
          <button disabled={!nudge.up} onClick={nudge.up} className="px-1 hover:text-slate-800 disabled:opacity-20" aria-label="위로">
            ↑
          </button>
          <button disabled={!nudge.down} onClick={nudge.down} className="px-1 hover:text-slate-800 disabled:opacity-20" aria-label="아래로">
            ↓
          </button>
        </span>
      )}
      {armed ? (
        <button onClick={onDelete} onBlur={() => setArmed(false)} autoFocus className="shrink-0 text-xs font-medium text-rose-600">
          정말 지우기
        </button>
      ) : (
        <button onClick={() => setArmed(true)} className="shrink-0 text-xs text-slate-300 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100">
          지우기
        </button>
      )}
    </li>
  )
}

function AddForm({ onAdd }: { onAdd: (text: string) => Promise<void> }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        const t = text.trim()
        if (!t) return
        setBusy(true)
        try {
          await onAdd(t)
          setText('')
        } catch (err) {
          alert(`추가하지 못했어요: ${(err as Error).message}`)
        } finally {
          setBusy(false)
        }
      }}
    >
      <input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={300}
        placeholder="할 일 추가"
        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
      />
      <button disabled={busy || !text.trim()} className="shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-40">
        추가
      </button>
    </form>
  )
}

function Shell({ today, left, total, children }: { today: string; left?: number; total?: number; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-2xl px-4 py-5 sm:px-6">
          <Link to="/" className="text-sm text-slate-400 hover:text-slate-700">
            ← 대시보드
          </Link>
          <h1 className="mt-1 text-xl font-semibold">{dayTitle(today)} 체크리스트</h1>
          {total !== undefined && total > 0 && (
            <p className="text-sm text-slate-500">
              남은 {left}개 · 오늘 끝낸 {total - (left ?? 0)}개
            </p>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  )
}
