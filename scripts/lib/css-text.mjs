/** 把 CSS 注释替换为等长空格，保留字符偏移。 */
export function maskCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (s) => ' '.repeat(s.length))
}
