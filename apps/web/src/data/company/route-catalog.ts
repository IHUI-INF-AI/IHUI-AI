// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 公司页面目录：把 UI_ROUTES 中用户可访问的页面，按部门归口成一张可搜索的清单。
 *
 * 口径：
 *  - 只读派生，不新增、不删除、不改任何页面；目录里的 path 必须是 UI_ROUTES 中真实存在的路由。
 *  - 后台 `/admin/*` 不在本目录，统一由 `/admin/site-map` 承载，避免把管理台混进业务能力。
 *  - 登录、OAuth、多语言镜像、短链、内部调试页不进目录；它们不是业务能力。
 *  - 归口优先沿用能力库已登记的入口前缀，其次按一级目录归属，最后落到平台运营部，保证 100% 有归口。
 */

import { pageNameFromPath } from '@ihui/shared/chat/page-names'

import { UI_ROUTES } from '@/lib/ui-routes.generated'

import { COMPANY_DEPARTMENTS } from './departments'

export type CompanyDeptId =
  'gm' | 'edu' | 'content' | 'marketing' | 'sales' | 'finance' | 'hr' | 'tech' | 'ops' | 'cs'

export interface CompanyRouteEntry {
  path: string
  name: string
  deptId: CompanyDeptId
  param: boolean
}

const EXCLUDED_EXACT = new Set([
  '/admin',
  '/login',
  '/callback',
  '/forgot-password',
  '/forbidden',
  '/apple/callback',
  '/google/callback',
  '/api-test',
  '/agent-step-recorder',
  '/boot-status',
  '/channel-status',
  '/e2e-harness/markdown-stream',
  '/gen-ui-audit-verify',
  '/qoder-reset',
  '/workbuddy-reset',
  '/m/master',
  // 2026-12-10 页面收敛：已 308 归一到 /favorites、/feedback、/help、/settings，不再单独占目录。
  '/member/favorites',
  '/member/feedback',
  '/member/help',
  '/member/settings',
])

/** 多语言镜像与短链不是独立能力，避免同一页在目录里出现五遍。 */
const EXCLUDED_PREFIXES = ['/en', '/ja', '/ko', '/zh-TW', '/oauth', '/share', '/m/', '/p/', '/s/']

/** 一级目录的业务归口。未列出的长尾默认平台运营部，仍可通过搜索找到。 */
const TOP_DEPT: Record<string, CompanyDeptId> = {
  all: 'gm',
  dashboard: 'gm',
  'bi-dashboard': 'gm',
  'mobile-dashboard': 'gm',
  about: 'marketing',
  contact: 'marketing',
  faq: 'marketing',
  services: 'marketing',
  start: 'marketing',
  compare: 'marketing',
  'use-cases': 'marketing',
  'feature-center': 'marketing',
  'ai-world': 'marketing',
  'free-ai': 'marketing',
  'ai-news': 'marketing',
  'token-value': 'marketing',
  pricing: 'marketing',
  sponsor: 'marketing',
  download: 'marketing',
  edu: 'edu',
  student: 'edu',
  learn: 'edu',
  exam: 'edu',
  'edu-ai': 'edu',
  lecturers: 'edu',
  certificate: 'edu',
  articles: 'content',
  news: 'content',
  blog: 'content',
  publish: 'content',
  'self-media': 'content',
  drama: 'content',
  'image-gen': 'content',
  'ai-generation': 'content',
  'knowledge-planet': 'content',
  'media-tasks': 'content',
  newsletter: 'content',
  member: 'sales',
  members: 'sales',
  vip: 'sales',
  distribution: 'sales',
  orders: 'sales',
  purchase: 'sales',
  products: 'sales',
  points: 'sales',
  commission: 'sales',
  'business-card': 'sales',
  enterprise: 'sales',
  live: 'sales',
  groups: 'sales',
  invitations: 'sales',
  checkin: 'sales',
  'edu-points': 'sales',
  wallet: 'finance',
  payment: 'finance',
  invoices: 'finance',
  subscriptions: 'finance',
  refund: 'finance',
  'cost-dashboard': 'finance',
  'fund-data': 'finance',
  stock: 'finance',
  traders: 'finance',
  'finance-ai': 'finance',
  earnings: 'finance',
  user: 'hr',
  settings: 'hr',
  profile: 'hr',
  hr: 'hr',
  teams: 'hr',
  'team-memory': 'hr',
  'team-knowledge': 'hr',
  personas: 'hr',
  recruitment: 'hr',
  onboarding: 'hr',
  developer: 'tech',
  developers: 'tech',
  docs: 'tech',
  models: 'tech',
  'models-pricing': 'tech',
  agents: 'tech',
  chat: 'tech',
  workspace: 'tech',
  workflows: 'tech',
  automations: 'tech',
  'knowledge-base': 'tech',
  'knowledge-rag': 'tech',
  'knowledge-cards': 'tech',
  'knowledge-graph': 'tech',
  knowledge: 'tech',
  memory: 'tech',
  'memory-manager': 'tech',
  context: 'tech',
  'context-compaction': 'tech',
  tools: 'tech',
  apps: 'tech',
  'app-square': 'tech',
  capabilities: 'tech',
  'capability-apps': 'tech',
  'capability-market': 'tech',
  spec: 'tech',
  skills: 'tech',
  'skills-market': 'tech',
  'mcp-projects': 'tech',
  'mcp-store': 'tech',
  plugins: 'tech',
  connectors: 'tech',
  hooks: 'tech',
  design: 'tech',
  'design-system': 'tech',
  a2a: 'tech',
  'cloud-run': 'tech',
  remote: 'tech',
  'remote-terminal': 'tech',
  'browser-pip': 'tech',
  'computer-use': 'tech',
  forge: 'tech',
  'figma-import': 'tech',
  registry: 'tech',
  subagents: 'tech',
  'super-agent': 'tech',
  'deep-research': 'tech',
  search: 'tech',
  'shared-pilot': 'tech',
  'play-beta': 'tech',
  playground: 'tech',
  sag2: 'tech',
  orchestration: 'tech',
  'task-receiver': 'tech',
  'self-healing': 'tech',
  'security-audit': 'tech',
  'rea-capabilities': 'tech',
  'gen-ui': 'tech',
  'web-tools': 'tech',
  'agent-canvas': 'tech',
  'agent-runtime': 'tech',
  'agent-timeline': 'tech',
  'agent-workbench': 'tech',
  'agent-teams': 'tech',
  'agent-kanban': 'tech',
  'agent-plan': 'tech',
  master: 'tech',
  'master-float': 'tech',
  'ai-skills': 'tech',
  domains: 'ops',
  ecosystem: 'ops',
  plaza: 'ops',
  circles: 'ops',
  asks: 'ops',
  comments: 'ops',
  favorites: 'ops',
  following: 'ops',
  notifications: 'ops',
  messages: 'ops',
  feedback: 'ops',
  help: 'ops',
  support: 'ops',
  status: 'ops',
  ranking: 'ops',
  resources: 'ops',
  assets: 'ops',
  community: 'ops',
  activities: 'ops',
  announcements: 'ops',
  topics: 'ops',
  tags: 'ops',
  letters: 'ops',
  'available-channels': 'ops',
  carte: 'ops',
  company: 'ops',
  legal: 'cs',
  agreement: 'cs',
  'business-license': 'cs',
}

function isExcluded(pathname: string): boolean {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return true
  if (EXCLUDED_EXACT.has(pathname)) return true
  return EXCLUDED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  )
}

/** 能力库已登记入口 → 部门。用于让未列页面优先跟着同前缀的能力归口。 */
const REGISTERED_ANCHORS: { path: string; deptId: CompanyDeptId }[] = (() => {
  const anchors: { path: string; deptId: CompanyDeptId }[] = []
  for (const dept of COMPANY_DEPARTMENTS) {
    const deptId = dept.id as CompanyDeptId
    for (const section of dept.sections) {
      for (const capability of section.capabilities) {
        anchors.push({ path: capability.href, deptId })
        for (const page of capability.pages ?? []) anchors.push({ path: page.href, deptId })
      }
    }
  }
  return anchors
})()

function departmentForPath(pathname: string): CompanyDeptId {
  const top = pathname.split('/')[1] ?? ''
  const topDept = TOP_DEPT[top]
  if (topDept) return topDept

  let best: { path: string; deptId: CompanyDeptId } | null = null
  for (const anchor of REGISTERED_ANCHORS) {
    if (pathname === anchor.path || pathname.startsWith(`${anchor.path}/`)) {
      if (!best || anchor.path.length > best.path.length) best = anchor
    }
  }
  return best?.deptId ?? 'ops'
}

export const COMPANY_ROUTE_CATALOG: CompanyRouteEntry[] = UI_ROUTES.filter(
  (route) => !isExcluded(route.path),
).map((route) => ({
  path: route.path,
  name: pageNameFromPath(route.path),
  deptId: departmentForPath(route.path),
  param: route.param,
}))

export const COMPANY_USER_PAGE_TOTAL = COMPANY_ROUTE_CATALOG.length

export const COMPANY_ADMIN_PAGE_TOTAL = UI_ROUTES.filter(
  (route) => route.path === '/admin' || route.path.startsWith('/admin/'),
).length

/** 登录、镜像、短链、内部调试等不进业务目录的页面数，用于和全站总数对账。 */
export const COMPANY_EXCLUDED_PAGE_TOTAL =
  UI_ROUTES.length - COMPANY_USER_PAGE_TOTAL - COMPANY_ADMIN_PAGE_TOTAL

/** 部门页面数：每个目录页面只归一个部门，合计等于 COMPANY_USER_PAGE_TOTAL。 */
export function companyDeptRouteCount(deptId: string): number {
  return COMPANY_ROUTE_CATALOG.filter((route) => route.deptId === deptId).length
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
