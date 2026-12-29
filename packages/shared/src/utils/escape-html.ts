/** HTML 文本转义（完整版：覆盖 & < > " ' 五个危险字符）。 */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/** HTML 文本转义（轻量版：只转 & < > "，保留单引号原样，用于直接文本节点场景）。 */
export function escapeHtmlLite(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
