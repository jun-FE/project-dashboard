import { useEffect, useState } from 'react'
import JejuBoard from './JejuBoard'
import {
  boardLinkUrl,
  fetchBoardLink,
  fetchDeletedTasks,
  OWNERS,
  ownerBoardApi,
  restoreTask,
  rotateBoardLink,
  updateBoardLink,
  type BoardLink,
  type DeletedTask,
  type TaskOwner,
} from '../../lib/jejuBoard'

// /jeju "업무" 탭 (나만). 보드 + 같이 고칠 사람에게 보낼 편집 링크 + 지운 업무 되살리기.
export default function JejuBoardOwner() {
  const [key, setKey] = useState(0) // 되살린 뒤 보드를 다시 불러오려고
  return (
    <>
      <EditLinkPanel />
      <JejuBoard key={key} api={ownerBoardApi} />
      <Trash onRestored={() => setKey((k) => k + 1)} />
    </>
  )
}

function EditLinkPanel() {
  const [link, setLink] = useState<BoardLink | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    fetchBoardLink().then(setLink, (e: Error) => setError(e.message))
  }, [])

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (link === undefined && !error) return null
  if (link === null) return <p className="mb-4 text-sm text-slate-500">편집 링크 설정이 아직 없어요. supabase/23_jeju_board.sql 이 적용됐는지 확인하세요.</p>

  const url = link ? boardLinkUrl(link.token) : ''

  return (
    <section className="mb-5 rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <p className="font-medium text-slate-800">✏️ 같이 고치는 링크</p>
        {link && (
          <span className={`rounded-full px-2 py-0.5 text-xs ${link.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
            {link.enabled ? `${link.holder}님용 켜짐` : '꺼짐'}
          </span>
        )}
        <button onClick={() => setOpen(!open)} className="ml-auto text-xs text-slate-500 underline hover:text-slate-800">
          {open ? '접기' : '설정'}
        </button>
      </div>
      {error && <p className="mt-2 text-rose-600">{error}</p>}

      {open && link && (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-slate-500">
            이 링크를 받은 사람은 로그인 없이 업무 보드를 추가·수정·삭제할 수 있어요. 계획·판매 예정 물품·인테리어는 보기만 되고, 대시보드의 다른 페이지는 열리지 않아요. 링크가 있는 누구나 고칠 수 있으니 재희님에게만 보내 주세요.
          </p>

          <label className="flex items-center justify-between gap-3">
            <span className="text-slate-800">링크로 고치기 허용</span>
            <input
              type="checkbox"
              checked={link.enabled}
              disabled={busy}
              onChange={(e) => run(async () => setLink(await updateBoardLink({ enabled: e.target.checked })))}
              className="h-4 w-4 accent-emerald-600"
            />
          </label>

          <label className="flex items-center justify-between gap-3">
            <span className="text-slate-700">이 링크로 고친 사람 이름</span>
            <select
              value={link.holder}
              disabled={busy}
              onChange={(e) => run(async () => setLink(await updateBoardLink({ holder: e.target.value as TaskOwner })))}
              className="rounded-md border border-slate-200 px-2 py-1 text-sm"
            >
              {OWNERS.filter((o) => o !== '영준').map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </label>

          {link.enabled ? (
            <div className="space-y-2">
              <input readOnly value={url} onFocus={(e) => e.target.select()} className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-700" />
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url)
                      setCopied(true)
                      setTimeout(() => setCopied(false), 1500)
                    } catch {
                      setError('복사하지 못했어요. 위 주소를 길게 눌러 복사해 주세요.')
                    }
                  }}
                  className="flex-1 rounded-md bg-slate-900 py-1.5 text-xs text-white hover:bg-slate-700"
                >
                  {copied ? '복사했어요' : '링크 복사'}
                </button>
                <a href={url} target="_blank" rel="noreferrer" className="rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-slate-400">
                  열어 보기
                </a>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">꺼져 있어서 지금은 링크가 열리지 않아요.</p>
          )}

          <button
            disabled={busy}
            onClick={() => {
              if (!confirm('새 링크로 바꿀까요? 지금까지 보낸 편집 링크는 바로 안 열려요.')) return
              run(async () => {
                const token = await rotateBoardLink()
                setLink((l) => l && { ...l, token })
              })
            }}
            className="text-xs text-slate-400 underline hover:text-slate-700"
          >
            새 링크로 바꾸기 (예전 링크 막기)
          </button>
        </div>
      )}
    </section>
  )
}

function Trash({ onRestored }: { onRestored: () => void }) {
  const [items, setItems] = useState<DeletedTask[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = () => fetchDeletedTasks().then(setItems, (e: Error) => setError(e.message))

  return (
    <details
      className="mt-6 rounded-xl border border-slate-200 bg-white p-4 text-sm"
      onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && load()}
    >
      <summary className="cursor-pointer text-slate-500">지운 업무 되살리기</summary>
      {error && <p className="mt-2 text-rose-600">{error}</p>}
      {items && items.length === 0 && <p className="mt-2 text-slate-400">지운 업무가 없어요.</p>}
      {items && items.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100">
          {items.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-slate-700">{t.title}</span>
              <span className="shrink-0 text-xs text-slate-400">
                {t.updated_by ?? ''} · {new Date(t.deleted_at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' })}
              </span>
              <button
                onClick={async () => {
                  try {
                    await restoreTask(t.id)
                    setItems((cur) => cur?.filter((x) => x.id !== t.id) ?? null)
                    onRestored()
                  } catch (e) {
                    setError((e as Error).message)
                  }
                }}
                className="shrink-0 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:border-slate-400"
              >
                되살리기
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  )
}
