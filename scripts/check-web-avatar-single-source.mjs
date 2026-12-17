#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web + 浏览器扩展头像单一真相源守门(零存量,新增即红)。
 *
 * 2026-12-17 李总定档:整个项目所有头像统一走共享 Avatar,一律无描边、不得正圆/胶囊。
 * - Web 唯一实现:apps/web/src/components/data/Avatar.tsx
 * - 扩展/共享 React 唯一实现:packages/ui-react/src/components/avatar.tsx
 * - RN 唯一实现:packages/ui-native/src/avatar.tsx(由 check-rn-ui-single-source R36/R37/R39 守)
 *
 * 判据:
 *   A1 手写头像图片: <img>/<Image> 所在上下文出现 avatar(排除共享实现文件)
 *   A2 手写首字盒:   调用 getInitials(/自定义首字切片(排除共享实现文件)
 *   A3 头像加描边/圆胶囊: <Avatar> 标签上带 border-/ring-/rounded-full/rounded-pill;
 *                        或共享实现源码里出现 borderWidth/borderColor/rounded-full/9999px/50%
 *   A4 自建同名组件:  生产代码里 function Avatar / const Avatar = 第二套实现
 *
 * 取材纪律:--staged 判索引面、默认 HEAD、--worktree 仅人工;取不到一律 exit 2。
 */

import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  Undetermined,
  listFaceFiles,
  readContentsOf,
  selectFace,
  hideComments,
} from './lib/face-reader.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const ROOTS = [
  'apps/web/app/',
  'apps/web/src/',
  'apps/extension/entrypoints/',
  'packages/ui-react/src/components/',
]
const SHARED_AUTHORS = new Set([
  'apps/web/src/components/data/Avatar.tsx',
  'packages/ui-react/src/components/avatar.tsx',
])

const isCandidate = (p) => {
  if (!/\.(tsx?|jsx?)$/.test(p)) return false
  if (!ROOTS.some((r) => p.startsWith(r))) return false
  if (p.includes('/stories/') || p.includes('__tests__') || /\.test\./.test(p)) return false
  return true
}

const RULES = [
  {
    id: 'A1',
    label: '手写头像 <img>/<Image>',
    fix: '改用共享 <Avatar src={...} name={...} size="sm" />',
  },
  { id: 'A2', label: '手写头像首字', fix: '改用共享 <Avatar name={...} />,不要自行算首字' },
  {
    id: 'A3',
    label: '头像描边或正圆/胶囊',
    fix: '头像只允许共享 Avatar 的 rounded-md/rounded-lg,禁止 border/ring/rounded-full',
  },
  { id: 'A4', label: '第二套 Avatar 组件', fix: '删除本地 Avatar 定义,统一 import 共享 Avatar' },
]

function tagWindows(text) {
  const lines = text.split(/\r?\n/)
  return { lines }
}

export function countAvatarViolations(text, file = '') {
  const out = { A1: 0, A2: 0, A3: 0, A4: 0 }
  const body = hideComments(text)
  const isAuthor = SHARED_AUTHORS.has(file)

  if (!isAuthor) {
    const { lines } = tagWindows(body)
    for (let i = 0; i < lines.length; i++) {
      if (!/<(?:img|Image)\b/.test(lines[i])) continue
      const ctx = lines.slice(Math.max(0, i - 5), Math.min(lines.length, i + 12)).join(' ')
      if (/avatar/i.test(ctx)) out.A1 += 1
    }
    if (/getInitials\s*\(/.test(body)) out.A2 += 1
    if (/\bfunction\s+Avatar\s*\(/.test(body) || /\bconst\s+Avatar\s*=/.test(body)) out.A4 += 1
  }

  // A3: 检查 <Avatar ...> 开标签上的描边/圆胶囊类
  for (const m of body.matchAll(/<Avatar\b/g)) {
    const start = m.index
    const end = body.indexOf('>', start)
    if (end < 0) continue
    const tag = body.slice(start, end + 1)
    if (
      /\b(?:rounded-full|rounded-pill|border(?:-[a-z0-9/[\]]+)?|ring(?:-[a-z0-9/[\]]+)?|9999px)\b/.test(
        tag,
      )
    ) {
      out.A3 += 1
    }
  }

  // A3: 共享实现本身不得带描边/正圆几何
  if (isAuthor) {
    if (
      /\brounded-full\b|\brounded-pill\b|borderRadius\s*:\s*['"]?50%|border-radius\s*:\s*50%|\b9999px\b|\bborderWidth\b|\bborderColor\b|\bring-\d/.test(
        body,
      )
    ) {
      out.A3 += 1
    }
  }
  return out
}

function selfTest() {
  const cases = [
    {
      name: 'A1 捕获手写头像 img',
      text: 'const avatar = user.avatar\n<img src={avatar} className="h-8 w-8 rounded-md" />',
      id: 'A1',
      want: 1,
    },
    {
      name: 'A1 捕获接近 15 行内 avatar 上下文',
      text: '<div>\n  <Image\n    src={user.avatar}\n    alt=""\n    width={40}\n    height={40}\n  />\n</div>',
      id: 'A1',
      want: 1,
    },
    {
      name: 'A1 共享实现豁免',
      text: '<Image src={src} alt="avatar" fill />',
      id: 'A1',
      want: 0,
      file: 'apps/web/src/components/data/Avatar.tsx',
    },
    {
      name: 'A1 普通封面图不误报',
      text: '<div className="cover">\n  <Image src={cover} alt="" fill />\n</div>',
      id: 'A1',
      want: 0,
    },
    {
      name: 'A2 捕获 getInitials',
      text: '<span>{getInitials(user.name)}</span>',
      id: 'A2',
      want: 1,
    },
    {
      name: 'A2 共享实现豁免',
      text: 'export function getInitials(name?: string) { return name?.slice(0, 2) }',
      id: 'A2',
      want: 0,
      file: 'apps/web/src/components/data/Avatar.tsx',
    },
    {
      name: 'A3 捕获 Avatar 描边',
      text: '<Avatar name="张三" className="border border-stroke-default" />',
      id: 'A3',
      want: 1,
    },
    {
      name: 'A3 捕获 Avatar ring',
      text: '<Avatar\n  name="张三"\n  className="ring-1 ring-stroke-subtle"\n/>',
      id: 'A3',
      want: 1,
    },
    {
      name: 'A3 捕获 Avatar 正圆',
      text: '<Avatar name="张三" className="rounded-full" />',
      id: 'A3',
      want: 1,
    },
    {
      name: 'A3 正常头像不误报',
      text: '<Avatar name="张三" size="md" className="bg-primary/10 text-primary" />',
      id: 'A3',
      want: 0,
    },
    {
      name: 'A4 捕获第二套 Avatar 组件',
      text: 'function Avatar({ src, name }: Props) { return <img src={src} alt={name} /> }',
      id: 'A4',
      want: 1,
    },
    {
      name: 'A4 正常导入不误报',
      text: "import { Avatar } from '@/components/data/Avatar'",
      id: 'A4',
      want: 0,
    },
  ]
  let failed = 0
  for (const c of cases) {
    const got = countAvatarViolations(c.text, c.file ?? '')[c.id]
    if (got !== c.want) {
      failed += 1
      console.error(`❌ 自检失败「${c.name}」: want=${c.want} got=${got}`)
    }
  }
  if (failed > 0) {
    console.error(`❌ 自检 ${failed}/${cases.length} 例失败`)
    process.exit(1)
  }
  console.log(`✅ 自检通过(${cases.length} 例)`)
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    selfTest()
    return
  }
  let picked
  try {
    picked = selectFace({
      staged: argv.includes('--staged'),
      worktree: argv.includes('--worktree'),
      def: 'head',
    })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`❌ 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }
  if (picked.error) {
    console.error(`❌ 未判定:${picked.error}`)
    process.exit(2)
  }
  const face = picked.face
  let files
  let texts
  try {
    files = listFaceFiles(ROOT, face, {
      paths: [
        'apps/web/app',
        'apps/web/src',
        'apps/extension/entrypoints',
        'packages/ui-react/src/components',
      ],
    }).filter(isCandidate)
    texts = readContentsOf(ROOT, face, files, { chunk: 200, maxBuffer: 512 * 1024 * 1024 })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.error(`❌ 未判定:${e.message}`)
      process.exit(2)
    }
    throw e
  }
  const missing = files.filter((p) => texts[p] == null)
  if (missing.length > 0) {
    console.error(`❌ 未判定:${face} 面有 ${missing.length} 个文件取不到(首:${missing[0]})`)
    process.exit(2)
  }
  const hits = []
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  for (const p of files) {
    const c = countAvatarViolations(texts[p], p)
    for (const r of RULES) {
      if (c[r.id] > 0) {
        totals[r.id] += c[r.id]
        hits.push({ file: p, rule: r, n: c[r.id] })
      }
    }
  }
  const summary = RULES.map((r) => `${r.id} ${totals[r.id]}`).join(' / ')
  console.log(`[web-avatar-single-source] 面=${face} 文件=${files.length} ${summary}`)
  if (hits.length > 0) {
    console.error('\n❌ 发现未统一/违规头像:')
    for (const h of hits) {
      console.error(`  ${h.rule.id} ${h.file}: ${h.n} 处 — ${h.rule.label}`)
      console.error(`    改法:${h.rule.fix}`)
    }
    process.exit(1)
  }
  console.log('✅ 全部头像走共享 Avatar,无描边/正圆/手写实现')
}

if (
  process.argv[1] &&
  (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` ||
    process.argv[1].endsWith('check-web-avatar-single-source.mjs'))
) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
