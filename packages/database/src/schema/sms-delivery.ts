import { pgTable, uuid, varchar, text, timestamp, index, uniqueIndex } from 'drizzle-orm/pg-core';



const smsDeliveryLogs = pgTable(
  'sms_delivery_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    provider: varchar('provider', { length: 16 }).notNull(), // tencent/aliyun/proxy/none
    category: varchar('category', { length: 16 }).notNull(), // code/notice/marketing
    templateKey: varchar('template_key', { length: 48 }), // 业务用途 key(验证码场景/通知 key)
    templateId: varchar('template_id', { length: 64 }), // 云侧模板 ID
    phone: varchar('phone', { length: 32 }).notNull(), // 归一后的 11 位裸号(仅内部回执对账)
    phoneHash: varchar('phone_hash', { length: 64 }), // sha256(明文号码),台账号码保护/排障索引
    phoneMasked: varchar('phone_masked', { length: 32 }), // 138****8888,列表接口只出这一列
    status: varchar('status', { length: 16 }).notNull(), // accepted/failed/suppressed/delivered/delivery_failed
    reason: varchar('reason', { length: 160 }), // 只放错误码/配置键,不放自由文本
    requestId: varchar('request_id', { length: 96 }), // 腾讯云 RequestId / 阿里云 BizId
    serialNo: varchar('serial_no', { length: 96 }), // 腾讯云 SerialNo(状态回执对账用)
    bizType: varchar('biz_type', { length: 48 }), // 业务标识,如 orders/notifications
    bizId: varchar('biz_id', { length: 96 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    phoneCreatedIdx: index('sms_delivery_logs_phone_created_idx').on(t.phone, t.createdAt),
    phoneHashIdx: index('sms_delivery_logs_phone_hash_idx').on(t.phoneHash),
    bizIdx: index('sms_delivery_logs_biz_idx').on(t.bizType, t.bizId),
    requestIdx: index('sms_delivery_logs_request_idx').on(t.requestId),
    serialIdx: index('sms_delivery_logs_serial_idx').on(t.serialNo),
    statusCreatedIdx: index('sms_delivery_logs_status_created_idx').on(t.status, t.createdAt),
    categoryCreatedIdx: index('sms_delivery_logs_category_created_idx').on(t.category, t.createdAt),
  }),
)

const smsUnsubscribes = pgTable(
  'sms_unsubscribes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    phone: varchar('phone', { length: 32 }).notNull(),
    phoneHash: varchar('phone_hash', { length: 64 }),
    phoneMasked: varchar('phone_masked', { length: 32 }),
    reason: varchar('reason', { length: 160 }),
    rawContent: text('raw_content'), // 触发退订的回复原文
    source: varchar('source', { length: 16 }).notNull().default('reply'), // reply/admin/manual
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    phoneUnique: uniqueIndex('sms_unsubscribes_phone_unique').on(t.phone),
    phoneHashIdx: index('sms_unsubscribes_phone_hash_idx').on(t.phoneHash),
  }),
)

export type SmsDeliveryLog = typeof smsDeliveryLogs.$inferSelect
export type SmsUnsubscribe = typeof smsUnsubscribes.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠