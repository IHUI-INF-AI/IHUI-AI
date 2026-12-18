// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 合伙人自动分级（2026-12-11，§11 登记项落地）。
 *
 * 现状：/distribution/levels 从 system_configs(category=distribution_level) 读等级配置，
 * 但 users.level 从未自动更新——「合伙人自动分级」一直缺实现。
 *
 * 本服务把三件事钉在一处：
 *   1. 读配置：key=等级名、value=累计佣金门槛(分)、description=说明；
 *   2. 算累计：commission_flows.amount 按 userId 求和（单位=分，与 schema 注释同口径）；
 *   3. 只升不降：累计达到的最高门槛档 > 当前等级才写库，降级绝不自动发生。
 *
 * 接入点：commission-settle-service 的每日兜底结算末尾对涉及用户批量调用；
 * 升级失败不阻断结算（try/catch 由调用方处理），本函数自身不抛业务异常。
 */

import { asc, eq, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { commissionFlows, systemConfigs, users } from '@ihui/database'

export interface PartnerLevel {
  level: number
  name: string
  /** 累计佣金门槛（分） */
  threshold: number
  description: string
}

export async function loadPartnerLevels(): Promise<PartnerLevel[]> {
  const rows = await db
    .select()
    .from(systemConfigs)
    .where(eq(systemConfigs.category, 'distribution_level'))
    .orderBy(asc(systemConfigs.createdAt))

  return rows
    .map((row) => ({
      name: row.key,
      threshold: Number(row.value) || 0,
      description: row.description ?? '',
    }))
    .filter((l) => l.threshold > 0)
    .sort((a, b) => a.threshold - b.threshold)
    .map((l, idx) => ({ ...l, level: idx + 1 }))
}

/**
 * 按累计佣金自动升级合伙人等级（只升不降）。
 * @returns 升级后的新等级；未变化返回 null。
 */
export async function autoUpgradePartnerLevel(userId: string): Promise<number | null> {
  const levels = await loadPartnerLevels()
  if (levels.length === 0) return null

  const [sumRow] = await db
    .select({ total: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)::float8` })
    .from(commissionFlows)
    .where(eq(commissionFlows.invitedUserId, userId))
  const total = Number(sumRow?.total ?? 0)

  const reached = levels.filter((l) => total >= l.threshold).at(-1)
  if (!reached) return null

  const [userRow] = await db
    .select({ level: users.level })
    .from(users)
    .where(eq(users.id, userId))
  if (!userRow) return null
  const current = Number(userRow.level ?? 0)
  if (current >= reached.level) return null

  await db.update(users).set({ level: reached.level }).where(eq(users.id, userId))
  return reached.level
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌‌​​​‌‌‌​​﻿​‌‌​‌‌‌‍⁠
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
