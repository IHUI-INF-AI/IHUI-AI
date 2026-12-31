// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面下载落点与资产名的安全判据（Gitee 已彻底弃用，路由仅使用镜像/GitHub 两腿）。
 */
import { isMainDomainHost } from './auth-domains'


/**
 * 回跳落点的 origin 白名单。本器只跳"发布资产自己的域名",绝不跳请求方给的地址
 * (⇒ 结构上没有开放重定向的输入面)。与门 278(`check-redirect-target-origin-pinned.mjs`)
 * 要求"调用点必须交出一份字面量落点集"同纪律 —— 这份清单必须是**字面量**,不得拼变量。
 */
export const RELEASE_TARGET_ALLOWED_ORIGINS: readonly string[] = [
  'https://github.com',
  'https://objects.githubusercontent.com',
  'https://www.aizhs.top',
]

/** 资产文件名字符集白名单(含空格与中文一律拒;这是进 URL 的唯一一段用户可控文本) */
const ASSET_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._+ -]{0,159}$/

export function isSafeAssetName(name: string): boolean {
  const n = String(name ?? '')
  if (!ASSET_NAME_RE.test(n)) return false
  // 目录穿越与"看起来像 URL 的一部分"都不收
  return !n.includes('/') && !n.includes('\\') && !n.includes('..') && !n.includes(':')
}

export function originAllowed(url: string): boolean {
  try {
    return RELEASE_TARGET_ALLOWED_ORIGINS.includes(new URL(url).origin)
  } catch {
    return false
  }
}

/** 从资产直链反解文件名（兼容 URL 编码形态） */
export function assetNameFromHref(href: string): string {
  const parts = String(href ?? '').split('/')
  const last = parts[parts.length - 1] ?? ''
  const base = last.split('?')[0] ?? ''
  try {
    return decodeURIComponent(base)
  } catch {
    return base
  }
}

/** 回跳兜底页可用的公开 origin —— 与 RELEASE_TARGET_ALLOWED_ORIGINS 同源那批主机,加上本地开发口 */
const LOCAL_PAGE_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])

/**
 * 解析"回跳到下载页"该用哪个 origin(2026-11-04 实测补的这一格)。
 *
 * 病灶:蓝绿/路由把请求转给内网 web 进程后,`request.url` 的 origin 就是**内网**那个
 * (`http://localhost:8852`)。公网用户命中兜底分支时拿到的 Location 于是长成
 * `https://localhost:8852/download/desktop` —— 一条在他机上根本打不开的跳转。
 * 取值次序(每一步都不信裸 Host):
 *   ① 有 `x-forwarded-host` 且它的主机名**逐字等于**主域(auth-domains 单源判定)⇒ 用它(带 https/http 由 proto 定);
 *   ② 有转发头但不是主域(伪造/内网服务名/带端口)⇒ 不跟它走,回落到配置化的主域 origin;
 *   ③ 没有转发头(真·本机直连)⇒ 请求自己的 origin 就是答案(本地开发可见);
 *   ④ 上面任一 URL 解析不了 ⇒ 配置化主域 origin。
 */
export function pageBaseOrigin({
  requestOrigin,
  forwardedHost,
  forwardedProto,
  mainDomainOrigin,
}: {
  requestOrigin: string
  forwardedHost?: string | null
  forwardedProto?: string | null
  mainDomainOrigin: string
}): string {
  const fw = String(forwardedHost ?? '').trim()
  if (fw) {
    const host = fw.split(':')[0]?.toLowerCase() ?? ''
    const proto =
      String(forwardedProto ?? '')
        .split(',')[0]
        ?.trim() === 'http'
        ? 'http'
        : 'https'
    if (!fw.includes(':') && isMainDomainHost(host)) return `${proto}://${fw}`
    return mainDomainOrigin
  }
  try {
    const host = new URL(requestOrigin).hostname.toLowerCase()
    if (isMainDomainHost(host) || LOCAL_PAGE_HOSTS.has(host)) return requestOrigin
  } catch {
    return mainDomainOrigin
  }
  return mainDomainOrigin
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠