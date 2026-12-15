/**
 * RN 共享屏可访问性判据里「这个标签中间有没有可读文字」的纯函数。
 *
 * 立因(2026-12-15,§0.6):check-shared-screen-a11y 与 check-top50-screen-a11y 各写一份,
 * 逐字同体。判的是 JSX 片段:先看有没有 `<Text>` 子节点且其内含字母/数字/汉字或插值,
 * 否则退回裸文本;注释与纯标签不算可读内容。
 */
export function hasReadableContent(src, tagName, openEnd, closeStart) {
  if (closeStart < 0) return false
  const body = src.slice(openEnd, closeStart)
  if (/<Text\b/.test(body)) {
    const textBody = body.match(/<Text\b[^>]*>([\s\S]*?)<\/Text>/)
    if (textBody) {
      const plain = textBody[1].replace(/<[^>]*>/g, ' ')
      if (/[A-Za-z0-9\u4e00-\u9fa5]/.test(plain)) return true
      if (/\{[^{}]*[A-Za-z\u4e00-\u9fa5][^{}]*\}/.test(plain)) return true
    }
  }
  const plain = body.replace(/<[^>]*>/g, ' ')
  return /(^|[\s>])[A-Za-z0-9\u4e00-\u9fa5][^<>{}]{1,}/.test(plain)
}