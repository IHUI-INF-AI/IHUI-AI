// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 官方渠道域名白名单(2026-12-14 立,2026-12-19 扩到人社/医保)。
 *
 * 社保医保的“取消/停保”不在税务局办:
 *   · 养老、失业、工伤:吉林省社会保险公共服务平台(ggfw.jlsi.jl.gov.cn);
 *   · 医疗、生育:吉林省医疗保障信息平台网上服务大厅(wt.hs.ybj.jl.gov.cn);
 *   · 申报缴费、完税证明:电子税务局(chinatax.gov.cn)。
 * 代办产生的“官方证据”只认这三类官方域名的 https 地址;
 * 任何来自其它域(包括本系统自己的站内地址)的文件都不算官方证据,
 * 这是防“自己生成一张凭证”的硬闸门,不是可配置偏好。
 */

export type OfficialChannel = 'tax' | 'hrss' | 'medical'

export const OFFICIAL_CHANNEL_LABELS: Record<OfficialChannel, string> = {
  tax: '电子税务局',
  hrss: '吉林省社会保险公共服务平台',
  medical: '吉林省医疗保障信息平台网上服务大厅',
}

/** 每个渠道允许的官方主机后缀(含子域) */
const CHANNEL_HOST_SUFFIXES: Record<OfficialChannel, readonly string[]> = {
  tax: ['chinatax.gov.cn'],
  hrss: ['jlsi.jl.gov.cn'],
  medical: ['ybj.jl.gov.cn'],
}

export const OFFICIAL_CHANNELS: readonly OfficialChannel[] = ['tax', 'hrss', 'medical']

function hostMatches(hostname: string, suffixes: readonly string[]): boolean {
  const host = hostname.trim().toLowerCase()
  if (!host) return false
  return suffixes.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))
}

export function isOfficialChannelHost(channel: OfficialChannel, hostname: string): boolean {
  return hostMatches(hostname, CHANNEL_HOST_SUFFIXES[channel])
}

export function isOfficialDomainHost(hostname: string): boolean {
  return OFFICIAL_CHANNELS.some((channel) => isOfficialChannelHost(channel, hostname))
}

/** 允许的官方主机(含各地电子税务局子域,如 etax.jl.chinatax.gov.cn) */
export function isOfficialTaxHost(hostname: string): boolean {
  return isOfficialChannelHost('tax', hostname)
}

function officialChannelOfParsedUrl(raw: string | null | undefined): {
  channel: OfficialChannel
  url: URL
} | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return null
    const channel = OFFICIAL_CHANNELS.find((item) => isOfficialChannelHost(item, url.hostname))
    return channel ? { channel, url } : null
  } catch {
    return null
  }
}

/** 只接受 https 的官方地址;http 一律不算官方证据 */
export function isOfficialChannelUrl(
  channel: OfficialChannel,
  raw: string | null | undefined,
): boolean {
  const parsed = officialChannelOfParsedUrl(raw)
  return parsed?.channel === channel
}

/** 判断一个地址属于哪类官方渠道;非官方域名或非 https 返回 null */
export function officialChannelOfUrl(raw: string | null | undefined): OfficialChannel | null {
  return officialChannelOfParsedUrl(raw)?.channel ?? null
}

export function isOfficialTaxUrl(raw: string | null | undefined): boolean {
  return isOfficialChannelUrl('tax', raw)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
