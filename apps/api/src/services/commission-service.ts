// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 佣金计算服务。
 * 迁移自旧架构 commission_service.py（Java ZhsUserServiceImpl.feedbackInvite）。
 * 处理两级分销佣金：父级(parent) + 祖父级(grandparent)。
 *
 * 规则：
 * - 普通用户父级：按被邀请人 token 数 × tokenProportion 返佣
 * - VIP/操盘手父级：按订单金额 × 比例返佣（区分订单类型）
 * - 祖父级（必须为操盘手）：按订单金额 × grand 比例返佣
 */

import { and, eq, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { commissionFlows, orders, zhihuiValueTransactions, type IdentityProportion } from '@ihui/database'
import {
  createCommissionFlow,
  getParentUsers,
  getActiveProportion,
} from '../db/commission-queries.js'

/** 订单类型映射（与旧架构一致）。 */
const ORDER_TYPE_MEMBERSHIP = 1
const ORDER_TYPE_TOKEN = 2
const ORDER_TYPE_ACTIVITY = 3
const ORDER_TYPE_IDENTITY = 4

export interface OrderLike {
  id: string
  amount: number
  orderType: number
  productId?: string | null
}

export interface UserLike {
  id: string
  balanceCents?: number
}

export interface CommissionFlowInput {
  beneficiaryId: string
  invitedUserId: string
  orderId: string
  amount: number
  token: number
  type: number // 0=regular 1=vip 2=trader
  remark?: string
}

/** 普通用户父级返佣：token_quantity × tokenProportion / 100。 */
export function calcReturnToken(balanceCents: number, proportion: IdentityProportion): number {
  return Math.floor((balanceCents * (proportion.tokenProportion ?? 0)) / 100)
}

/**
 * VIP/操盘手父级返佣：按订单金额 × 比例。
 * order_type: 1=会员 2=token 3=活动 4=身份
 */
export function calcReturnVip(
  orderAmount: number,
  orderType: number,
  productId: string,
  isTrader: boolean,
  proportion: IdentityProportion,
): number {
  let ratio = 0
  if (orderType === ORDER_TYPE_MEMBERSHIP) {
    ratio = isTrader ? proportion.traderVipProportion : proportion.vipProportion
  } else if (orderType === ORDER_TYPE_TOKEN || orderType === ORDER_TYPE_ACTIVITY) {
    ratio = isTrader ? proportion.traderRoutineProportion : proportion.routineProportion
  } else if (orderType === ORDER_TYPE_IDENTITY) {
    if (productId === 'VIP') {
      ratio = isTrader ? proportion.traderVipProportion : proportion.vipProportion
    } else if (productId === 'OPERATE' || productId === 'TRADER') {
      ratio = isTrader ? proportion.traderTraderProportion : proportion.traderProportion
    }
  }
  return Math.floor((orderAmount * (ratio ?? 0)) / 100)
}

/** 祖父级（操盘手）返佣：按订单金额 × grand 比例。 */
export function calcReturnTrader(
  orderAmount: number,
  orderType: number,
  productId: string,
  proportion: IdentityProportion,
): number {
  let ratio = 0
  if (orderType === ORDER_TYPE_MEMBERSHIP) {
    ratio = proportion.grandVipProportion
  } else if (orderType === ORDER_TYPE_TOKEN || orderType === ORDER_TYPE_ACTIVITY) {
    ratio = proportion.grandRoutineProportion
  } else if (orderType === ORDER_TYPE_IDENTITY) {
    if (productId === 'VIP') {
      ratio = proportion.grandVipProportion
    } else if (productId === 'OPERATE' || productId === 'TRADER') {
      ratio = proportion.grandTraderProportion
    }
  }
  return Math.floor((orderAmount * (ratio ?? 0)) / 100)
}

/**
 * 为一笔已支付订单创建佣金流水。
 *
 * P1 幂等保护(2026-08-02 Bug A6):原实现无 ON CONFLICT,重复调用(支付回调
 * 重试、并发触发)会产生多条相同 (orderId, beneficiaryId, type) 的佣金记录,
 * 导致返佣超发。由于 commissionFlows 表无 unique 约束(schema 已确认),无法
 * 用 ON CONFLICT DO NOTHING,改为事务内:
 *   ① SELECT FOR UPDATE 锁定 orders 行,让同一订单的并发返佣请求串行化
 *   ② SELECT commissionFlows 检查 (orderId, beneficiaryId, type) 是否已存在,已存在则跳过
 * 仍非 DB 级强约束,但能挡住绝大多数重复场景(支付回调重试 + 应用层并发)。
 *
 * @returns 创建的流水数量（0 = 无父级或无配置或全部已存在）
 */
export async function createCommissionFlows(user: UserLike, order: OrderLike): Promise<number> {
  const proportion = await getActiveProportion()
  if (!proportion) return 0

  const parentUsers = await getParentUsers(user.id)
  if (parentUsers.length === 0) return 0

  const productId = order.productId ?? ''
  let created = 0

  // 事务 + SELECT FOR UPDATE 锁定 orders 行,串行化同一订单的并发返佣
  await db.transaction(async (tx) => {
    // ① 锁定 order 行(若 order 已不存在则放弃,避免对不存在的订单返佣)
    //    同时取 orderNo——F-404:返佣基数须按订单号查 token_flows 本单充值增量，
    //    原取 user.tokenQuantity 是钱包总余额(含历史),小额复购可对历史余额反复抽佣。
    const [lockedOrder] = await tx
      .select({ id: orders.id, orderNo: orders.orderNo })
      .from(orders)
      .where(eq(orders.id, order.id))
      .for('update')
      .limit(1)
    if (!lockedOrder) return

    // ①b 按本单充值流水取"实际入账 token 增量"(opType=0=充值，relatedOrderNo=本单 orderNo)。
    //    非 token 充值单(会员/活动/身份)无此流水 → baseTokens=0 → 不发 token 佣金。
    //    与 rechargeToken 的写入点(opType:0, relatedOrderNo: orderNo)严格对齐；
    //    token_flows_order_op_unique_idx 保证同单同 opType 唯一，此处 sum() 天然最多一条。
    let baseTokens = 0
    if (lockedOrder.orderNo) {
      const [rechargeRow] = await tx
        .select({ total: sql<number>`COALESCE(SUM(${zhihuiValueTransactions.amountCents}), 0)::int` })
        .from(zhihuiValueTransactions)
        .where(
          and(
            eq(zhihuiValueTransactions.relatedOrderNo, lockedOrder.orderNo),
            eq(zhihuiValueTransactions.type, 'earn'),
            eq(zhihuiValueTransactions.source, 'recharge'),
          ),
        )
        .limit(1)
      baseTokens = rechargeRow?.total ?? 0
    }

    // 父级（level 1）
    const parent = parentUsers[0]!
    const parentIsVip = parent.isVip >= 1
    if (!parentIsVip) {
      // 普通用户：按 token 返佣
      // F-404:基数改为本单充值增量 baseTokens(非 user.tokenQuantity 钱包总余额)。
      // 非充值单(会员/活动/身份)baseTokens=0 → token=0 → 不发 token 佣金。
      const token = calcReturnToken(baseTokens, proportion)
      // ② 幂等检查:同 (orderId, beneficiaryId, type) 已存在则跳过
      const existing = await tx
        .select({ id: commissionFlows.id })
        .from(commissionFlows)
        .where(
          and(
            eq(commissionFlows.orderId, order.id),
            eq(commissionFlows.beneficiaryId, parent.userId),
            eq(commissionFlows.type, 0),
          ),
        )
        .limit(1)
      if (existing.length === 0 && token > 0) {
        await createCommissionFlow(
          {
            beneficiaryId: parent.userId,
            invitedUserId: user.id,
            orderId: order.id,
            amount: 0,
            token,
            type: 0,
            remark: '普通用户返佣',
          },
          null,
          tx,
        ) // 系统自动分佣,operatorId = null;F-436:并入外层事务,内层不得再开独立事务
        created++
      }
    } else {
      // VIP/操盘手：按金额返佣
      const isTrader = parent.isVip === 2
      const amount = calcReturnVip(order.amount, order.orderType, productId, isTrader, proportion)
      const existing = await tx
        .select({ id: commissionFlows.id })
        .from(commissionFlows)
        .where(
          and(
            eq(commissionFlows.orderId, order.id),
            eq(commissionFlows.beneficiaryId, parent.userId),
            eq(commissionFlows.type, isTrader ? 2 : 1),
          ),
        )
        .limit(1)
      if (existing.length === 0 && amount > 0) {
        await createCommissionFlow(
          {
            beneficiaryId: parent.userId,
            invitedUserId: user.id,
            orderId: order.id,
            amount,
            token: 0,
            type: isTrader ? 2 : 1,
            remark: isTrader ? '操盘手返佣' : 'VIP返佣',
          },
          null,
          tx,
        )
        created++
      }
    }

    // 祖父级（level 2，必须存在且为操盘手）
    if (parentUsers.length >= 2) {
      const grand = parentUsers[1]!
      if (grand.isVip === 2) {
        const amount = calcReturnTrader(order.amount, order.orderType, productId, proportion)
        const existing = await tx
          .select({ id: commissionFlows.id })
          .from(commissionFlows)
          .where(
            and(
              eq(commissionFlows.orderId, order.id),
              eq(commissionFlows.beneficiaryId, grand.userId),
              eq(commissionFlows.type, 2),
            ),
          )
          .limit(1)
        if (existing.length === 0 && amount > 0) {
          await createCommissionFlow(
            {
              beneficiaryId: grand.userId,
              invitedUserId: user.id,
              orderId: order.id,
              amount,
              token: 0,
              type: 2,
              remark: '祖父级返佣',
            },
            null,
            tx,
          )
          created++
        }
      }
    }
  })

  return created
}

/**
 * 支付成功后触发返佣（对应旧架构 feedbackInvite）。
 * @returns 创建的流水数量
 */
export async function feedbackInvite(user: UserLike, order: OrderLike): Promise<number> {
  return createCommissionFlows(user, order)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
