// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

/** 远程协助连接码共享规则（远程体验 P5）：三端同源，避免各端各自写大小写/空白/长度判断。 */
export const REMOTE_PAIR_CODE_MIN_LENGTH = 6
export const REMOTE_PAIR_CODE_MAX_LENGTH = 10
export const REMOTE_PAIR_CODE_TTL_SECONDS = 300

/** 归一化协作码：去首尾空白、去掉中间空格、转大写；不改变其它字符。 */
export function normalizeRemotePairCode(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/\s+/g, '').toUpperCase()
}

export function isValidRemotePairCode(raw: unknown): boolean {
  const code = normalizeRemotePairCode(raw)
  return new RegExp(
    `^[A-Z0-9]{${REMOTE_PAIR_CODE_MIN_LENGTH},${REMOTE_PAIR_CODE_MAX_LENGTH}}$`,
  ).test(code)
}
