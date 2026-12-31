import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { todayKst } from '../../lib/trips'
import {
  daysLeft,
  OWNERS,
  STATUSES,
  type BoardApi,
  type BoardTask,
  type TaskInput,
  type TaskOwner,
  type TaskStatus,
} from '../../lib/jejuBoard'

// 제주 매장 업무 보드. 상태별 칸(할 일·진행 중·완료)과 담당자별 목록 두 가지로 본다.
// api 가 있으면 추가·수정·삭제·끌어서 옮기기가 되고, 없으면 보기만 한다 (보기 전용 공유 링크).

export const OWNER_STYLE: Record<TaskOwner, { chip: string; dot: string }> = {
  재희: { chip: 'bg-violet-50 text-violet-700 ring-violet-200', dot: 'bg-violet-400' },
  영준: { chip: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-400' },
  어머니: { chip: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-400' },
  같이: { chip: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' },
}

const OWNER_ROLE: Record<TaskOwner, string> = {
  재희: '마케팅',
  영준: '운영',
  어머니: '매장',
  같이: '함께',
}

type View = 'board' | 'owner'
type Editing = { task: BoardTask | null; status?: TaskStatus } | null

export default function JejuBoard({ api, initial }: { api?: BoardApi; initial?: BoardTask[] }) {
  const [tasks, setTasks] = useState<BoardTask[] | undefined>(initial)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<TaskOwner | null>(null)
  const [view, setView] = useState<View>(() => (localStorage.getItem('jejuBoardView') as View) || 'board')
  const [editing, setEditing] = useState<Editing>(null)
  const [hideDone, setHideDone] = useState(false)
  const editingRef = useRef(false)
  useEffect(() => {
    editingRef.current = editing !== null
  }, [editing])

  const reload = useCallback(async () => {
    if (!api) return
    try {
      setTasks(await api.list())
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [api])

  // 처음 불러오기 + 같이 쓰는 사람이 바꾼 것을 보이게: 20초마다, 창으로 돌아올 때마다
  useEffect(() => {
    if (!api) return
    reload()
    const tick = () => {
      if (document.visibilityState === 'visible' && !editingRef.current) reload()
    }
    const id = window.setInterval(tick, 20_000)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', tick)
    }
  }, [api, reload])

  useEffect(() => localStorage.setItem('jejuBoardView', view), [view])

  const shown = useMemo(() => (tasks ?? []).filter((t) => !filter || t.owner === filter), [tasks, filter])

  // 화면부터 바꾸고, 저장에 실패하면 되돌린다
  async function patch(t: BoardTask, p: TaskInput) {
    if (!api || !tasks) return
    const prev = tasks
    setTasks(tasks.map((x) => (x.id === t.id ? { ...x, ...p } : x)))
    try {
      const saved = await api.save(t.id, p)
      setTasks((cur) => cur?.map((x) => (x.id === saved.id ? saved : x)))
    } catch (e) {
      setTasks(prev)
      alert(`저장하지 못했어요: ${(e as Error).message}`)
    }
  }

  async function saveEditor(id: string | null, p: TaskInput) {
    if (!api) return
    const saved = await api.save(id, p)
    setTasks((cur) => (id ? cur?.map((x) => (x.id === id ? saved : x)) : [...(cur ?? []), saved]))
  }

  async function remove(id: string) {
    if (!api) return
    await api.remove(id)
    setTasks((cur) => cur?.filter((x) => x.id !== id))
  }

  const nextSort = () => Math.max(0, ...(tasks ?? []).map((t) => t.sort)) + 10

  if (error && !tasks) {
    return <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
  }
  if (!tasks) return <p className="text-slate-400">불러오는 중…</p>

  const today = todayKst()
  const open = tasks.filter((t) => t.status !== 'done')
  const late = open.filter((t) => t.due && daysLeft(t.due, today) < 0).length

  return (
    <div>
      {/* 담당자별 남은 일. 누르면 그 사람 것만 */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() => setFilter(null)}
          className={`rounded-full px-3 py-1 text-sm ring-1 ${!filter ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200 hover:ring-slate-400'}`}
        >
          전체 <span className="opacity-70">{open.length}</span>
        </button>
        {OWNERS.map((o) => {
          const n = open.filter((t) => t.owner === o).length
          const on = filter === o
          return (
            <button
              key={o}
              onClick={() => setFilter(on ? null : o)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 ${on ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200 hover:ring-slate-400'}`}
            >
              <span className={`h-2 w-2 rounded-full ${OWNER_STYLE[o].dot}`} />
              {o}
              <span className="text-xs opacity-60">{OWNER_ROLE[o]}</span>
              <span className="opacity-70">{n}</span>
            </button>
          )
        })}
        {late > 0 && <span className="text-xs text-rose-600">마감 지난 일 {late}개</span>}

        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm">
            {(
              [
                ['board', '상태별'],
                ['owner', '담당자별'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`rounded-md px-3 py-1 ${view === v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {api && (
            <button onClick={() => setEditing({ task: null })} className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm text-white hover:bg-slate-700">
              + 업무
            </button>
          )}
        </div>
      </div>

      {error && <p className="mb-3 text-xs text-rose-600">새로 불러오지 못했어요: {error}</p>}

      {view === 'board' ? (
        <BoardView
          tasks={shown}
          today={today}
          editable={!!api}
          onOpen={(t) => setEditing({ task: t })}
          onAdd={(status) => setEditing({ task: null, status })}
          onMove={(t, status, sort) => patch(t, { status, sort })}
        />
      ) : (
        <>
          <label className="mb-3 flex items-center gap-2 text-sm text-slate-500">
            <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} className="h-4 w-4 accent-slate-700" />
            완료한 일 숨기기
          </label>
          <OwnerView
            tasks={hideDone ? shown.filter((t) => t.status !== 'done') : shown}
            today={today}
            editable={!!api}
            onOpen={(t) => setEditing({ task: t })}
            onStatus={(t, status) => patch(t, { status })}
          />
        </>
      )}

      {editing && (
        <Editor
          task={editing.task}
          defaults={{ status: editing.status ?? 'todo', owner: filter ?? api?.me ?? '같이' }}
          readOnly={!api}
          onClose={() => setEditing(null)}
          onSave={async (p) => {
            await saveEditor(editing.task?.id ?? null, editing.task ? p : { ...p, sort: nextSort() })
            setEditing(null)
          }}
          onDelete={
            editing.task
              ? async () => {
                  await remove(editing.task!.id)
                  setEditing(null)
                }
              : undefined
          }
        />
      )}
    </div>
  )
}

// ---------------------------------------------------------------- 상태별 칸 (끌어서 옮기기)

function BoardView({
  tasks,
  today,
  editable,
  onOpen,
  onAdd,
  onMove,
}: {
  tasks: BoardTask[]
  today: string
  editable: boolean
  onOpen: (t: BoardTask) => void
  onAdd: (s: TaskStatus) => void
  onMove: (t: BoardTask, s: TaskStatus, sort: number) => void
}) {
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null) // 칸 id 또는 카드 id

  function drop(status: TaskStatus, beforeId: string | null) {
    const t = tasks.find((x) => x.id === dragId)
    setDragId(null)
    setOver(null)
    if (!t) return
    const col = tasks.filter((x) => x.status === status && x.id !== t.id)
    const i = beforeId ? col.findIndex((x) => x.id === beforeId) : col.length
    const before = col[i - 1]?.sort
    const after = col[i]?.sort
    const sort =
      before == null && after == null ? t.sort : before == null ? after! - 10 : after == null ? before + 10 : (before + after) / 2
    if (t.status === status && sort === t.sort) return
    onMove(t, status, sort)
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {STATUSES.map((s) => {
        const col = tasks.filter((t) => t.status === s.id)
        return (
          <section
            key={s.id}
            onDragOver={(e) => {
              if (!dragId) return
              e.preventDefault()
              setOver(s.id)
            }}
            onDrop={(e) => {
              e.preventDefault()
              drop(s.id, null)
            }}
            className={`flex min-h-[8rem] flex-col rounded-xl p-3 ${over === s.id ? 'bg-slate-200/70' : 'bg-slate-100'}`}
          >
            <h3 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold text-slate-600">
              {s.label}
              <span className="text-xs font-normal text-slate-400">{col.length}</span>
            </h3>
            <ul className="space-y-2">
              {col.map((t) => (
                <li
                  key={t.id}
                  draggable={editable}
                  onDragStart={(e) => {
                    setDragId(t.id)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragEnd={() => {
                    setDragId(null)
                    setOver(null)
                  }}
                  onDragOver={(e) => {
                    if (!dragId) return
                    e.preventDefault()
                    e.stopPropagation()
                    setOver(t.id)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    drop(s.id, t.id)
                  }}
                  className={`${over === t.id && dragId !== t.id ? 'border-t-2 border-slate-500 pt-1' : ''} ${dragId === t.id ? 'opacity-40' : ''}`}
                >
                  <Card task={t} today={today} onOpen={() => onOpen(t)} draggable={editable} />
                </li>
              ))}
            </ul>
            {editable && (
              <button onClick={() => onAdd(s.id)} className="mt-2 rounded-md px-2 py-1.5 text-left text-sm text-slate-400 hover:bg-white hover:text-slate-700">
                + 추가
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}

function Card({ task, today, onOpen, draggable }: { task: BoardTask; today: string; onOpen: () => void; draggable: boolean }) {
  const done = task.status === 'done'
  return (
    <button
      onClick={onOpen}
      className={`block w-full rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm hover:border-slate-400 ${draggable ? 'cursor-grab active:cursor-grabbing' : ''}`}
    >
      <p className={`text-sm ${done ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{task.title}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <OwnerChip owner={task.owner} />
        {task.due && <DueLabel due={task.due} today={today} done={done} />}
        {task.note && <span className="text-xs text-slate-400" title="메모 있음">📝</span>}
      </div>
    </button>
  )
}

// ---------------------------------------------------------------- 담당자별 목록

function OwnerView({
  tasks,
  today,
  editable,
  onOpen,
  onStatus,
}: {
  tasks: BoardTask[]
  today: string
  editable: boolean
  onOpen: (t: BoardTask) => void
  onStatus: (t: BoardTask, s: TaskStatus) => void
}) {
  const order: Record<TaskStatus, number> = { doing: 0, todo: 1, done: 2 }
  const groups = OWNERS.map((o) => ({
    owner: o,
    list: tasks
      .filter((t) => t.owner === o)
      .sort((a, b) => order[a.status] - order[b.status] || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.sort - b.sort),
  })).filter((g) => g.list.length > 0)

  if (groups.length === 0) return <p className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-400">업무가 없어요.</p>

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g.owner} className="rounded-xl border border-slate-200 bg-white">
          <h3 className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-700">
            <span className={`h-2.5 w-2.5 rounded-full ${OWNER_STYLE[g.owner].dot}`} />
            {g.owner}
            <span className="font-normal text-slate-400">
              {OWNER_ROLE[g.owner]} · {g.list.filter((t) => t.status !== 'done').length}개 남음
            </span>
          </h3>
          <ul className="divide-y divide-slate-100">
            {g.list.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                <select
                  value={t.status}
                  disabled={!editable}
                  onChange={(e) => onStatus(t, e.target.value as TaskStatus)}
                  className={`shrink-0 rounded-md border-0 py-1 pl-2 pr-6 text-xs font-medium ${
                    t.status === 'done' ? 'bg-emerald-50 text-emerald-700' : t.status === 'doing' ? 'bg-sky-50 text-sky-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {STATUSES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <button onClick={() => onOpen(t)} className={`min-w-0 flex-1 truncate text-left text-sm hover:underline ${t.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                  {t.title}
                  {t.note && <span className="ml-1.5 text-xs no-underline">📝</span>}
                </button>
                {t.due && <DueLabel due={t.due} today={today} done={t.status === 'done'} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- 작은 조각

export function OwnerChip({ owner }: { owner: TaskOwner }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs ring-1 ${OWNER_STYLE[owner].chip}`}>{owner}</span>
}

function DueLabel({ due, today, done }: { due: string; today: string; done: boolean }) {
  const n = daysLeft(due, today)
  const [, m, d] = due.split('-').map(Number)
  const text = `${m}/${d}`
  const tone = done ? 'text-slate-400' : n < 0 ? 'text-rose-600' : n <= 7 ? 'text-amber-600' : 'text-slate-500'
  const extra = done ? '' : n < 0 ? ` · ${-n}일 지남` : n === 0 ? ' · 오늘' : n <= 7 ? ` · D-${n}` : ''
  return <span className={`shrink-0 text-xs ${tone}`}>{text}{extra}</span>
}

// ---------------------------------------------------------------- 업무 열기·고치기

function Editor({
  task,
  defaults,
  readOnly,
  onClose,
  onSave,
  onDelete,
}: {
  task: BoardTask | null
  defaults: { status: TaskStatus; owner: TaskOwner }
  readOnly: boolean
  onClose: () => void
  onSave: (p: TaskInput) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [title, setTitle] = useState(task?.title ?? '')
  const [owner, setOwner] = useState<TaskOwner>(task?.owner ?? defaults.owner)
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaults.status)
  const [due, setDue] = useState(task?.due ?? '')
  const [note, setNote] = useState(task?.note ?? '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setErr(null)
    try {
      await fn()
    } catch (e) {
      setErr((e as Error).message)
      setBusy(false)
    }
  }

  const valid = title.trim().length > 0 && title.trim().length <= 200

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/30 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-500">{task ? (readOnly ? '업무' : '업무 고치기') : '새 업무'}</p>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="닫기">
            ✕
          </button>
        </div>

        <textarea
          autoFocus={!task}
          value={title}
          readOnly={readOnly}
          onChange={(e) => setTitle(e.target.value)}
          rows={2}
          maxLength={200}
          placeholder="무엇을 할까요"
          className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-base text-slate-900 focus:border-slate-400 focus:outline-none"
        />

        <p className="mb-1.5 mt-4 text-xs font-medium text-slate-500">담당</p>
        <div className="flex flex-wrap gap-2">
          {OWNERS.map((o) => (
            <button
              key={o}
              disabled={readOnly}
              onClick={() => setOwner(o)}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm ring-1 ${owner === o ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200 hover:ring-slate-400'}`}
            >
              <span className={`h-2 w-2 rounded-full ${OWNER_STYLE[o].dot}`} />
              {o}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-500">상태</p>
            <select
              value={status}
              disabled={readOnly}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
            >
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-slate-500">마감일</p>
            <input
              type="date"
              value={due}
              readOnly={readOnly}
              onChange={(e) => setDue(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
            />
          </div>
        </div>

        <p className="mb-1.5 mt-4 text-xs font-medium text-slate-500">메모</p>
        <textarea
          value={note}
          readOnly={readOnly}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          maxLength={2000}
          placeholder={readOnly ? '' : '자세한 내용, 링크, 진행 상황'}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-slate-400 focus:outline-none"
        />

        {task && (
          <p className="mt-2 text-xs text-slate-400">
            마지막 수정{task.updated_by ? `: ${task.updated_by}` : ''} ·{' '}
            {new Date(task.updated_at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </p>
        )}

        {err && <p className="mt-3 text-sm text-rose-600">{err}</p>}

        {!readOnly && (
          <div className="mt-5 flex items-center gap-2">
            {onDelete && (
              <button
                disabled={busy}
                onClick={() => {
                  if (!confirm('이 업무를 지울까요?')) return
                  run(onDelete)
                }}
                className="rounded-lg px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"
              >
                지우기
              </button>
            )}
            <button onClick={onClose} className="ml-auto rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100">
              취소
            </button>
            <button
              disabled={busy || !valid}
              onClick={() => run(() => onSave({ title: title.trim(), owner, status, due: due || null, note: note.trim() || null }))}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700 disabled:opacity-40"
            >
              {busy ? '저장 중…' : '저장'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
