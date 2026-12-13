import { permanentRedirect } from 'next/navigation'

/**
 * 旧地址兜底（2026-12-13）
 *
 * 资源标签维护已统一到 /admin/resources/tags，旧页仅保留 308 兜底。
 * next.config 的 redirects 会先返回 308；这里保留同名路由，防止静态导出或直连漏跳。
 */
export default function ResourceTagLegacyPage() {
  permanentRedirect('/admin/resources/tags')
}
