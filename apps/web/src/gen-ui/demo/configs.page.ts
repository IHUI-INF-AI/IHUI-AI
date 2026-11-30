// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * admin/configs 的 spec（手写版，等价于现有 454 行前端代码）
 *
 * 它替换的是：
 *   page.tsx(126) + ConfigTable.tsx(119) + ConfigDialog.tsx(147) + ConfigFilter.tsx(35)
 *   + helpers.ts(46) + types.ts(24)
 *
 * 注意：这里刻意复刻了现有页面依赖的 `admin.configs.categories.*` / `admin.configs.types.*`，
 * 而这 11 个 key 在 packages/i18n/messages/web/*.json 里其实并不存在 ——
 * 现有页面 t(`categories.${c}`) 会直接渲染出 key 字符串。交给 validate.ts 一跑就能看见。
 */

import type { CrudSpecInput } from '../spec/schema'

const CATEGORIES = ['general', 'mail', 'storage', 'security', 'payment', 'ai', 'system'] as const
const CATEGORY_FALLBACK: Record<(typeof CATEGORIES)[number], string> = {
  general: '通用',
  mail: '邮件',
  storage: '存储',
  security: '安全',
  payment: '支付',
  ai: 'AI',
  system: '系统',
}

const TYPES = ['string', 'number', 'boolean', 'json'] as const
const TYPE_FALLBACK: Record<(typeof TYPES)[number], string> = {
  string: 'string',
  number: 'number',
  boolean: 'boolean',
  json: 'json',
}

export const configsSpec = {
  version: '1.0',
  id: 'admin.configs',
  title: { key: 'admin.configs.title' },
  subtitle: { key: 'admin.configs.subtitle' },
  permission: 'admin:configs:manage',

  list: {
    capability: 'admin.configs.list',
    itemsPath: 'list',
  },

  columns: [
    {
      key: 'key',
      label: { key: 'admin.configs.colKey' },
      format: 'code',
      sortable: true,
      width: '28%',
    },
    { key: 'value', label: { key: 'admin.configs.colValue' }, format: 'truncate' },
    { key: 'type', label: { key: 'admin.configs.colType' }, format: 'badge' },
    {
      key: 'category',
      label: { key: 'admin.configs.colCategory' },
      format: 'badge',
      valueLabels: Object.fromEntries(
        CATEGORIES.map((category) => [
          category,
          { key: `admin.configs.categories.${category}`, fallback: CATEGORY_FALLBACK[category] },
        ]),
      ),
    },
    {
      key: 'isPublic',
      label: { key: 'admin.configs.colPublic' },
      format: 'boolean',
      align: 'center',
      width: '10%',
      valueLabels: {
        true: { key: 'admin.configs.public' },
        false: { key: 'admin.configs.private' },
      },
    },
  ],

  filters: [
    {
      key: 'category',
      param: 'category',
      kind: 'tabs',
      scope: 'client',
      allLabel: { key: 'admin.configs.allCategories' },
      options: CATEGORIES.map((category) => ({
        value: category,
        label: {
          key: `admin.configs.categories.${category}`,
          fallback: CATEGORY_FALLBACK[category],
        },
      })),
    },
  ],

  form: {
    createTitle: { key: 'admin.configs.createTitle' },
    editTitle: { key: 'admin.configs.editTitle' },
    submit: { key: 'admin.configs.save' },
    fields: [
      {
        key: 'key',
        label: { key: 'admin.configs.fieldKey' },
        kind: 'text',
        required: true,
        placeholder: { key: 'admin.configs.keyPlaceholder' },
        colSpan: 2,
      },
      {
        key: 'value',
        label: { key: 'admin.configs.fieldValue' },
        kind: 'textarea',
        required: true,
        placeholder: { key: 'admin.configs.valuePlaceholder' },
        mono: true,
        colSpan: 2,
      },
      {
        key: 'type',
        label: { key: 'admin.configs.fieldType' },
        kind: 'radio',
        colSpan: 1,
        options: TYPES.map((type) => ({
          value: type,
          label: { key: `admin.configs.types.${type}`, fallback: TYPE_FALLBACK[type] },
        })),
        defaultValue: 'string',
      },
      {
        key: 'category',
        label: { key: 'admin.configs.fieldCategory' },
        kind: 'select',
        colSpan: 1,
        options: CATEGORIES.map((category) => ({
          value: category,
          label: {
            key: `admin.configs.categories.${category}`,
            fallback: CATEGORY_FALLBACK[category],
          },
        })),
        defaultValue: 'general',
      },
      {
        key: 'description',
        label: { key: 'admin.configs.fieldDescription' },
        kind: 'text',
        placeholder: { key: 'admin.configs.descriptionPlaceholder' },
        colSpan: 2,
      },
      {
        key: 'isPublic',
        label: { key: 'admin.configs.fieldPublic' },
        kind: 'boolean',
        colSpan: 1,
        defaultValue: false,
      },
    ],
  },

  actions: [
    {
      id: 'create',
      label: { key: 'admin.configs.create' },
      capability: 'admin.configs.create',
    },
    {
      id: 'update',
      label: { key: 'admin.configs.edit' },
      capability: 'admin.configs.update',
    },
    {
      id: 'delete',
      label: { key: 'admin.configs.delete' },
      capability: 'admin.configs.delete',
      confirm: { key: 'admin.configs.deleteConfirm' },
    },
  ],

  texts: {
    loading: { key: 'admin.configs.loading' },
    empty: { key: 'admin.configs.noData' },
    error: { key: 'common.loadFailed' },
    create: { key: 'admin.configs.create' },
    actions: { key: 'admin.configs.colActions' },
  },

  pagination: { mode: 'client', pageSize: 20 },
} satisfies CrudSpecInput
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
