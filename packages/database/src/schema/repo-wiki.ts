import { pgTable, uuid, varchar, text, integer, timestamp, index } from 'drizzle-orm/pg-core';


/**
 * Repo Wiki 文档表。
 *
 * - userId: 所属用户(NULL = 全局 wiki,所有登录用户可见)
 * - repoName: 仓库名(用户输入或文件夹名)
 * - kind: 文档类型('overview' | 'module')
 * - modulePath: 模块路径(kind='module' 时必填,如 'apps/api')
 * - title: 文档标题(展示用)
 * - content: LLM 生成的 markdown 正文
 * - model: 生成时使用的 LLM 模型名
 * - fileCount: 生成该文档时实际采样的文件数
 * - generatedAt: 生成时间(与 createdAt 语义区分:重新生成会产生新行)
 */
export const repoWikiDocs = pgTable(
  'repo_wiki_docs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id'),
    repoName: varchar('repo_name', { length: 200 }).notNull(),
    kind: varchar('kind', { length: 20 }).notNull().default('overview'),
    modulePath: varchar('module_path', { length: 500 }),
    title: varchar('title', { length: 300 }).notNull(),
    content: text('content').notNull(),
    model: varchar('model', { length: 128 }),
    fileCount: integer('file_count').notNull().default(0),
    generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userRepoIdx: index('ix_repo_wiki_docs_user_repo').on(t.userId, t.repoName),
  }),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
