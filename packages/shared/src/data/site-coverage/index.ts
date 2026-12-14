// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 站点承载清单（Web 路由 → App 是原生屏还是「不在 App 承载」）。
 *
 * 唯一真相源是 `scripts/data/web-rn-screen-map.jsonl` 的 excluded 行：
 * 这里逐条镜像它们的 web 键与归类，单测把两边键集、归类逐条比对，任一边改了另一边不跟即红。
 * 用途：App 内「站点承载说明」屏逐条告诉用户这条网页为什么没有手机界面、数据去哪儿看。
 */
export type SiteCoverageKind =
  | 'detail-page'
  | 'canvas-editor'
  | 'desktop-console'
  | 'desktop-float'
  | 'desktop-remote'
  | 'ops-console'
  | 'internal-demo'
  | 'oauth-redirect'
  | 'admin-guard'
  | 'seo-shell'

export interface SiteCoverageItem {
  /** Web 路由键（与台账 excluded 行的 web 字段逐字一致，admin 键不带前导斜杠） */
  web: string
  kind: SiteCoverageKind
}

/** 归类顺序 = 屏上分组顺序 */
export const SITE_COVERAGE_KINDS: readonly SiteCoverageKind[] = [
  'detail-page',
  'canvas-editor',
  'desktop-console',
  'desktop-float',
  'desktop-remote',
  'ops-console',
  'internal-demo',
  'oauth-redirect',
  'admin-guard',
  'seo-shell',
]

export const SITE_COVERAGE_EXCLUDED: readonly SiteCoverageItem[] = [
  {
    web: 'admin/unauthorized',
    kind: 'admin-guard',
  },
  {
    web: 'admin/gen-ui/ai',
    kind: 'canvas-editor',
  },
  {
    web: 'admin/gen-ui/preview',
    kind: 'canvas-editor',
  },
  {
    web: 'admin/menu-permission',
    kind: 'canvas-editor',
  },
  {
    web: 'design',
    kind: 'canvas-editor',
  },
  {
    web: 'openclaw',
    kind: 'canvas-editor',
  },
  {
    web: 'admin/distribution',
    kind: 'desktop-console',
  },
  {
    web: 'admin/distribution/orders',
    kind: 'desktop-console',
  },
  {
    web: 'admin/distribution/rules',
    kind: 'desktop-console',
  },
  {
    web: 'admin/distribution/settlements',
    kind: 'desktop-console',
  },
  {
    web: 'admin/distribution/withdrawals',
    kind: 'desktop-console',
  },
  {
    web: 'admin/edu/answer/card',
    kind: 'desktop-console',
  },
  {
    web: 'admin/edu/answer/online',
    kind: 'desktop-console',
  },
  {
    web: 'admin/edu/answer/programming',
    kind: 'desktop-console',
  },
  {
    web: 'admin/edu/class/members',
    kind: 'desktop-console',
  },
  {
    web: 'admin/edu/course/chapters',
    kind: 'desktop-console',
  },
  {
    web: 'admin/edu/course/pay',
    kind: 'desktop-console',
  },
  {
    web: 'admin/edu/teacher/review',
    kind: 'desktop-console',
  },
  {
    web: 'admin/im-channels',
    kind: 'desktop-console',
  },
  {
    web: 'admin/member/unaudited',
    kind: 'desktop-console',
  },
  {
    web: 'admin/notification-dispatch',
    kind: 'desktop-console',
  },
  {
    web: 'admin/roles/auth-user',
    kind: 'desktop-console',
  },
  {
    web: 'admin/roles/select-user',
    kind: 'desktop-console',
  },
  {
    web: 'admin/security/ip-reputation',
    kind: 'desktop-console',
  },
  {
    web: 'admin/site-map',
    kind: 'desktop-console',
  },
  {
    web: 'admin/skill-market',
    kind: 'desktop-console',
  },
  {
    web: 'admin/system/login-logs',
    kind: 'desktop-console',
  },
  {
    web: 'admin/tool/gen',
    kind: 'desktop-console',
  },
  {
    web: 'browser-pip',
    kind: 'desktop-float',
  },
  {
    web: 'company-float',
    kind: 'desktop-float',
  },
  {
    web: 'master-float',
    kind: 'desktop-float',
  },
  {
    web: 'remote',
    kind: 'desktop-remote',
  },
  {
    web: 'remote-terminal',
    kind: 'desktop-remote',
  },
  {
    web: 'admin/crew/[id]',
    kind: 'detail-page',
  },
  {
    web: 'admin/demand-audit/[id]',
    kind: 'detail-page',
  },
  {
    web: 'admin/demand-square/[id]',
    kind: 'detail-page',
  },
  {
    web: 'admin/edu/exam/questions/[type]',
    kind: 'detail-page',
  },
  {
    web: 'admin/edu/student/detail',
    kind: 'detail-page',
  },
  {
    web: 'admin/edu/teacher/detail',
    kind: 'detail-page',
  },
  {
    web: 'admin/gen/[specId]',
    kind: 'detail-page',
  },
  {
    web: 'admin/refund/[id]',
    kind: 'detail-page',
  },
  {
    web: 'admin/saas/[slug]',
    kind: 'detail-page',
  },
  {
    web: 'admin/saas/[slug]/backups',
    kind: 'detail-page',
  },
  {
    web: 'shared-pilot',
    kind: 'internal-demo',
  },
  {
    web: 'apple/callback',
    kind: 'oauth-redirect',
  },
  {
    web: 'callback',
    kind: 'oauth-redirect',
  },
  {
    web: 'google/callback',
    kind: 'oauth-redirect',
  },
  {
    web: 'oauth/authorize',
    kind: 'oauth-redirect',
  },
  {
    web: 'sso/[provider]',
    kind: 'oauth-redirect',
  },
  {
    web: 'sso/auth',
    kind: 'oauth-redirect',
  },
  {
    web: 'sso/dingtalk',
    kind: 'oauth-redirect',
  },
  {
    web: 'sso/login',
    kind: 'oauth-redirect',
  },
  {
    web: 'sso/mobile-auth',
    kind: 'oauth-redirect',
  },
  {
    web: 'sso/redirect',
    kind: 'oauth-redirect',
  },
  {
    web: 'sso/register',
    kind: 'oauth-redirect',
  },
  {
    web: 'sso/wecom',
    kind: 'oauth-redirect',
  },
  {
    web: 'api-test',
    kind: 'ops-console',
  },
  {
    web: 'boot-status',
    kind: 'ops-console',
  },
  {
    web: 'e2e-harness/markdown-stream',
    kind: 'ops-console',
  },
  {
    web: 'qoder-reset',
    kind: 'ops-console',
  },
  {
    web: 'task-receiver',
    kind: 'ops-console',
  },
  {
    web: 'workbuddy-reset',
    kind: 'ops-console',
  },
  {
    web: '(root)',
    kind: 'seo-shell',
  },
  {
    // 2026-12-15 采纳并发会话 955dd2f03 的排除决策：交易者申请与状态表单只在
    // Web 端处理申请/审核状态，移动端不提供申请入口（旧操盘手年付已三端停售，
    // 统一走企业版咨询）。RN 侧 VipTraderScreen 是权益介绍页，不是本页对应屏。
    web: 'traders',
    kind: 'desktop-console',
  },
]

/** 台账读数镜像（total / 有原生屏 / 只在桌面端），单测与台账逐值比对 */
export const SITE_COVERAGE_SUMMARY = {
  total: 869,
  native: 805,
  desktop: 64,
} as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
