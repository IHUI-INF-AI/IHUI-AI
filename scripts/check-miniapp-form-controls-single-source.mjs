#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 守门:小程序端表单控件单源(零基线硬锁,新增即红)
 *
 * 立因:
 *   apps/miniapp-taro 的输入框/multiline 输入与选择器早已分别收口到
 *   components/FocusField.tsx(FocusInput/FocusTextarea → @ihui/ui-native 共享 Input)
 *   与 components/FormPicker.tsx(Taro Picker 唯一包装)。但此前没有任何门禁禁止业务代码
 *   绕开这两个唯一出口直接 import @tarojs/components 的 Input/Textarea/Picker,也没有
 *   保护 FocusField/FormPicker 适配器本身的契约;一旦并发提交回退,输入框的聚焦态、
 *   事件适配与选择器形态就会重新漂移。
 *
 * 判据(全部必须为 0):
 *   M1 小程序生产代码出现裸原生 HTML 标签 <input>/<textarea>/<select>
 *   M2 直接从 @tarojs/components 运行时导入 Input/Textarea
 *   M3 输入控件 JSX 绕过 FocusField 唯一出口(含未导入直接写 <Input>/<Textarea>,
 *      或从非 FocusField 来源引入 FocusInput/FocusTextarea)
 *   M4 绕过 FocusField 直接导入 @ihui/ui-native 的 Input(仅 FocusField.tsx 适配器允许)
 *   M5 直接从 @tarojs/components 运行时导入 Picker(仅 FormPicker.tsx 适配器允许)
 *   M6 选择器 JSX 绕过 FormPicker 唯一出口(页面直接写 <Picker> 或从非 FormPicker 来源引入)
 *   M7 FocusField.tsx 未落到 @ihui/ui-native 共享 Input(FocusInput/FocusTextarea 需都渲染它)
 *   M8 FormPicker.tsx 未包装 Taro Picker(必须导入 Picker 并渲染它)
 *   M9 直接从 @tarojs/components 运行时导入 Switch/Checkbox/Radio/Group/Slider/PickerView 等表单控件
 *      (仅 rn-compat/primitives.tsx 这一最低层跨端原语桥允许做 Taro Switch 适配)
 *   M10 开关/单选/复选等选择控件绕过 @ihui/ui-native 共享出口(JSX 未从 @ihui/ui-native 导入,
 *       或自建同名包装/直接渲染 Taro CheckboxGroup/RadioGroup/Slider/PickerView 等)
 *
 * 零基线硬锁:基线落 scripts/data/miniapp-form-controls-baseline.json,所有规则必须全 0;
 * --update-baseline 遇到任何违规文件拒绝写入,禁止抬高基线合法化。零豁免。
 * 三通道:pre-commit、guardian 全量档、推送中继接收端复用本脚本导出判据。
 *
 * 取材纪律(§0 规则 4):全量判 HEAD blob、--staged 判索引 blob、--worktree 仅人工;
 * 取不到一律 exit 2 显式未判定,不冒绿。
 *
 * 用法:
 *   node scripts/check-miniapp-form-controls-single-source.mjs                  判 HEAD 面
 *   node scripts/check-miniapp-form-controls-single-source.mjs --staged         判索引面
 *   node scripts/check-miniapp-form-controls-single-source.mjs --worktree       判工作区(人工)
 *   node scripts/check-miniapp-form-controls-single-source.mjs --report         只报数
 *   node scripts/check-miniapp-form-controls-single-source.mjs --update-baseline 从 HEAD 重算基线
 *   node scripts/check-miniapp-form-controls-single-source.mjs --self-test      判据自检
 */
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { Undetermined, hideComments } from './lib/face-reader.mjs'
import { listFaceFiles, readBatchFiles } from './lib/face-reader.mjs'
import { faceSpecOf } from './lib/face-rel-paths.mjs'
import { repoRoot } from './lib/repo-root.mjs'

const BASELINE_PATH = 'scripts/data/miniapp-form-controls-baseline.json'
const ROOT_DIR = 'apps/miniapp-taro/src'
export const FOCUS_FIELD_FILE = 'apps/miniapp-taro/src/components/FocusField.tsx'
export const FORM_PICKER_FILE = 'apps/miniapp-taro/src/components/FormPicker.tsx'
/** 小程序平台原语桥:RN TextInput 契约落到 Taro Input/Textarea 的唯一最低层适配文件。 */
export const RN_COMPAT_PRIMITIVES_FILE = 'apps/miniapp-taro/src/rn-compat/primitives.tsx'

export const RULES = [
  {
    id: 'M1',
    label: '小程序端裸原生 HTML 表单标签',
    fix: '输入框统一用 @/components/FocusField 的 FocusInput / FocusTextarea;选择器统一用 @/components/FormPicker',
  },
  {
    id: 'M2',
    label: '小程序端直接从 Taro 运行时导入 Input/Textarea',
    fix: '不要从 @tarojs/components 直接导入 Input/Textarea;改用 @/components/FocusField 的 FocusInput/FocusTextarea',
  },
  {
    id: 'M3',
    label: '小程序端输入控件绕过 FocusField 唯一出口',
    fix: "从 '@/components/FocusField' 引入 FocusInput/FocusTextarea(可别名);禁止自建第二套输入控件或直接渲染 Taro Input/Textarea",
  },
  {
    id: 'M4',
    label: '小程序端绕过 FocusField 直接引用共享 Input',
    fix: '统一经 @/components/FocusField 的 FocusInput/FocusTextarea 适配 Taro 事件与聚焦态,业务组件不得直接导入 @ihui/ui-native 的 Input',
  },
  {
    id: 'M5',
    label: '小程序端直接从 Taro 运行时导入 Picker',
    fix: '选择器统一用 @/components/FormPicker;不要从 @tarojs/components 直接导入 Picker',
  },
  {
    id: 'M6',
    label: '小程序端选择器绕过 FormPicker 唯一出口',
    fix: "从 '@/components/FormPicker' 引入 FormPicker;禁止页面直接渲染 Taro Picker",
  },
  {
    id: 'M7',
    label: 'FocusField 适配器未落到 @ihui/ui-native 共享 Input',
    fix: 'FocusField.tsx 必须从 @ihui/ui-native 导入 Input,且 FocusInput/FocusTextarea 都渲染共享 Input',
  },
  {
    id: 'M8',
    label: 'FormPicker 适配器未包装 Taro Picker',
    fix: 'FormPicker.tsx 必须从 @tarojs/components 导入 Picker,并渲染 <Picker {...props} />',
  },
  {
    id: 'M9',
    label: '小程序端直接从 Taro 运行时导入开关/单选/复选等表单控件',
    fix: '开关/单选/复选统一从 @ihui/ui-native 引入共享组件;不要从 @tarojs/components 直接导入 Switch/Checkbox/Radio/Group/Slider/PickerView 等(仅 rn-compat/primitives.tsx 平台桥可适配 Taro Switch)',
  },
  {
    id: 'M10',
    label: '小程序端开关/单选/复选等控件绕过 @ihui/ui-native 共享出口',
    fix: "Switch/Checkbox/Radio 必须从 '@ihui/ui-native' 导入渲染;禁止自建同名包装,禁止直接渲染 Taro CheckboxGroup/RadioGroup/Slider/PickerView 等未收口控件",
  },
]

const TARO_OTHER_FORM_IMPORTS = new Set([
  'Switch',
  'Checkbox',
  'CheckboxGroup',
  'Radio',
  'RadioGroup',
  'Slider',
  'PickerView',
  'PickerViewColumn',
  'Form',
  'Label',
])
const SHARED_CHOICE_EXPORTS = new Set(['Switch', 'Checkbox', 'Radio'])
const SHARED_CHOICE_TAGS = new Set(['Switch', 'Checkbox', 'Radio'])
const UNWRAPPED_TARO_CHOICE_TAGS = new Set([
  'CheckboxGroup',
  'RadioGroup',
  'Slider',
  'PickerView',
  'PickerViewColumn',
])

/** 小程序扫描面:apps/miniapp-taro/src 下生产 .ts/.tsx(排除测试)。 */
export function isMiniappFormScanFile(file) {
  const f = String(file).replace(/\\/g, '/')
  if (!/\.(ts|tsx)$/.test(f)) return false
  if (!f.startsWith(ROOT_DIR + '/')) return false
  if (f.includes('/__tests__/') || f.includes('/tests/')) return false
  if (/\.(test|spec)\.(ts|tsx)$/.test(f)) return false
  return true
}

function normSpecifier(source) {
  return String(source || '').replace(/\\/g, '/')
}

function isFocusFieldSource(source) {
  const s = normSpecifier(source)
  return s === '@/components/FocusField' || s.endsWith('/components/FocusField')
}

function isFormPickerSource(source) {
  const s = normSpecifier(source)
  return s === '@/components/FormPicker' || s.endsWith('/components/FormPicker')
}

/**
 * 解析静态 import。只取运行时导入:
 * - `import type { ... }` 整句跳过
 * - 命名子句里的 `type Foo` 跳过(类型不进运行时)
 * - 支持别名 `X as Y` 与命名空间 `* as NS`
 */
function parseRuntimeImports(text) {
  const out = []
  const re = /\bimport\s+(?!\()([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g
  let m
  while ((m = re.exec(text))) {
    const clause = m[1].trim()
    const source = m[2]
    if (/^type\s/.test(clause)) continue
    const ns = clause.match(/\*\s+as\s+([A-Za-z_$][\w$]*)/)
    if (ns) out.push({ source, imported: '*', local: ns[1] })
    const brace = clause.match(/\{([\s\S]*?)\}/)
    if (!brace) continue
    for (const raw of brace[1].split(',')) {
      let s = raw.trim()
      if (!s || /^type\s/.test(s)) continue
      s = s.replace(/^type\s+/, '')
      const as = s.split(/\s+as\s+/)
      const imported = as[0].trim()
      const local = (as[1] || imported).trim()
      if (!/^[A-Za-z_$][\w$]*$/.test(imported) || !/^[A-Za-z_$][\w$]*$/.test(local)) continue
      out.push({ source, imported, local })
    }
  }
  return out
}

function countJsxTag(body, tag) {
  const esc = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`<${esc}(?=[\\s/>])`, 'g')
  return (body.match(re) || []).length
}

function jsxTagNames(body) {
  const out = []
  const re = /<([A-Z][A-Za-z0-9_]*)(?=[\s/>])/g
  let m
  while ((m = re.exec(body))) out.push(m[1])
  return out
}

/** 逐规则计数:同一规则在一个文件里命中多处也只记 1 次。 */
export function countMiniappForm(file, text) {
  const out = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  const f = String(file).replace(/\\/g, '/')
  if (!isMiniappFormScanFile(f)) return out
  const body = hideComments(String(text || ''))
  const isFocusField = f === FOCUS_FIELD_FILE
  const isFormPicker = f === FORM_PICKER_FILE
  const isRnCompatPrimitives = f === RN_COMPAT_PRIMITIVES_FILE

  // M1 裸原生 HTML 标签(JSX 小写表单标签;大小写敏感,不能把 <Textarea> 误判成裸标签)
  if (/<(?:input|textarea|select)(?=[\s/>])/.test(body)) out.M1 = 1

  const imports = parseRuntimeImports(body)
  const taroRuntime = imports.filter((i) => i.source === '@tarojs/components')
  const focusImports = imports.filter((i) => isFocusFieldSource(i.source))
  const pickerImports = imports.filter((i) => isFormPickerSource(i.source))

  // M2 Taro 运行时 Input/Textarea:只允许 rn-compat/primitives.tsx 这个最低层平台原语桥
  if (!isRnCompatPrimitives && taroRuntime.some((i) => i.imported === 'Input' || i.imported === 'Textarea')) {
    out.M2 = 1
  }

  // M3 输入控件 JSX 必须来自 FocusField 导出(允许别名);平台原语桥自己渲染 Taro Input/Textarea 除外
  const allowedInputTags = new Set(
    focusImports
      .filter((i) => i.imported === 'FocusInput' || i.imported === 'FocusTextarea')
      .map((i) => i.local),
  )
  for (const tag of jsxTagNames(body)) {
    if (
      (tag === 'Input' ||
        tag === 'Textarea' ||
        tag === 'FocusInput' ||
        tag === 'FocusTextarea') &&
      !allowedInputTags.has(tag) &&
      !isRnCompatPrimitives
    ) {
      out.M3 = 1
    }
  }
  if (
    !isRnCompatPrimitives &&
    /<[A-Za-z_$][\w$]*\.(?:Input|Textarea|FocusInput|FocusTextarea)(?=[\s/>])/.test(body)
  ) {
    out.M3 = 1
  }
  if (
    !isFocusField &&
    /\bexport\s+(?:function|const)\s+(?:FocusInput|FocusTextarea)\b/.test(body)
  ) {
    out.M3 = 1
  }

  // M4 除 FocusField 适配器外禁止直接引用共享 Input
  if (
    !isFocusField &&
    imports.some(
      (i) =>
        i.source === '@ihui/ui-native' &&
        (i.imported === 'Input' || i.imported === 'Textarea'),
    )
  ) {
    out.M4 = 1
  }

  // M5 Taro Picker 运行时导入只允许 FormPicker 适配器
  if (!isFormPicker && taroRuntime.some((i) => i.imported === 'Picker')) out.M5 = 1

  // M6 选择器 JSX 必须来自 FormPicker 导出(允许别名);FormPicker 适配器自己渲染 Taro Picker 除外
  const allowedPickerTags = new Set(
    pickerImports.filter((i) => i.imported === 'FormPicker').map((i) => i.local),
  )
  if (isFormPicker) {
    for (const i of taroRuntime.filter((i) => i.imported === 'Picker')) {
      allowedPickerTags.add(i.local)
    }
  }
  for (const tag of jsxTagNames(body)) {
    if ((tag === 'Picker' || tag === 'FormPicker') && !allowedPickerTags.has(tag)) out.M6 = 1
  }
  if (
    !isFormPicker &&
    /<[A-Za-z_$][\w$]*\.(?:Picker|FormPicker)(?=[\s/>])/.test(body)
  ) {
    out.M6 = 1
  }

  // M7 FocusField 适配器契约:必须落到 @ihui/ui-native 的 Input,两枚导出各渲染一次
  if (isFocusField) {
    const sharedLocals = imports
      .filter((i) => i.source === '@ihui/ui-native' && i.imported === 'Input')
      .map((i) => i.local)
    const ok = sharedLocals.some((local) => countJsxTag(body, local) >= 2)
    if (!ok) out.M7 = 1
  }

  // M8 FormPicker 适配器契约:必须导入并渲染 Taro Picker
  if (isFormPicker) {
    const pickerLocals = taroRuntime
      .filter((i) => i.imported === 'Picker')
      .map((i) => i.local)
    const ok = pickerLocals.some((local) => countJsxTag(body, local) >= 1)
    if (!ok) out.M8 = 1
  }

  // M9 Taro 其余表单控件运行时导入:只允许 rn-compat/primitives.tsx 最低层平台原语桥适配 Switch
  if (!isRnCompatPrimitives && taroRuntime.some((i) => TARO_OTHER_FORM_IMPORTS.has(i.imported))) {
    out.M9 = 1
  }
  for (const i of taroRuntime) {
    if (isRnCompatPrimitives || i.imported !== '*') continue
    const ns = i.local.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (
      new RegExp(
        `(?:<${ns}\\.(?:Switch|Checkbox|CheckboxGroup|Radio|RadioGroup|Slider|PickerView|PickerViewColumn)(?=[\\s/>])|\\b${ns}\\.(?:Switch|Checkbox|CheckboxGroup|Radio|RadioGroup|Slider|PickerView|PickerViewColumn)\\b)`,
      ).test(body)
    ) {
      out.M9 = 1
    }
  }

  // M10 开关/单选/复选等控件 JSX 必须来自 @ihui/ui-native 共享出口(允许别名);平台原语桥除外
  const allowedChoiceTags = new Set(
    imports
      .filter((i) => i.source === '@ihui/ui-native' && SHARED_CHOICE_EXPORTS.has(i.imported))
      .map((i) => i.local),
  )
  if (!isRnCompatPrimitives) {
    for (const tag of jsxTagNames(body)) {
      if (SHARED_CHOICE_TAGS.has(tag) && !allowedChoiceTags.has(tag)) out.M10 = 1
      if (UNWRAPPED_TARO_CHOICE_TAGS.has(tag)) out.M10 = 1
    }
    if (
      /<[A-Za-z_$][\w$]*\.(?:Switch|Checkbox|CheckboxGroup|Radio|RadioGroup|Slider|PickerView|PickerViewColumn)(?=[\s/>])/.test(
        body,
      )
    ) {
      out.M10 = 1
    }
    if (
      /\bexport\s+function\s+(?:Switch|Checkbox|Radio)\b/.test(body) ||
      /\bexport\s+const\s+(?:Switch|Checkbox|Radio)\s*=\s*(?:React\.)?(?:forwardRef|memo|memo\(|\()/.test(body)
    ) {
      out.M10 = 1
    }
  }

  return out
}

function loadFaceTexts(root, face) {
  const rels = listFaceFiles(root, face, { paths: [ROOT_DIR] }).filter(isMiniappFormScanFile)
  if (rels.length === 0) throw new Undetermined(`面=${face} 下枚举不到小程序生产源码`)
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
    if (!isMiniappFormScanFile(file)) continue
    const c = countMiniappForm(file, text)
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
  const texts = loadFaceTexts(root, 'head')
  const t = tally(texts)
  return {
    schema: 1,
    note: 'HEAD 面逐文件计数;零基线硬锁,所有规则必须为 0。更新:node scripts/check-miniapp-form-controls-single-source.mjs --update-baseline',
    generatedAt: new Date().toISOString(),
    fileCount: Object.keys(texts).length,
    rules: RULES.map((r) => ({ id: r.id, label: r.label, fix: r.fix })),
    totals: t.totals,
    files: t.files,
  }
}

function readBaseline(root) {
  try {
    return JSON.parse(readFileSync(join(root, BASELINE_PATH), 'utf8'))
  } catch {
    return null
  }
}

function selfTest() {
  const FOCUS_OK = `import { Input as SharedInput } from '@ihui/ui-native'
export function FocusInput(props: any) { return <SharedInput {...props} /> }
export function FocusTextarea(props: any) { return <SharedInput {...props} multiline /> }
`
  const PICKER_OK = `import { Picker } from '@tarojs/components'
export function FormPicker(props: any) { return <Picker {...props} /> }
`
  const cases = [
    ['M1', '<input type="text" />', 'apps/miniapp-taro/src/components/Probe.tsx', 1],
    ['M1', '<textarea />', 'apps/miniapp-taro/src/components/Probe.tsx', 1],
    ['M1', '<select><option /></select>', 'apps/miniapp-taro/src/components/Probe.tsx', 1],
    ['M1', '{/* 旧实现 <input /> 已删 */}', 'apps/miniapp-taro/src/components/Probe.tsx', 0],
    [
      'M2',
      "import { Input } from '@tarojs/components'\nexport const P = () => <Input />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M2',
      "import { Input as TaroInput } from '@tarojs/components'\nexport const P = () => <TaroInput />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M2',
      "import { View, type InputProps } from '@tarojs/components'\nexport const P = () => <View />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      0,
    ],
    [
      'M3',
      'export const P = () => <Input value="" />',
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M3',
      "import { FocusInput as Input } from '@/components/FocusField'\nexport const P = () => <Input value=\"\" />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      0,
    ],
    [
      'M3',
      "import { FocusTextarea } from '@/components/FocusField'\nexport const P = () => <FocusTextarea value=\"\" />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      0,
    ],
    [
      'M3',
      "export function FocusInput(props: any) { return null }",
      'apps/miniapp-taro/src/components/Duplicate.tsx',
      1,
    ],
    [
      'M4',
      "import { Input as SharedInput } from '@ihui/ui-native'\nexport const P = () => <SharedInput />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M4',
      "import { Input as SharedInput } from '@ihui/ui-native'\nexport function FocusInput() { return <SharedInput /> }\nexport function FocusTextarea() { return <SharedInput /> }",
      FOCUS_FIELD_FILE,
      0,
    ],
    [
      'M5',
      "import { Picker } from '@tarojs/components'\nexport const P = () => <Picker />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M5',
      "import { Picker } from '@tarojs/components'\nexport const FormPicker = (p: any) => <Picker {...p} />",
      FORM_PICKER_FILE,
      0,
    ],
    [
      'M6',
      'export const P = () => <Picker mode="date" />',
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M6',
      "import { FormPicker } from '@/components/FormPicker'\nexport const P = () => <FormPicker mode=\"date\" />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      0,
    ],
    ['M7', FOCUS_OK, FOCUS_FIELD_FILE, 0],
    ['M7', "export function FocusInput() { return null }\nexport function FocusTextarea() { return null }", FOCUS_FIELD_FILE, 1],
    [
      'M7',
      "import { Input as SharedInput } from '@ihui/ui-native'\nexport function FocusInput() { return <SharedInput /> }\nexport function FocusTextarea() { return <View /> }",
      FOCUS_FIELD_FILE,
      1,
    ],
    ['M8', PICKER_OK, FORM_PICKER_FILE, 0],
    ['M8', 'export function FormPicker(p: any) { return null }', FORM_PICKER_FILE, 1],
    ['M6', PICKER_OK, FORM_PICKER_FILE, 0],
    [
      'M2',
      "import { Input, Textarea } from '@tarojs/components'\nexport const P = () => <Input />",
      RN_COMPAT_PRIMITIVES_FILE,
      0,
    ],
    [
      'M3',
      "import { Input, Textarea } from '@tarojs/components'\nexport const P = () => <Input />",
      RN_COMPAT_PRIMITIVES_FILE,
      0,
    ],
    [
      'M9',
      "import { Switch } from '@tarojs/components'\nexport const P = () => <Switch checked />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M9',
      "import { CheckboxGroup } from '@tarojs/components'\nexport const P = () => <CheckboxGroup />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M9',
      "import { Switch as TaroSwitch } from '@tarojs/components'\nexport function Switch(p: any) { return <TaroSwitch checked={p.value === true} /> }",
      RN_COMPAT_PRIMITIVES_FILE,
      0,
    ],
    [
      'M10',
      "import { Switch } from '@ihui/ui-native'\nexport const P = () => <Switch value={true} />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      0,
    ],
    [
      'M10',
      "import { Switch as SharedSwitch } from '@ihui/ui-native'\nexport const P = () => <SharedSwitch value={true} />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      0,
    ],
    [
      'M10',
      "import { Switch } from './fake'\nexport const P = () => <Switch value={true} />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M10',
      "export const P = () => <Checkbox />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M10',
      "export const P = () => <RadioGroup />",
      'apps/miniapp-taro/src/components/Probe.tsx',
      1,
    ],
    [
      'M10',
      "export function Switch(p: any) { return null }",
      'apps/miniapp-taro/src/components/DuplicateChoice.tsx',
      1,
    ],
    [
      'M10',
      "export const Radio = makeIcon('Radio', src('Radio'))",
      'apps/miniapp-taro/src/rn-compat/icons-generated.tsx',
      0,
    ],
    ['M1', '<input />', 'apps/miniapp-taro/src/pages/demo/x.test.tsx', 0],
  ]
  let pass = 0
  for (const [id, text, file, want] of cases) {
    const got = countMiniappForm(file, text)[id]
    if (got === want) pass += 1
    else console.error(`  ✗ 自检 ${id} ${file}:期望 ${want} 实得 ${got}`)
  }
  console.log(`自检:${pass}/${cases.length} 例通过`)
  return pass === cases.length
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) process.exit(selfTest() ? 0 : 1)

  const root = repoRoot()
  const reportOnly = argv.includes('--report')

  if (argv.includes('--update-baseline')) {
    const b = buildBaselineFromHead(root)
    const dirty = RULES.filter((r) => (b.totals[r.id] ?? 0) > 0)
    if (dirty.length > 0) {
      console.error(
        '❌ 拒绝抬高基线:小程序端仍有绕过唯一出口的表单控件(' +
          dirty.map((r) => r.id + ' ' + b.totals[r.id]).join(' / ') +
          '),基线必须全 0;请先迁移为 FocusField / FormPicker。',
      )
      process.exit(1)
    }
    writeFileSync(join(root, BASELINE_PATH), JSON.stringify(b, null, 2) + '\n')
    console.log(
      `✅ 基线已从 HEAD 重算并写入 ${BASELINE_PATH}:` +
        RULES.map((r) => `${r.id} ${b.totals[r.id]}`).join(' / ') +
        `(${b.fileCount} 个 ts/tsx)`,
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
    texts = loadFaceTexts(root, face)
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`[UNDETERMINED] 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }

  const current = tally(texts)
  const baseline = readBaseline(root)
  if (!baseline) {
    console.error(`[UNDETERMINED] 未判定:基线 ${BASELINE_PATH} 不存在`)
    process.exit(2)
  }
  const raised = RULES.filter((r) => (baseline.totals?.[r.id] ?? 0) > 0)
  if (raised.length > 0) {
    console.error(
      '❌ 基线被抬高:' +
        raised.map((r) => `${r.id} 基线 ${baseline.totals[r.id]}`).join(' / ') +
        ';小程序表单控件基线必须全 0,禁止通过改基线放行。',
    )
    process.exit(1)
  }

  const summary = RULES.map((r) => {
    const cur = current.totals[r.id]
    const base = baseline.totals?.[r.id] ?? 0
    const mark = cur > base ? '↑' : cur < base ? '↓' : '='
    return `${r.id} ${cur}(${mark}基线 ${base})`
  }).join(' / ')
  console.log(`[miniapp-form-controls] 面=${face} ${summary};命中文件 ${current.hitFiles} 个`)

  if (reportOnly) {
    for (const r of RULES) {
      const f = current.files[r.id] ?? {}
      const n = Object.keys(f).length
      if (n > 0) console.log(`  ${r.id} ${r.label}:${n} 个文件`)
    }
    process.exit(0)
  }

  const added = []
  for (const r of RULES) {
    const base = baseline.totals?.[r.id] ?? 0
    for (const [file, now] of Object.entries(current.files[r.id] ?? {})) {
      if (now > base) added.push({ rule: r, file, before: base, now })
    }
  }
  if (added.length === 0) {
    console.log('✅ 无新增(零基线硬锁,无违规)')
    process.exit(0)
  }

  console.error(`❌ 新增 ${added.length} 处绕过唯一出口的小程序表单控件:`)
  for (const a of added) {
    console.error(`  ${a.rule.id} ${a.file}  ${a.before} → ${a.now}`)
    console.error(`     ${a.rule.fix}`)
  }
  process.exit(1)
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) main()