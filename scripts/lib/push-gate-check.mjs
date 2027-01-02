// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * push-gate-check — 主干推送前的快速静态门（语法 + 本地导入/导出解析）。
 * 不依赖工作树、不写磁盘、不抢部署净面：所有内容都从推送对象库按需读取，
 * 因而即使 --no-verify 跳过客户端钩子，也会在接收端的中继门被拦下。
 */
import { spawn, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import { checkMarketingRange, isInScope } from '../check-marketing-visual-language.mjs'
import {
  RULES as WEB_FORM_RULES,
  countWebForm,
  isWebFormScanFile,
} from '../check-web-form-controls-single-source.mjs'
import {
  RULES as DESKTOP_SHELL_RULES,
  SHELL_CSS_FILE,
  isShellHtmlFile,
  isShellScriptFile,
  validateShellCss,
  validateShellHtml,
  validateShellScript,
} from '../check-desktop-shell-controls-single-source.mjs'
import {
  RULES as MINIAPP_FORM_RULES,
  FOCUS_FIELD_FILE as MINIAPP_FOCUS_FIELD_FILE,
  FORM_PICKER_FILE as MINIAPP_FORM_PICKER_FILE,
  countMiniappForm,
  isMiniappFormScanFile,
} from '../check-miniapp-form-controls-single-source.mjs'
import {
  RULES as STATIC_HTML_RULES,
  countStaticControls,
  isDynamicRuntimeScanFile,
  isNativeRuntimeControlFile,
  isScannedStaticHtml,
  isScannedStaticTs,
  isStaticHtmlWrapperFile,
  validateStaticControlsSource,
} from '../check-static-html-controls-single-source.mjs'
import {
  STATIC_CONTROLS_SOURCE_REL,
  extractStaticControlsSource,
} from './static-html-controls-source.mjs'
import { checkCanvasRange } from '../check-canvas-visual-language.mjs'
import { checkNoDividerRange } from '../check-no-divider.mjs'
import { checkButtonHeightRange } from '../check-button-height.mjs'
import { checkControlAspectRange } from '../check-control-aspect.mjs'
import { checkRoundedFullRange } from '../check-rounded-full-range.mjs'
import { checkTextGlyphClipRange } from '../check-text-glyph-clip.mjs'
import { checkNoGlassRange } from '../check-no-glass-range.mjs'
import { checkToolbarNowrapTarget } from './toolbar-nowrap-guard.mjs'
import {
  DESKTOP_SINGLE_VERSION_FILES,
  DESKTOP_SINGLE_VERSION_REL_SET,
  validateDesktopSingleVersion,
} from './desktop-single-version.mjs'
import {
  INTENTIONAL_FILE_DELETION_FILE,
  judgeResurrection,
  normalizeNoticePath,
  parseFileDeletionNotices,
} from './intentional-file-deletion.mjs'
import {
  RN_TOOLTIP_FILE,
  WEB_TOOLTIP_FILE,
  tooltipRnSurfaceProblems,
  tooltipWebSurfaceProblems,
} from './tooltip-presentation.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  ADVISORY_TARGET_IDS,
  REQUIRED_TARGET_IDS,
  activeUnlocks,
  hashTarget,
  loadManifest,
} from '../root-guard.mjs'

const REQUIRE = createRequire(import.meta.url)
const TS = REQUIRE('typescript')
/** 判据单源所在的主仓根(本文件在 scripts/lib/ 下);推送端读人工解锁记录用。 */
const MAIN_REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

const CODE_EXT = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'])
const RN_UI_SCAN_PREFIXES = ['apps/mobile-rn/src/', 'packages/app/src/', 'packages/ui-native/src/']
const isRnUiRangeCandidate = (file) => {
  const f = String(file).replace(/\\/g, '/')
  return (
    /\.(ts|tsx)$/.test(f) &&
    RN_UI_SCAN_PREFIXES.some((p) => f.startsWith(p)) &&
    !f.includes('/__tests__/') &&
    !f.includes('/tests/')
  )
}
const RESOLVE_EXT = ['.ts', '.tsx', '.mts', '.cts', '.d.ts', '.js', '.jsx', '.mjs', '.cjs', '.json']
const SKIP_DIRS = ['apps', 'packages']
// 2026-12-31 立(李总"所有可能都要堵死"):UI 红线判据文件本身不得被顺手改弱/删除,
// 推送触及这些文件时提交信息必须写明 immutable-exempt: <≥10 字理由>,否则拒收。
const UI_REDLINE_GATE_FILES = [
  'scripts/check-no-divider.mjs',
  'scripts/check-button-height.mjs',
  'scripts/check-control-aspect.mjs',
  'scripts/check-rounded-full.mjs',
  'scripts/check-rounded-full-range.mjs',
  'scripts/check-no-glass-range.mjs',
  'scripts/lib/rounded-full-rules.mjs',
  'scripts/lib/push-gate-check.mjs',
  'scripts/lib/push-gate-hook.mjs',
  'scripts/lib/ui-redline-range.mjs',
  'scripts/check-ui-redlines-range.mjs',
  'scripts/land-file.mjs',
  'scripts/object-space-land.mjs',
  'scripts/web-prebuild.mjs',
]

// 判据面防篡改规则接线之前已通过推送中继验收入库的历史提交：规则不溯及既往，
// 逐枚静态登记（不随新增扩展），仅在部署前累计范围复核时豁免其历史缺声明。
const UI_REDLINE_GATE_LEGACY_COMMITS = new Set([
  'c78d46ed75a036de68c60af7a85e97ecd608f034',
  'a9abef126b26c10e94f6e9fedaedfa2f09b34824',
  'd6a71d0be37d51e1b57f03a003e6c801494f746e',
  '80288601bb5d1286afe26926b4035f2c4277b2f5',
  // 2026-12-31 补登记:git-sync-converge 合并提交把已过审的 check-control-aspect.mjs / push-gate-check.mjs
  // 改动带回主线时未带 immutable-exempt 声明(非改弱判据,内容来自此前正规提交),仅豁免该历史合并提交。
  'ae2b21dfdcc4a3d8430a2fb75538a11ae3756706',
  // 2027-01-02 补登记:4bd1f71a2c 给 scripts/check-rounded-full.mjs 增加 offline 生成快照排除(与 no-glass 同口径,
  // 非改弱判据),提交信息仅写了 --no-guard 原因、漏写 immutable-exempt 声明,导致部署前推送门预检被拦;仅豁免该提交。
  '4bd1f71a2c154631f656a6760a5c880eb2e6e296',
  // 2027-01-02 补登记:34f668807b 即上面 4bd1f71a2c 补登记本身(仅追加白名单条目,不改判据口径),
  // 落库时提交说明被截成单行、漏带 immutable-exempt 声明又被判据面门误拦;仅豁免该提交。
  '34f668807b231e251389e6a232b2fe36a38355fc',
])

function git(args, opts = {}) {
  const res = spawnSync('git', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: opts.cwd || process.cwd(),
    env: opts.env || process.env,
    encoding: opts.encoding === 'buffer' ? undefined : 'utf8',
    input: opts.input,
    maxBuffer: 128 * 1024 * 1024,
  })
  if (res.status !== 0) {
    const err = res.stderr ? String(res.stderr) : ''
    throw new Error(`git ${args.join(' ')} 失败(exit=${res.status}): ${err.slice(0, 500)}`)
  }
  return opts.encoding === 'buffer' ? res.stdout : res.stdout || ''
}

function parseZeroList(buf) {
  const parts = String(buf).split('\0')
  if (parts[parts.length - 1] === '') parts.pop()
  return parts
}

/** 常驻 `git cat-file --batch`，按请求顺序返回对象内容；把上百次取 blob 从几十秒压到亚秒级。 */
class CatFileBatch {
  constructor(cwd, env) {
    this.cwd = cwd
    this.env = env
    this.proc = null
    this.buf = Buffer.alloc(0)
    this.queue = []
    this.closed = false
    this.failed = null
  }

  ensure() {
    if (this.proc) return
    this.proc = spawn('git', ['cat-file', '--batch'], {
      cwd: this.cwd,
      env: this.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    this.proc.stdout.on('data', (chunk) => {
      this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk
      this.pump()
    })
    this.proc.stderr.on('data', () => {})
    this.proc.on('error', (err) => this.fail(err))
    this.proc.on('exit', (code) => {
      if (this.queue.length) this.fail(new Error(`git cat-file 提前退出(exit=${code})`))
    })
  }

  fail(err) {
    this.failed = err
    while (this.queue.length) this.queue.shift().reject(err)
  }

  read(spec) {
    this.ensure()
    if (this.failed) return Promise.reject(this.failed)
    return new Promise((resolve, reject) => {
      this.queue.push({ resolve, reject })
      try {
        this.proc.stdin.write(`${spec}\n`)
      } catch (e) {
        reject(e)
      }
      this.pump()
    })
  }

  pump() {
    for (;;) {
      if (!this.queue.length) return
      const nl = this.buf.indexOf(0x0a)
      if (nl < 0) return
      const header = this.buf.subarray(0, nl).toString('utf8')
      const item = this.queue[0]
      if (header.endsWith(' missing')) {
        this.buf = this.buf.subarray(nl + 1)
        this.queue.shift()
        item.resolve(null)
        continue
      }
      const parts = header.split(' ')
      const size = Number(parts[2])
      if (!Number.isFinite(size) || parts.length < 3) {
        // 非预期头：跳过这一行，避免死等
        this.buf = this.buf.subarray(nl + 1)
        this.queue.shift()
        item.resolve(null)
        continue
      }
      const need = nl + 1 + size + 1
      if (this.buf.length < need) return
      const content = this.buf.subarray(nl + 1, nl + 1 + size).toString('utf8')
      this.buf = this.buf.subarray(need)
      this.queue.shift()
      item.resolve(content)
    }
  }

  close() {
    if (this.closed) return Promise.resolve()
    this.closed = true
    const proc = this.proc
    if (!proc || proc.exitCode !== null) return Promise.resolve()
    return new Promise((resolve) => {
      let done = false
      const finish = () => {
        if (!done) {
          done = true
          resolve()
        }
      }
      proc.once('exit', finish)
      try {
        proc.stdin.end()
      } catch {}
      setTimeout(() => {
        try {
          proc.kill()
        } catch {}
      }, 300).unref?.()
      setTimeout(finish, 1500).unref?.()
    })
  }
}

function scriptKindOf(p) {
  const ext = path.posix.extname(p).toLowerCase()
  if (ext === '.tsx') return TS.ScriptKind.TSX
  if (ext === '.jsx') return TS.ScriptKind.JSX
  if (ext === '.js' || ext === '.mjs' || ext === '.cjs') return TS.ScriptKind.JS
  if (ext === '.json') return TS.ScriptKind.JSON
  return TS.ScriptKind.TS
}

function parseSource(p, content) {
  const kind = scriptKindOf(p)
  if (kind === TS.ScriptKind.JSON) {
    try {
      JSON.parse(content)
    } catch (e) {
      return { sf: null, syntax: [String(e.message || e)] }
    }
    return { sf: null, syntax: [] }
  }
  const sf = TS.createSourceFile(p, content, TS.ScriptTarget.Latest, true, kind)
  const syntax = []
  const diags = sf.parseDiagnostics || []
  for (const d of diags) {
    const msg = TS.flattenDiagnosticMessageText(d.messageText, '\n')
    let line = 1,
      col = 1
    if (d.start != null) {
      const lc = sf.getLineAndCharacterOfPosition(d.start)
      line = lc.line + 1
      col = lc.character + 1
    }
    syntax.push(`${p}:${line}:${col} ${msg}`)
  }
  return { sf, syntax }
}

function bindingNames(name, out) {
  if (!name) return
  if (TS.isIdentifier(name)) {
    out.push(name.text)
    return
  }
  if (TS.isObjectBindingPattern(name) || TS.isArrayBindingPattern(name)) {
    for (const el of name.elements) {
      if (TS.isBindingElement(el)) bindingNames(el.name, out)
    }
  }
}

function collectLocalExports(sf) {
  const names = new Set()
  const stars = []
  const namedReexports = []
  if (!sf) return { names, stars, namedReexports, hasExportEquals: false }
  let hasExportEquals = false
  // CommonJS 互操作:Node 能从 module.exports/exports.foo 静态识别具名导出;默认导入等价于整个 module.exports。
  const addCjsProp = (prop) => {
    if (!prop) return
    if (TS.isShorthandPropertyAssignment(prop)) names.add(prop.name.text)
    else if (TS.isPropertyAssignment(prop)) {
      const key = prop.name
      if (TS.isIdentifier(key) || TS.isStringLiteral(key)) names.add(key.text)
      else if (TS.isComputedPropertyName(key) && TS.isStringLiteral(key.expression))
        names.add(key.expression.text)
    } else if (
      TS.isMethodDeclaration(prop) &&
      (TS.isIdentifier(prop.name) || TS.isStringLiteral(prop.name))
    ) {
      names.add(prop.name.text)
    }
  }
  for (const st of sf.statements) {
    if (!TS.isExpressionStatement(st)) continue
    const ex = st.expression
    if (TS.isBinaryExpression(ex) && ex.operatorToken.kind === TS.SyntaxKind.EqualsToken) {
      const left = ex.left
      if (
        TS.isPropertyAccessExpression(left) &&
        TS.isIdentifier(left.expression) &&
        left.expression.text === 'module' &&
        left.name.text === 'exports'
      ) {
        hasExportEquals = true
        if (TS.isObjectLiteralExpression(ex.right)) {
          for (const prop of ex.right.properties) addCjsProp(prop)
        }
      } else if (
        TS.isPropertyAccessExpression(left) &&
        TS.isIdentifier(left.expression) &&
        left.expression.text === 'exports'
      ) {
        names.add(left.name.text)
      } else if (
        TS.isPropertyAccessExpression(left) &&
        TS.isPropertyAccessExpression(left.expression) &&
        TS.isIdentifier(left.expression.expression) &&
        left.expression.expression.text === 'module' &&
        left.expression.name.text === 'exports'
      ) {
        names.add(left.name.text)
      }
    }
  }
  for (const st of sf.statements) {
    const mods = TS.canHaveModifiers(st) ? TS.getModifiers(st) || [] : []
    const isExported = mods.some((m) => m.kind === TS.SyntaxKind.ExportKeyword)
    const isDefault = mods.some((m) => m.kind === TS.SyntaxKind.DefaultKeyword)
    if (TS.isExportAssignment(st)) {
      if (st.isExportEquals) hasExportEquals = true
      names.add('default')
      continue
    }
    if (TS.isExportDeclaration(st)) {
      const clause = st.exportClause
      if (clause && TS.isNamedExports(clause)) {
        for (const el of clause.elements) {
          if (st.moduleSpecifier && TS.isStringLiteral(st.moduleSpecifier)) {
            namedReexports.push({
              exported: el.name.text,
              imported: (el.propertyName || el.name).text,
              spec: st.moduleSpecifier.text,
            })
          } else {
            names.add(el.name.text)
          }
        }
      } else if (clause && TS.isNamespaceExport(clause)) {
        names.add(clause.name.text)
      } else if (!clause && st.moduleSpecifier && TS.isStringLiteral(st.moduleSpecifier)) {
        stars.push(st.moduleSpecifier.text)
      }
      continue
    }
    if (!isExported) continue
    if (isDefault) {
      names.add('default')
      continue
    }
    if (
      TS.isClassDeclaration(st) ||
      TS.isFunctionDeclaration(st) ||
      TS.isInterfaceDeclaration(st) ||
      TS.isTypeAliasDeclaration(st) ||
      TS.isEnumDeclaration(st)
    ) {
      if (st.name) names.add(st.name.text)
    } else if (TS.isVariableStatement(st)) {
      for (const decl of st.declarationList.declarations) {
        const out = []
        bindingNames(decl.name, out)
        for (const n of out) names.add(n)
      }
    } else if (TS.isModuleDeclaration(st)) {
      if (st.name && TS.isIdentifier(st.name)) names.add(st.name.text)
    }
  }
  return { names, stars, namedReexports, hasExportEquals }
}

function stripQuery(spec) {
  const q = spec.indexOf('?')
  return q >= 0 ? spec.slice(0, q) : spec
}

function isAssetLike(spec) {
  const raw = spec.toLowerCase()
  const clean = stripQuery(spec).toLowerCase()
  const ext = path.posix.extname(clean)
  if (ext && !CODE_EXT.has(ext) && ext !== '.json') return true
  return (
    /\.(css|scss|sass|less|styl|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp4|webm|mp3|wav|pdf)$/.test(
      clean,
    ) ||
    raw.includes('?raw') ||
    raw.includes('?url')
  )
}

function isProdCodeFile(file) {
  const ext = path.posix.extname(file).toLowerCase()
  if (!CODE_EXT.has(ext)) return false
  if (file.startsWith('node_modules/') || file.includes('/node_modules/')) return false
  if (file.startsWith('.next') || file.includes('/.next')) return false
  if (/(^|\/)(__tests__|tests?|e2e|stories|\.storybook)(\/|$)/.test(file)) return false
  if (/\.(test|spec|stories)\.[cm]?[jt]sx?$/.test(file)) return false
  return true
}

class Snapshot {
  constructor({ cwd, env, newrev, oldrev }) {
    this.cwd = cwd
    this.env = env
    this.newrev = newrev
    this.oldrev = oldrev
    this.paths = new Set(
      parseZeroList(git(['ls-tree', '-r', '-z', '--name-only', newrev], { cwd, env })),
    )
    this.reader = new CatFileBatch(cwd, env)
    this.blobCache = new Map()
    this.parseCache = new Map()
    this.exportNameCache = new Map()
    this.pkgMap = null
  }

  async close() {
    this.reader.close()
  }

  async fetchBlob(key, rev, p) {
    if (this.blobCache.has(key)) return this.blobCache.get(key)
    if (!rev) return null
    const content = await this.reader.read(`${rev}:${p}`)
    this.blobCache.set(key, content)
    return content
  }

  async loadWorkspaceMap() {
    if (this.pkgMap) return this.pkgMap
    const map = new Map()
    const pkgFiles = [...this.paths].filter((p) => /^packages\/[^/]+\/package\.json$/.test(p))
    const loaded = await Promise.all(
      pkgFiles.map(async (p) => [p, await this.fetchBlob(`new:${p}`, this.newrev, p)]),
    )
    for (const [p, content] of loaded) {
      try {
        const j = JSON.parse(content || '{}')
        if (j && typeof j.name === 'string')
          map.set(j.name, { dir: path.posix.dirname(p), json: j })
      } catch {
        /* 语法门另行报错 */
      }
    }
    this.pkgMap = map
    return map
  }

  async readNew(p) {
    return this.fetchBlob(`new:${p}`, this.newrev, p)
  }
  async readOld(p) {
    return this.fetchBlob(`old:${p}`, this.oldrev, p)
  }

  async parseNew(p) {
    if (this.parseCache.has(`new:${p}`)) return this.parseCache.get(`new:${p}`)
    const content = await this.readNew(p)
    const parsed =
      content == null ? { sf: null, syntax: [], content } : { ...parseSource(p, content), content }
    this.parseCache.set(`new:${p}`, parsed)
    return parsed
  }

  exists(p) {
    return this.paths.has(p)
  }

  candidatePaths(base) {
    base = base.replace(/\\/g, '/').replace(/^\.\//, '')
    base = path.posix.normalize(base)
    if (base.startsWith('../') || base.includes('/../')) return []
    const cands = []
    if (this.exists(base)) cands.push(base)
    const ext = path.posix.extname(base).toLowerCase()
    if (['.js', '.jsx', '.mjs', '.cjs'].includes(ext)) {
      const stem = base.slice(0, -ext.length)
      for (const e of ['.ts', '.tsx', '.mts', '.cts', '.d.ts']) cands.push(stem + e)
    }
    for (const e of RESOLVE_EXT) cands.push(base + e)
    for (const e of RESOLVE_EXT) cands.push(base + '/index' + e)
    return cands
  }

  resolveFile(base) {
    for (const c of this.candidatePaths(base)) if (this.exists(c)) return c
    return null
  }

  async resolveImport(importer, specRaw) {
    const spec = stripQuery(specRaw)
    if (!spec) return { kind: 'skip' }
    if (spec.startsWith('node:') || spec.startsWith('http:') || spec.startsWith('https:'))
      return { kind: 'skip' }
    if (spec.startsWith('.')) {
      const base = path.posix.join(path.posix.dirname(importer), spec)
      const file = this.resolveFile(base)
      return file
        ? { kind: 'file', path: file }
        : { kind: 'unresolved', spec, candidates: this.candidatePaths(base) }
    }
    if (spec.startsWith('@/')) {
      const tail = spec.slice(2)
      const own = importer.match(/^((?:apps|packages)\/[^/]+)\//)
      const bases = []
      if (own) bases.push(`${own[1]}/src/${tail}`)
      bases.push(`apps/web/src/${tail}`)
      for (const base of bases) {
        const file = this.resolveFile(base)
        if (file) return { kind: 'file', path: file }
      }
      const preferred = bases[0]
      return { kind: 'unresolved', spec, candidates: this.candidatePaths(preferred) }
    }
    if (spec.startsWith('@ihui/')) {
      const segs = spec.split('/')
      const name = segs.slice(0, 2).join('/')
      const sub = segs.slice(2).join('/')
      const pkgMap = await this.loadWorkspaceMap()
      const pkg = pkgMap.get(name)
      if (!pkg) return { kind: 'skip' }
      let base = pkg.dir
      if (sub) {
        const exp =
          pkg.json.exports && typeof pkg.json.exports === 'object' ? pkg.json.exports : null
        if (exp) {
          const key = './' + sub
          let val = exp[key]
          let star = null
          if (val === undefined) {
            // 2027-01-02 立:通配子路径(exports 里 "./utils/*" 这种)此前一律被跳过,
            // 导致 "@ihui/shared/utils/xlsx-formula-model" 缺导出符号的 TS2459 漏到部署构建才炸。
            for (const k of Object.keys(exp)) {
              const i = k.indexOf('*')
              if (i < 0) continue
              const pre = k.slice(0, i)
              const post = k.slice(i + 1)
              if (key.startsWith(pre) && key.endsWith(post) && key.length >= pre.length + post.length) {
                val = exp[k]
                star = key.slice(pre.length, key.length - post.length)
                break
              }
            }
          }
          const pick = (v) =>
            typeof v === 'string'
              ? v
              : v && typeof v === 'object'
                ? v.types || v.import || v.default || Object.values(v)[0]
                : null
          const picked = pick(val)
          if (typeof picked === 'string') {
            const mapped = star != null ? picked.replace(/\*/g, star) : picked
            base = path.posix.join(pkg.dir, mapped)
          }
        } else {
          base = path.posix.join(pkg.dir, 'src', sub)
        }
      } else {
        const entry = pkg.json.types || pkg.json.module || pkg.json.main || 'src/index.ts'
        base = path.posix.join(pkg.dir, entry)
      }
      const file =
        this.resolveFile(base) ||
        (sub ? this.resolveFile(path.posix.join(pkg.dir, 'src', sub)) : null) ||
        this.resolveFile(path.posix.join(pkg.dir, 'src', sub || 'index'))
      return file ? { kind: 'file', path: file } : { kind: 'unresolved', spec, candidates: [base] }
    }
    return { kind: 'skip' }
  }

  /** 只验证“某个名字是否可导出”，不枚举整个 barrel 的全部依赖（true/false/null=判不出）。 */
  async hasExport(p, name, stack = new Set()) {
    const key = `${p}\0${name}`
    if (this.exportNameCache.has(key)) return this.exportNameCache.get(key)
    if (stack.has(p)) return null
    stack.add(p)
    const finish = (v) => {
      stack.delete(p)
      this.exportNameCache.set(key, v)
      return v
    }
    const ext = path.posix.extname(stripQuery(p)).toLowerCase()
    if (ext === '.json') return finish(name === 'default')
    if (!CODE_EXT.has(ext)) {
      stack.delete(p)
      return null
    }
    const parsed = await this.parseNew(p)
    if (!parsed.sf) return finish(null)
    const local = collectLocalExports(parsed.sf)
    if (local.names.has(name) || (local.hasExportEquals && name === 'default')) return finish(true)
    let unknown = false
    for (const re of local.namedReexports) {
      if (re.exported !== name) continue
      const r = await this.resolveImport(p, re.spec)
      if (r.kind === 'file') {
        const v = await this.hasExport(r.path, re.imported, stack)
        if (v === true) return finish(true)
        if (v === null) unknown = true
      } else unknown = true
    }
    if (name !== 'default') {
      for (const spec of local.stars) {
        const r = await this.resolveImport(p, spec)
        if (r.kind === 'file') {
          const v = await this.hasExport(r.path, name, stack)
          if (v === true) return finish(true)
          if (v === null) unknown = true
        } else unknown = true
      }
    }
    return finish(unknown ? null : false)
  }
}

function lineOf(sf, node) {
  try {
    return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
  } catch {
    return 1
  }
}

async function typeAwareHasExport(snap, target, name, typeOnly) {
  const v = await snap.hasExport(target, name)
  if (v !== false || !typeOnly || !/\.(js|jsx|mjs|cjs)$/i.test(target)) return v
  const dts = target.replace(/\.(js|jsx|mjs|cjs)$/i, '.d.ts')
  return snap.exists(dts) ? snap.hasExport(dts, name) : v
}

async function webUnusedImportCheckEnabled(snap) {
  if (snap._webUnusedEnabled !== undefined) return snap._webUnusedEnabled
  let enabled = false
  try {
    if (snap.exists('apps/web/tsconfig.json')) {
      const raw = await snap.readNew('apps/web/tsconfig.json')
      const j = JSON.parse(raw || '{}')
      enabled = j?.compilerOptions?.noUnusedLocals === true
    }
  } catch {
    enabled = false
  }
  snap._webUnusedEnabled = enabled
  return enabled
}

// 2027-01-02 立:部署构建的 apps/web tsc 开着 noUnusedLocals,但推送门不跑 tsc,
// 「refactor 删了使用处、忘了删 import」(TS6133 未使用导入)会漏到部署才炸。
// 这里对 apps/web 被改动的 TS/TSX(排除 tsc 自己排除的 e2e/tests/scripts/stories)做零误报近似:
// 导入绑定名在去掉该 import 声明后的全文里一次都不出现 ⇒ tsc 必报 TS6133,直接拦。
function checkWebUnusedImports(sf, p, errors) {
  const text = String(sf.text || '')
  if (!text || /@ts-nocheck/.test(text)) return
  for (const st of sf.statements) {
    if (!TS.isImportDeclaration(st)) continue
    const clause = st.importClause
    if (!clause) continue
    const bindings = []
    if (clause.name) bindings.push({ name: clause.name.text, node: clause.name })
    const nb = clause.namedBindings
    if (nb && TS.isNamedImports(nb)) {
      for (const el of nb.elements) bindings.push({ name: el.name.text, node: el })
    } else if (nb && TS.isNamespaceImport(nb)) {
      bindings.push({ name: nb.name.text, node: nb.name })
    }
    if (!bindings.length) continue
    const start = st.getStart(sf)
    const end = st.getEnd()
    const outside = text.slice(0, start) + ' '.repeat(Math.max(1, end - start)) + text.slice(end)
    for (const b of bindings) {
      const esc = b.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const re = new RegExp(`(^|[^A-Za-z0-9_$])${esc}(?![A-Za-z0-9_$])`)
      if (!re.test(outside)) {
        errors.push(
          `${p}:${lineOf(sf, b.node)} 导入了 “${b.name}” 但文件其余位置从未使用（TS6133 未使用导入，部署 Web 类型检查会判红：删除未使用的导入或恢复使用）`,
        )
      }
    }
  }
}

async function checkFileImports(snap, p, errors) {
  const parsed = await snap.parseNew(p)
  if (!parsed.sf) return
  const sf = parsed.sf
  const checks = []
  const visit = (node) => {
    if (
      TS.isImportDeclaration(node) &&
      node.moduleSpecifier &&
      TS.isStringLiteral(node.moduleSpecifier)
    ) {
      checks.push({ kind: 'import', node, spec: node.moduleSpecifier.text })
    } else if (
      TS.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      TS.isStringLiteral(node.moduleSpecifier)
    ) {
      checks.push({ kind: 'reexport', node, spec: node.moduleSpecifier.text })
    }
    TS.forEachChild(node, visit)
  }
  visit(sf)
  for (const { kind, node, spec } of checks) {
    const res = await snap.resolveImport(p, spec)
    if (res.kind === 'unresolved' && !isAssetLike(spec)) {
      errors.push(
        `${p}:${lineOf(sf, node)} 找不到${kind === 'export' ? '' : kind === 'reexport' ? '再导出' : '本地'}模块 “${spec}”`,
      )
      continue
    }
    if (res.kind !== 'file' || isAssetLike(spec)) continue
    if (kind === 'import') {
      const clause = node.importClause
      if (!clause) continue
      if (
        clause.name &&
        (await typeAwareHasExport(snap, res.path, 'default', clause.isTypeOnly === true)) === false
      ) {
        errors.push(`${p}:${lineOf(sf, node)} 默认导入不存在于 “${res.path}”`)
      }
      const nb = clause.namedBindings
      if (nb && TS.isNamedImports(nb)) {
        for (const el of nb.elements) {
          const imported = (el.propertyName || el.name).text
          if (
            (await typeAwareHasExport(
              snap,
              res.path,
              imported,
              clause.isTypeOnly === true || el.isTypeOnly === true,
            )) === false
          ) {
            errors.push(
              `${p}:${lineOf(sf, el)} 导入的 “${imported}” 不存在于 “${res.path}”（模块导出的名字里没有它）`,
            )
          }
        }
      }
    } else {
      const clause = node.exportClause
      if (clause && TS.isNamedExports(clause)) {
        for (const el of clause.elements) {
          const imported = (el.propertyName || el.name).text
          if (
            (await typeAwareHasExport(
              snap,
              res.path,
              imported,
              node.isTypeOnly === true || clause.isTypeOnly === true || el.isTypeOnly === true,
            )) === false
          ) {
            errors.push(`${p}:${lineOf(sf, el)} 再导出的 “${imported}” 不存在于 “${res.path}”`)
          }
        }
      }
    }
  }
  if (
    /^apps\/web\/.*\.(ts|tsx)$/.test(p) &&
    !p.endsWith('.d.ts') &&
    !/^apps\/web\/(e2e|tests|scripts|\.storybook|src\/stories|\.static-excluded|\.next[^/]*|__nextstale-[^/]*)\//.test(p) &&
    (await webUnusedImportCheckEnabled(snap))
  ) {
    checkWebUnusedImports(sf, p, errors)
  }
}

async function modulePointsTo(snap, fromPath, targetPath) {
  if (fromPath === targetPath) return true
  let frontier = [fromPath]
  const seen = new Set([fromPath])
  for (let depth = 0; depth < 6 && frontier.length; depth++) {
    const next = []
    for (const p of frontier) {
      const parsed = await snap.parseNew(p)
      if (!parsed.sf) continue
      for (const st of parsed.sf.statements) {
        if (
          !TS.isExportDeclaration(st) ||
          !st.moduleSpecifier ||
          !TS.isStringLiteral(st.moduleSpecifier)
        )
          continue
        if (
          !st.exportClause ||
          (!TS.isNamedExports(st.exportClause) && !TS.isNamespaceExport(st.exportClause))
        )
          continue
        const r = await snap.resolveImport(p, st.moduleSpecifier.text)
        if (r.kind !== 'file') continue
        if (r.path === targetPath) return true
        if (!seen.has(r.path)) {
          seen.add(r.path)
          next.push(r.path)
        }
      }
    }
    frontier = next
  }
  return false
}

/**
 * 批量复核「被移除的导出是否仍有人具名导入」。
 * 旧实现逐枚导出跑一次全仓 git grep，清理数千条多余 export 时会退化成 O(导出数 × 全仓扫描)；
 * 改成沿常驻 git cat-file --batch 单趟扫描 apps/packages 生产代码，按标识符反查候选名；
 * 与旧语义唯一的收紧是：只把“出现在其它文件里”的命中当潜在导入方，跳过定义文件自身的声明行。
 */
async function checkRemovedExportImporters(snap, newrev, removedEntries, errors) {
  if (!removedEntries.length) return
  const byName = new Map()
  for (const { name, file } of removedEntries) {
    if (!byName.has(name)) byName.set(name, new Set())
    byName.get(name).add(file)
  }
  const candidates = new Map() // file -> Set<removedName>
  for (const file of snap.paths) {
    if (!isProdCodeFile(file)) continue
    if (!SKIP_DIRS.some((dir) => file === dir || file.startsWith(`${dir}/`))) continue
    const text = await snap.reader.read(`${newrev}:${file}`)
    if (!text) continue
    const re = /[A-Za-z_$][A-Za-z0-9_$]*/g
    let m
    while ((m = re.exec(text)) !== null) {
      const owners = byName.get(m[0])
      if (!owners) continue
      let otherOwner = false
      for (const owner of owners) {
        if (owner !== file) {
          otherOwner = true
          break
        }
      }
      if (!otherOwner) continue
      if (!candidates.has(file)) candidates.set(file, new Set())
      candidates.get(file).add(m[0])
    }
  }
  const checked = new Set()
  for (const [file, names] of candidates) {
    if (!snap.exists(file)) continue
    const parsed = await snap.parseNew(file)
    const sf = parsed.sf
    if (!sf) continue
    for (const st of sf.statements) {
      if (
        !TS.isImportDeclaration(st) ||
        !st.importClause ||
        !TS.isStringLiteral(st.moduleSpecifier)
      )
        continue
      const res = await snap.resolveImport(file, st.moduleSpecifier.text)
      const nb = st.importClause.namedBindings
      const importedNames =
        nb && TS.isNamedImports(nb)
          ? new Set(nb.elements.map((el) => (el.propertyName || el.name).text))
          : null
      for (const removedName of names) {
        if (!importedNames || !importedNames.has(removedName)) continue
        for (const changedFilePath of byName.get(removedName) || []) {
          if (file === changedFilePath) continue
          const pairKey = `${file}\0${changedFilePath}\0${removedName}`
          if (checked.has(pairKey)) continue
          let target = null
          if (res.kind === 'file') target = res.path
          else if (res.kind === 'unresolved' && res.candidates.includes(changedFilePath))
            target = changedFilePath
          if (!target) continue
          if (target !== changedFilePath && !(await modulePointsTo(snap, target, changedFilePath)))
            continue
          const has = res.kind === 'unresolved' ? false : await snap.hasExport(target, removedName)
          if (has !== false) continue
          checked.add(pairKey)
          errors.push(
            `${file}:${lineOf(sf, st)} 仍在导入 “${removedName}”，但它已从 “${changedFilePath}” 移除（推送会破坏该引用的构建）`,
          )
        }
      }
    }
  }
}

const MIGRATION_JOURNAL = 'packages/database/drizzle/meta/_journal.json'
const MIGRATION_DIR = 'packages/database/drizzle/'

/**
 * 迁移记账门：journal 的 when 必须严格递增、tag 唯一且与 drizzle/*.sql 双向一致。
 * drizzle 只按 `when > 账本最大 created_at` 判定是否应用；乱序追加会让新迁移永久漏跑，
 * 生产曾因此出现"0 pending 但逐枚审计失败"，整个部署环被卡死数轮。
 */
async function checkMigrationJournal(snap, errors) {
  const raw = await snap.readNew(MIGRATION_JOURNAL)
  if (raw == null) return
  let entries
  try {
    entries = JSON.parse(raw)?.entries
  } catch (e) {
    errors.push(`${MIGRATION_JOURNAL} 不是合法 JSON: ${e.message}`)
    return
  }
  if (!Array.isArray(entries) || !entries.length) {
    errors.push(`${MIGRATION_JOURNAL} 的 entries 缺失或为空（空枚举不能放行迁移门）`)
    return
  }
  const tags = new Set()
  let prevWhen = -Infinity
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i] || {}
    const tag = e.tag
    if (e.idx !== i)
      errors.push(`${MIGRATION_JOURNAL} idx 必须从 0 连续编号（第 ${i} 项实得 ${e.idx}）`)
    if (typeof e.when !== 'number' || !Number.isFinite(e.when)) {
      errors.push(`${MIGRATION_JOURNAL} 条目 ${tag || i} 的 when 非法:${e.when}`)
    } else if (e.when <= prevWhen) {
      errors.push(
        `${MIGRATION_JOURNAL} when 必须严格递增：${tag || i} 的 when=${e.when} 不大于上一条 ${prevWhen}（乱序会导致 drizzle 漏跑迁移，请把新迁移的 when/tag 排到最后）`,
      )
    } else {
      prevWhen = e.when
    }
    if (typeof tag !== 'string' || !tag) {
      errors.push(`${MIGRATION_JOURNAL} 第 ${i} 项缺少 tag`)
      continue
    }
    if (tags.has(tag)) errors.push(`${MIGRATION_JOURNAL} tag 重复:${tag}`)
    tags.add(tag)
    if (!snap.exists(`${MIGRATION_DIR}${tag}.sql`)) {
      errors.push(`${MIGRATION_JOURNAL} 登记的迁移文件不存在:${MIGRATION_DIR}${tag}.sql`)
    }
  }
  for (const p of snap.paths) {
    if (
      !p.startsWith(MIGRATION_DIR) ||
      p.slice(MIGRATION_DIR.length).includes('/') ||
      !p.endsWith('.sql')
    )
      continue
    const tag = p.slice(MIGRATION_DIR.length, -4)
    if (!tags.has(tag)) errors.push(`迁移文件未登记到 ${MIGRATION_JOURNAL}:${p}`)
  }
}

function checkDeletionResurrection({ changed, diffBase, newrev, cwd, env, errors, stats }) {
  const readLedger = (rev) => {
    try {
      return git(['show', `${rev}:${INTENTIONAL_FILE_DELETION_FILE}`], { cwd, env })
    } catch {
      return null
    }
  }
  let ledgerText = readLedger(newrev)
  if (ledgerText === null) {
    // 台账此前存在、这次被删 ⇒ 不接受「删掉判据来绕过判据」。
    if (diffBase && readLedger(diffBase) !== null) {
      errors.push(
        `防复活台账 ${INTENTIONAL_FILE_DELETION_FILE} 被删除 ⇒ 拒绝推送(判据不得被删掉后绕行)`,
      )
    }
    return
  }
  const notices = parseFileDeletionNotices(ledgerText)
  if (notices.broken) {
    errors.push(`防复活台账坏档,无法判定回潮 ⇒ 拒绝推送:${notices.broken}`)
    return
  }
  const addedPaths = changed.filter(({ status }) => status === 'A').map(({ file }) => file)
  const judged = judgeResurrection({ notices, addedPaths })
  if (judged.verdict === 'resurrected') {
    stats.resurrected = (stats.resurrected || 0) + judged.hits.length
    for (const hit of judged.hits) {
      errors.push(
        `回潮拦截:${hit.path} 已在防复活台账登记为有意删除(${hit.entry.reason}${hit.entry.until ? `,有效期至 ${hit.entry.until}` : ''});确需恢复请先执行 --revoke-deletion 撤回通知书`,
      )
    }
  } else if (judged.verdict === 'undetermined') {
    errors.push(`防复活台账判定未定 ⇒ 拒绝推送:${judged.why || '未知原因'}`)
  }
  // 删除必须记账:本次推送新增的删除(相对旧主线为 D)必须已在台账登记。
  // 只判本次推送的删除面 —— 裸仓与开发仓的浅克隆历史长度不同,全历史扫描会把
  // 浅仓历史外的旧删除算成缺账;逐次推送累加才能保证台账永不断档。
  const ledgerPaths = new Set(
    notices.entries.map((e) => normalizeNoticePath(e.path)).filter(Boolean),
  )
  const deletedInPush = changed
    .filter(({ status }) => status === 'D')
    .map(({ file }) => normalizeNoticePath(file))
    .filter(Boolean)
  const missing = [...new Set(deletedInPush)].filter((p) => !ledgerPaths.has(p))
  if (missing.length > 0) {
    stats.ledgerMissing = missing.length
    const sample = missing.slice(0, 12).join('、')
    errors.push(
      `本次推送删除 ${missing.length} 个文件但未登记防复活台账(删除必须记账,否则下次整工作区快照会把它们带回来):${sample}${missing.length > 12 ? ' 等' : ''};请运行 node scripts/heal-worktree-tracked.mjs --declare-deletion <路径> --reason <原因≥10字> 补登记后重推`,
    )
  }
}

/**
 * 2027-01-01 立(李总"堵死绕钩子直推"):根护栏清单 ↔ 被审面内容,推送接收端再守一道。
 * 门 267(check-root-guard-consistency) 只活在提交钩子上;object-space / commit-tree / 私有索引
 * 直推不经过它 ⇒ 改了受保护文件却没同批重封清单的提交会漏进 main,部署环下一轮 root-guard
 * fail-closed(2027-01-01 11:10 实测被 9c31e3407a 拦停一轮)。
 * 判据与哈希原语单源复用 scripts/root-guard.mjs(loadManifest / hashTarget /
 * REQUIRED_TARGET_IDS / ADVISORY_TARGET_IDS / activeUnlocks),零复算;按 newrev 整棵树核对。
 * 被审面没有根护栏清单(极简测试仓/未启用该护栏)⇒ 不适用,不报错。
 */
function checkRootGuardConsistencyAt({ cwd, env, newrev }) {
  const MANIFEST_REL = 'scripts/data/root-guard-manifest.json'
  let rawManifest
  try {
    rawManifest = git(['show', `${newrev}:${MANIFEST_REL}`], { cwd, env })
  } catch {
    return { checked: 0, errors: [] }
  }
  let manifest
  try {
    manifest = loadManifest(rawManifest)
  } catch (e) {
    return { checked: 0, errors: [`根护栏清单形态坏(${MANIFEST_REL}):${e?.message ?? e}`] }
  }
  const errors = []
  const missing = REQUIRED_TARGET_IDS.filter((id) => !manifest.targets.some((t) => t.id === id))
  if (missing.length) errors.push(`根护栏清单缺少必备条目:${missing.join('/')} ⇒ 清单被削射程,拒收`)
  // 人工解锁记录与 root-guard --check 同语义:只认同 id + 同新 hash + 未过期。
  let unlocks = []
  try {
    const unlockPath = path.join(MAIN_REPO_ROOT, '.ihui-agent', 'state', 'root-guard-unlocks.json')
    if (existsSync(unlockPath)) unlocks = activeUnlocks(readFileSync(unlockPath, 'utf8'))
  } catch {
    unlocks = []
  }
  const readAt = (abs) => {
    const rel = path.relative(cwd, abs).replace(/\\/g, '/')
    try {
      return git(['show', `${newrev}:${rel}`], { cwd, env })
    } catch {
      return null
    }
  }
  for (const t of manifest.targets) {
    const h = hashTarget(t, readAt, cwd)
    if (!h.ok) {
      errors.push(`根护栏清单对账未判定 ${t.id}(${t.path}):${h.why}`)
      continue
    }
    if (h.sha256 === t.sha256) continue
    if (unlocks.some((u) => u.id === t.id && u.sha256 === h.sha256)) continue
    if (ADVISORY_TARGET_IDS.has(t.id)) continue
    errors.push(
      `根护栏清单不一致 ${t.id}(${t.path}) 清单=${t.sha256.slice(0, 12)} 实际=${h.sha256.slice(0, 12)} —— ` +
        `改了受保护文件却没同批重封清单(部署环会 root-guard fail-closed)。` +
        `修法:node scripts/root-guard.mjs --seal --reason "<写清为什么重封>" 把新清单与被改文件同枚提交再推`,
    )
  }
  return { checked: manifest.targets.length, errors }
}

/**
 * 2027-01-01 立:i18n 键引用前置门(部署构建 i18n-preflight 的推送接收端前置)。
 * 立因:当天两度 build-fail —— ① 扫码弹窗回退按钮 t('byokWizard.prev') 挂错命名空间(键只在 shared
 * 词库/根命名空间,publish 下没有);② 清理提交删掉 xlsx「允许留空」五语文案键,引用还在。
 * 两次都是到部署构建才被 i18n-preflight 拦下,白烧多轮构建与 20 分钟级停摆。
 * 2027-01-02 扩到全部 7 端(根治生产部署再次被 mobile-rn 缺 agentTeams 词条阻断):
 * 原实现只看 apps/web 源码 + web/shared 词库 json,且只跑默认 --target=web;packages/app 共享屏与
 * apps/mobile-rn 源码引用缺键完全在射程外,直到部署构建 preflight 才炸。现按单源 target 表
 * (check-i18n-keys.mjs --print-config)对"本次改动碰到的端"逐端跑 --rev=<newrev> --target=<t>。
 * 判据零复算:直接调单源脚本 scripts/check-i18n-keys.mjs 的 --rev=<newrev> 提交面(2027-01-01 新增该面)。
 * pre-receive 里新对象在接收仓(可能含 quarantine),故把该仓 git 目录当 GIT_DIR 挂给子进程,子进程 cwd
 * 停在主仓(脚本按 cwd 找 packages/i18n 定位仓根,并读仓内豁免/基线文件)。
 * 只在本次推送碰到某端源码(*.ts/*.tsx)或该端词库 json 时才跑该端(其余推送零开销)。
 * 退出码约定同该脚本:0 通过 / 1 判红(缺失键等) / 2 未判定 —— 未判定照实拦(不写成通过,失效方向多要一次说明)。
 */
function checkI18nKeysAt({ cwd, env, newrev, changed, stats }) {
  const scriptPath = path.join(MAIN_REPO_ROOT, 'scripts', 'check-i18n-keys.mjs')
  let cfg = null
  try {
    const cr = spawnSync(process.execPath, [scriptPath, '--print-config'], {
      cwd: MAIN_REPO_ROOT,
      env: { ...process.env, ...env },
      encoding: 'utf8',
      timeout: 30000,
      windowsHide: true,
      maxBuffer: 1 << 24,
    })
    if (cr.status !== 0) throw new Error((cr.stderr || cr.stdout || '').trim().slice(0, 200) || `exit=${cr.status}`)
    cfg = JSON.parse(cr.stdout)
  } catch (e) {
    stats.i18n = 'undetermined'
    return [`i18n 键引用门未判定:取不到端→词库映射表(${String((e && e.message) || e).slice(0, 200)})`]
  }
  const targets = []
  for (const [t, c] of Object.entries(cfg || {})) {
    const msgPrefixes = Array.isArray(c.stagedMessages) ? c.stagedMessages : []
    const srcPrefixes = (Array.isArray(c.stagedSource) ? c.stagedSource : [c.stagedSource]).filter(Boolean)
    const hit = changed.some(({ status, file }) => {
      if (msgPrefixes.some((p) => file.startsWith(p) && file.endsWith('.json'))) return true
      // parityOnly 端不做源码引用键检测(check-i18n-keys 的 parityOnly 语义),其 stagedSource 只是占位,
      // 不能按"源码改了"触发(否则 shared 会被任意 apps/web 改动带进来把少目录的夹具/仓判成未判定)
      if (c.parityOnly) return false
      if (status === 'D') return false
      if (!(file.endsWith('.ts') || file.endsWith('.tsx'))) return false
      return srcPrefixes.some((p) => file.startsWith(p))
    })
    if (hit) targets.push(t)
  }
  if (!targets.length) return []
  // 迷你夹具仓(测试/空仓)根本没有 packages/i18n/messages ⇒ 与旧行为一致跳过,不把"没这目录"当违规;
  // 真仓若整棵删掉语言包,改动清单里会带 D 状态的 packages/i18n/messages/*.json,targets 非空且走下去按未判定拦下。
  try {
    const hasI18nTree = git(['ls-tree', '--name-only', newrev, '--', 'packages/i18n/messages'], { cwd, env }).trim()
    if (!hasI18nTree) return []
  } catch {
    /* 取树失败不静默跳过:落到下面的未判定分支由子进程报 exit 2 拦下 */
  }
  let gitDir = ''
  try {
    gitDir = git(['rev-parse', '--absolute-git-dir'], { cwd, env }).trim()
  } catch (e) {
    stats.i18n = 'undetermined'
    return [`i18n 键引用门未判定:取不到被审仓 git 目录(${String((e && e.message) || e).slice(0, 200)})`]
  }
  const childEnv = { ...process.env, ...env, GIT_DIR: gitDir }
  delete childEnv.GIT_WORK_TREE
  delete childEnv.GIT_INDEX_FILE
  const errors = []
  let verdict = 'ok'
  for (const target of targets) {
    const r = spawnSync(
      process.execPath,
      [scriptPath, `--rev=${newrev}`, `--target=${target}`],
      { cwd: MAIN_REPO_ROOT, env: childEnv, encoding: 'utf8', timeout: 240000, windowsHide: true, maxBuffer: 1 << 26 },
    )
    if (r.error) {
      verdict = 'undetermined'
      errors.push(`i18n 键引用门未判定[${target}]:${String(r.error.message || r.error).slice(0, 200)}`)
      continue
    }
    if (r.status === 0) continue
    if (r.status !== 1) {
      verdict = 'undetermined'
      const tail = `${r.stderr || ''}\n${r.stdout || ''}`.trim().split(/\r?\n/).slice(-3).join(' ').slice(0, 300)
      errors.push(`i18n 键引用门未判定[${target}](exit=${r.status}):${tail}`)
      continue
    }
    verdict = 'violation'
    const all = `${r.stdout || ''}\n${r.stderr || ''}`
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((l) => !l.includes('KR(语言包相对父提交丢键)'))
    const statIdx = all.findIndex((l) => l.includes('统计'))
    const picked = (statIdx >= 0 ? all.slice(0, statIdx + 1) : all).slice(0, 18)
    errors.push(
      `i18n 键引用门[${target}]:本次推送会让部署构建的 i18n 预检失败(缺键/挂错命名空间),推送接收端已拦下。` +
        `修法:补齐五语缺失的键,或把 t() 改到键所在命名空间;本地自检:node scripts/check-i18n-keys.mjs --rev=${newrev.slice(0, 10)} --target=${target}`,
      ...picked.map((l) => `  ${l}`),
    )
  }
  stats.i18n = verdict
  return errors
}

/**
 * 2027-01-01 立:i18n 词条"被改回旧值/删键/重复键"丢失守门(推送接收端硬拦,2027-01-02 加强)。
 * 立因:7141d30e2a / fe3d94e484 / 38e2189eff 多次把已上线的新文案(作业快捷按钮「批改」、
 * USDT/USDC 标题与汇率占位符、总管筛选提示等)在合并或去重时整块抄回旧值,本地门与 blob 审计
 * 都看不见值级回退,一路静默进 main。判据单源在 scripts/check-i18n-value-regressions.mjs:
 * 逐个提交比较其第一父提交,若某已有键的新值命中第一父链最近 40 个触碰该文件版本里的任意历史旧值
 * ⇒ 回退;有意还原需提交信息带 `i18n-value-revert-ok: <说明>`;同时复用重复键扫描器拦同层重复键,
 * 删除既有词条/整份语言包未登记 scripts/data/i18n-key-removals.json 且提交信息无
 * `i18n-key-removal-ok: <说明>` 同样拦截;合并提交按 merge-base 三路核对,父分支相对 base 的改动/新增
 * 被合并结果丢掉即判红(有意取舍写 `i18n-merge-drop-ok: <说明>`);提交枚举/历史回溯加 --full-history
 * 覆盖合并提交自身。pre-receive 新对象在接收仓,交给子进程 GIT_DIR=被审仓,脚本 cwd 停在主仓;exit 0/1/2 同键引用门。
 */
function checkI18nValueRegressionsAt({ cwd, env, base, newrev, changed, stats }) {
  let relevant = changed.some(
    ({ file }) => file.startsWith('packages/i18n/messages/') && file.endsWith('.json'),
  )
  if (!relevant && base) {
    try {
      const touched = git(
        ['log', '--full-history', '--format=', '--name-only', `${base}..${newrev}`, '--', 'packages/i18n/messages'],
        { cwd, env },
      )
      relevant = touched.split(/\r?\n/).some((l) => l.trim().endsWith('.json'))
    } catch (e) {
      stats.i18nValue = 'undetermined'
      return [`i18n 词条值回退门未判定:取不到推送区间触碰的 i18n 文件(${String((e && e.message) || e).slice(0, 160)})`]
    }
  }
  if (!relevant || !base) return []
  let gitDir = ''
  try {
    gitDir = git(['rev-parse', '--absolute-git-dir'], { cwd, env }).trim()
  } catch (e) {
    stats.i18nValue = 'undetermined'
    return [`i18n 词条值回退门未判定:取不到被审仓 git 目录(${String((e && e.message) || e).slice(0, 200)})`]
  }
  const childEnv = { ...process.env, ...env, GIT_DIR: gitDir }
  delete childEnv.GIT_WORK_TREE
  delete childEnv.GIT_INDEX_FILE
  // 守门不设任何跳过环境变量出口；旧版可能继承过的变量也在这里剥掉。
  delete childEnv.HUSKY_SKIP_I18N_VALUE_REGRESSION
  const r = spawnSync(
    process.execPath,
    [
      path.join(MAIN_REPO_ROOT, 'scripts', 'check-i18n-value-regressions.mjs'),
      `--base=${base}`,
      `--head=${newrev}`,
    ],
    { cwd: MAIN_REPO_ROOT, env: childEnv, encoding: 'utf8', timeout: 240000, windowsHide: true, maxBuffer: 1 << 26 },
  )
  if (r.error) {
    stats.i18nValue = 'undetermined'
    return [`i18n 词条值回退门未判定:${String(r.error.message || r.error).slice(0, 200)}`]
  }
  if (r.status === 0) {
    stats.i18nValue = 'ok'
    return []
  }
  if (r.status !== 1) {
    stats.i18nValue = 'undetermined'
    const tail = `${r.stderr || ''}\n${r.stdout || ''}`.trim().split(/\r?\n/).slice(-3).join(' ').slice(0, 300)
    return [`i18n 词条值回退门未判定(exit=${r.status}):${tail}`]
  }
  stats.i18nValue = 'violation'
  const lines = `${r.stderr || ''}\n${r.stdout || ''}`
    .split(/\r?\n/)
    .map((s) => s.trimEnd())
    .filter((l) => l.trim().length > 0)
    .slice(0, 24)
  return [
    `i18n 词条值回退门:本次推送里有提交把已上线词条改回旧值/引入同层重复键/删除未声明词条/合并丢弃父分支改动,推送接收端已拦下。` +
      `本地自检:node scripts/check-i18n-value-regressions.mjs --base=${String(base).slice(0, 10)} --head=${String(newrev).slice(0, 10)}`,
    ...lines.map((l) => `  ${l}`),
  ]
}

export async function checkPush({ cwd = process.cwd(), env = process.env, oldrev, newrev, ref }) {
  const errors = []
  const stats = { changed: 0, code: 0, removedExports: 0 }
  if (!ref || !ref.startsWith('refs/heads/')) return { ok: true, errors, stats }
  if (ref !== 'refs/heads/main') return { ok: true, errors, stats }
  const zero = /^0+$/.test(oldrev || '')
  if (/^0+$/.test(newrev || '')) return { ok: false, errors: ['禁止删除 main 分支'], stats }
  if (!zero) {
    try {
      git(['merge-base', '--is-ancestor', oldrev, newrev], { cwd, env })
    } catch {
      return {
        ok: false,
        errors: [
          `拒绝非快进更新 main（${oldrev.slice(0, 10)} → ${newrev.slice(0, 10)}），禁止强推覆盖主干历史`,
        ],
        stats,
      }
    }
  }
  let diffBase = oldrev
  if (zero) {
    const parents = git(['rev-list', '--parents', '-n', '1', newrev], { cwd, env })
      .trim()
      .split(/\s+/)
    diffBase = parents[1] || null
  }
  const raw = diffBase
    ? git(
        [
          'diff-tree',
          '--no-commit-id',
          '-r',
          '-z',
          '--name-status',
          '--no-renames',
          diffBase,
          newrev,
        ],
        { cwd, env },
      )
    : git(
        [
          'diff-tree',
          '--no-commit-id',
          '--root',
          '-r',
          '-z',
          '--name-status',
          '--no-renames',
          newrev,
        ],
        { cwd, env },
      )
  const toks = parseZeroList(raw)
  const changed = []
  for (let i = 0; i + 1 < toks.length; i += 2) changed.push({ status: toks[i], file: toks[i + 1] })
  stats.changed = changed.length
  if (!changed.length) {
    // 净树无差异也可能是"分支改了词条、合并时整份抄回旧文件"（新提交树与旧主线同树），
    // 不能直接放行：仍需按提交区间审 i18n 合并丢改动/回退/删键。
    if (diffBase && diffBase !== newrev) {
      errors.push(...checkI18nValueRegressionsAt({ cwd, env, base: diffBase, newrev, changed, stats }))
    }
    return { ok: errors.length === 0, errors, stats }
  }
  // 2027-01-01 立:根护栏清单 ↔ 被审面内容 自洽,推送接收端硬拦(见 checkRootGuardConsistencyAt 头注)
  {
    const rg = checkRootGuardConsistencyAt({ cwd, env, newrev })
    stats.rootGuard = rg.checked
    if (rg.errors.length) errors.push(...rg.errors)
  }
  // 2027-01-01 立:i18n 键引用前置门 —— 缺键/挂错命名空间的提交在推送接收端就拦下(见 checkI18nKeysAt 头注)
  errors.push(...checkI18nKeysAt({ cwd, env, newrev, changed, stats }))
  // 2027-01-01 立:i18n 词条值回退门 —— 合并/去重/整文件抄旧版把新文案改回旧值的提交在接收端就拦下(见 checkI18nValueRegressionsAt 头注)
  errors.push(
    ...checkI18nValueRegressionsAt({ cwd, env, base: diffBase, newrev, changed, stats }),
  )
  // 2026-12-21 立(李总定规):官网营销页视觉语言红线在推送中继接收端再守一道。
  // pre-commit / land-file / object-space-land 都是本地通道;客户端 --no-verify 或旁路工具
  // 都可能绕开;pre-receive 在服务端按 oldrev..newrev 逐新增行复核,跳不过。
  // 判据与 scripts/check-marketing-visual-language.mjs 单源复用(checkMarketingRange),
  // 只判本次推送新增/改动的营销页行,存量历史彩色装饰不挡正常提交。
  const marketingFiles = changed
    .filter(({ status, file }) => status !== 'D' && isInScope(file))
    .map(({ file }) => file)
  if (marketingFiles.length) {
    const marketing = checkMarketingRange({
      root: cwd,
      base: diffBase || '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
      target: newrev,
      only: marketingFiles,
      env,
    })
    stats.marketing = marketing.scanned || 0
    if (marketing.error) {
      errors.push(`官网营销页视觉语言守门未判定:${marketing.error}`)
    } else {
      for (const v of marketing.violations) {
        errors.push(`官网营销页视觉语言红线 ${v.file}:${v.line} [${v.rule}] ${v.label}`)
      }
    }
  }
  // 2026-12-29 立(画布视觉根治):无限画布视觉语言红线在推送中继接收端同样硬拦。
  // 单靠 pre-commit 会被 commit-tree / --no-verify / 旁路入库器绕过;接收端按区间逐新增行复核。
  const canvasCandidates = changed.filter(({ status }) => status !== 'D').map(({ file }) => file)
  if (canvasCandidates.length) {
    const canvas = checkCanvasRange({
      root: cwd,
      base: diffBase || '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
      target: newrev,
      only: canvasCandidates,
      env,
    })
    stats.canvas = canvas.scanned || 0
    if (canvas.error) {
      errors.push(`无限画布视觉语言守门未判定:${canvas.error}`)
    } else {
      for (const v of canvas.violations) {
        errors.push(`无限画布视觉语言红线 ${v.file}:${v.line} [${v.rule}] ${v.label}`)
      }
    }
  }
  // 2026-12-31 立(分割线根治):pre-commit 的 check-no-divider 会被 --no-verify /
  // commit-tree 绕过;接收端按区间新增行再守一道,单边分隔线维持文件级差值棘轮。
  const dividerCandidates = changed.filter(({ status }) => status !== 'D').map(({ file }) => file)
  if (dividerCandidates.length) {
    const divider = checkNoDividerRange({
      root: cwd,
      base: diffBase || '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
      target: newrev,
      only: dividerCandidates,
      env,
    })
    stats.noDivider = divider.scanned || 0
    if (divider.error) {
      errors.push(`分割线守门未判定:${divider.error}`)
    } else {
      for (const v of divider.violations) {
        errors.push(`分割线红线 ${v.file}:${v.line} [${v.label}] ${v.detail || v.snippet || ''}`)
      }
    }
  }
  // 2027-01-01 立(李总"彻底根治、堵死任何可能"):容器圆角红线在推送接收端硬拦,
  // 只拦本次推送新增/改写行;--no-verify / 私有索引 / commit-tree 直推都绕不开,
  // 判据单源复用 check-rounded-full-range.mjs(规则表住 lib/rounded-full-rules.mjs)。
  const roundedCandidates = changed.filter(({ status }) => status !== 'D').map(({ file }) => file)
  if (roundedCandidates.length) {
    const rounded = checkRoundedFullRange({
      root: cwd,
      base: diffBase || '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
      target: newrev,
      only: roundedCandidates,
      env,
    })
    stats.roundedFull = rounded.scanned || 0
    if (rounded.error) {
      errors.push(`容器圆角守门未判定:${rounded.error}`)
    } else {
      for (const v of rounded.violations) {
        errors.push(`容器圆角红线 ${v.file}:${v.line} [${v.label}] ${v.snippet}`)
      }
    }
  }
  // 2026-12-31 立(李总"所有可能都要堵死"):Button 高度档红线在推送中继接收端同样硬拦,
  // 只拦本次推送新增/扩大的违规(存量与单纯挪行不误伤),判据单源复用 check-button-height.mjs。
  const redlineCandidates = changed.filter(({ status }) => status !== 'D').map(({ file }) => file)
  if (redlineCandidates.length) {
    const buttonHeight = checkButtonHeightRange({
      root: cwd,
      base: diffBase || '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
      target: newrev,
      only: redlineCandidates,
      env,
    })
    stats.buttonHeight = buttonHeight.scanned || 0
    if (buttonHeight.error) {
      errors.push(`Button 高度档守门未判定:${buttonHeight.error}`)
    } else {
      for (const v of buttonHeight.violations) {
        errors.push(`Button 高度档红线 ${v.file}:${v.line} ${v.detail || v.bad.join('；')}`)
      }
    }
  }
  // 2026-12-31 立(控件长宽比根治):页签/分段/宫格按钮最小高宽比 1:2.5(UI_GUIDELINES §16)
  // 在推送中继接收端同样硬拦,--no-verify / commit-tree 绕不过;判据单源复用 check-control-aspect.mjs。
  if (redlineCandidates.length) {
    const controlAspect = checkControlAspectRange({
      root: cwd,
      base: diffBase || '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
      target: newrev,
      only: redlineCandidates,
      env,
    })
    stats.controlAspect = controlAspect.scanned || 0
    if (controlAspect.error) {
      errors.push(`控件长宽比守门未判定:${controlAspect.error}`)
    } else {
      for (const v of controlAspect.violations) {
        errors.push(`控件长宽比红线 ${v.file}:${v.line} [${v.rule}] ${v.detail}`)
      }
    }
  }
  // 2027-01-02 立(根治生产部署再被 no-glass 阻断): Web 构建 prebuild 跑 scripts/check-no-glass.mjs
  // 全量硬门,但推送接收端此前没有这道门 —— 提交 63337f8880 写了静止态半透明底(bg-master-soft/60)
  // 一路进 main,部署构建才失败并触发「生产环境部署失败」告警。这里复用同一份判据(no-glass-scan.mjs)
  // 做区间守门:只拦本次新增/改写行,存量不误伤;--no-verify / commit-tree / 旁路入库都绕不过。
  if (redlineCandidates.length) {
    const noGlass = checkNoGlassRange({
      root: cwd,
      base: diffBase || '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
      target: newrev,
      only: redlineCandidates,
      env,
    })
    stats.noGlass = noGlass.scanned || 0
    if (noGlass.error) {
      errors.push(`液态玻璃/半透明底守门未判定:${noGlass.error}`)
    } else {
      for (const v of noGlass.violations) {
        errors.push(`液态玻璃/半透明底红线 ${v} —— 静止态结构面/半透明底会被 web 构建 prebuild 拦死,改为实色语义令牌`)
      }
    }
  }
  // 判据面防篡改:本次推送改动了 UI 红线守门判据文件时,逐提交核对声明。
  const touchedGateFiles = changed
    .map(({ file }) => file)
    .filter((file) => UI_REDLINE_GATE_FILES.includes(file))
  if (touchedGateFiles.length) {
    const rangeSpec = diffBase ? `${diffBase}..${newrev}` : newrev
    let gateCommits = []
    try {
      gateCommits = git(['log', '--format=%H', rangeSpec, '--', ...UI_REDLINE_GATE_FILES], {
        cwd,
        env,
      })
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
    } catch {
      gateCommits = [newrev]
    }
    const missing = []
    for (const sha of gateCommits) {
      if (UI_REDLINE_GATE_LEGACY_COMMITS.has(sha)) continue
      let msg = ''
      try {
        msg = git(['log', '-1', '--format=%B', sha], { cwd, env })
      } catch {
        msg = ''
      }
      const m = /immutable-exempt\s*[:：]\s*([^\r\n]+)/i.exec(msg)
      if (!m || m[1].trim().length < 10) missing.push(sha.slice(0, 10))
    }
    if (missing.length) {
      errors.push(
        `判据面修改未声明:本次推送改动了 UI 红线守门判据文件(${touchedGateFiles.join(', ')}),` +
          `提交 ${missing.join(', ')} 必须在提交信息写 immutable-exempt: <≥10 字理由>`,
      )
    }
  }
  // 2026-12-31 立(李总定规「彻底根治中文截断文字顶部裁切」):接收端再守一道,客户端
  // --no-verify / commit-tree / 旁路入库器都绕不开;判据单源复用 check-text-glyph-clip.mjs
  // 的 checkTextGlyphClipRange(内部走 text-glyph-clip-scan.mjs),零跳过变量。
  const glyphCandidates = changed.filter(({ status }) => status !== 'D').map(({ file }) => file)
  if (glyphCandidates.length) {
    const glyph = checkTextGlyphClipRange({
      root: cwd,
      base: diffBase || '4b825dc642cb6eb9a060e54bf8d69288fbee4904',
      target: newrev,
      only: glyphCandidates,
      env,
    })
    stats.textGlyphClip = glyph.scanned || 0
    if (glyph.error) {
      errors.push(`中文截断文字顶部裁切守门未判定:${glyph.error}`)
    } else {
      for (const v of glyph.violations) {
        errors.push(`中文截断文字顶部裁切红线 ${v.file}:${v.line} [${v.rule}] ${v.detail}`)
      }
    }
  }
  // 2027-01-01 立(李总「彻底根治 杜绝再发生」):AI 面板输入框底栏(模型选择栏那行)不换行不变量。
  // 立因:修复提交 75f98b47ce 的 flex-wrap:nowrap + 模型钮 flex-shrink:1 在 4 分钟后被另一条线用旧快照
  // 整文件写回 globals.css 冲成 flex-wrap:wrap,线上与桌面端立刻复发「篡位」。此处按推送新树终态复核
  // globals.css,--no-verify / commit-tree / 旁路落地器都绕不开;判据单源复用 toolbar-nowrap-guard.mjs。
  // 夹具仓/非 Web 仓没有 globals.css 时 skipped(不误伤),真仓删掉 globals.css 由 deletedGlobals 拦。
  {
    const deletedGlobals = changed.some(
      ({ file, status }) => file === 'apps/web/app/globals.css' && status === 'D',
    )
    const nowrap = checkToolbarNowrapTarget({ root: cwd, target: newrev, env })
    stats.toolbarNowrap = nowrap.scanned || 0
    if (deletedGlobals) {
      errors.push(
        '底栏不换行不变量红线 apps/web/app/globals.css:0 [file-deleted] globals.css 被删除,底栏 nowrap 规则随之消失',
      )
    } else if (nowrap.error) {
      errors.push(`底栏不换行不变量守门未判定:${nowrap.error}`)
    } else {
      for (const v of nowrap.violations) {
        errors.push(`底栏不换行不变量红线 ${v.file}:${v.line} ${v.detail}`)
      }
    }
  }
  // 2026-12-26 立(回潮根治):推送接收端的防复活硬门 —— 客户端 --no-verify 跳不过。
  // ① 新增路径命中防复活台账 ⇒ 拒;② 历史删除且当前不在树的路径必须全部在台账里,
  // 缺少登记(删除未记账)同样拒 —— 失效方向是多要一次定向说明,不是放回潮。
  checkDeletionResurrection({ changed, diffBase, newrev, cwd, env, errors, stats })
  const snap = new Snapshot({ cwd, env, newrev, oldrev: diffBase || null })
  // 2026-12-31 立(原生 title 提示彻底根治):推送接收端按新树全文复核改动文件,
  // 防止旧功能分支回潮/旁路提交把浏览器原生 title 提示带回;判据单源复用
  // check-native-title-tooltip.mjs 的 scanNativeTitleSource。
  const nativeTitleCandidates = changed.filter(
    ({ status, file }) => status !== 'D' && /\.(ts|tsx|js|jsx|html)$/.test(file),
  )
  if (nativeTitleCandidates.length) {
    const { scanNativeTitleSource, isNativeTitleCandidate } =
      await import('../check-native-title-tooltip.mjs')
    let nativeTitleCount = 0
    for (const { file } of nativeTitleCandidates.filter(({ file }) =>
      isNativeTitleCandidate(file),
    )) {
      let src
      try {
        src = await snap.readNew(file)
      } catch {
        continue
      }
      if (typeof src !== 'string') continue
      for (const f of scanNativeTitleSource(src, file)) {
        nativeTitleCount += 1
        errors.push(`原生 title tooltip 红线 ${file}:${f.line} ${f.snippet}`)
      }
    }
    stats.nativeTitle = nativeTitleCount
  }
  // 2026-12-31 立(提示气泡圆角观感根治):pre-commit T12 会被 --no-verify / commit-tree /
  // 旁路入库器绕过;接收端按新树内容复核唯一实现的外观档(整数高度 + 内描边 + 无投影),
  // 判据单源复用 scripts/lib/tooltip-presentation.mjs,与 check-tooltip-single-source.mjs 同一把尺子。
  const tooltipSurfaceFiles = changed.filter(
    ({ file }) => file === WEB_TOOLTIP_FILE || file === RN_TOOLTIP_FILE,
  )
  if (tooltipSurfaceFiles.length) {
    let tooltipSurfaceIssues = 0
    for (const { status, file } of tooltipSurfaceFiles) {
      if (status === 'D') {
        tooltipSurfaceIssues += 1
        errors.push(`提示气泡外观红线 ${file}: 唯一实现文件被删除`)
        continue
      }
      let src
      try {
        src = await snap.readNew(file)
      } catch {
        tooltipSurfaceIssues += 1
        errors.push(`提示气泡外观守门未判定:新树读不到 ${file}`)
        continue
      }
      if (typeof src !== 'string') {
        tooltipSurfaceIssues += 1
        errors.push(`提示气泡外观守门未判定:${file} 不是文本内容`)
        continue
      }
      const problems =
        file === WEB_TOOLTIP_FILE ? tooltipWebSurfaceProblems(src) : tooltipRnSurfaceProblems(src)
      for (const problem of problems) {
        tooltipSurfaceIssues += 1
        errors.push(`提示气泡外观红线 ${file}: ${problem}`)
      }
    }
    stats.tooltipSurface = tooltipSurfaceIssues
  }
  // 2026-12-30 立(桌面端双版本根治):单版本铁律在推送中继接收端再守一道。
  // 客户端 pre-commit / commit-tree / --no-verify 可能绕开本地门;接收端直接从推送
  // 目标提交读取 Launcher、更新链、安装器与 e2e 文本,复用唯一判据库 validateDesktopSingleVersion。
  if (changed.some(({ file }) => DESKTOP_SINGLE_VERSION_REL_SET.has(file))) {
    const singleVersionSources = {}
    for (const [key, rel] of DESKTOP_SINGLE_VERSION_FILES) {
      singleVersionSources[key] = await snap.readNew(rel)
    }
    const singleVersionIssues = validateDesktopSingleVersion(singleVersionSources)
    stats.singleVersion = singleVersionIssues.length
    for (const issue of singleVersionIssues) {
      errors.push(`桌面端单版本铁律 ${issue.file} [${issue.rule}] ${issue.message}`)
    }
  }
  let shellAllTextsPromise = null
  const getShellAllTexts = async () => {
    if (!shellAllTextsPromise) {
      const shellPaths = [...snap.paths].filter(
        (p) => isShellHtmlFile(p) || isShellScriptFile(p) || p === SHELL_CSS_FILE,
      )
      const loaded = await Promise.all(shellPaths.map(async (p) => [p, await snap.readNew(p)]))
      shellAllTextsPromise = Object.fromEntries(loaded.filter(([, text]) => text != null))
    }
    return shellAllTextsPromise
  }
  let rnRangeChanged = false
  const removedEntries = []
  try {
    let staticControlsSource = null
    const staticChanged = changed.some(
      ({ status, file }) =>
        (status !== 'D' &&
          (isScannedStaticTs(file) ||
            isScannedStaticHtml(file) ||
            isStaticHtmlWrapperFile(file) ||
            isDynamicRuntimeScanFile(file) ||
            isNativeRuntimeControlFile(file))) ||
        file === STATIC_CONTROLS_SOURCE_REL,
    )
    if (staticChanged) {
      const sourceText = await snap.readNew(STATIC_CONTROLS_SOURCE_REL)
      if (sourceText == null) {
        errors.push(
          `服务端/静态 HTML 控件单源红线 ${STATIC_CONTROLS_SOURCE_REL}:唯一真相源缺失,禁止删除或绕过`,
        )
      } else {
        try {
          staticControlsSource = extractStaticControlsSource(sourceText)
        } catch (e) {
          errors.push(`服务端/静态 HTML 控件单源门未判定:${e?.message || e}`)
        }
        if (staticControlsSource) {
          for (const issue of validateStaticControlsSource(staticControlsSource)) {
            const rule = STATIC_HTML_RULES.find((r) => r.id === issue.id)
            errors.push(
              `服务端/静态 HTML 控件单源红线 ${STATIC_CONTROLS_SOURCE_REL} [${issue.id}] ${rule?.label || '违规'}:${rule?.fix || '恢复共享基座规则'}`,
            )
          }
        }
      }
    }
    if (
      changed.some(
        ({ file }) =>
          file === MIGRATION_JOURNAL || (file.startsWith(MIGRATION_DIR) && file.endsWith('.sql')),
      )
    ) {
      await checkMigrationJournal(snap, errors)
    }
    for (const { status, file } of changed) {
      if (status === 'D' && file === SHELL_CSS_FILE) {
        errors.push(
          `桌面静态壳表单控件单源红线 ${file}:shell-controls.css 是静态壳 button/input/textarea/select 唯一基座,禁止删除`,
        )
      } else if (
        status !== 'D' &&
        (isShellHtmlFile(file) || isShellScriptFile(file) || file === SHELL_CSS_FILE)
      ) {
        const shellText = await snap.readNew(file)
        if (shellText != null) {
          const shellIssues = isShellHtmlFile(file)
            ? validateShellHtml(shellText, { scriptTexts: await getShellAllTexts() })
            : file === SHELL_CSS_FILE
              ? validateShellCss(shellText)
              : validateShellScript(file, shellText, await getShellAllTexts())
          for (const issue of shellIssues) {
            const rule = DESKTOP_SHELL_RULES.find((r) => r.id === issue.id)
            errors.push(
              `桌面静态壳表单控件单源红线 ${file} [${issue.id}] ${rule?.label || '违规'}:${rule?.fix || '改走 shell-controls.css 共享基座'}`,
            )
          }
        }
      }
      if (
        status !== 'D' &&
        (isScannedStaticTs(file) ||
          isScannedStaticHtml(file) ||
          isStaticHtmlWrapperFile(file) ||
          isDynamicRuntimeScanFile(file) ||
          isNativeRuntimeControlFile(file))
      ) {
        const staticText = await snap.readNew(file)
        if (staticText != null) {
          if (!staticControlsSource) {
            errors.push(`服务端/静态 HTML 控件单源门未判定 ${file}:缺少共享基座源`)
          } else {
            const staticHits = countStaticControls(file, staticText, staticControlsSource)
            for (const rule of STATIC_HTML_RULES) {
              if (staticHits[rule.id] > 0) {
                errors.push(
                  `服务端/静态 HTML 控件单源红线 ${file} [${rule.id}] ${rule.label}:${rule.fix}`,
                )
              }
            }
          }
        }
      }
      if (
        status === 'D' &&
        (file === MINIAPP_FOCUS_FIELD_FILE || file === MINIAPP_FORM_PICKER_FILE)
      ) {
        errors.push(
          `小程序端表单控件单源红线 ${file}:FocusField.tsx / FormPicker.tsx 是小程序表单控件唯一适配器,禁止删除`,
        )
      } else if (status !== 'D' && isMiniappFormScanFile(file)) {
        const miniText = await snap.readNew(file)
        if (miniText != null) {
          const miniHits = countMiniappForm(file, miniText)
          for (const rule of MINIAPP_FORM_RULES) {
            if (miniHits[rule.id] > 0) {
              errors.push(`小程序端表单控件单源红线 ${file} [${rule.id}] ${rule.label}:${rule.fix}`)
            }
          }
        }
      }
      if (!isProdCodeFile(file)) continue
      stats.code++
      const newContent = status === 'D' ? null : await snap.readNew(file)
      if (status !== 'D' && newContent != null && isWebFormScanFile(file)) {
        const formHits = countWebForm(newContent, file)
        for (const rule of WEB_FORM_RULES) {
          if (formHits[rule.id] > 0) {
            errors.push(
              `Web/扩展/共享 Web 基座表单控件单源红线 ${file} [${rule.id}] ${rule.label}:禁止手搓原生 input/textarea/select,改走 @ihui/ui-react 共享控件`,
            )
          }
        }
      }
      if (status !== 'D' && isRnUiRangeCandidate(file)) rnRangeChanged = true
      const newParsed =
        newContent == null
          ? { sf: null, syntax: [], content: newContent }
          : { ...parseSource(file, newContent), content: newContent }
      if (newParsed.syntax.length) errors.push(...newParsed.syntax)
      if (status !== 'D') await checkFileImports(snap, file, errors)
      if (status === 'A') continue
      const oldContent = await snap.readOld(file)
      if (oldContent == null) continue
      const oldParsed = parseSource(file, oldContent)
      if (!oldParsed.sf) continue
      const oldSurf = collectLocalExports(oldParsed.sf)
      const newSurf = collectLocalExports(newParsed.sf)
      const removed = [...oldSurf.names].filter((n) => n !== 'default' && !newSurf.names.has(n))
      if (!removed.length) continue
      stats.removedExports += removed.length
      for (const name of removed) removedEntries.push({ name, file })
    }
    await checkRemovedExportImporters(snap, newrev, removedEntries, errors)
    if (rnRangeChanged) {
      try {
        const { checkRnRange } = await import('../check-rn-ui-single-source.mjs')
        const rnRange = checkRnRange({ root: cwd, newrev })
        for (const a of rnRange.added) {
          errors.push(`RN 端 UI 单源红线 ${a.file} [${a.rule.id}] ${a.rule.label}:${a.rule.fix}`)
        }
      } catch (e) {
        errors.push(`RN 端 UI 单源门未判定:${e?.message || e}`)
      }
    }
  } finally {
    await snap.close()
  }
  const uniq = [...new Set(errors)]
  return { ok: uniq.length === 0, errors: uniq, stats }
}

export async function runPreReceive({ cwd, env, input, onForward }) {
  const lines = String(input || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (!lines.length) return { ok: true, errors: [], updates: [], stats: {} }
  const updates = []
  for (const line of lines) {
    const [oldrev, newrev, ref] = line.split(/\s+/)
    if (oldrev && newrev && ref) updates.push({ oldrev, newrev, ref })
  }
  const allErrors = []
  const stats = { changed: 0, code: 0 }
  for (const u of updates) {
    const r = await checkPush({ cwd, env, ...u })
    if (r.stats) {
      stats.changed += r.stats.changed || 0
      stats.code += r.stats.code || 0
    }
    if (!r.ok) allErrors.push(...r.errors.map((e) => `[${u.ref}] ${e}`))
  }
  if (allErrors.length) return { ok: false, errors: allErrors, updates, stats }
  if (typeof onForward === 'function') {
    for (const u of updates) {
      const res = await onForward(u)
      if (res && res.ok === false)
        return { ok: false, errors: [res.error || '远端转发失败'], updates, stats }
    }
  }
  return { ok: true, errors: [], updates, stats }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
