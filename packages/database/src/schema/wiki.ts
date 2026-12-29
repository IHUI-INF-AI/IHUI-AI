import { pgTable, uuid, varchar, text, integer, timestamp, index } from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const WIKI_VISIBILITIES = ['private', 'public'] as const;
export type WikiVisibility = (typeof WIKI_VISIBILITIES)[number];

/**
 * 知识库空间（Wiki Space）。
 * visibility=public 时所有登录用户可读；private 仅 owner 可读。
 */
export const wikiSpaces = pgTable(
  'wiki_spaces',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 128 }).notNull(),
    description: varchar('description', { length: 500 }),
    ownerId: uuid('owner_id').references(() => users.id, { onDelete: 'set null' }),
    visibility: varchar('visibility', { length: 16 }).default('private').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    ownerIdx: index('wiki_spaces_owner_idx').on(t.ownerId),
  }),
);

export type WikiSpace = typeof wikiSpaces.$inferSelect;

/**
 * 知识库页面（树形）：parent_id 为空表示根页面；软删除落 deleted_at。
 */
export const wikiPages = pgTable(
  'wiki_pages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    spaceId: uuid('space_id')
      .references(() => wikiSpaces.id, { onDelete: 'cascade' })
      .notNull(),
    parentId: uuid('parent_id'),
    title: varchar('title', { length: 255 }).notNull(),
    content: text('content').default('').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
    visibility: varchar('visibility', { length: 16 }).default('inherit').notNull(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => ({
    spaceIdx: index('wiki_pages_space_idx').on(t.spaceId),
    parentIdx: index('wiki_pages_parent_idx').on(t.parentId),
  }),
);

export type WikiPage = typeof wikiPages.$inferSelect;

/**
 * 知识库页面历史版本：标题/正文变更前落一份快照，供版本列表、查看与回滚。
 */
export const wikiPageVersions = pgTable(
  'wiki_page_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pageId: uuid('page_id')
      .references(() => wikiPages.id, { onDelete: 'cascade' })
      .notNull(),
    spaceId: uuid('space_id')
      .references(() => wikiSpaces.id, { onDelete: 'cascade' })
      .notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    content: text('content').default('').notNull(),
    editedBy: uuid('edited_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    pageIdx: index('wiki_page_versions_page_idx').on(t.pageId),
  }),
);

export type WikiPageVersion = typeof wikiPageVersions.$inferSelect
