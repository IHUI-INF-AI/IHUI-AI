// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

export type SiteMapBucket = 'all' | 'admin' | 'company' | 'user'

/** 后台页面索引的三个业务桶；只用于展示分组，不构成权限判断。 */
export function siteMapBucket(pathname: string): Exclude<SiteMapBucket, 'all'> {
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return 'admin'
  if (pathname === '/company' || pathname.startsWith('/company/')) return 'company'
  return 'user'
}

/** 路径深度：`/admin` 为 1，`/admin/users` 为 2，根路径为 0。 */
export function siteMapDepth(pathname: string): number {
  return pathname.split('/').filter(Boolean).length
}

export function siteMapDepthLabel(depth: number): string {
  if (depth <= 1) return '一级页面'
  if (depth === 2) return '二级页面'
  if (depth === 3) return '三级页面'
  return '深层页面'
}
