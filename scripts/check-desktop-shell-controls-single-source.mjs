#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 守门:桌面 Tauri 本地静态壳表单控件单源(零基线硬锁,新增即红)
 *
 * 立因:
 *   apps/desktop/src-tauri/shell/ 下是 Tauri 本地静态壳,无法使用 Web/RN 的 React 组件;
 *   原生 input / textarea / select 必须统一继承 shell-controls.css 的唯一基座(外观重置、
 *   字体继承、可拖拽区关闭、键盘焦点环),页面只允许保留自身尺寸/配色/圆角等视觉样式。
 *   否则 HUD 口令框与设置页长期指令框会各自手写一套重置,聚焦环、字体与可拖拽区再次漂移。
 *
 * 判据(零基线,全部必须为 0):
 *   D1 静态壳 HTML 含原生 input/textarea/select,却未加载 shell-controls.css
 *   D2 shell-controls.css 未在页面内联 <style> 之前加载(会被页面样式反向覆盖)
 *   D3 shell-controls.css 缺少 input/textarea/select 共用基座规则
 *   D4 shell-controls.css 缺少 input/textarea/select 的 focus-visible 聚焦环规则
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
    label: '静态壳页面(含静态或脚本动态创建的 button/input/textarea/select)未加载共享基座',
    fix: '在所有含原生控件或引用动态控件脚本的壳页面 head 中加载 <link rel="stylesheet" href="shell-controls.css" />',
  },
  {
    id: 'D2',
    label: 'shell-controls.css 加载顺序晚于页面内联样式',
    fix: '把 shell-controls.css 的 <link> 放到页面第一个 <style> 之前,确保共享基座先生效',
  },
  {
    id: 'D3',
    label: 'shell-controls.css 缺少表单控件共用基座',
    fix: '在 shell-controls.css 保留 input, textarea, select 共用基座(appearance/font/-webkit-app-region)',
  },
  {
    id: 'D4',
    label: 'shell-controls.css 缺少表单控件聚焦环',
    fix: '在 shell-controls.css 为 input/textarea/select 的 :focus-visible 统一提供 outline 聚焦环',
  },
  {
    id: 'D5',
    label: 'shell-controls.css 缺少原生 button 共用基座(字体继承/可点击指针/禁用态)',
    fix: '在 shell-controls.css 保留 button 基座(font: inherit、cursor: pointer)与 button:disabled(cursor: not-allowed)',
  },
  {
    id: 'D6',
    label: 'shell-controls.css 缺少原生 button 键盘聚焦环',
    fix: '在 shell-controls.css 为 button:focus-visible 提供 outline 聚焦环',
  },
  {
    id: 'D7',
    label: '壳脚本动态创建原生控件,但引用它的页面均未加载共享基座',
    fix: '在引用该脚本的壳页面 head 加载 shell-controls.css,让脚本动态创建的控件继承统一基座',
  },
]

const HTML_FILE_RE = /^apps\/desktop\/src-tauri\/shell\/[^/]+\.html$/
const SCRIPT_FILE_RE = /^apps\/desktop\/src-tauri\/shell\/[^/]+\.js$/
const CONTROL_TAG_RE = /<(button|input|textarea|select)\b/i
const CONTROL_CREATE_RE =
  /createElement\(\s*['"](?:button|input|textarea|select)['"]\s*\)/
const CONTROL_LITERAL_RE = /<(?:button|input|textarea|select)\b/i

export function isShellHtmlFile(file) {
  return HTML_FILE_RE.test(String(file).replace(/\\/g, '/'))
}

export function isShellScriptFile(file) {
  return SCRIPT_FILE_RE.test(String(file).replace(/\\/g, '/'))
}

function referencedScripts(html) {
  const names = []
  for (const m of String(html).matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
    const src = m[1].replace(/^\.\//, '')
    if (!/^(?:https?:)?\/\//.test(src) && !src.includes('/')) names.push(src)
  }
  return names
}

function scriptCreatesControls(text) {
  const body = String(text)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
  return CONTROL_CREATE_RE.test(body) || CONTROL_LITERAL_RE.test(body)
}

function linkBeforeStyles(html) {
  const body = stripHtmlComments(html)
  const link = [...body.matchAll(/<link\b[^>]*>/gi)].find(
    (m) => /href=["']shell-controls\.css["']/i.test(m[0]) && /rel=["']stylesheet["']/i.test(m[0]),
  )
  if (!link) return { link: null, beforeStyle: false }
  const firstStyle = body.search(/<style\b/i)
  return { link, beforeStyle: firstStyle < 0 || link.index < firstStyle }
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

export function validateShellHtml(text, options = {}) {
  const body = stripHtmlComments(text)
  const scriptTexts = options.scriptTexts || {}
  const hasDynamicControls =
    scriptCreatesControls(body) ||
    referencedScripts(body).some((name) =>
      scriptCreatesControls(scriptTexts[name] || scriptTexts[`${SHELL_DIR}/${name}`] || ''),
    )
  if (!CONTROL_TAG_RE.test(body) && !hasDynamicControls) return []
  const { link, beforeStyle } = linkBeforeStyles(body)
  if (!link) return [{ id: 'D1' }]
  if (!beforeStyle) return [{ id: 'D2' }]
  return []
}

export function validateShellCss(text) {
  const rules = parseCssRules(text)
  const issues = []
  const baseSelectors = ['input', 'textarea', 'select']
  const hasBase = rules.some((r) => {
    const all = baseSelectors.every((s) => r.selectors.includes(s))
    return (
      all &&
      /(?:^|[;\s])appearance\s*:\s*none\b/i.test(r.decl) &&
      /(?:^|[;\s])font\s*:\s*inherit\b/i.test(r.decl) &&
      /-webkit-app-region\s*:\s*no-drag\b/i.test(r.decl)
    )
  })
  if (!hasBase) issues.push({ id: 'D3' })
  const focusSelectors = baseSelectors.map((s) => `${s}:focus-visible`)
  const hasFocus = focusSelectors.every((sel) =>
    rules.some((r) => r.selectors.includes(sel) && /(?:^|[;\s])outline\s*:/i.test(r.decl)),
  )
  if (!hasFocus) issues.push({ id: 'D4' })
  const hasButtonBase = rules.some(
    (r) =>
      r.selectors.includes('button') &&
      /(?:^|[;\s])font\s*:\s*inherit\b/i.test(r.decl) &&
      /(?:^|[;\s])cursor\s*:\s*pointer\b/i.test(r.decl),
  )
  const hasButtonDisabled = rules.some(
    (r) =>
      r.selectors.includes('button:disabled') &&
      /(?:^|[;\s])cursor\s*:\s*not-allowed\b/i.test(r.decl),
  )
  if (!hasButtonBase || !hasButtonDisabled) issues.push({ id: 'D5' })
  const hasButtonFocus = rules.some(
    (r) =>
      r.selectors.includes('button:focus-visible') &&
      /(?:^|[;\s])outline\s*:/i.test(r.decl),
  )
  if (!hasButtonFocus) issues.push({ id: 'D6' })
  return issues
}

export function validateShellScript(file, text, htmlTexts = {}) {
  const f = String(file).replace(/\\/g, '/')
  if (!isShellScriptFile(f) || !scriptCreatesControls(text)) return []
  const name = f.split('/').pop()
  const pages = Object.entries(htmlTexts).filter(
    ([p, html]) => isShellHtmlFile(p) && referencedScripts(html).includes(name),
  )
  if (pages.length === 0) return [{ id: 'D7' }]
  const scriptTexts = { [name]: text }
  const covered = pages.some(
    ([, html]) => validateShellHtml(html, { scriptTexts }).length === 0,
  )
  return covered ? [] : [{ id: 'D7' }]
}

export function countShellControls(file, text, allTexts = {}) {
  const out = { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0, D6: 0, D7: 0 }
  const f = String(file).replace(/\\/g, '/')
  const issues = isShellHtmlFile(f)
    ? validateShellHtml(text, { scriptTexts: allTexts })
    : f === SHELL_CSS_FILE
      ? validateShellCss(text)
      : isShellScriptFile(f)
        ? validateShellScript(f, text, allTexts)
        : []
  for (const issue of issues) out[issue.id] = 1
  return out
}

function loadShellTexts(root, face) {
  const rels = listFaceFiles(root, face, { paths: [SHELL_DIR] }).filter(
    (p) => isShellHtmlFile(p) || isShellScriptFile(p) || p === SHELL_CSS_FILE,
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
    const c = countShellControls(file, text, texts)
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
      name: '含 button 且没加载共享基座 → D1',
      got: validateShellHtml('<style>.x{}</style><button>ok</button>')[0]?.id,
      want: 'D1',
    },
    {
      name: '页面无任何原生控件 → 不要求 link',
      got: validateShellHtml('<style>.x{}</style><div>no controls</div>').length,
      want: 0,
    },
    {
      name: '注释里的 input 不算,无控件 → 通过',
      got: validateShellHtml('<!-- <input /> --><div>no controls</div>').length,
      want: 0,
    },
    {
      name: '引用动态创建按钮的脚本但页面没加载基座 → D1',
      got: validateShellHtml('<script src="desktop-annotation.js"></script>', {
        scriptTexts: { 'desktop-annotation.js': "document.createElement('button')" },
      })[0]?.id,
      want: 'D1',
    },
    {
      name: '引用动态创建按钮的脚本且已加载基座 → 通过',
      got: validateShellHtml(
        '<head><link rel="stylesheet" href="shell-controls.css" /></head><script src="desktop-annotation.js"></script>',
        { scriptTexts: { 'desktop-annotation.js': "document.createElement('button')" } },
      ).length,
      want: 0,
    },
    {
      name: '内联脚本动态创建按钮但页面没加载基座 → D1',
      got: validateShellHtml("<script>document.createElement('button')</script>")[0]?.id,
      want: 'D1',
    },
    {
      name: '外部脚本用 innerHTML 注入按钮但页面没加载基座 → D1',
      got: validateShellHtml('<script src="desktop-annotation.js"></script>', {
        scriptTexts: { 'desktop-annotation.js': "el.innerHTML = '<button>ok</button>'" },
      })[0]?.id,
      want: 'D1',
    },
    {
      name: 'CSS 有按钮与表单共用基座、禁用态和聚焦环 → 通过',
      got: validateShellCss(
        'button { font: inherit; cursor: pointer; } button:disabled { cursor: not-allowed; } button:focus-visible { outline: 2px solid var(--x); } input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; } input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); }',
      ).length,
      want: 0,
    },
    {
      name: 'CSS 缺表单共用基座 → D3',
      got: validateShellCss(
        'button { font: inherit; cursor: pointer; } button:disabled { cursor: not-allowed; } button:focus-visible { outline: 2px solid var(--x); } input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); }',
      )[0]?.id,
      want: 'D3',
    },
    {
      name: 'CSS 缺表单聚焦环 → D4',
      got: validateShellCss(
        'button { font: inherit; cursor: pointer; } button:disabled { cursor: not-allowed; } button:focus-visible { outline: 2px solid var(--x); } input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; }',
      )[0]?.id,
      want: 'D4',
    },
    {
      name: 'CSS 缺 button 禁用态基座 → D5',
      got: validateShellCss(
        'button { font: inherit; cursor: pointer; } button:focus-visible { outline: 2px solid var(--x); } input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; } input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); }',
      )[0]?.id,
      want: 'D5',
    },
    {
      name: 'CSS 缺 button 聚焦环 → D6',
      got: validateShellCss(
        'button { font: inherit; cursor: pointer; } button:disabled { cursor: not-allowed; } input, textarea, select { appearance: none; font: inherit; -webkit-app-region: no-drag; } input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid var(--x); }',
      )[0]?.id,
      want: 'D6',
    },
    {
      name: '动态控件脚本未被任何加载基座的页面引用 → D7',
      got: validateShellScript(
        'apps/desktop/src-tauri/shell/desktop-annotation.js',
        "const b = document.createElement('button')",
        {
          'apps/desktop/src-tauri/shell/desktop-annotation.html': '<script src="desktop-annotation.js"></script>',
        },
      )[0]?.id,
      want: 'D7',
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
    console.log('✅ 桌面静态壳控件单源通过(button/input/textarea/select 基座唯一、零例外)')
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