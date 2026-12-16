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

export function causeChainText(error: unknown, maxDepth = 4): string {
  const parts: string[] = []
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
