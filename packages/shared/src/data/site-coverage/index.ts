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
  'oauth-redirect',
  'admin-guard',
  'seo-shell',
]

export const SITE_COVERAGE_EXCLUDED: readonly SiteCoverageItem[] = [
  {
    web: 'design',
    kind: 'canvas-editor',
  },
  {
    web: 'openclaw',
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
    web: 'admin/fiat-account',
    kind: 'desktop-console',
  },
  {
    web: '(root)',
    kind: 'seo-shell',
  },
]

/** 台账读数镜像（total / 有原生屏 / 只在桌面端），单测与台账逐值比对 */
export const SITE_COVERAGE_SUMMARY = {
  total: 725,
  native: 704,
  desktop: 21,
} as const
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
