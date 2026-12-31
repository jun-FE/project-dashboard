import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PlanBody, Shell } from './JejuPlan'
import JejuBoard from '../components/jeju/JejuBoard'
import { fetchJejuShareView, JejuShareClosed, type JejuShareView } from '../lib/jejuShare'
import type { InteriorPin } from '../lib/jejuInterior'
import { margin, won, type Product } from '../lib/jejuProducts'

// 공유 링크로 들어오는 제주 매장 화면 (/j/:token). 로그인 없이, 보기만 된다.
// 데이터는 jeju_share_view(토큰) 하나로만 받는다. 다른 표는 이 화면에서 닿지 않는다.
export default function JejuShare({ token }: { token: string }) {
  const [view, setView] = useState<JejuShareView | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [params] = useSearchParams()
  const tab = params.get('tab')

  useEffect(() => {
    document.title = '제주 매장 계획'
    fetchJejuShareView(token).then(setView, (e: Error) =>
      setError(e instanceof JejuShareClosed ? e.message : `불러오지 못했어요: ${e.message}`),
    )
  }, [token])

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 px-6 py-16 text-center text-sm text-slate-500">
        <p>🔒 {error}</p>
      </div>
    )
  }
  if (view === undefined) return <p className="min-h-screen bg-slate-50 px-6 py-16 text-center text-slate-400">불러오는 중…</p>

  const title = view.plan?.data.title
  return (
    <Shell title={title} owner={false}>
      {tab === 'board' ? (
        <JejuBoard initial={view.tasks ?? []} />
      ) : tab === 'products' ? (
        <Products items={view.products} />
      ) : tab === 'interior' ? (
        <Interior pins={view.interior} />
      ) : view.plan ? (
        <PlanBody row={view.plan} />
      ) : (
        <p className="text-slate-400">아직 계획 내용이 없어요.</p>
      )}
    </Shell>
  )
}

export function Products({ items }: { items: Product[] }) {
  const groups = useMemo(() => {
    const m = new Map<string, Product[]>()
    for (const p of items) {
      const k = p.category?.trim() || '분류 없음'
      m.set(k, [...(m.get(k) ?? []), p])
    }
    return [...m.entries()]
  }, [items])

  if (items.length === 0) {
    return <p className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-400">아직 정리된 물품이 없어요.</p>
  }
  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-500">
        {items.length}개 · 분류 {groups.length}개
      </p>
      {groups.map(([cat, list]) => (
        <section key={cat} className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-500">
            {cat} <span className="font-normal text-slate-400">{list.length}</span>
          </h2>
          <ul className="divide-y divide-slate-100">
            {list.map((p) => (
              <ProductRow key={p.id} p={p} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ProductRow({ p }: { p: Product }) {
  const [broken, setBroken] = useState(false)
  const m = margin(p)
  return (
    <li className="flex gap-3 py-3">
      {p.image && !broken ? (
        <img src={p.image} alt={p.name} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-16 w-16 shrink-0 rounded-lg object-cover" />
      ) : (
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xl">📦</div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-medium text-slate-900">{p.name}</p>
          {p.price != null && <p className="text-sm text-slate-800">{won(p.price)}</p>}
          {m && (
            <p className={`text-xs ${m.amount < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
              마진 {won(m.amount)} ({m.rate}%)
            </p>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          {p.source && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs text-sky-700">{p.source}</span>}
          {p.cost != null && <span>매입가 {won(p.cost)}</span>}
        </div>
        {p.note && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{p.note}</p>}
      </div>
    </li>
  )
}

export function Interior({ pins }: { pins: InteriorPin[] }) {
  if (pins.length === 0) {
    return <p className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-400">아직 모은 인테리어 참고 사진이 없어요.</p>
  }
  return (
    <>
      <p className="mb-3 text-sm text-slate-500">{pins.length}개</p>
      <div className="columns-2 gap-4 md:columns-3 lg:columns-4">
        {pins.map((p) => (
          <Pin key={p.id} pin={p} />
        ))}
      </div>
    </>
  )
}

function Pin({ pin }: { pin: InteriorPin }) {
  const [broken, setBroken] = useState(false)
  return (
    <figure className="mb-4 break-inside-avoid overflow-hidden rounded-xl border border-slate-200 bg-white">
      <a href={pin.url} target="_blank" rel="noreferrer noopener" className="block">
        {pin.thumb && !broken ? (
          <img src={pin.thumb} alt={pin.title ?? '인테리어 참고'} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="block w-full" />
        ) : (
          <div className="flex aspect-[3/4] items-center justify-center bg-slate-100 px-3 text-center text-xs text-slate-400">
            핀터레스트에서 보기 ↗
          </div>
        )}
      </a>
      {(pin.title || pin.note) && (
        <figcaption className="space-y-1 p-2.5">
          {pin.title && <p className="line-clamp-2 text-xs text-slate-500">{pin.title}</p>}
          {pin.note && <p className="text-sm text-slate-800">{pin.note}</p>}
        </figcaption>
      )}
    </figure>
  )
}
