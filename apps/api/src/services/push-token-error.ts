// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 推送错误分类单一真相源：管理端手动发送与业务自动推送共用同一套失效 token 判据。

/**
 * 上游明确表示“这个 token 已经不存在/无效”的错误特征。
 * 只有命中才允许停用设备；超时、限流、鉴权失败、网络不可达都必须继续保留。
 */
const DEAD_PUSH_TOKEN_ERROR_PATTERNS: readonly RegExp[] = [
  /DeviceNotRegistered/i,
  /InvalidRegistration/i,
  /NotRegistered/i,
  /invalid registration token/i,
  /unregistered/i,
  /device not exist/i,
  // 华为 Push：v1 与 Harmony v3 的“所有 Token 都是无效的”业务码均为 80300007。
  /Huawei(?: Harmony)? code=80300007\b/,
]

export function isDeadPushTokenError(err: string | undefined): boolean {
  if (typeof err !== 'string' || !err) return false
  return DEAD_PUSH_TOKEN_ERROR_PATTERNS.some((re) => re.test(err))
}
