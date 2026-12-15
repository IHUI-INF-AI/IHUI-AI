/**
 * 推送前「零文件面」环境变量契约的唯一判据。
 * 只有 PUSH_NO_FILE_FACE=1 且带非空依据时才成立,防止残留变量把守门静默跳过。
 */
export function pushNoFileFaceVerdict(env = process.env) {
  if (env.PUSH_NO_FILE_FACE !== '1') return null
  const basis = String(env.PUSH_NO_FILE_FACE_BASIS || '').trim()
  if (!basis) {
    return { ok: false, basis: '', reason: 'PUSH_NO_FILE_FACE=1 但缺判定依据' }
  }
  return { ok: true, basis }
}
