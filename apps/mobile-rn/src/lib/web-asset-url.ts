// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 后端静态素材路径 → RN 可渲染 URL。
 *
 * 后端 `agents.avatar` 等字段常返回站内相对路径（如 `/agents/agent/x.webp`）。
 * 浏览器会按页面 origin 自动解析，但 RN `<Image source={{ uri }}>` 只接受绝对 URL：
 * 直接传相对路径时图片静默为空，形成「白块」；`resolveFileUrl` 又会补 `/api`
 * （`/api/agents/agent/...` 实测 404），同样不可用。
 *
 * 唯一正解是拼到 Web 站点底座（静态资源由站点根直出），且绝对 URL / data: 原样透传。
 * 路径拼接复用共享 `joinUrl`，不在端内重写规则。
 */
import { joinUrl } from '@ihui/shared/utils/image-helpers'
import { WEB_BASE_URL } from './webview-portal-config'
import { directAssetBase } from './direct-transport'

/**
 * 2026-12-17 提速：服务端 `/api/agents` 仍返回的已退役图片前缀。
 * `apps/web/public/agents/coze/*.webp` 已在 2026-11-30 随 coze 生态下线整批删除，
 * 但 100 条已发布智能体的 avatar 仍指向这些路径；线上请求会落到 Next 的 404 页
 * （单次 gzip 后仍约 430KB，首屏几十张头像并发会白耗十几 MB 流量并拖慢/拖超时）。
 * 在图片 URL 解析入口直接判不可用，让卡片走文字首字/图标兜底，绝不发起请求。
 */
const RETIRED_WEB_ASSET_PREFIXES = ['/agents/coze/'] as const

export function isRetiredWebAssetPath(path?: string | null): boolean {
  const raw = path?.trim()
  if (!raw || /^https?:\/\//i.test(raw)) return false
  const normalized = raw.startsWith('/') ? raw.toLowerCase() : `/${raw.toLowerCase()}`
  return RETIRED_WEB_ASSET_PREFIXES.some((prefix) => normalized.startsWith(prefix))
}

export function resolveWebAssetUrl(path?: string | null): string | undefined {
  const raw = path?.trim()
  if (!raw || isRetiredWebAssetPath(raw)) return undefined
  // 直连已确认可用时头像/封面等静态资源走国内直连入口，不可用则回落主站。
  return joinUrl(directAssetBase(WEB_BASE_URL), raw)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
