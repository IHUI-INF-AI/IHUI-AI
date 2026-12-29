#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 无限画布「全站界面」清单生成脚本。
 *
 * 把 apps/web 全站页面(唯一真相源 = apps/web/src/lib/ui-routes.generated.ts 的 UI_ROUTES)
 * 派生为无限画布能力目录可检索的界面清单:让「功能目录 56 个界面」之外的页面
 * (管理后台 / 设置 / 开发者 / 资讯 / 社区 …)也能被 AI 与用户在画布里搜到,并一键放进画布内嵌打开。
 *
 * 运行: node scripts/generate-canvas-web-screens.mjs
 *       node scripts/generate-canvas-web-screens.mjs --check   (只比对不写盘,不一致 exit 1)
 *
 * 规则:
 * - 排除登录/回调类页面(要凭据,不适合内嵌进画布)与多语言前缀(/en /ja /ko /zh-TW,与中文页重复);
 * - 管理后台页面的中文名优先取管理导航(admin-nav-groups.ts 的 labelKey)对应的 zh-CN 文案;
 * - 其余页面取路径末段作为可读标签;
 * - 输出 packages/shared/src/data/function-catalog/web-screens.generated.ts(自动生成,请勿手改),
 *   由 packages/shared/src/canvas/capabilities.ts 派生为 kind=screen 的能力条目。
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import * as prettier from 'prettier'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const routesFile = path.join(repoRoot, 'apps/web/src/lib/ui-routes.generated.ts')
const adminNavFile = path.join(repoRoot, 'apps/web/src/components/layout/admin-nav-groups.ts')
const zhLocaleFile = path.join(repoRoot, 'packages/i18n/messages/web/zh-CN.json')
const outFile = path.join(
  repoRoot,
  'packages/shared/src/data/function-catalog/web-screens.generated.ts',
)

/** 登录/回调页要凭据,不能内嵌进画布 */
const AUTH_FLOW_PATHS = new Set([
  '/login',
  '/forgot-password',
  '/callback',
  '/apple/callback',
  '/google/callback',
])
/** 多语言前缀页是中文页的重复版本,不重复收录 */
const LOCALE_PREFIX_RE = /^\/(en|ja|ko|zh-TW)(\/|$)/

/** 顶级分组中文名(检索与展示用;未登记的分组直接用原段) */
const GROUP_LABELS = {
  admin: '管理后台',
  compare: '对比',
  settings: '设置',
  edu: '教育',
  docs: '文档',
  developer: '开发者',
  learn: '学习',
  news: '资讯',
  'use-cases': '应用场景',
  community: '社区',
  publish: '发布',
  'edu-ai': '教育AI',
  agents: '智能体',
  models: '模型',
  hr: '人事',
  tools: '工具',
  distribution: '分发',
  chat: '对话',
  vip: '会员',
  member: '会员中心',
  'knowledge-base': '知识库',
  'feature-center': '功能中心',
  user: '个人中心',
  context: '上下文',
  'image-gen': '图像生成',
  'knowledge-rag': '知识问答',
  resources: '资源',
  assets: '资产',
  exam: '考试',
  legal: '法务',
  apps: '应用',
  memory: '记忆',
  subagents: '子智能体',
  spec: '规格',
  live: '直播',
  skills: '技能',
  'business-card': '名片',
  workflows: '工作流',
  company: '公司',
  certificate: '证书',
  oauth: '授权',
  plan: '计划',
  workspace: '工作区',
  enterprise: '企业',
  'app-square': '应用广场',
  tags: '标签',
  'ai-generation': 'AI 生成',
  recruitment: '招聘',
  help: '帮助',
  orders: '订单',
  teams: '团队',
  'agent-plan': '智能体计划',
  'ai-skills': 'AI 技能',
  activities: '活动',
  lecturers: '讲师',
  search: '搜索',
  master: '总台',
  refund: '退款',
  feedback: '反馈',
  onboarding: '上手引导',
  notifications: '通知',
  stock: '股票',
  personas: '角色',
  subscriptions: '订阅',
  schedule: '日程',
  'super-agent': '超级智能体',
  remote: '远程',
  ranking: '榜单',
  pricing: '定价',
  products: '产品',
  plugins: '插件',
  playground: '演练场',
  'mcp-store': 'MCP 商店',
  hospital: '医院',
  commission: '佣金',
  comments: '评论',
  checkin: '签到',
  'capability-market': '能力市场',
  artifacts: '产物',
  automations: '自动化',
  connectors: '连接器',
  dashboard: '仪表盘',
  'deep-research': '深度研究',
  design: '设计',
  drama: '短剧',
  favorites: '收藏',
  'finance-ai': '金融AI',
  'finance-accounting': '财务会计',
  'free-ai': '免费AI',
  following: '关注',
  invitations: '邀请',
  'knowledge-graph': '知识图谱',
  'knowledge-cards': '知识卡片',
  letters: '信件',
  login: '登录',
  'mcp-projects': 'MCP 项目',
  'media-tasks': '媒体任务',
  openclaw: 'OpenClaw',
}

function readRoutes() {
  const text = readFileSync(routesFile, 'utf8')
  const start = text.indexOf('export const UI_ROUTES')
  if (start < 0) throw new Error(`未找到 UI_ROUTES 导出：${routesFile}`)
  const body = text.slice(start)
  const rows = []
  const re = /\{\s*path:\s*'([^']+)',\s*param:\s*(true|false),\s*group:\s*'([^']*)'\s*,?\s*\}/g
  let match
  while ((match = re.exec(body))) {
    rows.push({ path: match[1], param: match[2] === 'true', group: match[3] })
  }
  if (rows.length === 0) throw new Error('UI_ROUTES 解析为空(生成格式变了?)')
  return rows
}

/** 管理导航 href → zh-CN 中文名 */
function readAdminNavLabels() {
  const navText = readFileSync(adminNavFile, 'utf8')
  const zh = JSON.parse(readFileSync(zhLocaleFile, 'utf8'))
  const nav = zh && typeof zh.nav === 'object' && zh.nav ? zh.nav : {}
  const labels = new Map()
  const re = /href:\s*'([^']+)',\s*labelKey:\s*'([^']+)'/g
  let match
  while ((match = re.exec(navText))) {
    const text = nav[match[2]]
    if (typeof text === 'string' && text.trim()) labels.set(match[1], text.trim())
  }
  return labels
}

/** 路径末段转可读标签:动态段 :id 取其上一段 + 详情,连字符/下划线换成空格,'/' → 首页 */
function readableLabelOf(routePath) {
  const humanize = (segment) => segment.replace(/^:/, '').replace(/[-_]+/g, ' ')
  const segments = routePath.split('/').filter(Boolean)
  if (segments.length === 0) return '首页'
  const last = segments[segments.length - 1]
  if (last.startsWith(':')) {
    const prev = segments[segments.length - 2]
    return prev ? `${humanize(prev)}详情` : '详情'
  }
  return humanize(last)
}

/**
 * 页面可读名:管理导航有中文名的直接用中文名;
 * 其余页面按顶级分组中文名加前缀(「设置 · profile」),避免 /settings 与 /chat/settings 同名分不清;
 * 分组没有中文映射时只用路径末段。
 */
function labelOf(routePath, group) {
  const adminLabel = adminLabels.get(routePath)
  if (adminLabel) return adminLabel
  const base = readableLabelOf(routePath)
  const groupLabel = GROUP_LABELS[group]
  if (!groupLabel || routePath === '/') return group === '' ? '首页' : base
  if (routePath === `/${group}`) return groupLabel
  return `${groupLabel} · ${base}`
}

const routes = readRoutes()
const adminLabels = readAdminNavLabels()
const seen = new Set()
const rows = []
const skipped = { auth: 0, locale: 0, duplicate: 0 }
for (const route of routes) {
  if (AUTH_FLOW_PATHS.has(route.path)) {
    skipped.auth += 1
    continue
  }
  if (LOCALE_PREFIX_RE.test(route.path)) {
    skipped.locale += 1
    continue
  }
  if (seen.has(route.path)) {
    skipped.duplicate += 1
    continue
  }
  seen.add(route.path)
  rows.push({ ...route, label: labelOf(route.path, route.group) })
}
rows.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))

const quote = (value) => `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`

function buildSource() {
  const rowLines = rows.map(
    (row) =>
      `  { path: ${quote(row.path)}, param: ${row.param}, group: ${quote(row.group)}, label: ${quote(row.label)} },`,
  )
  const groupLines = Object.entries(GROUP_LABELS).map(
    ([key, label]) => `  ${quote(key)}: ${quote(label)},`,
  )
  return `// GENERATED FILE — DO NOT EDIT. 由 scripts/generate-canvas-web-screens.mjs 生成。
// 数据源: apps/web/src/lib/ui-routes.generated.ts (UI_ROUTES 全站 Web 页面清单)
//         + apps/web/src/components/layout/admin-nav-groups.ts 与 packages/i18n/messages/web/zh-CN.json (管理后台页面中文名)
// skipped: auth=${skipped.auth} locale=${skipped.locale} duplicate=${skipped.duplicate}

/**
 * 全站 Web 页面清单(无限画布「全域能力目录」的界面来源之一)。
 * 功能目录 56 个界面之外的页面(管理后台 / 设置 / 开发者 / 资讯 …)由这里补齐,
 * 让 AI 与用户在画布里都能搜到并一键放进画布内嵌打开。
 * 消费方: packages/shared/src/canvas/capabilities.ts(siteScreenCapabilities)。
 */
export interface CanvasWebScreenRoute {
  /** 站内路径(动态段保留 :param 写法,放进画布后在「界面配置 → 界面参数」补值) */
  path: string
  /** 路径是否含动态段 */
  param: boolean
  /** 顶级分组(路由首段;'/' 为空串) */
  group: string
  /** 可读标签:管理后台取导航中文名;其余取「分组中文名 · 路径末段」,无分组中文名时只用路径末段 */
  label: string
}

/** 顶级分组中文名(检索与展示用;未登记的分组直接用原段) */
export const CANVAS_WEB_SCREEN_GROUP_LABELS: Readonly<Record<string, string>> = {
${groupLines.join('\n')}
}

export const CANVAS_WEB_SCREEN_ROUTES: readonly CanvasWebScreenRoute[] = [
${rowLines.join('\n')}
]
`
}

const config = (await prettier.resolveConfig(outFile)) ?? {}
const formatted = await prettier.format(buildSource(), { ...config, parser: 'typescript' })

if (process.argv.includes('--check')) {
  const current = existsSync(outFile) ? readFileSync(outFile, 'utf8') : ''
  if (current !== formatted) {
    console.error(
      `[canvas-web-screens] 产物已过期:${outFile}\n请运行 node scripts/generate-canvas-web-screens.mjs 重新生成。`,
    )
    process.exit(1)
  }
  console.log(`[canvas-web-screens] 产物一致:${rows.length} 条全站页面。`)
  process.exit(0)
}

mkdirSync(path.dirname(outFile), { recursive: true })
writeFileSync(outFile, formatted, 'utf8')
const adminCount = rows.filter((row) => adminLabels.has(row.path)).length
console.log(
  `已生成 ${outFile}:全站页面 ${rows.length} 条(其中管理导航中文名 ${adminCount} 条;跳过 auth=${skipped.auth} locale=${skipped.locale} duplicate=${skipped.duplicate})。`,
)
