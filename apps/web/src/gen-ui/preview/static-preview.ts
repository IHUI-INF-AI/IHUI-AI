// @font-doc — 文档/导出保真字体,非界面字号;禁止在此加 UI 文本。
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// stroke-exempt-file: gen-ui 独立静态预览文档(导出 HTML 自带文档色板,不消费宿主 UI 主题)

/**
 * 静态预览产出（纯函数）：把 CompiledCrud 画成一份不依赖 Next/React 的 HTML。
 *
 * 用途只有一个 —— 在没有起服务、没有 DB 的情况下也能肉眼看到"spec 长出来的页面"。
 * 它复用编译后的视图模型（不是另写一套逻辑），所以预览与真实渲染的字段/文案一致。
 */

import type { CompiledColumn, CompiledCrud } from '../spec/compile'
import type { CrudSpec } from '../spec/schema'
import { staticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'
import { formatNumber } from '@ihui/shared/utils/date-utils'
import { escapeHtml } from '@ihui/shared/utils/escape-html'

const esc = (value: unknown): string => escapeHtml(String(value))

interface PreviewInput {
  spec: CrudSpec
  compiled: CompiledCrud
  rows: Record<string, unknown>[]
  errors: string[]
  warnings: string[]
}

function renderCell(column: CompiledColumn, row: Record<string, unknown>): string {
  const raw = row[column.key]
  if (raw === undefined || raw === null || raw === '') return '<span class="muted">—</span>'

  switch (column.format) {
    case 'code':
      return `<code>${esc(raw)}</code>`
    case 'truncate':
      // 统一悬停提示:独立预览页没有 React Tooltip,用 data-tooltip + 下方同规格 CSS 气泡,
      // 不再用浏览器原生 title(样式/延迟与站内不一致)。
      return `<span class="truncate" data-tooltip="${esc(raw)}" tabindex="0">${esc(raw)}</span>`
    case 'badge': {
      const text = column.valueLabels?.[String(raw)] ?? String(raw)
      return `<span class="badge">${esc(text)}</span>`
    }
    case 'boolean': {
      const truthy = raw === true || raw === 'true'
      const text = column.valueLabels?.[String(truthy)] ?? (truthy ? 'true' : 'false')
      return `<span class="badge ${truthy ? 'badge-on' : 'badge-off'}">${esc(text)}</span>`
    }
    case 'number':
      return `<span class="num">${esc(formatNumber(Number(raw)))}</span>`
    default:
      return `<span>${esc(raw)}</span>`
  }
}

const STYLE = `
:root{
  --bg:#ffffff;--fg:#0f172a;--muted-bg:#f8fafc;--muted-fg:#64748b;--border:#e2e8f0;
  --primary:#2563eb;--destructive:#dc2626;
  --radius-xs:2px;--radius-md:6px;--radius-lg:8px;--radius-xl:12px;--radius-2xl:16px;--radius-pill:9999px;
}
*{box-sizing:border-box}
body{margin:0;background:#f1f5f9;color:var(--fg);
  font-family:system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
  font-size:14px;line-height:1.5}
.wrap{max-width:1120px;margin:0 auto;padding:24px}
.card{background:var(--bg);border:1px solid var(--border);border-radius:var(--radius-lg)}
.head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:16px}
h1{font-size:20px;margin:0 0 4px}
.sub{color:var(--muted-fg);font-size:13px;margin:0}
.btn{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:var(--radius-md);
  border:1px solid var(--border);background:#fff;font-size:13px;cursor:pointer}
.btn.primary{background:var(--primary);border-color:var(--primary);color:#fff}
.tabs{display:inline-flex;flex-wrap:wrap;gap:4px;padding:4px;border:1px solid var(--border);
  border-radius:var(--radius-lg);background:var(--muted-bg);margin-bottom:16px}
.tab{border:0;background:transparent;padding:6px 12px;border-radius:var(--radius-lg);font-size:13px;
  color:var(--muted-fg);cursor:pointer}
/* 豁免类别: 预览页独立样式(无设计令牌上下文) */
.tab.on{background:#fff;color:var(--fg);box-shadow:0 1px 2px color-mix(in srgb, #0f172a 8%, transparent)}
table{width:100%;border-collapse:collapse}
th{font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--muted-fg);
  text-align:left;padding:10px 16px;background:var(--muted-bg);font-weight:600}
td{padding:10px 16px;vertical-align:middle}
tbody tr:nth-child(even){background:var(--muted-bg)}
th.center,td.center{text-align:center}
th.right,td.right{text-align:right}
code{background:var(--muted-bg);border-radius:var(--radius-xs);padding:2px 6px;font-family:ui-monospace,Consolas,monospace;font-size:12px}
.badge{display:inline-flex;align-items:center;border:1px solid var(--border);background:var(--muted-bg);
  border-radius:var(--radius-pill);padding:1px 8px;font-size:12px}
.badge-on{background:rgba(37,99,235,.08);border-color:rgba(37,99,235,.3);color:var(--primary)}
.badge-off{color:var(--muted-fg)}
.muted{color:var(--muted-fg)}
.num{font-variant-numeric:tabular-nums}
.truncate{position:relative;display:block;max-width:34ch;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted-fg)}
.truncate:hover::after,.truncate:focus-visible::after{content:attr(data-tooltip);position:absolute;left:0;bottom:calc(100% + 4px);z-index:10;
  width:max-content;max-width:min(24rem,80vw);white-space:normal;overflow-wrap:anywhere;pointer-events:none;
  padding:6px 12px;border:1px solid rgba(0,0,0,.2);border-radius:6px;background:#fff;color:var(--fg);
  font-size:12px;line-height:16px;text-align:left;box-shadow:/* 豁免类别:静态预览文档独立内嵌样式,无主站 tokens;工具提示投影按 elevation md 回退值,效果说明不是卡片层级投影 */0 2px 8px rgba(0,0,0,.08);
  animation:ihui-tooltip-in 200ms cubic-bezier(0.65,0,0.35,1) both}
@keyframes ihui-tooltip-in{from{opacity:0;transform:translateY(4px) scale(.95)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.truncate:hover::after,.truncate:focus-visible::after{animation-duration:.01ms}}
.row-actions{display:flex;gap:4px;justify-content:flex-end}
.row-actions .btn{height:28px;padding:0 8px;font-size:12px}
.row-actions .danger{color:var(--destructive)}
.foot{margin-top:16px;display:grid;grid-template-columns:1.2fr 1fr;gap:12px}
.panel{padding:14px 16px;border-radius:var(--radius-xl);border:1px solid var(--border);background:#fff}
.panel h3{margin:0 0 8px;font-size:13px}
.panel ul{margin:0;padding-left:16px;color:var(--muted-fg);font-size:12px}
.panel ul li{margin:2px 0}
.err{color:var(--destructive)}
pre{margin:0;max-height:320px;overflow:auto;background:var(--muted-bg);border-radius:var(--radius-md);padding:10px;
  font-family:ui-monospace,Consolas,monospace;font-size:11px;line-height:1.45}
.stat{display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--muted-fg);margin-bottom:6px}
.stat b{color:var(--fg);font-weight:600}
`

export function renderPreviewHtml({
  spec,
  compiled,
  rows,
  errors,
  warnings,
}: PreviewInput): string {
  const actionColumn = compiled.actions.some(
    (action) => action.id === 'update' || action.id === 'delete',
  )
  const colSpan = compiled.columns.length + (actionColumn ? 1 : 0)

  const headerCells = compiled.columns
    .map(
      (column) =>
        `<th class="${column.align}"${column.width ? ` style="width:${esc(column.width)}"` : ''}>${esc(column.header)}</th>`,
    )
    .join('')

  const bodyRows = rows
    .map((row) => {
      const cells = compiled.columns
        .map((column) => `<td class="${column.align}">${renderCell(column, row)}</td>`)
        .join('')
      const actions = actionColumn
        ? `<td class="right"><div class="row-actions">
            ${compiled.actions.some((action) => action.id === 'update') ? `<button class="btn">${esc(compiled.actions.find((action) => action.id === 'update')?.label ?? '')}</button>` : ''}
            ${compiled.actions.some((action) => action.id === 'delete') ? `<button class="btn danger">${esc(compiled.actions.find((action) => action.id === 'delete')?.label ?? '')}</button>` : ''}
          </div></td>`
        : ''
      return `<tr>${cells}${actions}</tr>`
    })
    .join('')

  const tabs = compiled.filters
    .filter((filter) => filter.kind === 'tabs')
    .map(
      (filter) => `<div class="tabs">
        <button class="tab on">${esc(filter.allLabel ?? 'All')}</button>
        ${filter.options.map((option) => `<button class="tab">${esc(option.label)}</button>`).join('')}
      </div>`,
    )
    .join('')

  const specJson = esc(JSON.stringify(spec, null, 2))
  const specLines = JSON.stringify(spec, null, 2).split('\n').length

  const warningItems = warnings
    .slice(0, 10)
    .map((warning) => `<li>${esc(warning)}</li>`)
    .join('')
  const errorItems = errors.map((error) => `<li class="err">${esc(error)}</li>`).join('')

  return `<!doctype html>
<html lang="zh-CN">
<head>
${staticHtmlControlsStyleTag()}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(compiled.title)} · gen-ui 预览</title>
<style>${STYLE}</style>
</head>
<body>
<div class="wrap">
  <div class="head">
    <div>
      <h1>${esc(compiled.title)}</h1>
      ${compiled.subtitle ? `<p class="sub">${esc(compiled.subtitle)}</p>` : ''}
    </div>
    ${
      compiled.actions.some((action) => action.id === 'create')
        ? `<button class="btn primary">+ ${esc(compiled.actions.find((action) => action.id === 'create')?.label ?? '新建')}</button>`
        : ''
    }
  </div>

  ${tabs}

  <div class="card">
    <table>
      <thead><tr>${headerCells}${actionColumn ? `<th class="right">${esc(compiled.texts.actions ?? '操作')}</th>` : ''}</tr></thead>
      <tbody>${bodyRows || `<tr><td colspan="${colSpan}" class="muted" style="text-align:center;padding:32px">${esc(compiled.texts.empty)}</td></tr>`}</tbody>
    </table>
  </div>

  <div class="foot">
    <div class="panel">
      <h3>校验与体量</h3>
      <div class="stat">
        <span>校验：<b class="${errors.length ? 'err' : ''}">${errors.length ? 'FAIL' : 'PASS'}</b></span>
        <span>错误：<b>${errors.length}</b></span>
        <span>警告：<b>${warnings.length}</b></span>
        <span>spec：<b>${specLines} 行 JSON</b></span>
        <span>手写基线：<b>454 行 / 6 文件</b></span>
      </div>
      ${errorItems ? `<ul>${errorItems}</ul>` : ''}
      ${warningItems ? `<ul>${warningItems}</ul>` : '<p class="sub">无警告</p>'}
    </div>
    <div class="panel">
      <h3>AI 侧实际产出的 spec（渲染器只吃这份数据）</h3>
      <pre>${specJson}</pre>
    </div>
  </div>
</div>
</body>
</html>`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
