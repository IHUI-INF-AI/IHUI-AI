// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 商品(Goods)跨端共享类型与端点函数
 *
 * 从 apps/mobile-rn CartScreen 端内直调下沉(2026-09-04,P0 交易闭环配套),
 * 供 mobile-rn / miniapp-taro / web 等端复用。
 * 端点:GET /goods/select(购物车商品分页查询,page=1&pageSize=50 对齐 miniapp pages/cart)
 */

import type { ApiResult } from '@ihui/types'

import { fetchApi } from '../client.js'
import { buildQs } from '../utils.js'

/** 后端商品记录:字段命名不统一,保留可选兜底字段(兜底收敛进 normalizeCartGoods 适配层) */
export interface CartGoods {
  id?: string | number
  title?: string
  name?: string
  productName?: string
  coverUrl?: string
  image?: string
  img?: string
  pic?: string
  price?: number
  amount?: number
  quantity?: number
  num?: number
  count?: number
}

/** /goods/select 响应结构(对齐 miniapp selectGoods:data.list) */
interface CartGoodsPage {
  list?: CartGoods[]
}

/** 商品分页查询参数 */
interface SelectGoodsQuery {
  page?: number
  pageSize?: number
}

/** 商品展示适配结构(兜底映射结果,各端 UI 再叠加自身展示字段) */
interface CartGoodsView {
  id: string
  title: string
  coverUrl: string
  price: number
  quantity: number
}

/** 商品分页查询 — GET /goods/select?page&pageSize */
export async function selectGoods(query: SelectGoodsQuery = {}): Promise<ApiResult<CartGoodsPage>> {
  return fetchApi<CartGoodsPage>(`/goods/select${buildQs(query)}`)
}

/** 购物车持久化条目(存库内容,只含商品 ID / 数量 / 勾选态) */
export interface CartStoredItem {
  productId: string
  quantity: number
  selected: boolean
}

/** 购物车接口返回的完整商品行 */
export interface PersistedCartItem extends CartGoodsView {
  productId: string
  selected: boolean
  type?: string
  tokenAmount?: number
  billingPeriod?: string
  isRecurring?: boolean
}

/** 购物车响应:initialized=false 表示该用户从未保存过购物车(首次可铺入默认商品) */
export interface CartPayload {
  list: PersistedCartItem[]
  initialized: boolean
  totalCount: number
  totalPrice: number
}

/** 读取当前用户持久化购物车 — GET /goods/cart */
export async function getCart(): Promise<ApiResult<CartPayload>> {
  return fetchApi<CartPayload>('/goods/cart')
}

/** 整体保存购物车 — PUT /goods/cart */
export async function saveCart(items: readonly CartStoredItem[]): Promise<ApiResult<CartPayload>> {
  return fetchApi<CartPayload>('/goods/cart', {
    method: 'PUT',
    body: JSON.stringify({ items }),
  })
}

/** 清空购物车 — DELETE /goods/cart */
export async function clearCart(): Promise<ApiResult<CartPayload>> {
  return fetchApi<CartPayload>('/goods/cart', { method: 'DELETE' })
}

/** 后端记录 → 展示适配(兜底规则对齐 miniapp pages/cart/index:title/name/productName、coverUrl/image/img/pic、price/amount、quantity/num/count) */
export function normalizeCartGoods(item: CartGoods, fallbackTitle = ''): CartGoodsView {
  return {
    id: String(item.id ?? ''),
    title: item.title || item.name || item.productName || fallbackTitle,
    coverUrl: item.coverUrl || item.image || item.img || item.pic || '',
    price: Number(item.price ?? item.amount ?? 0),
    quantity: Number(item.quantity ?? item.num ?? item.count ?? 1) || 1,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠