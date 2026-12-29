// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 错误 `cause` 链 → 一条纯字符串(2026-12-16 可诊断性加固)。
 *
 * 立因(真实事故):排查 `POST /api/auth/2fa/setup` 生产 500 时,日志里的 `{ err }`
 * 被 pino `stdSerializers.err` 序列化成
 * `[unable to serialize, circular reference is too complex to analyze]` ——
 * drizzle 的 query error 上挂着循环引用,整条日志退化成空尸体,真实根因
 * (本次是 users 触发器 `P0001 system admin ... is immutable`)一个字节都没留下,
 * 只能连库手工复现才定位。
 *
 * 口径:
 *  - 只取 `name / message / code / detail / hint` 这些**标量**,永不遍历对象 ⇒ 不可能循环;
 *  - `cause` 链最多 `maxDepth` 层(默认 4),并含 `cause === self` 断链保护;
 *  - `message` / `detail` / `hint` 一律过凭据打码,与自由文本日志同一出口。
 *
 * 这是叶子模块:server.ts 的 errorHandler 只做转发,判据不复制第二份。
 */
import { redactCredentialText } from './redact-credential-text.js'

export function causeChainText(error: unknown, maxDepth = 4): string {  const parts: string[] = []
  let cur: unknown = error
  let depth = 0
  while (cur !== undefined && cur !== null && depth < maxDepth) {
    if (!(cur instanceof Error)) {
      parts.push(String(cur))
      break
    }
    const meta = cur as Error & { code?: unknown; detail?: unknown; hint?: unknown }
    const extras: string[] = []
    if (meta.code !== undefined && meta.code !== null) extras.push(`code=${String(meta.code)}`)
    if (meta.detail !== undefined && meta.detail !== null)
      extras.push(`detail=${String(meta.detail)}`)
    if (meta.hint !== undefined && meta.hint !== null) extras.push(`hint=${String(meta.hint)}`)
    const suffix = extras.length > 0 ? ` [${redactCredentialText(extras.join(' '))}]` : ''
    parts.push(`${cur.name}: ${redactCredentialText(cur.message ?? '')}${suffix}`)
    const next = (cur as { cause?: unknown }).cause
    if (next === cur) break
    cur = next
    depth += 1
  }
  return parts.join(' <- ')
}

/**
 * 系统管理员行不可变(PG `P0001`)→ 面向用户的中文文案(2026-12-16)。
 *
 * 立因:同一次排查里看到的两副面孔 —— 写 2FA 字段时是 500「服务器错误」,
 * 改昵称/手机号时同样是 500「服务器错误」。用户视角都一样:点了没反应。
 * 但这其实是**设计内的拒绝**(系统管理员身份字段由触发器锁定),应该给 4xx 和
 * 一句能看懂的话,而不是伪装成服务端故障。
 *
 * 判据:沿 `cause` 链找 `code === 'P0001'` 且 message 含 `is immutable` 的那一层
 * (drizzle 会把 PG 错误包一层,真实错误在 cause 上)。命中即返回文案,否则 null。
 */
export const ADMIN_IMMUTABLE_MESSAGE =
  '系统管理员账号的身份信息由系统锁定:只允许修改密码、头像和两步验证设置。'

export function adminImmutabilityMessage(error: unknown, maxDepth = 4): string | null {
  let cur: unknown = error
  let depth = 0
  while (cur !== undefined && cur !== null && depth < maxDepth) {
    if (cur instanceof Error) {
      const code = (cur as { code?: unknown }).code
      if (code === 'P0001' && /is immutable/i.test(cur.message ?? '')) {
        return ADMIN_IMMUTABLE_MESSAGE
      }
      const next = (cur as { cause?: unknown }).cause
      if (next === cur) break
      cur = next
    } else {
      break
    }
    depth += 1
  }
  return null
}

/**
 * Postgres `22P02 invalid input syntax for type ...` → 面向用户的 400 文案(2026-12-29)。
 *
 * 立因(全站 API 参数 fuzz 实测):835 条带路径参数的 GET 用非 UUID 值(list)打进去,
 * 上百条接口把参数直接送进 uuid/integer/bigint 列比较 → PG 22P02 → 未兜住 → 500「服务器错误」。
 * 这类「路径参数形状不对」(含 Number('list')=NaN) 属于请求方问题,应是 400 而不是服务端故障。
 * 判据:沿 cause 链找 `code === '22P02'` 且 message 含 `invalid input syntax`(任何目标类型:
 * uuid/integer/bigint/numeric...;drizzle 会把 PG 错误包一层,真实错误在 cause 上);
 * 命中返回固定文案,否则 null。
 */
export const INVALID_PARAM_FORMAT_MESSAGE = '参数格式不正确'

export function invalidInputSyntaxMessage(error: unknown, maxDepth = 4): string | null {
  let cur: unknown = error
  let depth = 0
  while (cur !== undefined && cur !== null && depth < maxDepth) {
    if (cur instanceof Error) {
      const code = (cur as { code?: unknown }).code
      if (code === '22P02' && /invalid input syntax/i.test(cur.message ?? '')) {
        return INVALID_PARAM_FORMAT_MESSAGE
      }
      const next = (cur as { cause?: unknown }).cause
      if (next === cur) break
      cur = next
    } else {
      break
    }
    depth += 1
  }
  return null
}

/** 兼容别名：最早的实现只认 uuid 类型，现已放宽到所有 22P02 非法输入。 */
export const INVALID_UUID_PARAM_MESSAGE = INVALID_PARAM_FORMAT_MESSAGE
export const invalidUuidParamMessage = invalidInputSyntaxMessage
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
