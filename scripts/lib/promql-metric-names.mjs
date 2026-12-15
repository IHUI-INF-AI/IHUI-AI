/**
 * 从 PromQL 文本提取指标名的唯一词法口径。
 * 只认 selector、range 与已知函数首参,避免把 by(label) 等标签名误判成指标。
 */
const SELECTOR_RE = /(?:^|[^\w.:])([a-zA-Z_:][a-zA-Z0-9_:]*)\s*\{/g
const RANGE_RE = /(?:^|[^\w.:])([a-zA-Z_:][a-zA-Z0-9_:]*)\s*\[/g
const FN_ARG_RE = /\b(?:rate|irate|increase|delta|absent|absent_over_time|count)\(\s*([a-zA-Z_:][a-zA-Z0-9_:]*)\s*[,)]/g

export function extractPromMetricNames(text) {
  const found = new Set()
  for (const re of [SELECTOR_RE, RANGE_RE, FN_ARG_RE]) {
    re.lastIndex = 0
    let match
    while ((match = re.exec(text)) !== null) found.add(match[1])
  }
  return [...found]
}
