import { useEffect, useMemo, useState } from 'react'
import {
  addProduct,
  addSourceTag,
  clearSource,
  deleteProduct,
  deleteSourceTag,
  fetchProducts,
  fetchSourceTags,
  margin,
  updateProduct,
  won,
  type Product,
  type ProductInput,
  type SourceTag,
} from '../../lib/jejuProducts'

// 판매 예정 물품: 분류별로 묶어 보여 주고, 추가·수정·삭제한다.
const EMPTY: ProductInput = { name: '', category: null, source: null, price: null, cost: null, image: null, note: null }

export default function JejuProducts() {
  const [items, setItems] = useState<Product[] | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | 'new' | null>(null)
  const [tags, setTags] = useState<SourceTag[]>([])
  const [filter, setFilter] = useState<string | null>(null)

  useEffect(() => {
    fetchProducts().then(setItems, (e: Error) => setError(e.message))
    fetchSourceTags().then(setTags, (e: Error) => setError(e.message))
  }, [])

  // 저장된 태그 + 물품에 이미 적힌 곳(태그 표가 생기기 전에 넣은 것 포함)
  const tagNames = useMemo(() => {
    const names = new Set(tags.map((t) => t.name))
    for (const p of items ?? []) if (p.source?.trim()) names.add(p.source.trim())
    return [...names].sort((a, b) => a.localeCompare(b, 'ko'))
  }, [tags, items])

  async function newTag(name: string): Promise<void> {
    const n = name.trim()
    if (!n || tags.some((t) => t.name === n)) return
    const t = await addSourceTag(n)
    setTags((ts) => [...ts, t])
  }

  // 어떤 태그든 지울 수 있다. 쓰고 있는 태그면 몇 개 물품에서 빠지는지 묻고, 그 물품들의 '어디서'를 비운다.
  async function removeTag(name: string): Promise<boolean> {
    const usedBy = (items ?? []).filter((p) => p.source?.trim() === name).length
    const ask = usedBy > 0 ? `'${name}' 태그를 지울까요?\n이 태그를 쓰는 물품 ${usedBy}개에서 '어디서 가져오나요'가 비워져요.` : `'${name}' 태그를 지울까요?`
    if (!confirm(ask)) return false
    try {
      if (usedBy > 0) await clearSource(name)
      const t = tags.find((x) => x.name === name)
      if (t) await deleteSourceTag(t.id)
      setItems((xs) => xs?.map((p) => (p.source?.trim() === name ? { ...p, source: null } : p)))
      setTags((ts) => ts.filter((x) => x.name !== name))
      if (filter === name) setFilter(null)
      return true
    } catch (e) {
      alert(`지우지 못했어요: ${(e as Error).message}`)
      return false
    }
  }

  const groups = useMemo(() => {
    const m = new Map<string, Product[]>()
    for (const p of (items ?? []).filter((x) => !filter || x.source?.trim() === filter)) {
      const k = p.category?.trim() || '분류 없음'
      m.set(k, [...(m.get(k) ?? []), p])
    }
    return [...m.entries()].sort(([a], [b]) => (a === '분류 없음' ? 1 : b === '분류 없음' ? -1 : a.localeCompare(b, 'ko')))
  }, [items, filter])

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

      {tagNames.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Chip active={!filter} onClick={() => setFilter(null)}>
            전체
          </Chip>
          {tagNames.map((n) => (
            <span key={n} className="inline-flex items-center">
              <Chip active={filter === n} onClick={() => setFilter(filter === n ? null : n)}>
                {n}
              </Chip>
              <DelTag name={n} onClick={() => removeTag(n)} />
            </span>
          ))}
        </div>
      )}

      {editing === 'new' && <ProductForm initial={EMPTY} tags={tagNames} onNewTag={newTag} onRemoveTag={removeTag} onSave={(v) => save('new', v)} onCancel={() => setEditing(null)} />}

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
                    <ProductForm initial={p} tags={tagNames} onNewTag={newTag} onRemoveTag={removeTag} onSave={(v) => save(p.id, v)} onCancel={() => setEditing(null)} />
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
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          {p.source && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs text-sky-700">{p.source}</span>}
          {p.cost != null && <span>매입가 {won(p.cost)}</span>}
        </div>
        {p.note && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{p.note}</p>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-slate-400">
        <button onClick={onEdit} className="hover:text-slate-800">고치기</button>
        <button onClick={onRemove} className="hover:text-rose-600">지우기</button>
      </div>
    </li>
  )
}

function ProductForm({
  initial,
  tags,
  onNewTag,
  onRemoveTag,
  onSave,
  onCancel,
}: {
  initial: ProductInput
  tags: string[]
  onNewTag: (name: string) => Promise<void>
  onRemoveTag: (name: string) => Promise<boolean>
  onSave: (v: ProductInput) => Promise<void>
  onCancel: () => void
}) {
  const [newTag, setNewTag] = useState('')
  const [tagBusy, setTagBusy] = useState(false)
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

  async function addTag() {
    const n = newTag.trim()
    if (!n) return
    setTagBusy(true)
    try {
      await onNewTag(n)
      setV((cur) => ({ ...cur, source: n }))
      setNewTag('')
    } catch (e) {
      setErr(`태그를 저장하지 못했어요: ${(e as Error).message}`)
    } finally {
      setTagBusy(false)
    }
  }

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
        <div className="text-xs text-slate-500 sm:col-span-2">
          어디서 가져오나요
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {tags.map((n) => (
              <span key={n} className="inline-flex items-center">
                <Chip active={v.source === n} onClick={() => setV({ ...v, source: v.source === n ? '' : n })}>
                  {n}
                </Chip>
                <DelTag
                  name={n}
                  onClick={async () => {
                    if (await onRemoveTag(n)) setV((cur) => (cur.source === n ? { ...cur, source: '' } : cur))
                  }}
                />
              </span>
            ))}
            <span className="inline-flex items-center gap-1">
              <input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addTag()
                  }
                }}
                placeholder="+ 새 태그"
                className="w-28 rounded-full border border-dashed border-slate-300 px-3 py-1 text-xs focus:border-slate-500 focus:outline-none"
              />
              {newTag.trim() && (
                <button type="button" onClick={addTag} disabled={tagBusy} className="rounded-full bg-slate-900 px-2.5 py-1 text-xs text-white disabled:opacity-50">
                  추가
                </button>
              )}
            </span>
          </div>
        </div>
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

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs ${
        active ? 'border-sky-600 bg-sky-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-500'
      }`}
    >
      {children}
    </button>
  )
}

function DelTag({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} title={`'${name}' 태그 지우기`} aria-label={`${name} 태그 지우기`} className="px-1 text-xs text-slate-300 hover:text-rose-600">
      ✕
    </button>
  )
}
