// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用平台共享契约：AppSpec、页面、区块、集合、字段、权限清单。

import { z } from 'zod'

// ---------------------------------------------------------------- constants ----

export const GEN_APP_STATUSES = ['draft', 'published', 'archived', 'deleted'] as const
export type GenAppStatus = (typeof GEN_APP_STATUSES)[number]

export const GEN_APP_ROLES = ['owner', 'data_manager', 'visitor'] as const
export type GenAppRole = (typeof GEN_APP_ROLES)[number]

export const GEN_APP_PAGE_KINDS = [
  'home',
  'list',
  'detail',
  'form',
  'success',
  'dashboard',
  'custom',
] as const
export type GenAppPageKind = (typeof GEN_APP_PAGE_KINDS)[number]

export const GEN_APP_BLOCK_TYPES = [
  'hero',
  'text',
  'image',
  'video',
  'card_grid',
  'divider',
  'rich_text',
  'markdown',
  'nav',
  'tabs',
  'form',
  'record_list',
  'record_detail',
  'table',
  'chart',
  'stat',
  'button',
  'modal',
  'custom_html',
  'custom_react',
] as const
export type GenAppBlockType = (typeof GEN_APP_BLOCK_TYPES)[number]

export const GEN_APP_FIELD_TYPES = [
  'text',
  'long_text',
  'number',
  'integer',
  'date',
  'datetime',
  'boolean',
  'phone',
  'email',
  'url',
  'select',
  'multi_select',
  'radio',
  'checkbox',
  'image',
  'file',
  'json',
  'relation',
  'formula',
] as const
export type GenAppFieldType = (typeof GEN_APP_FIELD_TYPES)[number]

export const GEN_APP_RECORD_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const
export type GenAppRecordStatus = (typeof GEN_APP_RECORD_STATUSES)[number]

export const GEN_APP_JOB_STATUSES = [
  'queued',
  'running',
  'succeeded',
  'failed',
  'cancelled',
] as const
export type GenAppJobStatus = (typeof GEN_APP_JOB_STATUSES)[number]

export const GEN_APP_JOB_TYPES = [
  'generate',
  'update',
  'schema_migration',
  'import',
  'compile',
  'publish',
] as const
export type GenAppJobType = (typeof GEN_APP_JOB_TYPES)[number]

export const GEN_APP_AI_DATA_ACCESS = ['none', 'aggregate', 'masked', 'full'] as const
export type GenAppAiDataAccess = (typeof GEN_APP_AI_DATA_ACCESS)[number]

// ------------------------------------------------------------------ theme ----

export const genAppThemeSchema = z.object({
  palette: z.string().min(1).max(64).default('education-green'),
  mode: z.enum(['light', 'dark', 'auto']).default('light'),
  radius: z.enum(['none', 'sm', 'md', 'lg', 'xl']).default('md'),
  font: z.string().max(64).optional(),
  custom: z.record(z.string(), z.unknown()).optional(),
})
export type GenAppTheme = z.infer<typeof genAppThemeSchema>

// ------------------------------------------------------------------ fields ----

export const genAppFieldOptionSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
  color: z.string().optional(),
})

export const genAppFieldValidationSchema = z.object({
  required: z.boolean().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  minLength: z.number().int().nonnegative().optional(),
  maxLength: z.number().int().positive().optional(),
  pattern: z.string().max(500).optional(),
  unique: z.boolean().optional(),
  message: z.string().max(200).optional(),
})
export type GenAppFieldValidation = z.infer<typeof genAppFieldValidationSchema>

export const genAppFieldSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, '字段 key 必须是合法标识符'),
  name: z.string().min(1).max(100),
  type: z.enum(GEN_APP_FIELD_TYPES),
  required: z.boolean().default(false),
  description: z.string().max(500).optional(),
  placeholder: z.string().max(200).optional(),
  defaultValue: z.unknown().optional(),
  options: z.array(genAppFieldOptionSchema).max(200).optional(),
  validation: genAppFieldValidationSchema.optional(),
  relation: z
    .object({
      collection: z.string().min(1).max(64),
      field: z.string().min(1).max(64).default('id'),
      multiple: z.boolean().default(false),
    })
    .optional(),
  formula: z.string().max(1000).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
})
export type GenAppField = z.infer<typeof genAppFieldSchema>

// -------------------------------------------------------------- collection ----

export const genAppCollectionSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, '集合 key 必须是合法标识符'),
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  fields: z.array(genAppFieldSchema).min(1).max(500),
  indexes: z.array(z.string().min(1).max(64)).max(100).default([]),
  permissions: z
    .object({
      visitorSubmit: z.boolean().default(true),
      visitorEditOwn: z.boolean().default(true),
      visitorViewOthers: z.boolean().default(false),
      dataManagerViewAll: z.boolean().default(true),
      requireReview: z.boolean().default(true),
    })
    .default({
      visitorSubmit: true,
      visitorEditOwn: true,
      visitorViewOthers: false,
      dataManagerViewAll: true,
      requireReview: true,
    }),
  meta: z.record(z.string(), z.unknown()).optional(),
})
export type GenAppCollection = z.infer<typeof genAppCollectionSchema>

// ----------------------------------------------------------------- blocks ----

export const genAppBlockSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(GEN_APP_BLOCK_TYPES),
  props: z.record(z.string(), z.unknown()).default({}),
  /** 仅 custom_html / custom_react 使用 */
  code: z.string().max(200_000).optional(),
  permissionManifest: z.string().max(64).optional(),
  hidden: z.boolean().default(false),
  meta: z.record(z.string(), z.unknown()).optional(),
})
export type GenAppBlock = z.infer<typeof genAppBlockSchema>

// ------------------------------------------------------------------- page ----

export const genAppPageSchema = z.object({
  id: z.string().min(1).max(64),
  path: z
    .string()
    .max(200)
    .regex(/^[a-zA-Z0-9\-_/]*$/, '页面路径只能包含字母、数字、-、_、/'),
  title: z.string().min(1).max(100),
  kind: z.enum(GEN_APP_PAGE_KINDS).default('custom'),
  nav: z
    .object({
      label: z.string().max(40).optional(),
      order: z.number().int().default(0),
      hidden: z.boolean().default(false),
    })
    .default({ order: 0, hidden: false }),
  blocks: z.array(genAppBlockSchema).max(200).default([]),
  meta: z.record(z.string(), z.unknown()).optional(),
})
export type GenAppPage = z.infer<typeof genAppPageSchema>

// ------------------------------------------------------------ permissions ----

export const genAppVisitorPermissionsSchema = z.object({
  submit: z.boolean().default(true),
  editOwn: z.boolean().default(true),
  viewOwn: z.boolean().default(true),
  viewOthers: z.boolean().default(false),
})
export type GenAppVisitorPermissions = z.infer<typeof genAppVisitorPermissionsSchema>

export const genAppDataManagerPermissionsSchema = z.object({
  viewAll: z.boolean().default(true),
  review: z.boolean().default(true),
  updateStatus: z.boolean().default(true),
  export: z.boolean().default(false),
})
export type GenAppDataManagerPermissions = z.infer<typeof genAppDataManagerPermissionsSchema>

export const genAppPermissionsSchema = z.object({
  visitor: genAppVisitorPermissionsSchema.default({
    submit: true,
    editOwn: true,
    viewOwn: true,
    viewOthers: false,
  }),
  dataManager: genAppDataManagerPermissionsSchema.default({
    viewAll: true,
    review: true,
    updateStatus: true,
    export: false,
  }),
})
export type GenAppPermissions = z.infer<typeof genAppPermissionsSchema>

// ---------------------------------------------------------- AI permission ----

export const genAppAiConfigSchema = z.object({
  dataAccess: z.enum(GEN_APP_AI_DATA_ACCESS).default('aggregate'),
  allowStatusChange: z.boolean().default(true),
  requireStatusConfirm: z.boolean().default(true),
  requirePublishConfirm: z.boolean().default(true),
  showTablesInChat: z.boolean().default(true),
})
export type GenAppAiConfig = z.infer<typeof genAppAiConfigSchema>

// ------------------------------------------------ custom code manifest ----

export const genAppCodeDataScopeSchema = z.object({
  collection: z.string().min(1).max(64),
  fields: z.array(z.string().min(1).max(64)).default([]),
  mode: z.enum(['none', 'aggregate', 'read', 'readwrite']).default('read'),
})

export const genAppPermissionManifestSchema = z.object({
  dataScopes: z.array(genAppCodeDataScopeSchema).max(100).default([]),
  network: z
    .object({
      enabled: z.boolean().default(false),
      allowedHosts: z.array(z.string().min(1).max(255)).max(100).default([]),
      requireApproval: z.boolean().default(true),
    })
    .default({ enabled: false, allowedHosts: [], requireApproval: true }),
  actions: z
    .array(z.enum(['submit', 'editOwn', 'updateStatus', 'publish', 'navigate', 'upload']))
    .max(20)
    .default([]),
  storage: z.enum(['none', 'asset']).default('none'),
})
export type GenAppPermissionManifest = z.infer<typeof genAppPermissionManifestSchema>

// ---------------------------------------------------------------- AppSpec ----

export const genAppSpecSchema = z.object({
  schemaVersion: z.literal(1),
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  icon: z.string().max(500).optional(),
  cover: z.string().max(500).optional(),
  theme: genAppThemeSchema.default({
    palette: 'education-green',
    mode: 'light',
    radius: 'md',
  }),
  pages: z.array(genAppPageSchema).min(1).max(100),
  collections: z.array(genAppCollectionSchema).max(100).default([]),
  permissions: genAppPermissionsSchema.default({
    visitor: { submit: true, editOwn: true, viewOwn: true, viewOthers: false },
    dataManager: { viewAll: true, review: true, updateStatus: true, export: false },
  }),
  ai: genAppAiConfigSchema.default({
    dataAccess: 'aggregate',
    allowStatusChange: true,
    requireStatusConfirm: true,
    requirePublishConfirm: true,
    showTablesInChat: true,
  }),
  meta: z.record(z.string(), z.unknown()).optional(),
})
export type GenAppSpec = z.infer<typeof genAppSpecSchema>

// --------------------------------------------------------------- summary ----

export const genAppSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  shortCode: z.string(),
  status: z.enum(GEN_APP_STATUSES),
  ownerId: z.uuid(),
  tenantId: z.uuid(),
  version: z.number().int().nonnegative(),
  pageCount: z.number().int().nonnegative(),
  collectionCount: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable().optional(),
})
export type GenAppSummary = z.infer<typeof genAppSummarySchema>

export const genAppListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(GEN_APP_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
})
export type GenAppListQuery = z.infer<typeof genAppListQuerySchema>

// --------------------------------------------------------------- helpers ----

export function isGenAppRole(value: string): value is GenAppRole {
  return (GEN_APP_ROLES as readonly string[]).includes(value)
}

export function isGenAppPageKind(value: string): value is GenAppPageKind {
  return (GEN_APP_PAGE_KINDS as readonly string[]).includes(value)
}

export function isGenAppBlockType(value: string): value is GenAppBlockType {
  return (GEN_APP_BLOCK_TYPES as readonly string[]).includes(value)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
