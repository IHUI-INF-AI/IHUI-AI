/**
 * 取提交信息首段摘要。
 *
 * 语义对齐私有索引提交器使用的 git `%s` 校验：跳过开头空行和 `#` 注释行，
 * 首段内的换行折叠为空格；遇到首段后的空行即停止。注意这不是“第一行”：
 * 没有空行分隔的连续折行标题会被拼成一段。
 */
export function commitParagraphSubject(message) {
  const lines = String(message ?? '').replace(/\r\n/g, '\n').split('\n')
  const subjectLines = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      if (subjectLines.length > 0) break
      continue
    }
    if (line.startsWith('#')) continue
    subjectLines.push(line)
  }

  return subjectLines.join(' ')
}
