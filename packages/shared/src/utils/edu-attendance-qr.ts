/** 签到二维码载荷 → token:只做「是否本系统签到码」形态闸,签名与有效期一律由服务端核验。 */
export function parseAttendanceQrToken(raw: string): string | null {
  try {
    const obj = JSON.parse(raw) as { type?: unknown; token?: unknown }
    if (obj?.type !== 'edu-attendance-checkin') return null
    return typeof obj.token === 'string' && obj.token.length > 0 ? obj.token : null
  } catch {
    return null
  }
}
