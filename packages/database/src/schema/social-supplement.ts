import { pgTable, bigserial, bigint, varchar, text, boolean, timestamp, index } from 'drizzle-orm/pg-core';


// ---------------------------------------------------------------------------
// 私信
// ---------------------------------------------------------------------------

/**
 * 私信表（D 盘: t_private_letter）
 * 用户之间的私信记录。
 * isRead: 0=未读, 1=已读。
 */
export const tPrivateLetter = pgTable(
  't_private_letter',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    senderId: varchar('sender_id', { length: 100 }).notNull(), // D 盘: sender_id varchar(100)
    receiverId: varchar('receiver_id', { length: 100 }).notNull(), // D 盘: receiver_id varchar(100)
    content: text('content').notNull(), // D 盘: content text
    readTime: timestamp('read_time', { withTimezone: true }), // D 盘: read_time timestamp NULL
    isRead: boolean('is_read').default(false).notNull(), // D 盘: is_read tinyint DEFAULT 0
    status: varchar('status', { length: 30 }).notNull(), // D 盘: status varchar(30)
    createTime: timestamp('create_time', { withTimezone: true }).defaultNow(),
    updateTime: timestamp('update_time', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    senderIdx: index('t_private_letter_sender_idx').on(t.senderId),
    receiverIdx: index('t_private_letter_receiver_idx').on(t.receiverId),
  }),
)

// ---------------------------------------------------------------------------
// 内容索引
// ---------------------------------------------------------------------------

/**
 * 可搜索内容表（D 盘: t_content）
 * 与 search_content 类似但字段更简，记录可被检索的主题元信息。
 */
export const tContent = pgTable(
  't_content',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    topicId: bigint('topic_id', { mode: 'number' }).notNull(), // D 盘: topic_id bigint
    topicTitle: varchar('topic_title', { length: 2000 }).notNull(), // D 盘: topic_title varchar(2000)
    topicType: varchar('topic_type', { length: 50 }).notNull(), // D 盘: topic_type varchar(50)
    createTime: timestamp('create_time', { withTimezone: true }).defaultNow(),
    updateTime: timestamp('update_time', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    topicIdx: index('t_content_topic_idx').on(t.topicId, t.topicType),
    typeIdx: index('t_content_type_idx').on(t.topicType),
  }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠