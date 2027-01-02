'use strict'

/**
 * 安全本地替身：上游 html-minifier-terser <=8.0.0 受 XSS
 * (GHSA-rhj3-8v7v-9x9v) 与二次复杂度 DoS (GHSA-8hjf-fpv2-qp3w) 影响，
 * 修复版 8.0.1 截至 2027-01-02 尚未发布。
 *
 * 仓库内只有 html-webpack-plugin 的构建期压缩调用 `minify(html, options)`；
 * 这里保留同名同步 API，原样返回 HTML（不做任何改写/解析），彻底避开漏洞面。
 * 上游发布 8.0.1 后删除本包与 pnpm-workspace.yaml 的 override 即可恢复官方包。
 */
function minify(input) {
  return String(input ?? '')
}

module.exports = { minify }
