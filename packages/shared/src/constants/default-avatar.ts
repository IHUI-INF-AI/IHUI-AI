// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 未设置头像时的跨端统一默认头像（平台 Logo）。
 *
 * 必须是**绝对地址**：小程序端不会把 `/images/...`、`/uploads/...` 解析成远端资源，
 * 会当成本地包内路径而加载失败。资源真实落点为 Web `apps/web/public/images/default-avatar.jpg`，
 * 经 `https://www.aizhs.top/images/default-avatar.jpg` 对外提供。
 *
 * 域名固定为 **www**：`aizhs.top` 走 Cloudflare(境内无 PoP,边缘 301 跳 www 实测 1.13s),
 * `www.aizhs.top` 走腾讯 EO 国内节点且 `/images/**` 为命中常路径(实测 200 / 0.16s)。
 * 迁移 20261027091500 同步库内已落地的存量值。
 */
export const DEFAULT_USER_AVATAR_URL = 'https://www.aizhs.top/images/default-avatar.jpg' as const

/**
 * 智能体未设置头像时的默认图片（Web 站点静态资源根相对路径）。
 * RN 端没有本地静态资源，必须经 resolveWebAssetUrl 拼到 Web 底座后渲染，
 * 否则空 avatar 数据会退回文字首字占位，用户看到「我的 AI APP」整排没有真图。
 */
export const DEFAULT_AGENT_AVATAR_PATH = '/images/default-agent.png' as const

/**
 * 智能体头像字段为空或只有空白时的跨端回退：返回默认真实智能体图路径。
 * 非空原样返回（各端再按自身规则解析成可访问地址）；Web 直接作为同源静态路径。
 */
export function resolveAgentAvatarPath(path?: string | null): string {
  const trimmed = path?.trim()
  return trimmed ? trimmed : DEFAULT_AGENT_AVATAR_PATH
}
