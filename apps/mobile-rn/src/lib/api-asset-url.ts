// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 后端 API 静态素材路径 → RN 可渲染 URL(API 底座版,与 `resolveWebAssetUrl` 的 Web 底座成对)。
 *
 * 立因(2026-12-13):`CirclePostScreen` 与 `NewsCategoryScreen` 曾各写一份 `toAbsolute`,
 * 逐字相同:
 *
 * ```ts
 * function toAbsolute(uri: string): string {
 *   if (/^https?:\/\//i.test(uri)) return uri
 *   return `${API_BASE_URL.replace(/\/$/, '')}${uri.startsWith('/') ? '' : '/'}${uri}`
 * }
 * ```
 *
 * 这段判断在共享层 **已经有唯一实现**:`joinUrl(baseUrl, path)` 的分支就是
 * 「绝对 URL 原样透传 → base 去尾斜杠 → 相对路径补一个斜杠」。两份手写副本属于漏网,
 * 而且漏得很典型 —— 它们只认 `http(s)`,共享实现还认 `file:` / `data:` / `blob:` /
 * `wxfile:` / `ph:`,漏一种就会在某个机型上把本地图片拼成 `https://api...file://...`。
 *
 * 与 `resolveWebAssetUrl` 的分工不是重复:
 * - `resolveWebAssetUrl` 拼的是 **Web 站点底座**(静态资源由站点根直出);
 * - 本模块拼的是 **API 底座**(`/uploads/<id>` 这类由 API 直接吐的素材)。
 * 两者底座不同,合并成一个函数就会把其中一类资源导向 404 的域。
 */
import { resolveFileUrl } from '@ihui/api-client'
import { joinUrl } from '@ihui/shared/utils/image-helpers'
import { DEFAULT_AGENT_AVATAR_PATH } from '@ihui/shared/constants'
import { API_BASE_URL, WEB_BASE_URL } from './config'
import { directAssetBase } from './direct-transport'
import { resolveWebAssetUrl } from './web-asset-url'

/**
 * @param path 后端返回的静态素材路径(`/uploads/x.webp`)或已是绝对 URL 的 CDN 地址
 * @returns 可直接交给 `<Image source={{ uri }}>` 的地址;空串按 base 处理
 */
export function resolveApiAssetUrl(path: string): string {
  // 确认国内直连可用时，图片等静态素材也走 fast 入口（首屏封面/头像不再跨境慢加载）；
  // 直连未确认或处于失败冷却期自动回落主站。
  return joinUrl(directAssetBase(API_BASE_URL), path)
}

/**
 * 内容封面 / 头像等站内素材路径解析（资讯、话题、课程、文章、资源、智能体等）。
 *
 * 素材有两类来源：
 * - 后台上传的 `/uploads/...`（以及 `/api/...` 接口地址）由 API 底座直出；
 * - 种子/回填的站内静态图（`/images/...`、`/agents/...`、`/brands/...` 等）位于 Web
 *   站点根目录，由 Web 底座直出。两者底座不同，不能用同一个前缀规则。
 */
export function resolveContentCoverUrl(path: string): string
export function resolveContentCoverUrl(path?: string | null): string | undefined
export function resolveContentCoverUrl(path?: string | null): string | undefined {
  const raw = path?.trim()
  if (!raw) return undefined
  // 本地相册/文件选择器可能返回 content://（Android）或 ph://（iOS），必须原样透传，
  // 不能当作站内相对路径拼到 Web/API 底座上变成白块。
  if (/^(?:content:|file:|data:|blob:|wxfile:|ph:)/i.test(raw)) return raw
  if (/^\/?(?:uploads|api)\//.test(raw)) return resolveApiAssetUrl(raw)
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw)
      const webOrigins = new Set<string>()
      try {
        webOrigins.add(new URL(WEB_BASE_URL).origin)
      } catch {
        // 非法配置不参与旧地址纠偏
      }
      try {
        const directBase = directAssetBase(WEB_BASE_URL)
        if (directBase) webOrigins.add(new URL(directBase).origin)
      } catch {
        // 直连底座不可用时只按主站 origin 判断
      }
      // 历史代码曾把 /uploads 上传图拼到 Web 底座，这里统一纠偏回 API 底座
      if (webOrigins.has(parsed.origin) && parsed.pathname.startsWith('/uploads/')) {
        return resolveApiAssetUrl(`${parsed.pathname}${parsed.search}${parsed.hash}`)
      }
    } catch {
      // 非合法 URL 继续按资源路径透传
    }
  }
  return resolveWebAssetUrl(raw)
}

/**
 * 上传/生成接口返回的文件路径 → 可渲染或下载地址。
 * 先按文件底座补全相对路径，再统一纠偏历史误拼到 Web 底座的 `/uploads` 地址。
 */
export function resolveStoredFileUrl(path: string): string {
  const resolved = resolveFileUrl(path)
  return resolveContentCoverUrl(resolved) ?? resolved
}

/**
 * 智能体头像 URL 解析：有 avatar 时按内容素材规则归一为可渲染绝对 URL；
 * 空值/空白回退到 Web 站点默认智能体图，不再让调用方落到文字首字占位。
 */
export function resolveAgentAvatarUrl(path?: string | null): string {
  return (
    resolveContentCoverUrl(path) ??
    resolveWebAssetUrl(DEFAULT_AGENT_AVATAR_PATH) ??
    DEFAULT_AGENT_AVATAR_PATH
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
