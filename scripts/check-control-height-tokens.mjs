// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门禁:控件高度只许走 control-height 唯一源。
 *
 * 口径:按钮 / 输入框 / chip / tab / 开关 / 分页器等可交互控件的 style 块,
 * 只要 height 或 minHeight 写死数值,就判违规;必须写 `rnControlHeight.<档>`。
 * 图片/头像/卡片/行容器等纯视觉尺寸不在本门禁口径内。
 *
 * 用法:`node scripts/check-control-height-tokens.mjs`(缺省判 HEAD);
 * `--staged` 判索引(提交门),`--worktree` 仅人工排查。取不到被审面 ⇒ exit 2。
 */
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  catBatch,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
  Undetermined,
} from './lib/face-reader.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const TARGETS = [
  'packages/app/src',
  'apps/mobile-rn/src',
  'packages/ui-native/src',
]
const FILE_RE = /\.(tsx|ts)$/
const EXCLUDE_RE = /(\.d\.ts$|\.test\.|__tests__[/\\]|[/\\]tests?[/\\]|node_modules|[/\\]dist[/\\])/
const CONTROL_KEY = /(btn|button|input|field|control|chip|cta|tab|segment|toggle|search|select|picker|switch|submit|confirm|cancel)/i
const NON_CONTROL_KEY = /(icon|avatar|image|thumb|logo|badge|dot|bar|card|item|row|skeleton|glyph|illustration|cover|banner|modal|sheet|header|footer|img)/i
// 多行输入 / 富文本编辑 / 取色盘 / 开关轨道不是「单行控件高度」口径:
// 它们的高度由内容或图形比例决定,不能被 24/32/36/40/44 五档硬套。
const NON_SINGLE_LINE_KEY = /(multiline|multi|textarea|editor|contentinput|summaryinput|descinput|pickerbox|togglebox)/i
const STYLE_BLOCK = /(\b[A-Za-z_$][\w$]*)\s*:\s*\{([^{}]{0,900}?)\}/g
const RAW_HEIGHT = /\b(?:min)?[Hh]eight:\s*(\d+)\b/
const CONTROL_HEIGHT_MIN = 24
const CONTROL_HEIGHT_MAX = 64

const violations = []

/** 单个 style 块是否违规：控件 key + 裸高度 + 非多行/非图片类豁免。 */
function isViolationKey(key, block) {
  if (!CONTROL_KEY.test(key) || NON_CONTROL_KEY.test(key) || NON_SINGLE_LINE_KEY.test(key)) return null
  // 多行/自增高输入不是「单行控件高度」口径：maxHeight 或 textAlignVertical 说明高度由内容决定，
  // minHeight 只是下限，不能被 24/32/36/40/44 五档硬套（chat 输入、评论框、富文本）。
  if (/(?:maxHeight|textAlignVertical|numberOfLines)/.test(block)) return null
  const raw = RAW_HEIGHT.exec(block)
  if (!raw) return null
  const value = Number(raw[1])
  if (value < CONTROL_HEIGHT_MIN || value > CONTROL_HEIGHT_MAX) return null
  return raw[0]
}

// 单门直跑预检（guardian-runner 的 --only 要求门体自带 --self-test 分支）：
// 用固定样本证明判据「该红的红、该免的免」，不读仓库文件。
if (process.argv.includes('--self-test')) {
  const cases = [
    { key: 'submitBtn', block: 'height: 50', want: 'height: 50' },
    { key: 'amountInput', block: 'minHeight: 48', want: 'minHeight: 48' },
    { key: 'submitBtn', block: 'height: rnControlHeight.touch', want: null },
    { key: 'input', block: 'minHeight: 50, maxHeight: 100', want: null },
    { key: 'promptInput', block: "minHeight: 64, textAlignVertical: 'top'", want: null },
    { key: 'contentInput', block: 'height: 220', want: null },
    { key: 'iconBox', block: 'height: 44', want: null },
    { key: 'avatarImage', block: 'height: 40', want: null },
  ]
  let bad = 0
  for (const c of cases) {
    const got = isViolationKey(c.key, c.block)
    if (got !== c.want) {
      bad += 1
      console.error(`SELF_TEST=FAIL case=${c.key} want=${c.want} got=${got}`)
    }
  }
  if (bad) process.exit(1)
  console.log(`SELF_TEST=PASS (${cases.length} cases)`)
  process.exit(0)
}

/** 判一个文件：style 块命中「控件 key + 裸高度 + 非豁免」即记违规。 */
function scanText(rel, text) {
  STYLE_BLOCK.lastIndex = 0
  let match
  while ((match = STYLE_BLOCK.exec(text))) {
    const raw = isViolationKey(match[1], match[2])
    if (!raw) continue
    const line = text.slice(0, match.index).split('\n').length
    violations.push({ file: rel, line, key: match[1], value: raw })
  }
}

/** 一次批量读一组规格(同面同轮),取不到由调用方折「未判定」。 */
function faceTexts(face, paths) {
  if (face === 'worktree') {
    const map = new Map()
    for (const p of paths) map.set(p, readWorktreeFile(ROOT, p))
    return map
  }
  const specs = paths.map((p) => (face === 'staged' ? `:${p}` : `HEAD:${p}`))
  return catBatch(ROOT, specs)
}

function hasFlag(name) {
  return process.argv.includes(name)
}

function main() {
  const picked = selectFace({
    staged: hasFlag('--staged'),
    worktree: hasFlag('--worktree'),
    def: 'head',
  })
  if (picked.error) {
    console.error(`CONTROL_HEIGHT_TOKEN=UNDETERMINED ${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  let list
  try {
    list = listFaceFiles(ROOT, face, { paths: TARGETS })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`CONTROL_HEIGHT_TOKEN=UNDETERMINED 枚举被审面失败(face=${face}):${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const files = list.filter((p) => FILE_RE.test(p) && !EXCLUDE_RE.test(p))
  if (files.length === 0) {
    console.error(`CONTROL_HEIGHT_TOKEN=UNDETERMINED 枚举到 0 个候选文件(face=${face}),判死不记绿`)
    process.exit(2)
  }

  const texts = faceTexts(face, files)
  const unjudged = []
  for (const rel of files) {
    const spec = face === 'worktree' ? rel : face === 'staged' ? `:${rel}` : `HEAD:${rel}`
    const text = texts.get(spec)
    if (text === null || text === undefined) {
      unjudged.push(rel)
      continue
    }
    scanText(rel, text)
  }
  if (unjudged.length > 0) {
    console.error(`CONTROL_HEIGHT_TOKEN=UNDETERMINED (${unjudged.length} files unreadable, face=${face})`)
    for (const p of unjudged.slice(0, 20)) console.error(`  ${p}`)
    process.exit(2)
  }

  if (!violations.length) {
    console.log(`CONTROL_HEIGHT_TOKEN=PASS (0 raw numeric control heights, face=${face})`)
    process.exit(0)
  }
  console.error(`CONTROL_HEIGHT_TOKEN=FAIL (${violations.length} raw numeric control heights, face=${face})`)
  for (const v of violations) console.error(`  ${v.file}:${v.line}  ${v.key}  ${v.value}`)
  console.error('统一改为 rnControlHeight.<mini|compact|regular|medium|touch>,见 packages/design-tokens/src/control-height.ts。')
  process.exit(1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
