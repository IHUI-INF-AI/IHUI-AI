import { pgTable, bigserial, bigint, varchar, timestamp, index } from 'drizzle-orm/pg-core';


// ---------------------------------------------------------------------------
// 可搜索内容索引
// ---------------------------------------------------------------------------

/**
 * 可搜索内容索引表（D 盘: search_content）
 * 与 search-contents.ts 中 search_contents（UUID 现代版）字段语义类似但主键类型不同。
 * D 盘版 bigint 自增；现代版 UUID。表名 search_content（单数）与现代版 search_contents（复数）不冲突。
 */
export const searchContent = pgTable(
  'search_content',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    topicId: bigint('topic_id', { mode: 'number' }).notNull(), // D 盘: topic_id bigint
    topicTitle: varchar('topic_title', { length: 2000 }).notNull(), // D 盘: topic_title varchar(2000)
    topicType: varchar('topic_type', { length: 50 }).notNull(), // D 盘: topic_type varchar(50)
    createTime: timestamp('create_time', { withTimezone: true }).defaultNow(),
    updateTime: timestamp('update_time', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    topicIdx: index('search_content_topic_idx').on(t.topicId, t.topicType),
    typeIdx: index('search_content_type_idx').on(t.topicType),
  }),
)
// 重命名为 LegacySearchContent 以避免与 search-contents.ts 中 SearchContent 类型冲突
export type LegacySearchContent = typeof searchContent.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠