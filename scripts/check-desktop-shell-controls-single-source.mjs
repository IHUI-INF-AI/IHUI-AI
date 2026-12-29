#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 守门:桌面 Tauri 本地静态壳表单控件单源(零基线硬锁,新增即红)
 *
 * 立因:
 *   apps/desktop/src-tauri/shell/ 下是 Tauri 本地静态壳,无法使用 Web/RN 的 React 组件;
 *   原生 button / input / textarea / select 必须统一继承 shell-controls.css 的唯一基座
 *   (按钮外观重置、指针/禁用态、字体继承、可拖拽区关闭、键盘焦点环),页面只允许保留
 *   自身尺寸/配色/圆角等视觉样式。否则 HUD 口令框、按钮与设置页长期指令框会各自手写
 *   一套重置,聚焦环、字体与可拖拽区再次漂移。
 *
 * 判据(零基线,全部必须为 0):
 *   D1 静态壳 HTML 含原生 button/input/textarea/select,却未加载 shell-controls.css
 *   D2 shell-controls.css 未在页面内联 <style> 之前加载(会被页面样式反向覆盖)
 *   D3 shell-controls.css 缺少 button 或 input/textarea/select 共用基座规则
 *   D4 shell-controls.css 缺少 button 或 input/textarea/select 的 focus-visible 聚焦环规则
 *
 * 三通道:pre-commit、guardian 全量档、推送中继接收端复用本脚本导出的判据。
 *
 * 用法:
 *   node scripts/check-desktop-shell-controls-single-source.mjs                  判 HEAD 面
 *   node scripts/check-desktop-shell-controls-single-source.mjs --staged         判索引面
 *   node scripts/check-desktop-shell-controls-single-source.mjs --worktree       判工作区(人工)
 *   node scripts/check-desktop-shell-controls-single-source.mjs --report         只报数
 *   node scripts/check-desktop-shell-controls-single-source.mjs --self-test      判据自检
 */
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { Undetermined, listFaceFiles, readBatchFiles } from './lib/face-reader.mjs'
import { faceSpecOf } from './lib/face-rel-paths.mjs'
import { repoRoot } from './lib/repo-root.mjs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const SHELL_DIR = 'apps/desktop/src-tauri/shell'
export const SHELL_CSS_FILE = `${SHELL_DIR}/shell-controls.css`

export const RULES = [
  {
    id: 'D1',
    label: '静态壳控件未加载共享基座',
    fix: '在所有含 button/input/textarea/select 的壳页面 head 中加载 <link rel="stylesheet" href="shell-controls.css" />',
  },
  {
    id: 'D2',
    label: 'shell-controls.css 加载顺序晚于页面内联样式',
    fix: '把 shell-controls.css 的 <link> 放到页面第一个 <style> 之前,确保共享基座先生效',
  },
  {
    id: 'D3',
    label: 'shell-controls.css 缺少控件共用基座',
    fix: '在 shell-controls.css 保留 button 基座(appearance/font/cursor/-webkit-app-region)、button:disabled 禁用态与 input/textarea/select 共用基座',
  },
  {
    id: 'D4',
    label: 'shell-controls.css 缺少控件聚焦环',
    fix: '在 shell-controls.css 为 button/input/textarea/select 的 :focus-visible 统一提供 outline 聚焦环',
  },
]

const HTML_FILE_RE = /^apps\/desktop\/src-tauri\/shell\/[^/]+\.html$/
const FORM_TAG_RE = /<(?:button|input|textarea|select)\b/i

export function isShellHtmlFile(file) {
  return HTML_FILE_RE.test(String(file).replace(/\\/g, '/'))
}

function stripHtmlComments(text) {
  return String(text).replace(/<!--[\s\S]*?-->/g, '')
}

function parseCssRules(text) {
  const out = []
  const body = String(text).replace(/\/\*[\s\S]*?\*\//g, '')
  const re = /([^{}]+)\{([^{}]*)\}/g
  let m
  while ((m = re.exec(body))) {
    const selectors = m[1]
      .split(',')
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
    out.push({ selectors, decl: m[2] })
  }
  return out
}

export function validateShellHtml(text) {
  const body = stripHtmlComments(text)
  if (!FORM_TAG_RE.test(body)) return []
  const link = [...body.matchAll(/<link\b[^>]*>/gi)].find(
    (m) => /href=["']shell-controls\.css["']/i.test(m[0]) && /rel=["']stylesheet["']/i.test(m[0]),
  )
  if (!link) return [{ id: 'D1' }]
  const firstStyle = body.search(/<style\b/i)
  if (firstStyle >= 0 && link.index > firstStyle) return [{ id: 'D2' }]
  return []
}

export function validateShellCss(text) {
  const rules = parseCssRules(text)
  const issues = []
  const formSelectors = ['input', 'textarea', 'select']
  const hasFormBase = rules.some((r) => {
    const all = formSelectors.every((s) => r.selectors.includes(s))
    return (
      all &&
      /(?:^|[;\s])appearance\s*:\s*none\b/i.test(r.decl) &&
      /(?:^|[;\s])font\s*:\s*inherit\b/i.test(r.decl) &&
      /-webkit-app-region\s*:\s*no-drag\b/i.test(r.decl)
    )
  })
  const hasButtonBase = rules.some(
    (r) =>
      r.selectors.includes('button') &&
      /(?:^|[;\s])appearance\s*:\s*none\b/i.test(r.decl) &&
      /(?:^|[;\s])font\s*:\s*inherit\b/i.test(r.decl) &&
      /(?:^|[;\s])cursor\s*:\s*pointer\b/i.test(r.decl) &&
      /-webkit-app-region\s*:\s*no-drag\b/i.test(r.decl),
  )
  const hasButtonDisabled = rules.some(
    (r) =>
      r.selectors.includes('button:disabled') &&
      /(?:^|[;\s])cursor\s*:\s*not-allowed\b/i.test(r.decl) &&
      /(?:^|[;\s])opacity\s*:/i.test(r.decl),
  )
  if (!hasFormBase || !hasButtonBase || !hasButtonDisabled) issues.push({ id: 'D3' })
  const focusSelectors = ['button', ...formSelectors].map((s) => `${s}:focus-visible`)
  const hasFocus = focusSelectors.every((sel) =>
    rules.some((r) => r.selectors.includes(sel) && /(?:^|[;\s])outline\s*:/i.test(r.decl)),
  )
  if (!hasFocus) issues.push({ id: 'D4' })
  return issues
}

export function countShellControls(file, text) {
  const out = { D1: 0, D2: 0, D3: 0, D4: 0 }
  const f = String(file).replace(/\\/g, '/')
  const issues = isShellHtmlFile(f)
    ? validateShellHtml(text)
    : f === SHELL_CSS_FILE
      ? validateShellCss(text)
      : []
  for (const issue of issues) out[issue.id] = 1
  return out
}

function loadShellTexts(root, face) {
  const rels = listFaceFiles(root, face, { paths: [SHELL_DIR] }).filter(
    (p) => isShellHtmlFile(p) || p === SHELL_CSS_FILE,
  )
  if (rels.length === 0) throw new Undetermined(`面=${face} 下枚举不到静态壳页面`)
  if (!rels.includes(SHELL_CSS_FILE)) throw new Undetermined(`面=${face} 下找不到 ${SHELL_CSS_FILE}`)
  const map = readBatchFiles(root, face, rels, (rel) => faceSpecOf(face, rel))
  const texts = {}
  for (const rel of rels) {
    const text = map.get(rel)
    if (text == null) throw new Undetermined(`面=${face} 下读不到 ${rel}`)
    texts[rel] = text
  }
  return texts
}

function tally(texts) {
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  const files = Object.fromEntries(RULES.map((r) => [r.id, {}]))
  let hitFiles = 0
  for (const [file, text] of Object.entries(texts)) {
    const c = countShellControls(file, text)
    let any = false
    for (const r of RULES) {
      if (c[r.id] > 0) {
        files[r.id][file] = c[r.id]
        totals[r.id] += c[r.id]
        any = true
      }
    }
    if (any) hitFiles += 1
  }
  return { totals, files, hitFiles }
}

function selfTest() {
  const cases = [
    {
      name: '含 input 且 link 在 style 之前 → 通过',
      got: validateShellHtml(
        '<head><link rel="stylesheet" href="shell-controls.css" /><style>.x{}</style></head><input />',
      ).length,
      want: 0,
    },
    {
      name: '含 input 但没加载共享基座 → D1',
      got: validateShellHtml('<style>.x{}</style><input />')[0]?.id,
      want: 'D1',
    },
    {
      name: 'link 在 style 之后 → D2',
      got: validateShellHtml(
        '<style>.x{}</style><link rel="stylesheet" href="shell-controls.css" /><textarea></textarea>',
      )[0]?.id,
      want: 'D2',
    },
    {
      name: '页面无表单控件 → 不要求 link',
      got: validateShellHtml('<style>.x{}</style><div>ok</div>').length,
      want: 0,
    },
    {
      name: '含 button 但没加载共享基座 → D1',
      got: validateShellHtml('<style>.x{}</style><button>ok</button>')[0]?.id,
      want: 'D1',
    },
    {
      name: '注释里的 input/button 不算',
      got: validateShellHtml('<!-- <input /><button>ok</button> --><div>ok</div>').length,
      want: 0,
    },
    {
      name: 'CSS 有共用基座与聚焦环 → 通过',
      got: validateShellCss(
        'button { appearance: none; font: inherit; cursor: pointer; -webkit-app-region: no-drag; } button:disabled { opacity: 0.55; cursor: not-allowed; } button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); } input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; }',
      ).length,
      want: 0,
    },
    {
      name: 'CSS 缺共用基座 → D3',
      got: validateShellCss(
        'button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); }',
      )[0]?.id,
      want: 'D3',
    },
    {
      name: 'CSS 缺 button 共用基座 → D3',
      got: validateShellCss(
        'input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; } button:disabled { opacity: 0.55; cursor: not-allowed; } button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); }',
      )[0]?.id,
      want: 'D3',
    },
    {
      name: 'CSS 缺 button 禁用态 → D3',
      got: validateShellCss(
        'button { appearance: none; font: inherit; cursor: pointer; -webkit-app-region: no-drag; } button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); } input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; }',
      )[0]?.id,
      want: 'D3',
    },
    {
      name: 'CSS 缺聚焦环 → D4',
      got: validateShellCss(
        'button { appearance: none; font: inherit; cursor: pointer; -webkit-app-region: no-drag; } button:disabled { opacity: 0.55; cursor: not-allowed; } input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; }',
      )[0]?.id,
      want: 'D4',
    },
    {
      name: 'CSS 缺 button 聚焦环 → D4',
      got: validateShellCss(
        'button { appearance: none; font: inherit; cursor: pointer; -webkit-app-region: no-drag; } button:disabled { opacity: 0.55; cursor: not-allowed; } input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); } input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; }',
      )[0]?.id,
      want: 'D4',
    },
  ]
  let pass = 0
  for (const c of cases) {
    if (c.got === c.want) pass += 1
    else console.error(`  ✗ 自检失败:${c.name} 期望 ${JSON.stringify(c.want)} 实得 ${JSON.stringify(c.got)}`)
  }
  console.log(`自检:${pass}/${cases.length} 例通过`)
  return pass === cases.length
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest() ? 0 : 1)
  const { face, error } = faceFromArgvOf(argv, { def: 'head' })
  if (error) {
    console.error(`[UNDETERMINED] ${error}`)
    process.exit(2)
  }
  const root = repoRoot()
  let texts
  try {
    texts = loadShellTexts(root, face)
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`[UNDETERMINED] 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const current = tally(texts)
  const summary = RULES.map((r) => `${r.id} ${current.totals[r.id]}`).join(' / ')
  console.log(`[desktop-shell-controls] 面=${face} ${summary};命中文件 ${current.hitFiles} 个`)
  if (argv.includes('--report')) process.exit(0)
  const dirty = RULES.filter((r) => current.totals[r.id] > 0)
  if (dirty.length === 0) {
    console.log('✅ 桌面静态壳控件单源通过(基座唯一、零例外)')
    process.exit(0)
  }
  for (const r of dirty) {
    const files = Object.keys(current.files[r.id] ?? {})
    console.error(`❌ ${r.id} ${r.label}: ${files.join(', ')}`)
    console.error(`   ${r.fix}`)
  }
  process.exit(1)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main()