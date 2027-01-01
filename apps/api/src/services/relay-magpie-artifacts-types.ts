// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Artifacts 内置类型生态与模板（对齐上游 internal/artifact/types.go，2026-12-23 第 370 批）。
 *
 * 8 个预置类型（docs / slides / motion / design / sheets / data / whiteboard / 3d）：
 * - 每个类型带推荐能力、离线库/字体说明、设计约定与离线交互启动模板；
 * - 模板内 {{TITLE}} / {{DESC}} 在渲染时做 HTML 转义替换；
 * - publish_artifact 传 type 即可创建带推荐能力的起始制品，artifact_guide 可查类型清单。
 * 模板与类型定义沿用上游 MIT 许可（见 ./relay-magpie-artifacts-types/LICENSE.txt）。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ArtifactError,
  publishArtifact,
  type ArtifactPublishInput,
} from './relay-magpie-artifacts.js'

export interface ArtifactType {
  id: string
  name: string
  description: string
  icon: string
  kind?: string
  capabilities: Record<string, unknown>
  offlineLibs?: string[]
  designNotes: string
  templateFile: string
}

const TEMPLATE_DIR = fileURLToPath(
  new URL('./relay-magpie-artifacts-types/templates/', import.meta.url),
)

const BUILT_IN_TYPES: ArtifactType[] = [
  {
    id: 'docs',
    name: 'Document',
    description:
      'Live Markdown document studio with auto outline/TOC, split editor, slash inserts, db persistence, print/PDF, and Markdown export.',
    icon: 'document',
    kind: 'live_doc',
    capabilities: {
      artifact: { kind: 'live_doc' },
      db: {},
      comments: {},
      downloads: {},
    },
    offlineLibs: [
      '/a/_libs/marked.js',
      '/a/_libs/katex.js',
      '/a/_libs/katex.css',
      '/a/_libs/fonts.css',
    ],
    designNotes:
      'Use clean editorial typography (HarmonyOS Sans SC via /a/_libs/fonts.css), live TOC outline, data-comment-target on headings, db autosave, /a/_libs/marked.js (Marked 15), and /a/_libs/katex.js + katex.css for offline math.',
    templateFile: 'templates/docs.html',
  },
  {
    id: 'slides',
    name: 'Slides',
    description:
      '16:9 interactive presentation studio with slide rail, add/duplicate/layout switching, speaker notes, presenter mode, and print-to-PDF.',
    icon: 'presentation',
    capabilities: {
      db: {},
      comments: {},
      downloads: {},
    },
    offlineLibs: [
      '/a/_libs/chart.js',
      '/a/_libs/mermaid.js',
      '/a/_libs/katex.js',
      '/a/_libs/katex.css',
      '/a/_libs/fonts.css',
    ],
    designNotes:
      'Keep each slide crisp in a 16:9 stage with slide rail, layout switching (title/bullets/metrics), speaker notes, P presenter mode, db persistence, and @media print one slide per page.',
    templateFile: 'templates/slides.html',
  },
  {
    id: 'motion',
    name: 'Motion Studio',
    description:
      '16:9 interactive keyframe motion graphics studio with timeline scrubbing, easing curves, layer inspector, db persistence, and PNG/WebM export.',
    icon: 'film',
    capabilities: {
      db: {},
      comments: {},
      downloads: {},
    },
    offlineLibs: ['/a/_libs/fonts.css'],
    designNotes:
      'Use a 16:9 HTML5 Canvas stage with timeline scrubber, cubic/spring/back easing, editable animated layers, db autosave, and PNG/WebM export via downloads.save().',
    templateFile: 'templates/motion.html',
  },
  {
    id: 'design',
    name: 'Design Canvas',
    description:
      'Interactive UI/visual design studio with pan/zoom canvas, draggable layers, property inspector, SVG export, and spatial comments.',
    icon: 'palette',
    capabilities: {
      db: {},
      assets: {},
      comments: { customAnchors: true },
      downloads: {},
    },
    offlineLibs: [
      '/a/_libs/tailwind.js',
      '/a/_libs/lucide.js',
      '/a/_libs/react.js',
      '/a/_libs/react-dom.js',
      '/a/_libs/fonts.css',
    ],
    designNotes:
      'Render interactive artboards on a pan/zoom dot grid with layer list, property inspector, db autosave, SVG export, data-comment-target / comments.customAnchors(), and offline React/Tailwind/Lucide when a component UI helps.',
    templateFile: 'templates/design.html',
  },
  {
    id: 'sheets',
    name: 'Spreadsheet',
    description:
      'Formula-capable interactive spreadsheet (=SUM, =AVG, =MIN, =MAX, =COUNT, arithmetic) with formula bar, db persistence, and CSV/JSON export.',
    icon: 'table',
    capabilities: {
      db: {},
      downloads: {},
    },
    offlineLibs: [
      '/a/_libs/grid.js',
      '/a/_libs/grid.css',
      '/a/_libs/papaparse.js',
      '/a/_libs/fonts.css',
    ],
    designNotes:
      'Provide formula evaluation (=SUM/AVG/MIN/MAX/COUNT and cell arithmetic), formula bar, dynamic row/column addition, db autosave, and CSV/JSON export via downloads.save() or /a/_libs/papaparse.js (Papa 5).',
    templateFile: 'templates/sheets.html',
  },
  {
    id: 'data',
    name: 'Data Dashboard',
    description:
      'Interactive analytics dashboard with KPI cards, full Chart.js 4.5 bar/line/doughnut visualizations, sortable Grid table, and CSV export.',
    icon: 'chart',
    capabilities: {
      db: {},
      downloads: {},
    },
    offlineLibs: [
      '/a/_libs/chart.js',
      '/a/_libs/grid.js',
      '/a/_libs/grid.css',
      '/a/_libs/d3.js',
      '/a/_libs/recharts.js',
      '/a/_libs/papaparse.js',
      '/a/_libs/lodash.js',
      '/a/_libs/fonts.css',
    ],
    designNotes:
      'Combine KPI summary tiles, full Chart.js 4.5 charts (/a/_libs/chart.js), D3 7 (/a/_libs/d3.js) for custom visual marks, Recharts 3 (/a/_libs/recharts.js after React/ReactDOM), Papa 5 CSV parsing (/a/_libs/papaparse.js), Lodash 4 utilities (/a/_libs/lodash.js), and sortable/filterable grids (/a/_libs/grid.js + /a/_libs/grid.css); load real data from db or artifact_data.',
    templateFile: 'templates/data.html',
  },
  {
    id: 'whiteboard',
    name: 'Whiteboard',
    description:
      'Collaborative freehand, shape, arrow, sticky-note, and Mermaid 11 diagram whiteboard with undo/redo, live presence rooms, and PNG export.',
    icon: 'sparkles',
    capabilities: {
      db: {},
      room: { topics: { stroke: 'interact' }, followView: true },
      user: { scopes: ['profile'] },
      comments: { customAnchors: true },
      downloads: {},
    },
    offlineLibs: ['/a/_libs/mermaid.js', '/a/_libs/fonts.css'],
    designNotes:
      "Use HTML5 Canvas with pen/rect/arrow/sticky tools, undo/redo, full Mermaid 11 diagram panel (/a/_libs/mermaid.js), claude.use('room') live broadcast, and claude.use('db') persistence.",
    templateFile: 'templates/whiteboard.html',
  },
  {
    id: '3d',
    name: '3D Scene',
    description:
      'Interactive shaded 3D studio (Cube, Octahedron, Torus) with orbit/zoom controls, directional lighting, wireframe toggle, and PNG export.',
    icon: 'cube',
    capabilities: {
      downloads: {},
    },
    offlineLibs: ['/a/_libs/three.js', '/a/_libs/fonts.css'],
    designNotes:
      'Use /a/_libs/three.js (Three.js r170) for shaded WebGL scenes with zero external CDN dependencies: pointer orbit/wheel zoom, mesh presets, wireframe toggle, and PNG snapshot export.',
    templateFile: 'templates/3d.html',
  },
]

const templateCache = new Map<string, string>()

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** 返回内置类型清单的深拷贝（8 个，顺序与上游一致）。 */
export function artifactTypes(): ArtifactType[] {
  return cloneJson(BUILT_IN_TYPES)
}

/** 按 id 查内置类型（大小写不敏感，去首尾空白）。 */
export function artifactTypeByID(id: string): ArtifactType | null {
  const key = String(id ?? '')
    .trim()
    .toLowerCase()
  const found = BUILT_IN_TYPES.find((t) => t.id === key)
  return found ? cloneJson(found) : null
}

/** 内置类型 id 顺序清单。 */
export function artifactTypeIDs(): string[] {
  return BUILT_IN_TYPES.map((t) => t.id)
}

/** 宽松的 HTML 转义，与 Go html.EscapeString 输出一致。 */
export function escapeArtifactHtml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&#34;')
}

/** 渲染某类型的起始 HTML：空标题/描述回落类型默认值，占位符做 HTML 转义替换。 */
export function renderTypeStarter(t: ArtifactType, title: string, desc: string): string {
  const finalTitle = title.trim() === '' ? t.name : title
  const finalDesc = desc.trim() === '' ? t.description : desc
  const key = t.templateFile
  let raw = templateCache.get(key)
  if (raw === undefined) {
    try {
      raw = readFileSync(join(TEMPLATE_DIR, t.templateFile.replace(/^templates\//, '')), 'utf8')
      templateCache.set(key, raw)
    } catch {
      raw = ''
    }
  }
  const safeTitle = escapeArtifactHtml(finalTitle)
  const safeDesc = escapeArtifactHtml(finalDesc)
  if (!raw) return `<!doctype html><title>${safeTitle}</title><p>${safeDesc}</p>`
  return raw.replaceAll('{{TITLE}}', safeTitle).replaceAll('{{DESC}}', safeDesc)
}

/** 某类型带推荐能力（深拷贝）；类型无能力时返回空对象。 */
export function typeCapabilities(t: ArtifactType): Record<string, unknown> {
  return cloneJson(t.capabilities ?? {})
}

export interface CreateFromTypeOptions {
  agent?: string
  env?: NodeJS.ProcessEnv
  /** 服务端可信当前用户 id；传入后新制品归属该用户。 */
  userId?: string
}

/** 从内置类型创建预置制品：默认标题/描述、推荐能力、icon 与起始 HTML。 */
export async function createFromType(
  typeID: string,
  title = '',
  desc = '',
  opts: CreateFromTypeOptions = {},
): Promise<Awaited<ReturnType<typeof publishArtifact>>> {
  const t = artifactTypeByID(typeID)
  if (!t) {
    throw new ArtifactError(
      'bad_request',
      `unknown artifact type ${JSON.stringify(typeID)} (available: ${artifactTypeIDs().join(', ')})`,
    )
  }
  const finalTitle = title.trim() === '' ? t.name : title
  const finalDesc = desc.trim() === '' ? t.description : desc
  const input: ArtifactPublishInput = {
    title: finalTitle,
    description: finalDesc,
    html: renderTypeStarter(t, finalTitle, finalDesc),
    capabilities: typeCapabilities(t),
    icon: t.icon,
  }
  return publishArtifact(
    input,
    {
      ...(opts.agent ? { agent: opts.agent } : {}),
      ...(opts.userId ? { userId: opts.userId } : {}),
    },
    opts.env,
  )
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => stableJson(v)).join(',')}]`
  if (value && typeof value === 'object') {
    const rec = value as Record<string, unknown>
    const keys = Object.keys(rec).sort()
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(rec[k])}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/**
 * 格式化一个类型（或 typeID 为空 / "all" 时的全部类型）为指南文本，
 * 对齐上游 FormatTypesGuide；未知类型抛 ArtifactError。
 */
export function formatTypesGuide(typeID = ''): string {
  const id = String(typeID ?? '')
    .trim()
    .toLowerCase()
  let list: ArtifactType[]
  if (id === '' || id === 'all') {
    list = BUILT_IN_TYPES
  } else {
    const t = artifactTypeByID(id)
    if (!t) {
      throw new ArtifactError(
        'bad_request',
        `unknown artifact type ${JSON.stringify(typeID)}; available types are ${artifactTypeIDs().join(', ')}`,
      )
    }
    list = [t]
  }
  let out =
    'Artifact Types Ecosystem (publish_artifact supports type: "<id>" to seed an interactive offline app; offline libs & HarmonyOS Sans SC fonts live under /a/_libs/):\n'
  for (const t of list) {
    out += `\n- ${t.id} (${t.name}): ${t.description}\n  icon: ${t.icon} | capabilities: ${stableJson(t.capabilities)}`
    if (t.offlineLibs && t.offlineLibs.length > 0) {
      out += `\n  offline libs: ${t.offlineLibs.join(', ')}`
    }
    out += `\n  conventions: ${t.designNotes}\n`
  }
  return out
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
