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
  // 华为 Android HMS v1 的“所有 Token 都是无效的”业务码为 80300007。
  /Huawei code=80300007\b/,
]

/**
 * HarmonyOS Push Kit v3 的 80300007 不等于设备 token 已失效：
 * 官方明确列出 noPushTypeRight（权益未开通）、noRight（项目不匹配）、
 * disableSendHuaweiMsgBecauseOfPenalty（违规处罚）、appinfoError（应用未创建）
 * 等全局配置原因也会返回 80300007/80100000，此时若批量停用设备会把正常用户全打成静音。
 * 只有 msg.illegalTokens 明确给出 token 自身永久无效（格式错误/不适用的代理 token）才允许停用。
 */
const HUAWEI_HARMONY_TOKEN_FAILURE_CODES = /Huawei Harmony code=(?:80300007|80100000)\b/
const HUAWEI_HARMONY_DEAD_TOKEN_REASONS = /\btokenFormatError\b|\btokenPlatformNotSupport\b/

export function isDeadPushTokenError(err: string | undefined): boolean {
  if (typeof err !== 'string' || !err) return false
  if (HUAWEI_HARMONY_TOKEN_FAILURE_CODES.test(err)) {
    return HUAWEI_HARMONY_DEAD_TOKEN_REASONS.test(err)
  }
  return DEAD_PUSH_TOKEN_ERROR_PATTERNS.some((re) => re.test(err))
}
