/** 基准检查项收集器。 */
export function makeCheckPusher(checks) {
  return (name, ok, detail) => {
    const row = { name, ok: ok === true, detail: String(detail) }
    checks.push(row)
  }
}
