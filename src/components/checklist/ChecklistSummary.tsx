import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { dayTitle, fetchChecklist, kstDate, splitChecklist, updateChecklistItem, type ChecklistItem } from '../../lib/checklist'

// 대시보드 안 "오늘 체크리스트" 요약: 남은 할 일. 추가·순서는 /checklist 에서.
export default function ChecklistSummary() {
  const [items, setItems] = useState<ChecklistItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchChecklist().then(setItems, (e: Error) => setError(e.message))
  }, [])

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        체크리스트: 불러오지 못했어요 ({error}). supabase/16_checklist.sql 이 적용됐는지 확인하세요.
      </div>
    )
  }
  if (!items) return <p className="text-sm text-slate-400">체크리스트 불러오는 중…</p>

  const today = kstDate(new Date())
  const { open, doneToday } = splitChecklist(items, today)
  // 홈에서 체크한 건 바로 빼지 않고 줄만 긋는다 (실수로 눌렀을 때 되돌리기 쉽게)
  const shown = items.filter((i) => open.includes(i) || (doneToday.includes(i) && i.done)).sort((a, b) => a.position - b.position)
  const visible = shown.filter((i) => !i.done).concat(shown.filter((i) => i.done)).slice(0, 6)

  async function toggle(item: ChecklistItem) {
    const p = item.done ? { done: false, done_at: null } : { done: true, done_at: new Date().toISOString() }
    const set = (q: Partial<ChecklistItem>) => setItems((cur) => cur && cur.map((i) => (i.id === item.id ? { ...i, ...q } : i)))
    set(p)
    try {
      await updateChecklistItem(item.id, p)
    } catch (e) {
      set({ done: item.done, done_at: item.done_at })
      alert(`저장하지 못했어요: ${(e as Error).message}`)
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
        <h3 className="text-sm font-semibold text-slate-700">✅ {dayTitle(today)} 체크리스트</h3>
        <Link to="/checklist" className="text-xs text-slate-400 hover:text-slate-600">
          {open.length ? `남은 ${open.length}개 · 전체 보기 →` : '열기 →'}
        </Link>
      </div>
      {visible.length === 0 ? (
        <p className="px-1 py-3 text-sm text-slate-400">남은 할 일이 없어요.</p>
      ) : (
        <ul className="space-y-0.5">
          {visible.map((i) => (
            <li key={i.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-md px-1 py-1.5 hover:bg-slate-50">
                <input type="checkbox" checked={i.done} onChange={() => toggle(i)} className="h-4 w-4 shrink-0 accent-slate-900" />
                <span className={`min-w-0 flex-1 truncate text-sm ${i.done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{i.text}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {open.length > 6 && <p className="mt-1 px-1 text-xs text-slate-400">외 {open.length - visible.filter((i) => !i.done).length}개</p>}
    </div>
  )
}
