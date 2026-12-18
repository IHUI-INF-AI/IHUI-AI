// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 手动执行：pnpm exec tsx scripts/gen-ui-preview.ts
 * 产物：apps/web/.gen-ui-preview/configs-spec.html（不依赖 Next/DB，可直接浏览器打开）
 */

import fs from 'node:fs'
import path from 'node:path'
import { configsSpec } from '../src/gen-ui/demo/configs.page'
import { parseSpecText } from '../src/gen-ui/generator/ai-contract'
import { generateFromGenTable, type GenTablePayload } from '../src/gen-ui/generator/from-gen-table'
import { compileSpec } from '../src/gen-ui/spec/compile'
import { lookupMessage, summarizeValidation, validateSpec } from '../src/gen-ui/spec/validate'
import { renderPreviewHtml } from '../src/gen-ui/preview/static-preview'

function loadCatalog(): Record<string, unknown> | null {
  const cwd = process.cwd()
  const candidates = [
    path.resolve(cwd, '../../packages/i18n/messages/web/zh-CN.json'),
    path.resolve(cwd, 'packages/i18n/messages/web/zh-CN.json'),
  ]
  const hit = candidates.find((candidate) => fs.existsSync(candidate))
  if (!hit) return null
  return JSON.parse(fs.readFileSync(hit, 'utf8')) as Record<string, unknown>
}

const rows: Record<string, unknown>[] = [
  {
    id: 'c1',
    key: 'site.name',
    value: '智汇AI',
    type: 'string',
    category: 'general',
    isPublic: true,
  },
  {
    id: 'c2',
    key: 'site.description',
    value: '一站式 AI 工作平台，覆盖对话、Agent、知识与交付物。',
    type: 'string',
    category: 'general',
    isPublic: true,
  },
  {
    id: 'c3',
    key: 'mail.smtp.host',
    value: 'smtp.aizhs.top',
    type: 'string',
    category: 'mail',
    isPublic: false,
  },
  {
    id: 'c4',
    key: 'storage.driver',
    value: 'oss',
    type: 'string',
    category: 'storage',
    isPublic: false,
  },
  {
    id: 'c5',
    key: 'security.captcha.enabled',
    value: true,
    type: 'boolean',
    category: 'security',
    isPublic: false,
  },
  {
    id: 'c6',
    key: 'payment.alipay.appId',
    value: '2021000000000000',
    type: 'string',
    category: 'payment',
    isPublic: false,
  },
  {
    id: 'c7',
    key: 'ai.default.model',
    value: 'gpt-5',
    type: 'string',
    category: 'ai',
    isPublic: true,
  },
  {
    id: 'c8',
    key: 'system.maintenance',
    value: false,
    type: 'boolean',
    category: 'system',
    isPublic: false,
  },
  {
    id: 'c9',
    key: 'ai.routing.fallback',
    value: '{"provider":"backup","weight":2}',
    type: 'json',
    category: 'ai',
    isPublic: false,
  },
]

const catalog = loadCatalog()
const result = validateSpec(configsSpec, { catalog })
process.stdout.write(`${summarizeValidation(result)}\n`)

if (!result.spec) {
  process.stderr.write('spec 校验失败，无法生成预览\n')
  process.exit(1)
}

const translate = (key: string, fallback?: string) =>
  lookupMessage(catalog ?? {}, key) ?? fallback ?? key
const compiled = compileSpec(result.spec, translate)
const html = renderPreviewHtml({
  spec: result.spec,
  compiled,
  rows,
  errors: result.errors,
  warnings: result.warnings,
})

const outDir = path.resolve(process.cwd(), '.gen-ui-preview')
fs.mkdirSync(outDir, { recursive: true })
const outFile = path.join(outDir, 'configs-spec.html')
fs.writeFileSync(outFile, html, 'utf8')

process.stdout.write(`\n=== 手写 spec（admin.configs）===\n`)
process.stdout.write(`预览：${outFile}\n`)
process.stdout.write(
  `组件数：${result.spec.columns.length} 列 / ${result.spec.filters.length} 筛选 / ${result.spec.form.fields.length} 表单字段 / ${result.spec.actions.length} 动作\n`,
)

// ─────────────────────────────────────────────────────────────
// 第二份：从「表结构」自动生成的 spec（验证生成器 → 渲染整条链路）
// ─────────────────────────────────────────────────────────────

/** 形状照抄 GET /api/gen-table/tables/:id → { table, columns } */
const carouselPayload: GenTablePayload = {
  table: {
    tableName: 'sys_carousel',
    tableComment: '轮播图',
    businessName: 'carousel',
    moduleName: 'system',
  },
  columns: [
    { columnName: 'id', columnType: 'uuid', isPk: '1', isRequired: '1', isList: '0', isEdit: '0' },
    {
      columnName: 'title',
      columnComment: '标题',
      columnType: 'varchar',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
      isQuery: '1',
    },
    {
      columnName: 'image_url',
      columnComment: '图片地址',
      columnType: 'varchar',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
    },
    {
      columnName: 'link_url',
      columnComment: '跳转链接',
      columnType: 'varchar',
      isRequired: '0',
      isList: '1',
      isEdit: '1',
    },
    {
      columnName: 'status',
      columnComment: '状态',
      columnType: 'varchar',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
      isQuery: '1',
      htmlType: 'select',
      dictType: 'carousel_status',
    },
    {
      columnName: 'sort_order',
      columnComment: '排序',
      columnType: 'int4',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
      sort: 1,
    },
    {
      columnName: 'is_active',
      columnComment: '是否启用',
      columnType: 'bool',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
    },
    {
      columnName: 'start_at',
      columnComment: '开始时间',
      columnType: 'timestamptz',
      isRequired: '0',
      isList: '1',
      isEdit: '1',
    },
    {
      columnName: 'metadata',
      columnComment: '扩展信息',
      columnType: 'jsonb',
      isRequired: '0',
      isList: '0',
      isEdit: '1',
    },
    {
      columnName: 'created_at',
      columnComment: '创建时间',
      columnType: 'timestamptz',
      isRequired: '1',
      isList: '0',
      isEdit: '0',
    },
    {
      columnName: 'updated_at',
      columnComment: '更新时间',
      columnType: 'timestamptz',
      isRequired: '1',
      isList: '0',
      isEdit: '0',
    },
  ],
}

const carouselRows: Record<string, unknown>[] = [
  {
    id: 'r1',
    title: '双十一主会场',
    image_url: 'https://cdn.aizhs.top/banner/1111.webp',
    link_url: '/promo/1111',
    status: 'published',
    sort_order: 1,
    is_active: true,
    start_at: '2026-11-01T00:00:00Z',
    metadata: '{"channel":"web"}',
  },
  {
    id: 'r2',
    title: 'AI 工作台新版上线',
    image_url: 'https://cdn.aizhs.top/banner/agent2.webp',
    link_url: '/agents',
    status: 'published',
    sort_order: 2,
    is_active: true,
    start_at: '2026-11-10T00:00:00Z',
    metadata: '{"channel":"web,app"}',
  },
  {
    id: 'r3',
    title: '企业版试用招募',
    image_url: 'https://cdn.aizhs.top/banner/enterprise.webp',
    link_url: '/enterprise',
    status: 'draft',
    sort_order: 3,
    is_active: false,
    start_at: null,
    metadata: null,
  },
  {
    id: 'r4',
    title: '国庆活动（已结束）',
    image_url: 'https://cdn.aizhs.top/banner/1001.webp',
    link_url: '/promo/1001',
    status: 'archived',
    sort_order: 4,
    is_active: false,
    start_at: '2026-10-01T00:00:00Z',
    metadata: '{"channel":"web"}',
  },
]

const generated = generateFromGenTable(carouselPayload, {
  dictionaries: { carousel_status: ['draft', 'published', 'archived'] },
})
const generatedResult = validateSpec(generated.spec, {
  catalog,
  extraCapabilities: generated.capabilities.map((capability) => capability.id),
})

if (!generatedResult.spec) {
  process.stderr.write('生成器产出的 spec 未通过校验\n')
  process.exit(1)
}

const generatedCompiled = compileSpec(generatedResult.spec, translate)
const generatedHtml = renderPreviewHtml({
  spec: generatedResult.spec,
  compiled: generatedCompiled,
  rows: carouselRows,
  errors: generatedResult.errors,
  warnings: generatedResult.warnings,
})
const generatedFile = path.join(outDir, 'carousel-generated.html')
fs.writeFileSync(generatedFile, generatedHtml, 'utf8')

process.stdout.write(`\n=== 生成器（sys_carousel → spec）===\n`)
process.stdout.write(
  `跳过列：${generated.skipped.map((item) => `${item.column}(${item.reason})`).join('、') || '无'}\n`,
)
process.stdout.write(`生成判断：${generated.notes.join('；') || '无'}\n`)
process.stdout.write(
  `能力定义：${generated.capabilities.map((capability) => capability.id).join('、')}\n`,
)
process.stdout.write(
  `校验：${generatedResult.ok ? 'PASS' : 'FAIL'}，警告 ${generatedResult.warnings.length} 条\n`,
)
process.stdout.write(`预览：${generatedFile}\n`)

// ─────────────────────────────────────────────────────────────
// 第三份：同一张表走「通用数据接口」模式（gen.<table> → /api/gen-data/<table>）
// ─────────────────────────────────────────────────────────────

const genericGenerated = generateFromGenTable(carouselPayload, {
  dictionaries: { carousel_status: ['draft', 'published', 'archived'] },
  generic: true,
})
const genericResult = validateSpec(genericGenerated.spec, { catalog })
if (!genericResult.spec) {
  process.stderr.write('通用模式产出的 spec 未通过校验\n')
  process.exit(1)
}
const genericCompiled = compileSpec(genericResult.spec, translate)
const genericHtml = renderPreviewHtml({
  spec: genericResult.spec,
  compiled: genericCompiled,
  rows: carouselRows,
  errors: genericResult.errors,
  warnings: genericResult.warnings,
})
const genericFile = path.join(outDir, 'carousel-generic.html')
fs.writeFileSync(genericFile, genericHtml, 'utf8')

process.stdout.write(`\n=== 通用模式（gen.sys_carousel）===\n`)
process.stdout.write(`spec id：${genericGenerated.spec.id}\n`)
process.stdout.write(
  `能力：${genericGenerated.capabilities.map((capability) => `${capability.id} → ${capability.method} ${capability.pathTemplate}`).join('；')}\n`,
)
process.stdout.write(`校验：${genericResult.ok ? 'PASS' : 'FAIL'}，无需额外注册能力\n`)
process.stdout.write(`预览：${genericFile}\n`)

// ─────────────────────────────────────────────────────────────
// 第四份：模拟「模型返回的整段文本」→ ai-contract 抠 JSON → 校验 → 页面
// （不调模型，验证的是合同层与解析容错；文本故意带解释和代码块）
// ─────────────────────────────────────────────────────────────

const modelOutput = `好的，按你的需求生成如下页面配置（CRUD，含 tabs 筛选与二次确认）：

\`\`\`json
{
  "version": "1.0",
  "id": "ai.sys_notice",
  "title": { "key": "admin.notice.title", "fallback": "公告管理" },
  "subtitle": { "key": "admin.notice.subtitle", "fallback": "AI 根据需求生成：列表 / 筛选 / 表单 / 删除确认" },
  "primaryKey": "id",
  "list": { "capability": "gen.sys_notice.list" },
  "columns": [
    { "key": "title", "label": { "key": "admin.notice.colTitle", "fallback": "标题" }, "format": "text", "align": "left", "sortable": true },
    { "key": "level", "label": { "key": "admin.notice.colLevel", "fallback": "级别" }, "format": "badge", "align": "center", "sortable": false, "valueLabels": { "info": { "key": "admin.notice.levelInfo", "fallback": "通知" }, "warning": { "key": "admin.notice.levelWarning", "fallback": "警告" }, "critical": { "key": "admin.notice.levelCritical", "fallback": "紧急" } } },
    { "key": "published", "label": { "key": "admin.notice.colPublished", "fallback": "已发布" }, "format": "boolean", "align": "center", "sortable": false, "valueLabels": { "true": { "key": "admin.notice.yes", "fallback": "是" }, "false": { "key": "admin.notice.no", "fallback": "否" } } },
    { "key": "publish_at", "label": { "key": "admin.notice.colPublishAt", "fallback": "发布时间" }, "format": "date", "align": "left", "sortable": true }
  ],
  "filters": [
    { "key": "level", "param": "level", "kind": "tabs", "scope": "client", "label": { "key": "admin.notice.filterLevel", "fallback": "级别" }, "allLabel": { "key": "admin.notice.all", "fallback": "全部" }, "options": [
      { "value": "info", "label": { "key": "admin.notice.levelInfo", "fallback": "通知" } },
      { "value": "warning", "label": { "key": "admin.notice.levelWarning", "fallback": "警告" } },
      { "value": "critical", "label": { "key": "admin.notice.levelCritical", "fallback": "紧急" } }
    ] }
  ],
  "form": {
    "fields": [
      { "key": "title", "label": { "key": "admin.notice.fieldTitle", "fallback": "标题" }, "kind": "text", "required": true, "colSpan": 2, "maxLength": 120 },
      { "key": "level", "label": { "key": "admin.notice.fieldLevel", "fallback": "级别" }, "kind": "select", "required": true, "colSpan": 1, "options": [
        { "value": "info", "label": { "key": "admin.notice.levelInfo", "fallback": "通知" } },
        { "value": "warning", "label": { "key": "admin.notice.levelWarning", "fallback": "警告" } },
        { "value": "critical", "label": { "key": "admin.notice.levelCritical", "fallback": "紧急" } }
      ] },
      { "key": "publish_at", "label": { "key": "admin.notice.fieldPublishAt", "fallback": "发布时间" }, "kind": "date", "required": false, "colSpan": 1 },
      { "key": "content", "label": { "key": "admin.notice.fieldContent", "fallback": "正文" }, "kind": "textarea", "required": true, "colSpan": 2 },
      { "key": "published", "label": { "key": "admin.notice.fieldPublished", "fallback": "已发布" }, "kind": "boolean", "required": false, "colSpan": 1 }
    ],
    "createTitle": { "key": "admin.notice.createTitle", "fallback": "新建公告" },
    "editTitle": { "key": "admin.notice.editTitle", "fallback": "编辑公告" },
    "submit": { "key": "admin.notice.submit", "fallback": "保存" }
  },
  "actions": [
    { "id": "create", "label": { "key": "admin.notice.create", "fallback": "新建" }, "capability": "gen.sys_notice.create" },
    { "id": "update", "label": { "key": "admin.notice.update", "fallback": "编辑" }, "capability": "gen.sys_notice.update" },
    { "id": "delete", "label": { "key": "admin.notice.delete", "fallback": "删除" }, "capability": "gen.sys_notice.delete", "confirm": { "key": "admin.notice.deleteConfirm", "fallback": "确认删除这条公告？" } }
  ],
  "texts": {
    "loading": { "key": "admin.notice.loading", "fallback": "加载中" },
    "empty": { "key": "admin.notice.empty", "fallback": "暂无公告" },
    "error": { "key": "admin.notice.error", "fallback": "加载失败" },
    "searchPlaceholder": { "key": "admin.notice.search", "fallback": "搜索标题或正文" }
  },
  "pagination": { "mode": "client", "pageSize": 10 }
}
\`\`\`

字段名已按 sys_notice 的真实列对齐；如需把「级别」改成字典驱动告诉我。`

const parsedAi = parseSpecText(modelOutput, { catalog })
if (!parsedAi.spec) {
  process.stderr.write(`AI 合同层解析失败：${parsedAi.errors.join('；')}\n`)
  process.exit(1)
}
const aiCompiled = compileSpec(parsedAi.spec, translate)
const aiRows: Record<string, unknown>[] = [
  {
    id: 'n1',
    title: '系统将于周六凌晨升级',
    level: 'warning',
    published: true,
    publish_at: '2026-11-20T02:00:00Z',
  },
  {
    id: 'n2',
    title: 'AI 工作台 2.0 上线',
    level: 'info',
    published: true,
    publish_at: '2026-11-10T10:00:00Z',
  },
  {
    id: 'n3',
    title: '检测到异常登录策略需复核',
    level: 'critical',
    published: false,
    publish_at: null,
  },
]
const aiHtml = renderPreviewHtml({
  spec: parsedAi.spec,
  compiled: aiCompiled,
  rows: aiRows,
  errors: parsedAi.errors,
  warnings: parsedAi.warnings,
})
const aiFile = path.join(outDir, 'ai-notice.html')
fs.writeFileSync(aiFile, aiHtml, 'utf8')

process.stdout.write(`\n=== AI 合同层（模型文本 → spec → 页面）===\n`)
process.stdout.write(
  `提取结果：${parsedAi.ok ? 'PASS' : 'FAIL'}，错误 ${parsedAi.errors.length} 条 / 警告 ${parsedAi.warnings.length} 条\n`,
)
process.stdout.write(
  `spec id：${parsedAi.spec.id}，能力：${parsedAi.spec.actions.map((action) => action.capability).join('、')}\n`,
)
process.stdout.write(`预览：${aiFile}\n`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
