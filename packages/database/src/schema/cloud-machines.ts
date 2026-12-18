// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 云工作机登记表（2026-11-30 立，个人智能体批次 0 建表 / 批次 2 才接执行）。
 *
 * 一行 = 一台属于某个用户的常驻机器：持久卷 + 浏览器档案 + 空闲挂起策略。
 * **批次 0 只落结构与状态机，不启动任何容器**，所以这张表现在是空表，不参与派单。
 * 批次 2 才把 `container_runtime` 从"一次性命令"升成"长生命周期机器"（持久卷 +
 * restart 策略 + 空闲挂起 + 唤醒），届时 `executor='cloud'` 的工作项才真正有落地机器。
 */
import { pgTable, uuid, varchar, integer, timestamp, index } from 'drizzle-orm/pg-core'
import { users } from './users.js'

/**
 * 状态机：
 * - `idle`        已就绪、未跑任务（可被派单）
 * - `running`     正在执行任务
 * - `hibernating` 空闲超阈值被挂起（内存释放、卷保留，唤醒需重新拉起容器）
 * - `error`       拉起/健康检查失败（不静默重试，要人看）
 */
export const CLOUD_MACHINE_STATES = ['idle', 'running', 'hibernating', 'error'] as const
export type CloudMachineState = (typeof CLOUD_MACHINE_STATES)[number]

export const cloudMachines = pgTable(
  'cloud_machines',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerUserId: uuid('owner_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: varchar('name', { length: 100 }),
    /** 容器镜像。缺省值只是占位，批次 2 由部署配置给出真实镜像。 */
    image: varchar('image', { length: 200 }).default('ihui/agent:py312').notNull(),
    /** 持久卷键。一台机器一个卷；换机器不换卷，工作区与依赖缓存跟着走。 */
    volumeKey: varchar('volume_key', { length: 200 }).notNull(),
    state: varchar('state', { length: 16 }).default('idle').notNull(),
    /** 机器级浏览器档案（storage_state 合并后的加密记录），批次 2 接 browser_secret_store。 */
    browserProfileId: uuid('browser_profile_id'),
    /** 资源上限：毫核 + 兆字节。不用 numeric，避免 drizzle 返回字符串类型。 */
    cpuLimitMillicores: integer('cpu_limit_millicores').default(2000).notNull(),
    memLimitMb: integer('mem_limit_mb').default(4096).notNull(),
    /** 空闲多久挂起（秒）。0 = 不自动挂起。默认 300 秒，贴合"按需唤醒、不做 24h 常驻"。 */
    idleHibernateSeconds: integer('idle_hibernate_seconds').default(300).notNull(),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    ownerIdx: index('cloud_machines_owner_idx').on(t.ownerUserId),
    volumeIdx: index('cloud_machines_volume_idx').on(t.volumeKey),
  }),
)

export type CloudMachine = typeof cloudMachines.$inferSelect
export type NewCloudMachine = typeof cloudMachines.$inferInsert
