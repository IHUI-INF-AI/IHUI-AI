#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:Web 端表单控件单源(差值棘轮,只拦新增)
 *
 * 立因(2026-12-15 实测现读):
 *   apps/web 下裸 `<textarea` 325 处 / 250 文件,而 apps/web/src/components/form/ 里
 *   Textarea / Select / Input / Checkbox / Radio / DatePicker 一整族早就存在。
 *   `form/Textarea` 只有 17 个文件在用 ⇒ 93% 的表单控件是各页自己搓的:
 *   内距 px-2/px-3 混用、圆角 rounded-md/rounded-lg 混用、聚焦环有的有有的没有、
 *   placeholder 灰度各写各的。这跟 RN 端「33 处手搓搜索框」是同一型病,只是规模大 7 倍。
 *   出口族补全之后设闸,迁一批不会同时长出两批。
 *
 * 判据(三条,都是「同一件事应当只有一个出口」):
 *   F1 裸 <textarea>  → 走 @ihui/ui-react 的 Textarea(与 RN 同源 input-spec);复合表单用 @/components/form 的 Textarea
 *   F2 裸 <select>    → 走 @ihui/ui-react 的 NativeSelect / Select 家族或 @/components/form 的 Select
 *   F3 裸 <input>     → 走 @ihui/ui-react 的 Input(与 RN 同源 input-spec)
 *
 * 覆盖全 Web 生态:apps/web、apps/extension、packages/ui-react 共享 Web 基座。
 * 共享基座三枚原生元素只允许留在自己的唯一基座文件:
 *   packages/ui-react/src/components/{input,textarea,native-select}.tsx
 * 其它共享组件(搜索框/上传/数据表格分页等)与扩展端页面同样必须复用基座,不得再手搓。
 *
 * 零基线硬锁(2026-12-30 李总定案「彻底根治」):
 *   - 基线 = HEAD 面逐文件计数,落 scripts/data/web-form-controls-baseline.json
 *   - F1/F2/F3 基线必须全 0;任何非 0 基线直接判未通过
 *   - --update-baseline 遇到任何违规文件拒绝写入,禁止靠抬高基线合法化
 *   - 零豁免:不再识别任何行内豁免标记;Web/扩展/共享 Web 基座生产 .tsx 内不得出现原生 input/textarea/select
 *   - 同一判据由 pre-commit、guardian 全量档、推送中继接收端三通道执行;推送接收端按 oldrev..newrev 复核
 *
 * 取材纪律(§0 规则 4):全量判 HEAD blob、--staged 判索引 blob、--worktree 仅人工;
 * 取不到一律 exit 2 显式未判定,不冒绿。
 *
 * 用法:
 *   node scripts/check-web-form-controls-single-source.mjs                  判 HEAD 面(全量档默认)
 *   node scripts/check-web-form-controls-single-source.mjs --staged         判索引面(提交链用)
 *   node scripts/check-web-form-controls-single-source.mjs --worktree       判工作区(人工逃生舱)
 *   node scripts/check-web-form-controls-single-source.mjs --report         只报数,不判红
 *   node scripts/check-web-form-controls-single-source.mjs --update-baseline 从 HEAD 重算基线
 *   node scripts/check-web-form-controls-single-source.mjs --self-test      判据自检
 */
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { Undetermined, hideComments } from './lib/face-reader.mjs'
import { judge, loadFaceTexts, readBaseline, repoRoot } from './lib/web-single-source-face.mjs'

const BASELINE_PATH = 'scripts/data/web-form-controls-baseline.json'

export const RULES = [
  {
    id: 'F1',
    label: 'Web/扩展/共享 Web 基座裸 <textarea>(应走 Textarea 出口)',
    fix: "基座原语:import { Textarea } from '@ihui/ui-react'(与 Input 同源 input-spec:透明底/轻阴影/field 描边);需要 label/error/字数计数复合时用 @/components/form 的 Textarea",
  },
  {
    id: 'F2',
    label: 'Web/扩展/共享 Web 基座裸 <select>(应走 Select 家族)',
    fix: '原生 option/onChange 字段零改写迁移用 @ihui/ui-react 的 NativeSelect(与 Input/Textarea 同源);需要 label/error/搜索/多选/options 数据驱动用 @/components/form 的 Select;要自定义弹层且与同页 Radix 表单一致时用 @ihui/ui-react 的 Select/SelectTrigger/SelectContent 家族(onValueChange 协议不同,勿机械替换)',
  },
  {
    id: 'F3',
    label: 'Web/扩展/共享 Web 基座裸 <input>(应走共享 Input 出口)',
    fix: '输入基座统一用 @ihui/ui-react 的 Input(与 RN 同源 input-spec),保留 type/value/onChange 等原生属性;需要 label/error 复合时用 @/components/form 的 Input',
  },
]

/** Web 表单门在 apps/web 之外额外扫描扩展端与共享 Web 基座,防止基座内部或扩展端绕门。 */
export const EXTRA_SCAN_ROOTS = ['apps/extension', 'packages/ui-react/src']

/** 共享基座唯一原生元素出口:每个元素只允许留在自己的基座文件,其它文件不得出现。 */
export const BASE_PRIMITIVE_FILES = {
  F1: 'packages/ui-react/src/components/textarea.tsx',
  F2: 'packages/ui-react/src/components/native-select.tsx',
  F3: 'packages/ui-react/src/components/input.tsx',
}

/** 与 web-single-source-face 的扫描面完全一致:apps/web、扩展端与 packages/ui-react 共享基座的生产 .tsx。 */
export function isWebFormScanFile(file) {
  const f = String(file).replace(/\\/g, '/')
  if (!/\.tsx$/.test(f)) return false
  if (!(
    f.startsWith('apps/web/app/') ||
    f.startsWith('apps/web/src/') ||
    f.startsWith('apps/extension/') ||
    f.startsWith('packages/ui-react/src/')
  )) {
    return false
  }
  if (f.includes('/__tests__/') || f.includes('/tests/')) return false
  if (/\.(test|spec)\.tsx$/.test(f)) return false
  return true
}

/**
 * 逐文件计数:同一规则在一个文件里命中多处只记 1 次。
 * 零豁免:不再识别任何行内豁免标记;唯一允许保留原生标签的只有三枚共享基座文件各自的本元素。
 */
export function countWebForm(text, file = '') {
  const out = { F1: 0, F2: 0, F3: 0 }
  const body = hideComments(text)
  const f = String(file).replace(/\\/g, '/')
  if (/<textarea\b/.test(body) && f !== BASE_PRIMITIVE_FILES.F1) out.F1 = 1
  if (/<select\b/.test(body) && f !== BASE_PRIMITIVE_FILES.F2) out.F2 = 1
  if (/<input\b/.test(body) && f !== BASE_PRIMITIVE_FILES.F3) out.F3 = 1
  return out
}

function tally(texts) {
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  const files = Object.fromEntries(RULES.map((r) => [r.id, {}]))
  let hitFiles = 0
  for (const [file, text] of Object.entries(texts)) {
    if (!isWebFormScanFile(file)) continue
    const c = countWebForm(text, file)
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

function buildBaselineFromHead(root) {
  const texts = loadFaceTexts(root, 'head', EXTRA_SCAN_ROOTS)
  const t = tally(texts)
  return {
    schema: 1,
    note: 'HEAD 面逐文件计数;只拦新增,存量只报数。更新:node scripts/check-web-form-controls-single-source.mjs --update-baseline',
    generatedAt: new Date().toISOString(),
    fileCount: Object.keys(texts).length,
    rules: RULES.map((r) => ({ id: r.id, label: r.label, fix: r.fix })),
    totals: t.totals,
    files: t.files,
  }
}

function selfTest() {
  const cases = [
    // F1 正例:裸 textarea
    { text: '<textarea className="w-full" />', id: 'F1', want: 1 },
    // F1 包装层里也不允许手搓原生标签(原语在 packages/ui-react)
    { text: '<textarea />', id: 'F1', want: 1, file: 'apps/web/src/components/form/Textarea.tsx' },
    // 行内豁免标记不再生效
    { text: '/* 旧豁免标记: 聊天输入框需自定义几何 */\n<textarea />', id: 'F1', want: 1 },
    // F1 反例:只有 import 没有标签
    { text: "import { Textarea } from '@/components/form'\n<Textarea />", id: 'F1', want: 0 },
    // F2 正例:裸 select
    { text: '<select name="x"><option>a</option></select>', id: 'F2', want: 1 },
    // F2 包装层里也不允许手搓原生标签
    { text: '<select />', id: 'F2', want: 1, file: 'apps/web/src/components/form/Select.tsx' },
    // F2 反例:注释里的 select 不算(hideComments 抹掉)
    { text: '{/* 旧实现 <select> 已删 */}', id: 'F2', want: 0 },
    // F3 正例:裸 input
    { text: '<input type="text" onChange={() => {}} />', id: 'F3', want: 1 },
    // F3 正例:共享 Web 基座非基座组件与扩展端同样不得绕过 Input
    {
      text: '<input type="text" />',
      id: 'F3',
      want: 1,
      file: 'packages/ui-react/src/components/search-input.tsx',
    },
    {
      text: '<input type="text" />',
      id: 'F3',
      want: 1,
      file: 'apps/extension/entrypoints/popup/App.tsx',
    },
    // F3 唯一基座文件允许保留原生 input
    {
      text: '<input type="text" />',
      id: 'F3',
      want: 0,
      file: 'packages/ui-react/src/components/input.tsx',
    },
    // 基座文件只豁免本元素,错放其它元素仍判红
    { text: '<select />', id: 'F2', want: 1, file: 'packages/ui-react/src/components/input.tsx' },
    // F1/F2 唯一基座文件各自允许本元素
    {
      text: '<textarea />',
      id: 'F1',
      want: 0,
      file: 'packages/ui-react/src/components/textarea.tsx',
    },
    {
      text: '<select />',
      id: 'F2',
      want: 0,
      file: 'packages/ui-react/src/components/native-select.tsx',
    },
    // F3 反例:共享 Input 不算
    { text: '<Input type="text" />', id: 'F3', want: 0 },
    // 多规则同文件各记 1
    { text: '<textarea /><select />', id: 'F1', want: 1 },
  ]
  let pass = 0
  for (const [i, c] of cases.entries()) {
    const got = countWebForm(c.text, c.file ?? 'apps/web/x.tsx')[c.id]
    if (got === c.want) pass += 1
    else console.error(`  ✗ 自检第 ${i + 1} 例:${c.id} 期望 ${c.want} 实得 ${got}`)
  }
  console.log(`自检:${pass}/${cases.length} 例通过`)
  return pass === cases.length
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    process.exit(selfTest() ? 0 : 1)
  }

  const root = repoRoot()
  const updateBaseline = argv.includes('--update-baseline')
  const reportOnly = argv.includes('--report')

  if (updateBaseline) {
    const b = buildBaselineFromHead(root)
    const dirty = RULES.filter((r) => (b.totals[r.id] ?? 0) > 0)
    if (dirty.length > 0) {
      console.error(
        '❌ 拒绝抬高基线:Web/扩展/共享 Web 基座仍有手搓表单控件(' +
          dirty.map((r) => r.id + ' ' + b.totals[r.id]).join(' / ') +
          '),基线必须全 0;请先迁移为共享 Input / Textarea / Select。',
      )
      process.exit(1)
    }
    writeFileSync(join(root, BASELINE_PATH), JSON.stringify(b, null, 2) + '\n')
    console.log(
      `✅ 基线已从 HEAD 重算并写入 ${BASELINE_PATH}:` +
        RULES.map((r) => `${r.id} ${b.totals[r.id]}`).join(' / ') +
        `(${b.fileCount} 个 tsx)`,
    )
    process.exit(0)
  }

  const { face, error } = faceFromArgvOf(argv, { def: 'head' })
  if (error) {
    console.error(`[UNDETERMINED] ${error}`)
    process.exit(2)
  }

  let texts
  try {
    texts = loadFaceTexts(root, face, EXTRA_SCAN_ROOTS)
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`[UNDETERMINED] 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }

  const current = tally(texts)
  const baseline = readBaseline(root, BASELINE_PATH)
  if (!baseline) {
    console.error(`[UNDETERMINED] 未判定:基线 ${BASELINE_PATH} 不存在`)
    process.exit(2)
  }
  const raised = RULES.filter((r) => (baseline.totals?.[r.id] ?? 0) > 0)
  if (raised.length > 0) {
    console.error(
      '❌ 基线被抬高:' +
        raised.map((r) => `${r.id} 基线 ${baseline.totals[r.id]}`).join(' / ') +
        ';Web 表单控件基线必须全 0,禁止通过改基线放行。',
    )
    process.exit(1)
  }

  const summary = RULES.map((r) => {
    const cur = current.totals[r.id]
    const base = baseline.totals?.[r.id] ?? 0
    const mark = cur > base ? '↑' : cur < base ? '↓' : '='
    return `${r.id} ${cur}(${mark}基线 ${base})`
  }).join(' / ')
  console.log(`[web-form-controls] 面=${face} ${summary};命中文件 ${current.hitFiles} 个`)

  if (reportOnly) {
    for (const r of RULES) {
      const f = current.files[r.id] ?? {}
      const n = Object.keys(f).length
      if (n > 0) console.log(`  ${r.id} ${r.label}:${n} 个文件`)
    }
    process.exit(0)
  }

  const added = judge(current, baseline, RULES)
  if (added.length === 0) {
    console.log('✅ 无新增(存量按棘轮只报数,不阻塞)')
    for (const r of RULES) {
      const cur = current.totals[r.id]
      const base = baseline.totals?.[r.id] ?? 0
      if (cur < base) {
        console.log(`提示:${r.id} 存量已下降,可跑 --update-baseline 下移基线`)
      }
    }
    process.exit(0)
  }

  console.error(`❌ 新增 ${added.length} 处手搓表单控件:`)
  for (const a of added) {
    console.error(`  ${a.rule.id} ${a.file}  ${a.before} → ${a.now}`)
    console.error(`     ${a.rule.fix}`)
  }
  process.exit(1)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
