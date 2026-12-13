import { permanentRedirect } from 'next/navigation'

/**
 * 旧地址兜底（2026-12-13）
 *
 * 用户中心已并入 /admin/users，旧页仅保留 308 兜底。
 * next.config 的 redirects 会先返回 308；这里保留同名路由，防止静态导出或直连漏跳。
 */
export default function UserCenterLegacyPage() {
  permanentRedirect('/admin/users')
}
