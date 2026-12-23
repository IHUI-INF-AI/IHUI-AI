// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 商品(G-962 B8)路由 — 购物车商品分页查询。
 *
 * 路径(在 index.ts 以 prefix:'/api' 注册 → /api/goods/select):
 *   GET /goods/select — 在架商品分页查询(page/pageSize),响应 { list, total, page, pageSize }
 *
 * 消费方:packages/api-client/src/endpoints/goods.ts selectGoods(),
 * mobile-rn CartScreen 与 miniapp pkg-shop/cart 共用(均读 data.list)。
 * 数据源 zhs_product(status=1)公开目录数据,不含用户私有字段。
 */

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { zhsProduct } from '@ihui/database'
import { db } from '../db/index.js'
import { checkAuth } from '../plugins/auth.js'
import {
  USER_PREFERENCE_GROUPS,
  findUserPreferences,
  upsertUserPreference,
} from '../db/user-preferences-queries.js'
import { success, error } from '../utils/response.js'

const selectGoodsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const CART_PREF_GROUP = USER_PREFERENCE_GROUPS.shoppingCart
const CART_PREF_KEY = 'items'

const cartItemSchema = z.object({
  productId: z.string().regex(/^\d+$/, '无效的商品 ID'),
  quantity: z.number().int().min(1).max(99),
  selected: z.boolean(),
})

const saveCartBodySchema = z
  .object({
    items: z.array(cartItemSchema).max(100),
  })
  .strict()
  .refine(
    (body) => new Set(body.items.map((it) => it.productId)).size === body.items.length,
    { message: '购物车中存在重复商品' },
  )

const deleteCartQuerySchema = z.strictObject({})

function productRowToCartItem(row: typeof zhsProduct.$inferSelect) {
  return {
    id: String(row.id),
    productId: String(row.id),
    title: row.name ?? '',
    name: row.name ?? '',
    price: row.price ?? 0,
    type: row.type ?? '',
    tokenAmount: row.tokenAmount ?? 0,
    billingPeriod: row.billingPeriod,
    isRecurring: row.isRecurring,
  }
}

async function readStoredCart(userId: string): Promise<{
  initialized: boolean
  stored: Array<z.infer<typeof cartItemSchema>>
}> {
  const { list } = await findUserPreferences(userId, CART_PREF_GROUP)
  const row = list.find((item) => item.key === CART_PREF_KEY)
  if (!row) return { initialized: false, stored: [] }
  try {
    const parsed = z.array(cartItemSchema).max(100).safeParse(JSON.parse(row.value ?? '[]'))
    return { initialized: true, stored: parsed.success ? parsed.data : [] }
  } catch {
    return { initialized: true, stored: [] }
  }
}

async function buildCartPayload(
  stored: Array<z.infer<typeof cartItemSchema>>,
  initialized: boolean,
) {
  if (stored.length === 0) {
    return { list: [], initialized, totalCount: 0, totalPrice: 0 }
  }
  const ids = stored.map((item) => Number(item.productId))
  const products = await db
    .select()
    .from(zhsProduct)
    .where(and(inArray(zhsProduct.id, ids), eq(zhsProduct.status, 1)))
  const byId = new Map(products.map((p) => [String(p.id), p]))
  const list = stored.flatMap((item) => {
    const product = byId.get(item.productId)
    if (!product) return []
    return [{ ...productRowToCartItem(product), quantity: item.quantity, selected: item.selected }]
  })
  const { totalCount, totalPrice } = list.reduce(
    (acc, item) =>
      item.selected
        ? {
            totalCount: acc.totalCount + item.quantity,
            totalPrice: acc.totalPrice + item.quantity * item.price,
          }
        : acc,
    { totalCount: 0, totalPrice: 0 },
  )
  return { list, initialized, totalCount, totalPrice }
}

export const goodsRoutes: FastifyPluginAsync = async (server) => {
  // GET /goods/select — 在架商品分页
  server.get('/goods/select', async (request, reply) => {
    const parsed = selectGoodsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsed.data
    const where = eq(zhsProduct.status, 1)
    const [rows, totalRows] = await Promise.all([
      db
        .select()
        .from(zhsProduct)
        .where(where)
        .orderBy(asc(zhsProduct.sort), asc(zhsProduct.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(zhsProduct)
        .where(where),
    ])
    // 字段名对齐 CartGoods 适配层(title/name/price/quantity),空字段不伪造
    const list = rows.map((r) => ({
      id: String(r.id),
      title: r.name ?? '',
      name: r.name ?? '',
      price: r.price ?? 0,
      quantity: 1,
      type: r.type ?? '',
      tokenAmount: r.tokenAmount ?? 0,
      billingPeriod: r.billingPeriod,
      isRecurring: r.isRecurring,
    }))
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // GET /goods/cart — 当前登录用户的持久化购物车
  server.get('/goods/cart', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    if (!deleteCartQuerySchema.safeParse(request.query).success) {
      return reply.status(400).send(error(400, '参数错误'))
    }
    const { initialized, stored } = await readStoredCart(request.userId!)
    return reply.send(success(await buildCartPayload(stored, initialized)))
  })

  // PUT /goods/cart — 整体保存当前购物车（数量/勾选/删除均以此为准）
  server.put('/goods/cart', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = saveCartBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const items = parsed.data.items
    if (items.length > 0) {
      const ids = items.map((item) => Number(item.productId))
      const activeRows = await db
        .select({ id: zhsProduct.id })
        .from(zhsProduct)
        .where(and(inArray(zhsProduct.id, ids), eq(zhsProduct.status, 1)))
      if (new Set(activeRows.map((row) => String(row.id))).size !== items.length) {
        return reply.status(400).send(error(400, '购物车中有已下架商品，请刷新后重试'))
      }
    }
    await upsertUserPreference(request.userId!, CART_PREF_GROUP, CART_PREF_KEY, JSON.stringify(items))
    return reply.send(success(await buildCartPayload(items, true)))
  })

  // DELETE /goods/cart — 清空购物车（保留已初始化标记，避免刷新后重新灌入商品）
  server.delete('/goods/cart', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    await upsertUserPreference(request.userId!, CART_PREF_GROUP, CART_PREF_KEY, '[]')
    return reply.send(success(await buildCartPayload([], true)))
  })
}
