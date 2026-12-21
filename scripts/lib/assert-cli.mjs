/** 条件不成立即抛错（脚本自检与门禁共用）。 */
export function assertCli(cond, msg) {
  if (cond) return
  throw new Error(msg)
}
