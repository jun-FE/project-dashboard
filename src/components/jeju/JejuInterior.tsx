import { useEffect, useState } from 'react'
import {
  addInteriorPin,
  deleteInteriorPin,
  fetchInteriorPins,
  lookupPin,
  pickLinks,
  PinLinkError,
  updateInteriorPin,
  type InteriorPin,
} from '../../lib/jejuInterior'

// 인테리어 참고: 핀터레스트 핀 링크를 붙여 넣으면 썸네일로 모아 보여 준다.
export default function JejuInterior() {
  const [pins, setPins] = useState<InteriorPin[] | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    fetchInteriorPins().then(setPins, (e: Error) => setError(e.message))
  }, [])

  async function add() {
    const links = pickLinks(text)
    if (links.length === 0) {
      setMsg('핀 링크를 붙여 넣어 주세요.')
      return
    }
    setBusy(true)
    setMsg(null)
    const have = new Set((pins ?? []).map((p) => p.url))
    const problems: string[] = []
    let added = 0
    for (const link of links) {
      try {
        const info = await lookupPin(link)
        if (have.has(info.url)) {
          problems.push('이미 있는 핀은 건너뛰었어요.')
          continue
        }
        const row = await addInteriorPin({ ...info, note: null })
        have.add(row.url)
        setPins((ps) => [row, ...(ps ?? [])])
        added++
        if (!row.thumb) problems.push('썸네일을 못 가져온 핀은 링크만 저장했어요.')
      } catch (e) {
        problems.push(e instanceof PinLinkError ? `${e.message}: ${link}` : `저장하지 못했어요: ${(e as Error).message}`)
      }
    }
    setBusy(false)
    if (added > 0) setText('')
    setMsg([added > 0 ? `${added}개 추가했어요.` : null, ...new Set(problems)].filter(Boolean).join(' '))
  }

  async function remove(pin: InteriorPin) {
    if (!confirm('이 핀을 목록에서 뺄까요?')) return
    const prev = pins
    setPins((ps) => ps?.filter((p) => p.id !== pin.id))
    try {
      await deleteInteriorPin(pin.id)
    } catch (e) {
      setPins(prev)
      alert(`지우지 못했어요: ${(e as Error).message}`)
    }
  }

  async function saveNote(pin: InteriorPin, note: string) {
    const next = note.trim() || null
    if (next === pin.note) return
    setPins((ps) => ps?.map((p) => (p.id === pin.id ? { ...p, note: next } : p)))
    try {
      await updateInteriorPin(pin.id, { note: next })
    } catch (e) {
      alert(`메모를 저장하지 못했어요: ${(e as Error).message}`)
    }
  }

  async function retryThumb(pin: InteriorPin) {
    try {
      const info = await lookupPin(pin.url)
      if (!info.thumb) {
        alert('이번에도 썸네일을 못 가져왔어요.')
        return
      }
      setPins((ps) => ps?.map((p) => (p.id === pin.id ? { ...p, thumb: info.thumb, title: info.title ?? p.title } : p)))
      await updateInteriorPin(pin.id, { thumb: info.thumb, title: info.title ?? pin.title })
    } catch (e) {
      alert((e as Error).message)
    }
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        불러오지 못했어요: {error}
        <span className="mt-1 block text-rose-500">supabase/18_jeju_interior.sql 을 Supabase SQL 편집기에서 한 번 실행하면 돼요.</span>
      </div>
    )
  }

  return (
    <div>
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 text-sm font-semibold text-slate-500">핀 추가</h2>
        <p className="mb-3 text-xs text-slate-400">핀터레스트에서 핀을 열고 공유 → 링크 복사 후 붙여 넣으세요. 여러 개를 한꺼번에 붙여도 돼요.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                if (!busy) add()
              }
            }}
            rows={1}
            placeholder="https://pin.it/... 또는 https://www.pinterest.com/pin/..."
            className="min-h-10 flex-1 resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
          <button
            onClick={add}
            disabled={busy}
            className="h-10 shrink-0 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {busy ? '가져오는 중…' : '추가'}
          </button>
        </div>
        {msg && <p className="mt-2 text-sm text-slate-600">{msg}</p>}
      </section>

      <div className="mt-6">
        {pins === undefined ? (
          <p className="text-slate-400">불러오는 중…</p>
        ) : pins.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-400">
            아직 모은 핀이 없어요. 마음에 드는 매장 사진 핀을 붙여 넣어 보세요.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-500">{pins.length}개</p>
            <div className="columns-2 gap-4 md:columns-3 lg:columns-4">
              {pins.map((p) => (
                <PinCard key={p.id} pin={p} onRemove={() => remove(p)} onNote={(n) => saveNote(p, n)} onRetry={() => retryThumb(p)} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function PinCard({
  pin,
  onRemove,
  onNote,
  onRetry,
}: {
  pin: InteriorPin
  onRemove: () => void
  onNote: (note: string) => void
  onRetry: () => void
}) {
  const [broken, setBroken] = useState(false)
  const showImg = pin.thumb && !broken
  return (
    <figure className="group relative mb-4 break-inside-avoid overflow-hidden rounded-xl border border-slate-200 bg-white">
      <a href={pin.url} target="_blank" rel="noreferrer" className="block">
        {showImg ? (
          <img src={pin.thumb!} alt={pin.title ?? '인테리어 참고'} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="block w-full" />
        ) : (
          <div className="flex aspect-[3/4] items-center justify-center bg-slate-100 px-3 text-center text-xs text-slate-400">
            썸네일 없음
            <br />
            핀터레스트에서 보기 ↗
          </div>
        )}
      </a>
      <button
        onClick={onRemove}
        title="빼기"
        className="absolute right-2 top-2 hidden h-7 w-7 items-center justify-center rounded-full bg-white/90 text-sm text-slate-600 shadow hover:text-rose-600 group-hover:flex"
      >
        ✕
      </button>
      <figcaption className="space-y-1 p-2.5">
        {pin.title && <p className="line-clamp-2 text-xs text-slate-500">{pin.title}</p>}
        <input
          defaultValue={pin.note ?? ''}
          onBlur={(e) => onNote(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          placeholder="메모 (예: 선반 높이 참고)"
          className="w-full rounded border border-transparent px-1 py-0.5 text-sm text-slate-800 placeholder:text-slate-300 hover:border-slate-200 focus:border-slate-400 focus:outline-none"
        />
        <div className="flex gap-3 px-1 text-xs text-slate-400 sm:hidden">
          <button onClick={onRemove} className="hover:text-rose-600">빼기</button>
        </div>
        {!showImg && (
          <button onClick={onRetry} className="px-1 text-xs text-slate-400 underline hover:text-slate-700">
            썸네일 다시 가져오기
          </button>
        )}
      </figcaption>
    </figure>
  )
}
