import { supabase } from './supabase'

// 제주 매장 판매 예정 물품 (테이블: supabase/19_jeju_products.sql)

export interface Product {
  id: string
  name: string
  category: string | null
  source: string | null
  price: number | null
  cost: number | null
  image: string | null
  note: string | null
  created_at: string
}

export type ProductInput = Omit<Product, 'id' | 'created_at'>

export async function fetchProducts(): Promise<Product[]> {
  const { data, error } = await supabase.from('jeju_products').select('*').order('category').order('created_at')
  if (error) throw error
  return data as Product[]
}

export async function addProduct(p: ProductInput): Promise<Product> {
  const { data, error } = await supabase.from('jeju_products').insert(p).select().single()
  if (error) throw error
  return data as Product
}

export async function updateProduct(id: string, p: ProductInput): Promise<Product> {
  const { data, error } = await supabase.from('jeju_products').update(p).eq('id', id).select().single()
  if (error) throw error
  return data as Product
}

export async function deleteProduct(id: string) {
  const { error } = await supabase.from('jeju_products').delete().eq('id', id)
  if (error) throw error
}

export const won = (n: number | null) => (n == null ? '' : `${n.toLocaleString('ko-KR')}원`)

// 판매가와 매입가가 다 있을 때 마진(원, %)
export function margin(p: Pick<Product, 'price' | 'cost'>): { amount: number; rate: number } | null {
  if (p.price == null || p.cost == null || p.price <= 0) return null
  const amount = p.price - p.cost
  return { amount, rate: Math.round((amount / p.price) * 100) }
}

// ---------------------------------------------------------------- 어디서 가져오나요 태그

export interface SourceTag {
  id: string
  name: string
}

export async function fetchSourceTags(): Promise<SourceTag[]> {
  const { data, error } = await supabase.from('jeju_product_sources').select('id, name').order('name')
  if (error) throw error
  return data as SourceTag[]
}

export async function addSourceTag(name: string): Promise<SourceTag> {
  const { data, error } = await supabase.from('jeju_product_sources').insert({ name }).select('id, name').single()
  if (error) throw error
  return data as SourceTag
}

export async function deleteSourceTag(id: string) {
  const { error } = await supabase.from('jeju_product_sources').delete().eq('id', id)
  if (error) throw error
}

// 태그를 지울 때 그 태그를 쓰던 물품의 '어디서'를 비운다.
export async function clearSource(name: string) {
  const { error } = await supabase.from('jeju_products').update({ source: null }).eq('source', name)
  if (error) throw error
}
