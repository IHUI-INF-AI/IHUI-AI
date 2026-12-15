// 诊断文本脱敏的脚本层唯一实现。
// 生产 TypeScript 运行时因编译边界保留同判据实现，门禁测试负责钉住两边的关键形状。

const ASSIGNMENT_SECRET_RE =
  /\b(api[-_]?key|authorization|cookie|credential|password|secret|token)\b["']?(\s*[=:]\s*)(\S+)/gi
const SCHEME_SECRET_RE = /\b(bearer|basic)\s+(\S+)/gi
const BARE_OPENAI_KEY_RE = /\bsk-[A-Za-z0-9_-]{8,}/g

/** 三类凭据形状替换为 [REDACTED]；Bearer/Basic 必须先于赋值式处理。 */
export function redactDiagnosticText(text) {
  let out = String(text ?? '')
  out = out.replace(SCHEME_SECRET_RE, (_match, scheme) => `${scheme} [REDACTED]`)
  out = out.replace(
    ASSIGNMENT_SECRET_RE,
    (_match, key, separator) => `${key}${separator}[REDACTED]`,
  )
  out = out.replace(BARE_OPENAI_KEY_RE, '[REDACTED]')
  return out
}
