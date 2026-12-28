import { pgTable, bigint, varchar, boolean, timestamp } from 'drizzle-orm/pg-core';



// ---------------------------------------------------------------------------
// 部门 / 讲师 / 上级领导
// ---------------------------------------------------------------------------

/**
 * 部门表（D 盘: t_department）
 * 注意：D 盘 id 为 bigint NOT NULL DEFAULT 0（非自增），手工分配主键。
 * - enabled: 0=弃用, 1=启用
 */
export const tDepartment = pgTable('t_department', {
  id: bigint('id', { mode: 'number' }).default(0).notNull().primaryKey(), // D 盘: id bigint NOT NULL DEFAULT 0
  code: varchar('code', { length: 50 }).notNull(), // D 盘: code varchar(50)
  name: varchar('name', { length: 50 }).notNull(), // D 盘: name varchar(50)
  shortName: varchar('short_name', { length: 50 }).default('').notNull(), // D 盘: short_name varchar(50) DEFAULT ''
  enabled: boolean('enabled').default(true).notNull(), // D 盘: enabled tinyint DEFAULT 1
  createTime: timestamp('create_time', { withTimezone: true }).defaultNow(),
  updateTime: timestamp('update_time', { withTimezone: true }).defaultNow(),
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠