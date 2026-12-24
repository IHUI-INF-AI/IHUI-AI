/**
 * Artifacts 离线捆绑库与字体（对齐上游 internal/artifact/libs.go，2026-12-23 第 368 批）。
 *
 * 制品页零外网依赖即可渲染 Chart.js / Grid.js / Mermaid / Markdown 与离线字体：
 * - 捆绑资产放在 ./relay-magpie-artifacts-libs/，*.gz 首次读取解压后缓存；
 * - marked.js 追加 third-party/marked_safe.js 防他人 Markdown 注入；
 * - 用户可在 <artifactsDir>/_libs/ 放置同名文件覆盖（优先级高于捆绑资产）；
 * - /a/_libs/manifest.json 汇总库清单，本地覆盖文件只对本机程序（无 Origin）可见。
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { ARTIFACT_MAX_PAGE, artifactsDir } from './relay-magpie-artifacts.js'

export const ARTIFACT_LIBS_PATH = '/a/_libs/'

const BUNDLED_DIR = fileURLToPath(new URL('./relay-magpie-artifacts-libs/', import.meta.url))
const MARKED_SAFE_PATH = fileURLToPath(
  new URL('./relay-magpie-artifacts-libs/third-party/marked_safe.js', import.meta.url),
)

export interface ArtifactLibEntry {
  name: string
  url: string
  contentType: string
  size: number
  source: 'bundled' | 'local'
  version?: string
  global?: string
  description?: string
}

const BUNDLED_META: Record<string, { version: string; global?: string; description?: string }> = {
  'chart.js': {
    version: '4.5.0',
    global: 'Chart / MagpieChart',
    description:
      'Full Chart.js 4.5.0 UMD (bar, line, pie, doughnut, radar, polarArea, scatter, bubble)',
  },
  'grid.js': {
    version: '5.0.2',
    global: 'gridjs / MagpieGrid',
    description: 'Full Grid.js 5.0.2 UMD plus MagpieGrid sortable/filterable CSV table wrapper',
  },
  'grid.css': {
    version: '5.0.2',
    description: 'Grid.js 5.0.2 mermaid theme stylesheet',
  },
  'mermaid.js': {
    version: '11.17.2',
    global: 'mermaid / MagpieMermaid',
    description:
      'Full Mermaid 11.17.2 diagram renderer (flowchart, sequence, gantt, class, state, ER, mindmap, timeline)',
  },
  'marked.js': {
    version: '15.0.12',
    global: 'marked / MagpieMarked',
    description:
      'Full Marked 15.0.12 GFM Markdown parser, safe for text from others: raw HTML comes out as text (bare tags such as <br> aside), a javascript: link as its text',
  },
  'fonts.css': {
    version: '1.0',
    description: 'Offline @font-face declarations for Inter, DM Sans, and Space Grotesk',
  },
  'inter.woff2': { version: '4.0', description: 'Inter variable webfont (SIL OFL 1.1)' },
  'dm-sans.woff2': { version: '4.0', description: 'DM Sans variable webfont (SIL OFL 1.1)' },
  'space-grotesk.woff2': {
    version: '2.0',
    description: 'Space Grotesk variable webfont (SIL OFL 1.1)',
  },
  'react.js': {
    version: '19.2.8',
    global: 'React',
    description: 'React 19.2.8 production browser build (offline React runtime)',
  },
  'react-dom.js': {
    version: '19.2.8',
    global: 'ReactDOM',
    description: 'ReactDOM 19.2.8 client runtime (createRoot, createPortal, flushSync)',
  },
  'lucide.js': {
    version: '1.37.0',
    global: 'LucideReact',
    description: 'Lucide React 1.37.0 icon set as a browser global',
  },
  'tailwind.js': {
    version: '4.3.5',
    description: 'Tailwind CSS browser runtime (offline utility class compiler)',
  },
  'sucrase.js': {
    version: '3.35.0',
    global: 'Sucrase',
    description: 'Sucrase 3.35.0 browser build for in-page JSX/TSX compilation',
  },
  'd3.js': {
    version: '7.9.0',
    global: 'd3',
    description: 'D3.js 7.9.0 full UMD build (data visualization)',
  },
  'three.js': {
    version: '0.170.0',
    global: 'THREE',
    description: 'Three.js r170 WebGL 3D library as a browser global',
  },
  'katex.js': {
    version: '0.16.21',
    global: 'katex',
    description: 'KaTeX 0.16.21 math typesetting library as a browser global',
  },
  'katex.css': {
    version: '0.16.21',
    description: 'KaTeX 0.16.21 stylesheet with flattened offline woff2 font URLs',
  },
}

const decompressed = new Map<string, Buffer>()

/** 库文件名只允许单段、无路径符号、非隐藏；manifest.json 由路由单独生成。 */
export function cleanArtifactLibName(raw: string): string | null {
  const name = String(raw ?? '').trim()
  if (!name || name.length > 128 || /[/\\:\0]/.test(name) || name.startsWith('.') || name === '..')
    return null
  if (basename(name) !== name) return null
  return name
}

export function artifactLibContentType(name: string): string {
  switch (extname(name).toLowerCase()) {
    case '.js':
    case '.mjs':
      return 'text/javascript; charset=utf-8'
    case '.css':
      return 'text/css; charset=utf-8'
    case '.json':
    case '.map':
      return 'application/json; charset=utf-8'
    case '.wasm':
      return 'application/wasm'
    case '.svg':
      return 'image/svg+xml'
    case '.woff2':
      return 'font/woff2'
    case '.woff':
      return 'font/woff'
    case '.ttf':
      return 'font/ttf'
    default:
      return 'application/octet-stream'
  }
}

function bundledAssetPath(canonical: string): string {
  return join(BUNDLED_DIR, canonical)
}

function readBundledLibBytes(canonical: string): Buffer | null {
  const hit = decompressed.get(canonical)
  if (hit) return hit
  const exact = bundledAssetPath(canonical)
  let raw: Buffer | null = null
  if (existsSync(exact) && statSync(exact).isFile()) {
    raw = readFileSync(exact)
  } else {
    const gz = `${exact}.gz`
    if (!existsSync(gz) || !statSync(gz).isFile()) return null
    try {
      raw = gunzipSync(readFileSync(gz))
    } catch {
      return null
    }
    if (canonical === 'marked.js' && existsSync(MARKED_SAFE_PATH)) {
      raw = Buffer.concat([raw, readFileSync(MARKED_SAFE_PATH)])
    }
  }
  decompressed.set(canonical, raw)
  return raw
}

function localLibsDir(env: NodeJS.ProcessEnv): string {
  return join(artifactsDir(env), '_libs')
}

function isBundledAssetName(file: string): boolean {
  return /\.(gz|css|woff2)$/.test(file)
}

/** 返回按名称排序的离线库与字体清单；mine 为真时合并用户本地覆盖文件。 */
export function artifactLibManifest(
  prefix: string = ARTIFACT_LIBS_PATH,
  mine = true,
  env: NodeJS.ProcessEnv = process.env,
): ArtifactLibEntry[] {
  const byName = new Map<string, ArtifactLibEntry>()
  let entries: string[] = []
  try {
    entries = readdirSync(BUNDLED_DIR)
  } catch {
    entries = []
  }
  for (const file of entries) {
    if (!isBundledAssetName(file)) continue
    const canonical = file.replace(/\.gz$/, '')
    const p = join(BUNDLED_DIR, file)
    let size = 0
    try {
      if (!statSync(p).isFile()) continue
      const bytes = readBundledLibBytes(canonical)
      size = bytes ? bytes.length : 0
    } catch {
      size = 0
    }
    const meta =
      BUNDLED_META[canonical] ??
      (canonical.startsWith('katex-')
        ? { version: '0.16.21', description: 'KaTeX 0.16.21 offline woff2 font' }
        : undefined)
    byName.set(canonical, {
      name: canonical,
      url: prefix + canonical,
      contentType: artifactLibContentType(canonical),
      size,
      source: 'bundled',
      ...(meta?.version ? { version: meta.version } : {}),
      ...(meta?.global ? { global: meta.global } : {}),
      ...(meta?.description ? { description: meta.description } : {}),
    })
  }
  if (mine) {
    const dir = localLibsDir(env)
    let local: string[] = []
    try {
      local = readdirSync(dir)
    } catch {
      local = []
    }
    for (const file of local) {
      const name = cleanArtifactLibName(file)
      if (!name || name === 'manifest.json') continue
      try {
        const st = statSync(join(dir, file))
        if (!st.isFile()) continue
        const prev = byName.get(name)
        byName.set(name, {
          name,
          url: prefix + name,
          contentType: artifactLibContentType(name),
          size: st.size,
          source: 'local',
          ...(prev?.version ? { version: prev.version } : {}),
          ...(prev?.global ? { global: prev.global } : {}),
          ...(prev?.description ? { description: prev.description } : {}),
        })
      } catch {
        continue
      }
    }
  }
  return [...byName.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

export interface ArtifactLibRead {
  data: Buffer
  contentType: string
  bundled: boolean
}

/**
 * 读取一个离线库：manifest.json 动态生成；本地覆盖文件先于捆绑资产，
 * 但超过单页上限的本地文件按上游语义忽略并回落到捆绑资产。
 */
export function readArtifactLib(
  rawName: string,
  prefix: string = ARTIFACT_LIBS_PATH,
  mine = true,
  env: NodeJS.ProcessEnv = process.env,
): ArtifactLibRead | null {
  const name = cleanArtifactLibName(rawName)
  if (!name) return null
  if (name === 'manifest.json') {
    return {
      data: Buffer.from(
        JSON.stringify({ libraries: artifactLibManifest(prefix, mine, env) }, null, 2),
        'utf8',
      ),
      contentType: 'application/json; charset=utf-8',
      bundled: false,
    }
  }
  const local = join(localLibsDir(env), name)
  try {
    const st = statSync(local)
    if (st.isFile() && st.size <= ARTIFACT_MAX_PAGE) {
      return {
        data: readFileSync(local),
        contentType: artifactLibContentType(name),
        bundled: false,
      }
    }
  } catch {
    /* 本地无覆盖，回落捆绑资产 */
  }
  const data = readBundledLibBytes(name)
  if (!data) return null
  return { data, contentType: artifactLibContentType(name), bundled: true }
}

/** 已捆绑库的规范文件名（排序）；测试与诊断使用。 */
export function bundledArtifactLibNames(): string[] {
  try {
    return readdirSync(BUNDLED_DIR)
      .filter(isBundledAssetName)
      .map((f) => f.replace(/\.gz$/, ''))
      .sort()
  } catch {
    return []
  }
}
