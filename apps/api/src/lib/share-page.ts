// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ShareDashboard } from './share-view-table.js'
import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { IHUI_STATIC_FONT_STACK, ihuiStaticFontsStyleTag } from '@ihui/shared/design/static-html-fonts'

export type ShareLandingError = 'notFound' | 'wrongPassword'

export interface ShareLandingInput {
  /** 分享 token */
  token: string
  /** 文件名（无则显示通用标题） */
  fileName?: string
  /** 字节数 */
  size?: number
  /** 过期时间（null 表示永久有效） */
  expiresAt?: Date | null
  /** 该分享是否设了访问密码 */
  hasPassword?: boolean
  /** 用户已提交的密码（校验通过后拼进下载链接） */
  pwd?: string
  /** 错误态 */
  error?: ShareLandingError
  /** 单记录分享：落地页展示的记录字段行 */
  recordLines?: Array<{ name: string; value: string }>
  /** 视图分享：落地页展示该视图筛选/排序后的记录表 */
  viewTable?: {
    name: string
    columns: string[]
    rows: string[][]
  }
  /** 仪表盘分享：落地页展示仪表盘组件摘要 */
  dashboard?: ShareDashboard
}

function escapeHtml(raw: string): string {
  return raw.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
}

function formatSize(bytes: number | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '-'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

function formatTime(date: Date | null | undefined): string {
  if (!date) return '永久有效'
  return date.toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' })
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0'
  if (Number.isInteger(value)) return String(value)
  return value.toFixed(2).replace(/\.?0+$/, '')
}

/** 分享对外落地页（服务端直出 HTML，不依赖登录）：显示文件信息与下载入口；设密分享先出密码表单。 */
export function renderShareLandingPage(input: ShareLandingInput): string {
  const tokenPart = encodeURIComponent(input.token)
  const title = input.fileName ? escapeHtml(input.fileName) : '文件分享'
  let body: string
  if (input.error === 'notFound') {
    body = `<h1>分享不存在或已过期</h1><p class="muted">请向分享者确认链接是否正确。</p>`
  } else if (input.error === 'wrongPassword') {
    body =
      `<h1>该分享需要访问密码</h1>` +
      `<p class="muted err">密码错误，请重试。</p>` +
      passwordForm(tokenPart)
  } else if (input.hasPassword && !input.pwd) {
    body =
      `<h1>该分享需要访问密码</h1>` +
      `<p class="muted">请输入分享者告知的访问密码。</p>` +
      passwordForm(tokenPart)
  } else {
    const pwdQuery = input.pwd ? `?pwd=${encodeURIComponent(input.pwd)}` : ''
    const recordBlock = input.recordLines
      ? `<dl class="rec">${input.recordLines
          .map((line) => `<dt>${escapeHtml(line.name)}</dt><dd>${escapeHtml(line.value)}</dd>`)
          .join('')}</dl>`
      : ''
    const viewBlock = input.viewTable
      ? `<h2 class="view-title">${escapeHtml(input.viewTable.name)}</h2>` +
        `<div class="vt-wrap"><table class="vt"><thead><tr>${input.viewTable.columns
          .map((column) => `<th>${escapeHtml(column)}</th>`)
          .join('')}</tr></thead><tbody>${input.viewTable.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table></div>` +
        (input.viewTable.rows.length === 0 ? `<p class="muted">该视图暂无记录</p>` : '')
      : ''
    const dashboardBlock = input.dashboard
      ? `<h2 class="view-title">${escapeHtml(input.dashboard.name)}</h2>` +
        `<div class="dash">${input.dashboard.blocks
          .map((block) => {
            const head = `<h3>${escapeHtml(block.title)}</h3>`
            if (block.chart === 'text') {
              return `<section class="dash-card">${head}<p class="dash-text">${escapeHtml(block.text ?? '')}</p></section>`
            }
            if (block.chart === 'kpi') {
              return `<section class="dash-card">${head}<div class="dash-value">${escapeHtml(formatNumber(block.value))}</div></section>`
            }
            const items =
              block.slices.length > 0
                ? `<ul class="dash-slices">${block.slices
                    .map(
                      (slice) =>
                        `<li><span>${escapeHtml(slice.key)}</span><b>${escapeHtml(formatNumber(slice.value))}</b></li>`,
                    )
                    .join('')}</ul>`
                : `<p class="muted">暂无数据</p>`
            return `<section class="dash-card">${head}${items}</section>`
          })
          .join('')}</div>`
      : ''
    body =
      `<h1>${title}</h1>` +
      dashboardBlock +
      viewBlock +
      recordBlock +
      `<p class="muted">大小：${escapeHtml(formatSize(input.size))}</p>` +
      `<p class="muted">有效期：${escapeHtml(formatTime(input.expiresAt))}</p>` +
      `<p><a class="btn" href="/api/files/shared/${tokenPart}/download${escapeHtml(pwdQuery)}">下载文件</a></p>`
  }
  return `<!doctype html>
<html lang="zh-CN">
<head>
${staticHtmlControlsStyleTag()}
${ihuiStaticFontsStyleTag()}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${title}</title>
<style>
  :root{--radius-lg:8px;--radius-xl:12px}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f6f7f9;font-family:${IHUI_STATIC_FONT_STACK};color:#1f2329}
  main{width:min(92vw,420px);background:#fff;border:1px solid #e5e6eb;border-radius:var(--radius-xl);padding:28px 24px;box-sizing:border-box}
  main.wide{width:min(96vw,960px)}
  h1{font-size:18px;margin:0 0 12px;word-break:break-all}
  .view-title{font-size:15px;margin:4px 0 8px}
  .muted{color:#646a73;font-size:13px;margin:6px 0}
  .err{color:#d83931}
  .btn{display:inline-block;margin-top:14px;background:#1f2329;color:#fff;text-decoration:none;border-radius:var(--radius-lg);padding:9px 18px;font-size:14px}
  form{margin-top:14px;display:flex;gap:8px}
  input[type=password]{flex:1;height:34px;border:1px solid #d0d3d9;border-radius:var(--radius-lg);padding:0 10px;font-size:14px}
  button{height:34px;border:0;border-radius:var(--radius-lg);background:#1f2329;color:#fff;padding:0 16px;font-size:14px;cursor:pointer}
  .rec{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:13px;margin:10px 0;max-height:50vh;overflow:auto}
  .rec dt{color:#646a73}
  .rec dd{margin:0;word-break:break-all}
  .vt-wrap{overflow:auto;max-height:60vh;margin:10px 0;border:1px solid #e5e6eb;border-radius:var(--radius-lg)}
  table.vt{border-collapse:collapse;width:100%;font-size:13px}
  .vt th,.vt td{border-bottom:1px solid #e5e6eb;border-right:1px solid #e5e6eb;padding:6px 8px;text-align:left;vertical-align:top;white-space:pre-wrap;word-break:break-all}
  .vt th{background:#f6f7f9;position:sticky;top:0}
  .vt th:last-child,.vt td:last-child{border-right:0}
  .dash{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:10px 0}
  .dash-card{border:1px solid #e5e6eb;border-radius:var(--radius-lg);padding:10px 12px}
  .dash-card h3{font-size:13px;margin:0 0 6px;color:#646a73;font-weight:500}
  .dash-value{font-size:24px;font-weight:600;font-variant-numeric:tabular-nums}
  .dash-text{font-size:13px;white-space:pre-wrap;word-break:break-word;margin:0}
  .dash-slices{list-style:none;margin:0;padding:0;font-size:13px;display:grid;gap:4px}
  .dash-slices li{display:flex;justify-content:space-between;gap:8px}
</style>
</head>
<body><main${input.viewTable || input.dashboard ? ' class="wide"' : ''}>${body}</main></body>
</html>`
}

function passwordForm(tokenPart: string): string {
  return (
    `<form method="get" action="/api/files/shared/${tokenPart}/page">` +
    `<input type="password" name="pwd" placeholder="访问密码" aria-label="访问密码" autocomplete="off" required>` +
    `<button type="submit">继续</button>` +
    `</form>`
  )
}
