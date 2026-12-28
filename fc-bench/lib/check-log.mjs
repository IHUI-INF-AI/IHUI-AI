/** 基准检查项收集器。 */
export function makeCheckPusher(checks) {
  return (name, ok, detail) => {
    const row = { name, ok: ok === true, detail: String(detail) }
    checks.push(row)
  }
}

/** 并发运行评测用例，结果按原索引写回。 */
export async function runCasePool(selected, runCase, results, concurrency) {
  let cursor = 0
  async function worker() {
    while (cursor < selected.length) {
      const index = cursor++
      results[index] = await runCase(selected[index])
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, selected.length) }, worker))
}
