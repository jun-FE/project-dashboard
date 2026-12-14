import { useEffect, useMemo, useState } from 'react'
import { addProduct, deleteProduct, fetchProducts, margin, updateProduct, won, type Product, type ProductInput } from '../../lib/jejuProducts'

// 판매 예정 물품: 분류별로 묶어 보여 주고, 추가·수정·삭제한다.
const EMPTY: ProductInput = { name: '', category: null, source: null, price: null, cost: null, image: null, note: null }

export default function JejuProducts() {
  const [items, setItems] = useState<Product[] | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | 'new' | null>(null)

  useEffect(() => {
    fetchProducts().then(setItems, (e: Error) => setError(e.message))
  }, [])

  const groups = useMemo(() => {
    const m = new Map<string, Product[]>()
    for (const p of items ?? []) {
      const k = p.category?.trim() || '분류 없음'
      m.set(k, [...(m.get(k) ?? []), p])
    }
    return [...m.entries()].sort(([a], [b]) => (a === '분류 없음' ? 1 : b === '분류 없음' ? -1 : a.localeCompare(b, 'ko')))
  }, [items])

  const categories = useMemo(() => [...new Set((items ?? []).map((p) => p.category?.trim()).filter((c): c is string => !!c))], [items])

  async function save(id: string | 'new', input: ProductInput) {
    if (id === 'new') {
      const row = await addProduct(input)
      setItems((xs) => [...(xs ?? []), row])
    } else {
      const row = await updateProduct(id, input)
      setItems((xs) => xs?.map((x) => (x.id === id ? row : x)))
    }
    setEditing(null)
  }

  async function remove(p: Product) {
    if (!confirm(`'${p.name}'을(를) 목록에서 지울까요?`)) return
    try {
      await deleteProduct(p.id)
      setItems((xs) => xs?.filter((x) => x.id !== p.id))
    } catch (e) {
      alert(`지우지 못했어요: ${(e as Error).message}`)
    }
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        불러오지 못했어요: {error}
        <span className="mt-1 block text-rose-500">supabase/19_jeju_products.sql 을 Supabase SQL 편집기에서 한 번 실행하면 돼요.</span>
      </div>
    )
  }
  if (items === undefined) return <p className="text-slate-400">불러오는 중…</p>

  return (
    <div>
      <datalist id="jeju-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">{items.length > 0 ? `${items.length}개 · 분류 ${groups.length}개` : ''}</p>
        {editing !== 'new' && (
          <button onClick={() => setEditing('new')} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
            + 물품 추가
          </button>
        )}
      </div>

      {editing === 'new' && <ProductForm initial={EMPTY} onSave={(v) => save('new', v)} onCancel={() => setEditing(null)} />}

      {items.length === 0 && editing !== 'new' && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-400">
          아직 넣은 물품이 없어요. 팔 물건을 하나씩 추가해 보세요.
        </p>
      )}

      <div className="space-y-6">
        {groups.map(([cat, list]) => (
          <section key={cat} className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-500">
              {cat} <span className="font-normal text-slate-400">{list.length}</span>
            </h2>
            <ul className="divide-y divide-slate-100">
              {list.map((p) =>
                editing === p.id ? (
                  <li key={p.id} className="py-3">
                    <ProductForm initial={p} onSave={(v) => save(p.id, v)} onCancel={() => setEditing(null)} />
                  </li>
                ) : (
                  <ProductRow key={p.id} p={p} onEdit={() => setEditing(p.id)} onRemove={() => remove(p)} />
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

function ProductRow({ p, onEdit, onRemove }: { p: Product; onEdit: () => void; onRemove: () => void }) {
  const [broken, setBroken] = useState(false)
  const m = margin(p)
  return (
    <li className="flex gap-3 py-3">
      {p.image && !broken ? (
        <a href={p.image} target="_blank" rel="noreferrer" className="shrink-0">
          <img src={p.image} alt={p.name} loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-16 w-16 rounded-lg object-cover" />
        </a>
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
        <p className="mt-0.5 text-sm text-slate-500">
          {[p.source && `어디서: ${p.source}`, p.cost != null && `매입가 ${won(p.cost)}`].filter(Boolean).join(' · ')}
        </p>
        {p.note && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{p.note}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-slate-400">
        <button onClick={onEdit} className="hover:text-slate-800">고치기</button>
        <button onClick={onRemove} className="hover:text-rose-600">지우기</button>
      </div>
    </li>
  )
}

function ProductForm({ initial, onSave, onCancel }: { initial: ProductInput; onSave: (v: ProductInput) => Promise<void>; onCancel: () => void }) {
  const [v, setV] = useState({
    name: initial.name,
    category: initial.category ?? '',
    source: initial.source ?? '',
    price: initial.price?.toString() ?? '',
    cost: initial.cost?.toString() ?? '',
    image: initial.image ?? '',
    note: initial.note ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value })
  const num = (s: string) => {
    const n = Number(s.replace(/[^\d]/g, ''))
    return s.trim() === '' || Number.isNaN(n) ? null : n
  }
  const text = (s: string) => s.trim() || null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!v.name.trim()) {
      setErr('이름을 적어 주세요.')
      return
    }
    const image = text(v.image)
    if (image && !/^https?:\/\//.test(image)) {
      setErr('사진은 https:// 로 시작하는 링크로 넣어 주세요.')
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await onSave({
        name: v.name.trim(),
        category: text(v.category),
        source: text(v.source),
        price: num(v.price),
        cost: num(v.cost),
        image,
        note: text(v.note),
      })
    } catch (e) {
      setErr(`저장하지 못했어요: ${(e as Error).message}`)
      setBusy(false)
    }
  }

  const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none'
  return (
    <form onSubmit={submit} className="mb-6 rounded-xl border border-slate-300 bg-white p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-slate-500">
          이름 *
          <input value={v.name} onChange={set('name')} placeholder="예: 한라봉 잼" className={input} autoFocus />
        </label>
        <label className="text-xs text-slate-500">
          분류
          <input value={v.category} onChange={set('category')} list="jeju-categories" placeholder="예: 잼·청, 과자, 수산물" className={input} />
        </label>
        <label className="text-xs text-slate-500">
          어디서 가져오나요
          <input value={v.source} onChange={set('source')} placeholder="예: 애월 ○○농원" className={input} />
        </label>
        <label className="text-xs text-slate-500">
          사진 링크
          <input value={v.image} onChange={set('image')} placeholder="https://..." className={input} />
        </label>
        <label className="text-xs text-slate-500">
          예상 판매가 (원)
          <input value={v.price} onChange={set('price')} inputMode="numeric" placeholder="12000" className={input} />
        </label>
        <label className="text-xs text-slate-500">
          매입가 (원)
          <input value={v.cost} onChange={set('cost')} inputMode="numeric" placeholder="8000" className={input} />
        </label>
        <label className="text-xs text-slate-500 sm:col-span-2">
          메모
          <textarea value={v.note} onChange={set('note')} rows={2} placeholder="유통기한, 최소 주문량, 엄마 의견 등" className={input} />
        </label>
      </div>
      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:text-slate-800">
          취소
        </button>
        <button type="submit" disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
          {busy ? '저장 중…' : '저장'}
        </button>
      </div>
    </form>
  )
}
