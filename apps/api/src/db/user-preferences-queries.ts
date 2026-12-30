// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, and, asc, sql } from 'drizzle-orm'
import { db } from './index.js'
import { userPreferences, type UserPreference } from '@ihui/database'
import type { Database } from '@ihui/database'

/**
 * 允许调用方把偏好读写放进同一个数据库事务：银行卡写操作需要事务级
 * advisory lock 串行化跨进程/跨实例的读-改-写，不能只靠进程内队列。
 * 事务对象与主库对象在 select/insert/delete 三个方法上结构一致。
 */
export type PreferenceExecutor = Pick<Database, 'select' | 'insert' | 'delete'>

/**
 * `user_preferences.group` 取值的唯一具名出口(2026-10-18 收口单/复数分叉)。
 *
 * 为什么要有这一份:compat 路由(`/settings/notification` 单数)曾把通知偏好写进
 * group='notification'(单数),而权威腿(`/settings/notifications`,user/settings-routes.ts)
 * 与 schema 词表(notifications/privacy/preferences/devices)都写复数 —— 同一个用户的同一份
 * 通知偏好被拆到两个 group,读写互不可见(compat 读到空、web 读到另一批)。这不是 preferences
 * 分叉(language/theme 落 'preferences' 本就正确,见 settings-routes.ts:168 注释),是单复数分叉。
 * 现以复数为准并把 compat 并进权威腿;裸字面量不得再出现在调用侧(§0.6 单一真相源)。
 * 存量单数行由迁移 `20261018150000_user_preferences_notification_group_plural` 一次性并入。
 */
export const USER_PREFERENCE_GROUPS = {
  notifications: 'notifications',
  privacy: 'privacy',
  preferences: 'preferences',
  devices: 'devices',
  sidebar: 'sidebar',
  // 'security' 早在 auth.ts 的 login-preferences(autoLogin/autoRenew)里写库,只是这份具名
  // 出口一直没登记它。移动端安全设置屏读的同一条腿(biometric/loginAlert),不得再抄裸字面量。
  security: 'security',
  // 小程序「设置需求偏好」页(pkg-content/plaza/set-need)的一条 JSON 偏好;它不是广场条目,
  // 不能写进 zhs_demand_square(那是公开需求列表),故落本表的独立 group。
  plazaNeed: 'plaza_need',
  // 审批授权记忆(2026-11-04):`grants` 键存 ApprovalGrant[];与 agent group 存默认权限档
  // 同一套路,复用本表避免为一个可变长度的授权列表新开表/新迁移。
  permission: 'permission',
  // 超级智能体控制面快照(2026-11-07):同一套路 —— 存算分离用,key='state' 单行 JSON。
  superAgent: 'super_agent',
  // 能力应用(2026-11-14):AI 创建的能力应用按用户持久化,key='apps'。
  capabilityApp: 'capability_app',
  // 智能体组合(2026-11-14):组合编排快照按用户持久化,key='combos'。
  agentCombo: 'agent_combo',
  // 外观与排版(2026-11-15):账号级云同步快照,key='state' 单行 JSON
  // (全局配置 + 工作区覆盖 + 单条消息覆盖)。与 'preferences' 分开:
  // 外观快照体积随消息数增长,不能挤进设置页通用的 preferences 键空间。
  appearance: 'appearance',
  // 会话输入草稿(2026-11-27 I-03):key=会话 id 或 'new',value=待发送草稿 JSON。
  // 输入态按账号跨端共享,但不属于"设置偏好",故独立 group。
  chatDraft: 'chat_draft',
  // 显式绑定的银行卡(2026-11-27 BankCard 写闭环):key=卡 id,value=AES-GCM 加密 JSON。
  // 历史提现投影仍是只读来源,两者在 GET /wallet/bank-cards 合并;不新开表/不迁移。
  bankCards: 'bank_cards',
  // 总管显示名(2026-11-28):key='display_name',value=用户给总智能体起的名字。
  // 只影响界面与自称,不改 master.md 的固定人格与工具边界。
  masterProfile: 'master_profile',
  // 总管秘书汇报设置(2026-12-20):key='state',value=分类开关与免打扰时段 JSON。
  // API 写入、api 与 ai-service 共同读取;默认全开,缺失行按默认值生效。
  masterReporting: 'master_reporting',
  // 个人微信秘书(2026-12-21):group 下 key='binding' 存绑定码哈希与上传元信息,
  // key='report:YYYY-MM-DD' 存用户本机只读小助手上传的当天摘要(不上传原始聊天)。
  personalWechat: 'personal_wechat',
  // 总管·变现路径的上架后真实数据(2026-12-17):key='store',value=ListingMetricsStore JSON。
  // 老板手工记的曝光/咨询/成交/收入,跟着账号跨端走;不伪装成平台后台自动同步。
  masterMonetizeMetrics: 'master_monetize_metrics',
  // 远程终端主机库(2026-12-09):key=主机 id,value=主机配置 JSON(只存非敏感字段)。
  // 为什么落这张表:此前主机配置在浏览器 localStorage,换设备/清缓存就丢,
  // 做不到"配一次、任何设备一键连"。密码与私钥正文仍只留本机浏览器,不入库。
  remoteHosts: 'remote_hosts',
  // 远程终端常用命令收藏(2026-12-09):key=命令 id,value={label,command,danger}。
  // 这些是"用户自己要反复跑的运维动作"(部署/看日志/重启服务),跟着账号走
  // 才能做到换设备也还是那几条一键按钮;内置命令不入库,由前端常量兜底。
  remoteCommands: 'remote_commands',
  // 功能开关(2026-12-09):按账号开通的高风险能力。key=能力名(如 remote_terminal),
  // value={enabled,grantedBy,grantedAt,reason}。默认无行=关闭,失效方向永远收紧。
  featureFlags: 'feature_flags',
  // 桌面端停靠浏览器账号同步(2026-12-20):key='state',value=浏览器书签/历史/偏好
  // 合并后的单行 JSON 快照;跟账号走,换设备登录后可恢复并双向合并。
  browserSync: 'browser_sync',
  // 购物车持久化(2026-12-23):key='items',value=CartStoredItem[] JSON。
  // 复用本表避免为小型购物车新开表/新迁移,跨设备登录后仍能恢复同一购物车。
  shoppingCart: 'shopping_cart',
  // OpenClaw 持久化(2026-12-11 补登记):原实现是进程内存 Map,重启即丢 —— 记忆/自动化
  // 任务/渠道连接状态统一落本表 group='openclaw',按 userId 隔离,每类数据一个 JSON key。
  // openclaw-routes.ts 一直按这个组名读,只是具名出口漏登记(裸字面量违反 §0.6)。
  openclaw: 'openclaw',
} as const

export type UserPreferenceGroup =
  (typeof USER_PREFERENCE_GROUPS)[keyof typeof USER_PREFERENCE_GROUPS]

type UserPreferenceRow = {
  id: string
  group: string
  key: string
  value: string | null
  updatedAt: Date
}

const rowFields = {
  id: userPreferences.id,
  group: userPreferences.group,
  key: userPreferences.key,
  value: userPreferences.value,
  updatedAt: userPreferences.updatedAt,
}

/** 查询用户偏好,可选 group 筛选。返回 { list, total }。 */
export async function findUserPreferences(
  userId: string,
  group?: string,
): Promise<{ list: UserPreferenceRow[]; total: number }> {
  const conds = [eq(userPreferences.userId, userId)]
  if (group) conds.push(eq(userPreferences.group, group))
  const where = and(...conds)

  const [list, totalRows] = await Promise.all([
    db
      .select(rowFields)
      .from(userPreferences)
      .where(where)
      .orderBy(asc(userPreferences.group), asc(userPreferences.key)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(userPreferences)
      .where(where),
  ])
  return { list, total: totalRows[0]?.count ?? 0 }
}

/** 按 (userId, group, key) upsert 一条偏好。返回写入后的行。 */
export async function upsertUserPreference(
  userId: string,
  group: string,
  key: string,
  value: string | null,
  executor: PreferenceExecutor = db,
): Promise<UserPreference | undefined> {
  const rows = await executor
    .insert(userPreferences)
    .values({ userId, group, key, value })
    .onConflictDoUpdate({
      target: [userPreferences.userId, userPreferences.group, userPreferences.key],
      set: { value, updatedAt: new Date() },
    })
    .returning()
  return rows[0]
}

/**
 * 事务内 advisory lock 串行化 JSON 偏好的读-改-写：调用方拿到当前原始值并返回合并后的
 * 完整对象，锁内落库并回传对象，避免两个实例同时 PATCH 不同字段时后写覆盖前写。
 * 仅用于需要跨进程原子合并的小 JSON 偏好，不做通用配置中心。
 */
export async function mergeUserPreferenceJson<T extends object>(
  userId: string,
  group: string,
  key: string,
  merge: (currentValue: string | null) => T,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`user_preference_merge:${userId}:${group}:${key}`}))`,
    )
    const [row] = await tx
      .select({ value: userPreferences.value })
      .from(userPreferences)
      .where(
        and(
          eq(userPreferences.userId, userId),
          eq(userPreferences.group, group),
          eq(userPreferences.key, key),
        ),
      )
      .limit(1)
    const merged = merge(row?.value ?? null)
    const value = JSON.stringify(merged)
    await tx
      .insert(userPreferences)
      .values({ userId, group, key, value })
      .onConflictDoUpdate({
        target: [userPreferences.userId, userPreferences.group, userPreferences.key],
        set: { value, updatedAt: new Date() },
      })
    return merged
  })
}

/** 按 (userId, group, key) 删除单条。返回是否删除。 */
export async function deleteUserPreference(
  userId: string,
  group: string,
  key: string,
  executor: PreferenceExecutor = db,
): Promise<boolean> {
  const rows = await executor
    .delete(userPreferences)
    .where(
      and(
        eq(userPreferences.userId, userId),
        eq(userPreferences.group, group),
        eq(userPreferences.key, key),
      ),
    )
    .returning({ id: userPreferences.id })
  return rows.length > 0
}

/** 按 (group, key) 列出全表匹配行。只给"已开通账号清单"这类全局管理视图用,不要拿它读业务数据。 */
export async function findPreferencesByGroupKey(
  group: string,
  key: string,
): Promise<Array<{ userId: string; value: string | null; updatedAt: Date }>> {
  return db
    .select({
      userId: userPreferences.userId,
      value: userPreferences.value,
      updatedAt: userPreferences.updatedAt,
    })
    .from(userPreferences)
    .where(and(eq(userPreferences.group, group), eq(userPreferences.key, key)))
}

/** 按 (userId, group) 删除整组,返回删除条数。 */
export async function deleteUserPreferencesByGroup(userId: string, group: string): Promise<number> {
  const rows = await db
    .delete(userPreferences)
    .where(and(eq(userPreferences.userId, userId), eq(userPreferences.group, group)))
    .returning({ id: userPreferences.id })
  return rows.length
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
