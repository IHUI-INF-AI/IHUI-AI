// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { pgTable, bigserial, varchar, integer, text, timestamp, bigint, index } from 'drizzle-orm/pg-core';


export const genTable = pgTable(
  'gen_table',
  {
    tableId: bigserial('table_id', { mode: 'number' }).primaryKey(),
    tableName: varchar('table_name', { length: 200 }).default('').notNull(),
    tableComment: varchar('table_comment', { length: 500 }).default('').notNull(),
    subTableName: varchar('sub_table_name', { length: 200 }),
    subTableFkName: varchar('sub_table_fk_name', { length: 200 }),
    className: varchar('class_name', { length: 200 }).default('').notNull(),
    tplCategory: varchar('tpl_category', { length: 10 }).default('crud').notNull(),
    tplWebType: varchar('tpl_web_type', { length: 10 }).default('tailwind').notNull(),
    packageName: varchar('package_name', { length: 100 }).default('').notNull(),
    moduleName: varchar('module_name', { length: 100 }).default('').notNull(),
    businessName: varchar('business_name', { length: 100 }).default('').notNull(),
    functionName: varchar('function_name', { length: 500 }).default('').notNull(),
    functionAuthor: varchar('function_author', { length: 100 }).default('').notNull(),
    genType: varchar('gen_type', { length: 1 }).default('0').notNull(),
    genPath: varchar('gen_path', { length: 200 }),
    options: text('options'),
    createBy: varchar('create_by', { length: 64 }).default('').notNull(),
    createTime: timestamp('create_time', { withTimezone: true }).defaultNow().notNull(),
    updateBy: varchar('update_by', { length: 64 }).default('').notNull(),
    updateTime: timestamp('update_time', { withTimezone: true }).defaultNow().notNull(),
    remark: text('remark'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    createByIdx: index('ix_gen_table_create_by').on(t.createBy),
    updateByIdx: index('ix_gen_table_update_by').on(t.updateBy),
  }),
)

export const genTableColumn = pgTable(
  'gen_table_column',
  {
    columnId: bigserial('column_id', { mode: 'number' }).primaryKey(),
    tableId: bigint('table_id', { mode: 'number' }),
    columnName: varchar('column_name', { length: 200 }).default('').notNull(),
    columnComment: varchar('column_comment', { length: 1000 }).default('').notNull(),
    columnType: varchar('column_type', { length: 100 }).default('').notNull(),
    javaType: varchar('java_type', { length: 100 }).default('').notNull(),
    javaField: varchar('java_field', { length: 200 }).default('').notNull(),
    isPk: varchar('is_pk', { length: 1 }).default('0').notNull(),
    isIncrement: varchar('is_increment', { length: 1 }).default('0').notNull(),
    isRequired: varchar('is_required', { length: 1 }).default('0').notNull(),
    isInsert: varchar('is_insert', { length: 1 }).default('0').notNull(),
    isEdit: varchar('is_edit', { length: 1 }).default('0').notNull(),
    isList: varchar('is_list', { length: 1 }).default('0').notNull(),
    isQuery: varchar('is_query', { length: 1 }).default('0').notNull(),
    queryType: varchar('query_type', { length: 200 }).default('EQ').notNull(),
    htmlType: varchar('html_type', { length: 200 }).default('input').notNull(),
    dictType: varchar('dict_type', { length: 200 }).default('').notNull(),
    sort: integer('sort').default(0).notNull(),
    createBy: varchar('create_by', { length: 64 }).default('').notNull(),
    createTime: timestamp('create_time', { withTimezone: true }).defaultNow().notNull(),
    updateBy: varchar('update_by', { length: 64 }).default('').notNull(),
    updateTime: timestamp('update_time', { withTimezone: true }).defaultNow().notNull(),
    remark: text('remark'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    createByIdx: index('ix_gen_table_column_create_by').on(t.createBy),
    updateByIdx: index('ix_gen_table_column_update_by').on(t.updateBy),
  }),
)

export const tboxBean = pgTable(
  'tbox_bean',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    beanType: varchar('bean_type', { length: 50 }),
    beanData: text('bean_data'),
    status: integer('status').default(1).notNull(),
    createTime: timestamp('create_time', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index('ix_tbox_bean_status').on(t.status),
  }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
