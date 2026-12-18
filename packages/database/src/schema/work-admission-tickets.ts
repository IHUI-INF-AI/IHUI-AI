// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 工作准入工单表(work_admission_tickets)的库内权威定义 —— 个人中枢批次 0.5,2026-11-30 立。
//
// 这张表原先只活在 Python 侧:`apps/ai-service/app/services/work_admission.py` 里一段
// `CREATE TABLE IF NOT EXISTS` 裸 DDL,进程起来顺手建。能跑,但没人对账 —— 库里的表长什么样,
// TypeScript 侧看不见,迁移账本里也没有它;要读它只能靠猜列名。
//
// 本批只做"把定义搬进 drizzle",**不改运行时行为**:
//  1. 列的顺序、类型、可空性、默认值与 Python 侧 DDL 逐字对齐。smallint 保留,不"顺手"改成 boolean
//     —— 改了就是两套表,线上已经被 Python 建出来的那份不会跟着变。
//  2. 索引沿用 Python 起的名字 `idx_work_admission_tickets_open`,谁先建都落到同一个名字上;
//     建表语句里的 UNIQUE 写成 inline,表已存在时整条 CREATE 直接空转,不会再加一条重复约束。
//  3. Python 侧那段 DDL 不删。新库冷启动时它可能先跑,留着当幂等兜底;两边的形状必须一致,
//     所以下面每列都标了来源,改列先改迁移、再改 Python,顺序颠倒就会造出两套表。
//
// 16 列全部对应 Python 的 `_CREATE_TICKETS`;seq 是自增序号(identity),不参与任何判据。

import { bigint, index, pgTable, smallint, text } from 'drizzle-orm/pg-core'

export const workAdmissionTickets = pgTable(
  'work_admission_tickets',
  {
    /** 工单号。super-agent 的 ticketId 就是它(Python 侧主键,text)。 */
    ticketId: text('ticket_id').primaryKey(),
    /** 触发号。同一触发只允许落一张单 —— Python 侧是 `UNIQUE`,这里同样 inline 唯一。 */
    triggerId: text('trigger_id').notNull().unique(),
    policyVersion: text('policy_version').notNull(),
    scope: text('scope').notNull(),
    /** 触发强度原值(explicit / inferred …),Python 侧不做枚举校验,这里也不锁词表。 */
    strength: text('strength').notNull(),
    /** 命中的规则号,Python 侧存的是拼好的字符串,不是数组。 */
    matchedRuleIds: text('matched_rule_ids').notNull(),
    actorId: text('actor_id').notNull(),
    source: text('source').notNull(),
    /** 1=还开着,0=已关。故意留 smallint:Python 写的是整数,不是布尔。 */
    isOpen: smallint('is_open').notNull(),
    /** 1=人叫停过。同上,整数口径。 */
    stoppedByPerson: smallint('stopped_by_person').notNull(),
    /** 派给谁(worker-<ticketId> 之类),Python 侧序列化成 text 存。 */
    assignment: text('assignment').notNull(),
    /** 允许动作的清单,同样是序列化后的 text。 */
    allowedActors: text('allowed_actors').notNull(),
    /** 最后一次上报原文。可以空。 */
    lastReport: text('last_report'),
    /** 1=模拟单。Python 侧默认 0。 */
    simulation: smallint('simulation').default(0).notNull(),
    /** 自增序号。GENERATED ALWAYS AS IDENTITY:Drizzle 侧插入时不给值,库自己发号。 */
    seq: bigint('seq', { mode: 'number' }).generatedAlwaysAsIdentity(),
  },
  (table) => [
    /** 与 Python 同名同列的索引,给"还开着的单"这条查询用。 */
    index('idx_work_admission_tickets_open').on(table.isOpen),
  ],
)

/** 一行准入工单。字段名按库内 snake_case 转成驼峰,类型跟着列走。 */
export type WorkAdmissionTicket = typeof workAdmissionTickets.$inferSelect
export type NewWorkAdmissionTicket = typeof workAdmissionTickets.$inferInsert
