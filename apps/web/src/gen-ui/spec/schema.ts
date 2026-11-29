// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CrudSpec 协议 v1.0（POC）
 *
 * 设计口径（只做三件事，别扩）：
 *  1. spec 是**纯数据**：不含 JS、不含 URL、不含 SQL。所有可执行面都在渲染器与能力注册表。
 *  2. 文案一律是 i18n key + 可选 fallback：本仓 5 语言（zh-CN/zh-TW/en/ja/ko），
 *     硬编码中文会让生成物在多语言下直接失效（见 validate.ts 的 key 校验）。
 *  3. 白名单：字段控件类型、列格式、筛选类型、动作种类都在这里锁定；
 *     AI 只能在这些枚举内组合，不能新增渲染行为。
 */

import { z } from 'zod'

/** 表单控件类型白名单（渲染器 registry 的 key） */
export const FIELD_KINDS = [
  'text',
  'textarea',
  'number',
  'boolean',
  'select',
  'radio',
  'date',
  'datetime',
  'time',
  'json',
] as const

/** 列渲染格式白名单 */
export const COLUMN_FORMATS = [
  'text',
  'code',
  'badge',
  'boolean',
  'date',
  'datetime',
  'time',
  'number',
  'truncate',
] as const

/** 筛选器形态白名单 */
export const FILTER_KINDS = ['tabs', 'select', 'search'] as const

/** 动作种类白名单（POC 只开放增改删三个标准动作） */
export const CRUD_ACTIONS = ['create', 'update', 'delete'] as const

/** i18n 文案引用：key 必填，fallback 用于 key 缺失时的可见降级 */
export const labelSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(160)
    .regex(
      /^[A-Za-z0-9_]+(?:[.-][A-Za-z0-9_]+)*$/,
      'i18n key 必须是点分标识符（如 admin.configs.title）',
    ),
  fallback: z.string().min(1).max(200).optional(),
})
export type SpecLabel = z.infer<typeof labelSchema>

const optionSchema = z.object({
  value: z.string().min(1).max(200),
  label: labelSchema,
})
export type SpecOption = z.infer<typeof optionSchema>

export const columnSchema = z.object({
  /** 行数据字段名 */
  key: z.string().min(1).max(120),
  label: labelSchema,
  format: z.enum(COLUMN_FORMATS).default('text'),
  align: z.enum(['left', 'center', 'right']).default('left'),
  /** 列宽，只接受像素/相对单位，禁止 calc()/表达式 */
  width: z
    .string()
    .regex(/^\d+(px|rem|em|%)$/, '列宽只接受 12px / 10rem / 20% 这类字面量')
    .optional(),
  sortable: z.boolean().default(false),
  /** 值 → 文案映射（badge / boolean 列用），键是数据值的字符串形式 */
  valueLabels: z.record(z.string(), labelSchema).optional(),
})
export type SpecColumn = z.infer<typeof columnSchema>

export const filterSchema = z.object({
  /** 行数据字段名（客户端筛选用） */
  key: z.string().min(1).max(120),
  /** 请求参数名（服务端筛选用） */
  param: z.string().min(1).max(120),
  kind: z.enum(FILTER_KINDS),
  /** client=前端过滤（默认，零接口风险）；server=作为请求参数下发 */
  scope: z.enum(['client', 'server']).default('client'),
  label: labelSchema.optional(),
  /** tabs 形态的“全部”按钮文案 */
  allLabel: labelSchema.optional(),
  options: z.array(optionSchema).min(1).optional(),
  placeholder: labelSchema.optional(),
})
export type SpecFilter = z.infer<typeof filterSchema>

export const formFieldSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, '字段名必须是标识符'),
  label: labelSchema,
  kind: z.enum(FIELD_KINDS).default('text'),
  required: z.boolean().default(false),
  placeholder: labelSchema.optional(),
  options: z.array(optionSchema).min(1).optional(),
  defaultValue: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
  mono: z.boolean().default(false),
  colSpan: z.union([z.literal(1), z.literal(2)]).default(1),
  maxLength: z.number().int().min(1).max(100_000).optional(),
})
export type SpecFormField = z.infer<typeof formFieldSchema>

export const actionSchema = z.object({
  id: z.enum(CRUD_ACTIONS),
  label: labelSchema,
  /** 能力 ID，必须命中 capabilities.ts 的白名单 */
  capability: z.string().min(1).max(120),
  /** 危险动作的二次确认文案 */
  confirm: labelSchema.optional(),
})
export type SpecAction = z.infer<typeof actionSchema>

export const paginationSchema = z.object({
  mode: z.enum(['none', 'client']).default('none'),
  pageSize: z.number().int().min(5).max(200).default(20),
})

export const crudSpecSchema = z.object({
  version: z.literal('1.0'),
  id: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9][a-z0-9._-]*$/, 'spec id 只能是小写字母/数字/点/下划线/短横线'),
  title: labelSchema,
  subtitle: labelSchema.optional(),
  /** 权限点：渲染器仅做 UI 隐藏，真正的判权必须在 API 侧 */
  permission: z.string().min(1).max(120).optional(),
  /** 主键列名：update/delete 的 :id 从这里取；缺省 id（生成器会写入真实主键） */
  primaryKey: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, 'primaryKey 必须是列名标识符')
    .default('id'),
  list: z.object({
    /** 列表能力 ID */
    capability: z.string().min(1).max(120),
    /** 静态请求参数（不含动态值） */
    params: z.record(z.string(), z.string()).optional(),
    /** 列表在响应里的位置：''=数组本身，'list'=data.list；缺省时按 list/items/data 兜底探测 */
    itemsPath: z.string().max(80).optional(),
  }),
  columns: z.array(columnSchema).min(1).max(30),
  filters: z.array(filterSchema).max(10),
  form: z.object({
    fields: z.array(formFieldSchema).min(1).max(40),
    createTitle: labelSchema,
    editTitle: labelSchema,
    submit: labelSchema,
  }),
  actions: z.array(actionSchema).max(6),
  texts: z.object({
    loading: labelSchema,
    empty: labelSchema,
    error: labelSchema,
    create: labelSchema.optional(),
    /** 操作列表头（默认「操作」） */
    actions: labelSchema.optional(),
    searchPlaceholder: labelSchema.optional(),
  }),
  pagination: paginationSchema.optional(),
})

/** 作者视图（default 字段可省略） */
export type CrudSpecInput = z.input<typeof crudSpecSchema>
/** 解析后视图（default 已补齐） */
export type CrudSpec = z.output<typeof crudSpecSchema>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
