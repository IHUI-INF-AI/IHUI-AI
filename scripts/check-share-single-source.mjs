#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门:全项目分享单一真相源(零存量,新增即红)
 *
 * 立因(2026-12-20 李总拍板):分享按钮、分享图标、系统分享调用、微信分享调用与
 * 分享面板此前散落在各页面,外观/尺寸/热区/无障碍/降级行为各不相同。收口后:
 *   唯一契约与纯逻辑 = packages/shared/src/share/share-core.ts
 *   唯一 RN 分享服务   = apps/mobile-rn/src/share/share-service.tsx(ShareHost/useShare/share)
 *   唯一 Web 分享出口  = apps/web/src/lib/share.ts(shareOnWeb)
 *   唯一 RN 分享按钮   = packages/ui-native/src/share-button.tsx(ShareButton + ShareGlyph)
 *   唯一 Web 分享按钮  = packages/ui-react/src/components/share-button.tsx(ShareButton + ShareGlyph)
 *
 * 判据(去注释后判代码):
 *   S1 Web/扩展不得直调 navigator.share / navigator.canShare(必须走 shareOnWeb)
 *   S2 全端不得直接从 lucide-react / lucide-react-native 引入 Share2(必须用 ShareButton 或 ShareGlyph)
 *   S3 RN/共享屏不得直调 shareContent / Share.share 或导入 @ihui/ui-native/share(必须走 useShare/share)
 *   S4 RN/共享屏不得直接导入 ShareSheet(唯一消费方是 share-service)
 *   S5 RN/共享屏不得直调微信原生分享 shareWebPageToSession/Timeline(唯一出口是 share-service)
 *   S6 不得直接从 lucide-react / lucide-react-native 具名引入 Share 图标(必须用 ShareButton 或 ShareGlyph)
 *   S7 不得硬编码站内分享链接域名 aizhs.top,也不得自建 *INVITE/SHARE/CARD* URL/ORIGIN 常量
 *      (统一用 packages/shared/src/share/share-core.ts 的 SITE_ORIGIN / buildSiteShareUrl)
 *   S8 不得用 window.location.origin 拼对外分享链接(统一用 SITE_ORIGIN,防当前域名/localhost 泄漏)
 *   S9 Web 对外分享/复制链接不得直接取 window.location.href(统一用 buildSiteShareUrl / SITE_ORIGIN)
 *
 * 豁免:文件内出现 `share-single-source-exempt: <原因>` 即整文件免(原因至少 4 字);
 * 测试文件不判。
 *
 * 取材纪律(§0 规则 4):全量判 HEAD blob、--staged 判索引 blob、--worktree 仅人工;
 * 取不到一律 exit 2 显式未判定,不冒绿。
 *
 * 用法:
 *   node scripts/check-share-single-source.mjs                  判 HEAD 面(全量档默认)
 *   node scripts/check-share-single-source.mjs --staged         判索引面(提交链用)
 *   node scripts/check-share-single-source.mjs --worktree       判工作区(人工逃生舱)
 *   node scripts/check-share-single-source.mjs --report         只报数,不判红
 *   node scripts/check-share-single-source.mjs --update-baseline 从 HEAD 重算基线
 *   node scripts/check-share-single-source.mjs --self-test      判据自检
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import {
  Undetermined,
  catBatch,
  gitRaw,
  hideComments,
  listFaceFiles,
  readWorktreeFile,
  selectFace,
} from './lib/face-reader.mjs'

const BASELINE_PATH = 'scripts/data/share-single-source-baseline.json'

const RULES = [
  {
    id: 'S1',
    label: 'Web 直调系统分享',
    fix: '分享动作统一走 apps/web/src/lib/share.ts 的 shareOnWeb(),按钮统一用 @ihui/ui-react 的 <ShareButton>',
  },
  {
    id: 'S2',
    label: '直接引用 lucide Share2 图标',
    fix: '分享按钮用 <ShareButton>,只读/菜单/统计位置用 <ShareGlyph>(RN 来自 @ihui/ui-native,Web 来自 @ihui/ui-react)',
  },
  {
    id: 'S3',
    label: 'RN/共享屏直调系统分享',
    fix: "页面统一 const share = useShare(); share(payload, options),独立文件导出用 { channel: 'system' };禁止直调 shareContent / Share.share",
  },
  {
    id: 'S4',
    label: 'RN/共享屏直接导入 ShareSheet',
    fix: 'ShareSheet 只允许由 apps/mobile-rn/src/share/share-service.tsx 渲染;页面统一走 useShare()/share()',
  },
  {
    id: 'S5',
    label: 'RN/共享屏直调微信原生分享',
    fix: '微信分享只允许在 apps/mobile-rn/src/share/share-service.tsx 内调用;页面统一走 useShare()/share()',
  },
  {
    id: 'S6',
    label: '直接引入 lucide Share 图标',
    fix: '分享按钮用 <ShareButton>,只读/菜单/统计位置用 <ShareGlyph>(RN 来自 @ihui/ui-native,Web 来自 @ihui/ui-react)',
  },
  {
    id: 'S7',
    label: '硬编码站内分享链接域名',
    fix: "统一从 '@ihui/shared/share' 取 SITE_ORIGIN 或 buildSiteShareUrl('/path'),不再自建 *INVITE/SHARE/CARD* URL/ORIGIN 常量",
  },
  {
    id: 'S8',
    label: '分享链接使用当前页 origin',
    fix: "对外分享链接统一用 '@ihui/shared/share'(Web 可用 '@/lib/site-origin')的 SITE_ORIGIN,不要用 window.location.origin 拼",
  },
  {
    id: 'S9',
    label: '分享链接使用当前页面完整地址',
    fix: "对外分享/复制链接统一用 '@ihui/shared/share' 的 buildSiteShareUrl('/path') 或 SITE_ORIGIN,不要用 window.location.href / location.href",
  },
]

/** 扫描根:仍在使用的 Web / 扩展 / RN / 共享层(小程序已退役,不在此列)。 */
const SCAN_ROOTS = [
  'apps/web/app',
  'apps/web/src',
  'apps/extension',
  'apps/mobile-rn/src',
  'packages/app/src',
  'packages/ui-native/src',
  'packages/ui-react/src',
  'packages/shared/src/share',
]

const WEB_SHARE_LIB = 'apps/web/src/lib/share.ts'
const RN_SHARE_SERVICE = 'apps/mobile-rn/src/share/share-service.tsx'
const RN_SHARE_SHEET = 'apps/mobile-rn/src/components/ShareSheet.tsx'
const RN_WECHAT_LIB = 'apps/mobile-rn/src/lib/wechat.ts'
const UI_NATIVE_SHARE = 'packages/ui-native/src/share.ts'
const SHARE_ICON_FILES = new Set([
  'packages/ui-native/src/share-button.tsx',
  'packages/ui-react/src/components/share-button.tsx',
])

const EXEMPT_RE = /share-single-source-exempt:\s*(\S.{3,})/
const CODE_RE = /\.(tsx?|jsx?)$/

function repoRoot() {
  return String(gitRaw(['rev-parse', '--show-toplevel'], process.cwd(), { timeout: 30_000 })).trim()
}

function isTestPath(p) {
  return p.includes('/__tests__/') || p.includes('/tests/') || /\.(test|spec)\.(tsx?|jsx?)$/.test(p)
}

function isWeb(p) {
  return p.startsWith('apps/web/') || p.startsWith('apps/extension/')
}

function isRnOrShared(p) {
  return (
    p.startsWith('apps/mobile-rn/') ||
    p.startsWith('packages/app/') ||
    p.startsWith('packages/ui-native/') ||
    p.startsWith('packages/shared/src/share/')
  )
}

function faceRelPaths(root, face) {
  const all = listFaceFiles(root, face, { paths: SCAN_ROOTS })
  return all
    .filter((p) => CODE_RE.test(p))
    .filter((p) => SCAN_ROOTS.some((r) => p === r || p.startsWith(r + '/')))
    .filter((p) => !isTestPath(p))
    .filter((p) => !p.includes('/node_modules/'))
}

function loadFaceTexts(root, face) {
  const rels = faceRelPaths(root, face)
  if (rels.length === 0) {
    throw new Undetermined(`面 ${face} 在扫描根下枚举到 0 个源码文件`)
  }
  const texts = {}
  let missing = 0
  if (face === 'worktree') {
    for (const rel of rels) {
      const t = readWorktreeFile(root, rel)
      if (t === null || t === undefined) missing += 1
      else texts[rel] = t
    }
  } else {
    const specs = rels.map((rel) => (face === 'head' ? `HEAD:${rel}` : `:${rel}`))
    const got = catBatch(root, specs)
    rels.forEach((rel, i) => {
      const v = got.get(specs[i])
      if (typeof v === 'string') texts[rel] = v
      else missing += 1
    })
  }
  if (missing > 0) {
    throw new Undetermined(
      `面 ${face} 有 ${missing} 个文件取不到正文(按取材纪律不冒绿,请检查并发删除/索引完整性)`,
    )
  }
  if (Object.keys(texts).length === 0) {
    throw new Undetermined(`面 ${face} 一个文件都没读到`)
  }
  return texts
}

function countRe(text, re) {
  let n = 0
  const copy = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`)
  while (copy.exec(text) !== null) n += 1
  return n
}

/** 判据单源:返回 { S1: n, ... } */
export function countShareViolations(text, file) {
  const out = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  if (EXEMPT_RE.test(text)) return out
  const code = hideComments(text)

  // S1 Web 直调系统分享(唯一出口 apps/web/src/lib/share.ts)
  if (isWeb(file) && file !== WEB_SHARE_LIB) {
    out.S1 = countRe(code, /\bnavigator\s*\.\s*(?:share|canShare)\b/g)
  }

  // S2 直接引用 lucide Share2(唯一画法在两端 share-button.tsx)
  if (!SHARE_ICON_FILES.has(file)) {
    out.S2 = countRe(code, /\bShare2\b/g)
    // S6 具名/default 引入 lucide 的 Share 图标(Share2 已由 S2 覆盖,这里只认 Share)
    const importRe =
      /\bimport\s+(?:type\s+)?(?:\{([^}]*)\}|([A-Za-z_$][\w$]*))\s+from\s+['"](?:lucide-react|lucide-react-native)['"]/g
    let m
    while ((m = importRe.exec(code)) !== null) {
      const names = []
      if (m[1]) {
        for (const part of m[1].split(',')) {
          const seg = part.trim().replace(/^type\s+/, '')
          const base = seg.split(/\s+as\s+/i)[0]?.trim()
          if (base) names.push(base)
        }
      }
      if (m[2]) names.push(m[2].trim())
      if (names.includes('Share')) out.S6 += 1
    }
  }

  // S7 硬编码站内分享链接域名(统一走 share-core 的 SITE_ORIGIN / buildSiteShareUrl)
  const SHARE_PATH_RE =
    /['"`]https?:\/\/(?:www\.)?aizhs\.top\/(?:news|chat\/share|h5\/share|business-card\/share|invite|register)/g
  const LOCAL_ORIGIN_RE =
    /\b(?:const|let|var)\s+[A-Z0-9_]*(?:INVITE|SHARE|CARD)[A-Z0-9_]*(?:URL|ORIGIN)\s*=\s*['"`]https?:\/\/(?:www\.)?aizhs\.top\b/g
  out.S7 = countRe(code, SHARE_PATH_RE) + countRe(code, LOCAL_ORIGIN_RE)

  // S8 对外分享链接不得用当前页 origin 拼(当前域名可能是裸域/预览域/localhost)
  const ORIGIN_SHARE_PATH_RE =
    /\$\{\s*window\.location\.origin\s*\}\/(?:chat\/share|news\/ai-world|h5\/share|s\/|chat\?)/g
  const ORIGIN_TURN_LINK_RE = /\bbuildTurnDeepLinkUrl\(\s*window\.location\.origin\b/g
  out.S8 = countRe(code, ORIGIN_SHARE_PATH_RE) + countRe(code, ORIGIN_TURN_LINK_RE)

  // S9 Web 对外分享/复制链接不得直接取当前页完整地址(可能带裸域/预览域/localhost/查询噪声)
  if (isWeb(file)) {
    out.S9 =
      countRe(code, /\bshareOnWeb\s*\([\s\S]{0,300}?\burl:\s*(?:window\.)?location\.href\b/g) +
      countRe(code, /\bcopyTextToClipboard\s*\(\s*(?:window\.)?location\.href\s*\)/g) +
      countRe(
        code,
        /(?:navigator\.)?clipboard\.writeText\s*\([^)\n]*(?:window\.)?location\.href[^)\n]*\)/g,
      ) +
      countRe(code, /\bsetShareUrl\s*\(\s*(?:window\.)?location\.href\s*\)/g) +
      countRe(
        code,
        /\b(?:const|let|var)\s+\w*[Ss]hare\w*(?:Url|URL|Href)?\s*=\s*(?:window\.)?location\.href\b/g,
      )
  }

  if (isRnOrShared(file)) {
    // S3 RN/共享屏直调系统分享底层
    if (file !== RN_SHARE_SERVICE && file !== UI_NATIVE_SHARE) {
      out.S3 =
        countRe(code, /\bshareContent\s*\(/g) +
        countRe(code, /\bShare\s*\.\s*share\s*\(/g) +
        countRe(code, /['"]@ihui\/ui-native\/share['"]/g)
    }

    // S4 直引 ShareSheet
    if (file !== RN_SHARE_SERVICE && file !== RN_SHARE_SHEET) {
      out.S4 = countRe(code, /\bfrom\s+['"][^'"]*ShareSheet['"]/g)
    }

    // S5 直调微信原生分享底层
    if (file !== RN_SHARE_SERVICE && file !== RN_WECHAT_LIB) {
      out.S5 = countRe(code, /\bshareWebPageTo(?:Session|Timeline)\s*\(/g)
    }
  }
  return out
}

function tally(texts) {
  const totals = Object.fromEntries(RULES.map((r) => [r.id, 0]))
  const files = Object.fromEntries(RULES.map((r) => [r.id, {}]))
  let hitFiles = 0
  for (const [file, text] of Object.entries(texts)) {
    const c = countShareViolations(text, file)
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

function readBaseline(root) {
  const p = join(root, BASELINE_PATH)
  if (!existsSync(p)) return null
  try {
    return JSON.parse(readFileSync(p, 'utf8'))
  } catch {
    return null
  }
}

function judge(current, baseline) {
  const added = []
  for (const r of RULES) {
    const baseFiles = baseline.files?.[r.id] ?? {}
    const curFiles = current.files?.[r.id] ?? {}
    for (const [file, n] of Object.entries(curFiles)) {
      const before = baseFiles[file] ?? 0
      if (n > before) added.push({ rule: r, file, before, now: n })
    }
  }
  return added
}

function selfTest() {
  const cases = [
    {
      text: "await navigator.share({ title: 'a', url })",
      file: 'apps/web/app/x.tsx',
      id: 'S1',
      want: 1,
    },
    { text: "await navigator.share({ title: 'a', url })", file: WEB_SHARE_LIB, id: 'S1', want: 0 },
    {
      text: "import { Share2 } from 'lucide-react'",
      file: 'apps/web/app/x.tsx',
      id: 'S2',
      want: 1,
    },
    {
      text: "import { Share2 } from 'lucide-react-native'",
      file: 'apps/mobile-rn/src/x.tsx',
      id: 'S2',
      want: 1,
    },
    {
      text: "import { Share2 } from 'lucide-react-native'",
      file: 'packages/ui-native/src/share-button.tsx',
      id: 'S2',
      want: 0,
    },
    {
      text: "await shareContent({ message: 'x' })",
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S3',
      want: 1,
    },
    { text: "await shareContent({ message: 'x' })", file: RN_SHARE_SERVICE, id: 'S3', want: 0 },
    {
      text: "await Share.share({ message: 'x' })",
      file: 'packages/app/src/features/x.tsx',
      id: 'S3',
      want: 1,
    },
    {
      text: "import { ShareSheet } from '../components/ShareSheet'",
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S4',
      want: 1,
    },
    {
      text: "import { ShareSheet } from '../components/ShareSheet'",
      file: RN_SHARE_SERVICE,
      id: 'S4',
      want: 0,
    },
    {
      text: 'await shareWebPageToSession({ webpageUrl: url })',
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S5',
      want: 1,
    },
    { text: 'export function shareWebPageToSession(p) {}', file: RN_WECHAT_LIB, id: 'S5', want: 0 },
    {
      text: "import { Share } from 'lucide-react'",
      file: 'apps/web/app/x.tsx',
      id: 'S6',
      want: 1,
    },
    {
      text: "import { Share2 as Share } from 'lucide-react'",
      file: 'apps/web/app/x.tsx',
      id: 'S6',
      want: 0,
    },
    {
      text: 'const url = `https://www.aizhs.top/news/${id}`',
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S7',
      want: 1,
    },
    {
      text: 'const url = `https://aizhs.top/h5/share/${code}`',
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S7',
      want: 1,
    },
    {
      text: "const INVITE_BASE_URL = 'https://www.aizhs.top'",
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S7',
      want: 1,
    },
    {
      text: "const CARD_BASE_URL = 'https://www.aizhs.top'",
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S7',
      want: 1,
    },
    {
      text: "import { SITE_ORIGIN } from '@ihui/shared/share'\nconst url = `${SITE_ORIGIN}/news/${id}`",
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S7',
      want: 0,
    },
    {
      text: "const avatar = 'https://aizhs.top/remote-images/x.png'",
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S7',
      want: 0,
    },
    {
      text: '// const url = `https://aizhs.top/news/${id}`\nexport const A = 1',
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S7',
      want: 0,
    },
    {
      text: 'const url = `${window.location.origin}/chat/share/${token}`',
      file: 'apps/web/src/x.tsx',
      id: 'S8',
      want: 1,
    },
    {
      text: "const url = typeof window !== 'undefined' ? `${window.location.origin}/news/ai-world/${id}` : ''",
      file: 'apps/web/app/x.tsx',
      id: 'S8',
      want: 1,
    },
    {
      text: 'const url = `${window.location.origin}/s/${code}`',
      file: 'apps/web/src/x.tsx',
      id: 'S8',
      want: 1,
    },
    {
      text: 'const url = buildTurnDeepLinkUrl(window.location.origin, convId, 1)',
      file: 'apps/web/src/x.ts',
      id: 'S8',
      want: 1,
    },
    {
      text: "import { SITE_ORIGIN } from '@/lib/site-origin'\nconst url = `${SITE_ORIGIN}/chat/share/${token}`",
      file: 'apps/web/src/x.tsx',
      id: 'S8',
      want: 0,
    },
    {
      text: 'const url = `${window.location.origin}/api/webhooks/trigger/${id}`',
      file: 'apps/web/src/x.tsx',
      id: 'S8',
      want: 0,
    },
    {
      text: '// const url = `${window.location.origin}/chat/share/${token}`\nexport const A = 1',
      file: 'apps/web/src/x.tsx',
      id: 'S8',
      want: 0,
    },
    {
      text: "import { Share } from 'lucide-react'",
      file: 'packages/ui-react/src/components/share-button.tsx',
      id: 'S6',
      want: 0,
    },
    {
      text: "import { ShareGlyph } from 'lucide-react'",
      file: 'apps/web/app/x.tsx',
      id: 'S6',
      want: 0,
    },
    {
      text: "// navigator.share({ title: 'x' })\nexport const A = 1",
      file: 'apps/web/app/x.tsx',
      id: 'S1',
      want: 0,
    },
    {
      text: '/* share-single-source-exempt: 兼容旧原生分享桥接 */\nawait navigator.share({})',
      file: 'apps/web/app/x.tsx',
      id: 'S1',
      want: 0,
    },
    {
      text: 'await shareOnWeb({ title, url: window.location.href })',
      file: 'apps/web/app/x.tsx',
      id: 'S9',
      want: 1,
    },
    {
      text: 'const shareUrl = window.location.href',
      file: 'apps/web/app/x.tsx',
      id: 'S9',
      want: 1,
    },
    {
      text: 'await copyTextToClipboard(window.location.href)',
      file: 'apps/web/app/x.tsx',
      id: 'S9',
      want: 1,
    },
    {
      text: 'await navigator.clipboard.writeText(window.location.href)',
      file: 'apps/web/app/x.tsx',
      id: 'S9',
      want: 1,
    },
    {
      text: 'setShareUrl(window.location.href)',
      file: 'apps/web/app/x.tsx',
      id: 'S9',
      want: 1,
    },
    {
      text: "const url = buildSiteShareUrl('/live/1/play')",
      file: 'apps/web/app/x.tsx',
      id: 'S9',
      want: 0,
    },
    {
      text: 'const url = buildSiteShareUrl(`${window.location.pathname}${window.location.search}`)',
      file: 'apps/web/app/x.tsx',
      id: 'S9',
      want: 0,
    },
    {
      text: 'const shareUrl = window.location.href',
      file: 'apps/mobile-rn/src/screens/X.tsx',
      id: 'S9',
      want: 0,
    },
  ]
  let pass = 0
  for (const [i, c] of cases.entries()) {
    const got = countShareViolations(c.text, c.file)[c.id]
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
    const texts = loadFaceTexts(root, 'head')
    const t = tally(texts)
    const b = {
      schema: 1,
      note: 'HEAD 面逐文件计数;只拦新增,存量只报数。更新:node scripts/check-share-single-source.mjs --update-baseline',
      generatedAt: new Date().toISOString(),
      fileCount: Object.keys(texts).length,
      rules: RULES.map((r) => ({ id: r.id, label: r.label, fix: r.fix })),
      totals: t.totals,
      files: t.files,
    }
    writeFileSync(join(root, BASELINE_PATH), JSON.stringify(b, null, 2) + '\n')
    console.log(
      `✅ 基线已从 HEAD 重算并写入 ${BASELINE_PATH}:` +
        RULES.map((r) => `${r.id} ${b.totals[r.id]}`).join(' / ') +
        `(${b.fileCount} 个文件)`,
    )
    process.exit(0)
  }

  const { face, error } = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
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

  const summary = RULES.map((r) => {
    const cur = current.totals[r.id]
    const base = baseline.totals?.[r.id] ?? 0
    const mark = cur > base ? '↑' : cur < base ? '↓' : '='
    return `${r.id} ${cur}(${mark}基线 ${base})`
  }).join(' / ')
  console.log(`[share-single-source] 面=${face} ${summary};命中文件 ${current.hitFiles} 个`)

  if (reportOnly) {
    for (const r of RULES) {
      const f = current.files[r.id] ?? {}
      const n = Object.keys(f).length
      if (n > 0) console.log(`  ${r.id} ${r.label}:${n} 个文件`)
    }
    process.exit(0)
  }

  const added = judge(current, baseline)
  if (added.length === 0) {
    console.log('✅ 无新增(存量按棘轮只报数,不阻塞)')
    for (const r of RULES) {
      const cur = current.totals[r.id]
      const base = baseline.totals?.[r.id] ?? 0
      if (cur < base) console.log(`提示:${r.id} 存量已下降,可跑 --update-baseline 下移基线`)
    }
    process.exit(0)
  }

  console.error(`❌ 新增 ${added.length} 处分享实现第二套/旁路:`)
  for (const a of added) {
    console.error(`  ${a.rule.id} ${a.file}  ${a.before} → ${a.now}`)
    console.error(`     ${a.rule.fix}`)
  }
  process.exit(1)
}

if (
  import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` ||
  process.argv[1]?.endsWith('check-share-single-source.mjs')
) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
