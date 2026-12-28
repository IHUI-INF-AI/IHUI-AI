// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Markdown 子智能体定义（`.ihui/agents/*.md`）—— 解析与发现层（WP1 阶段 1A）。
 *
 * 设计借鉴自 Pi 的「Agent 就是一个 Markdown 文件」：把子代理角色的提示词、模型、
 * 工具白名单、最大轮数写进一个普通 Markdown 文件，改角色不用改 TS、不用发版。
 * 只学格式与思路，不复用对方源码；围栏解析复用本仓 skills/frontmatter.ts 这一份
 * 单一真相源（连版权水印横幅的跳过逻辑也一并复用，不另写第二套）。
 *
 * 文件结构（YAML frontmatter 的受限子集，手写解析、不引入 yaml 依赖）：
 *
 *   ---
 *   name: security-reviewer
 *   description: 安全审查专家（什么时候该派它）
 *   model: auto
 *   tools: [read_file, grep, glob]
 *   blocked-tools: [write_file, run_command]
 *   max-iterations: 8
 *   ---
 *   你是一名安全审查专家……
 *
 * 字段规则：
 *   - name            必填，`[a-z][a-z0-9_-]{1,39}`；
 *   - description     必填，派单时给主智能体看的「何时用」说明；
 *   - 正文             必填，去掉 frontmatter 后的正文即 systemPrompt；
 *   - model           可选，非空字符串；
 *   - tools / blocked-tools  可选，行内数组 `[a, b]`；
 *   - max-iterations  可选，1-100 的整数；
 *   - 未知顶层键        只记 warning，不拦（向前兼容）。
 *
 * 本文件**只做**解析与目录发现，不读 persona 表、不碰工具注册（接线见 WP1 1B/1C）。
 */

import * as fs from 'node:fs'
import * as path from 'node:path'
import { parseSkillsFrontmatter } from '../skills/frontmatter.js'

/** 子智能体定义文件名（相对工作区 / 用户主目录）。 */
export const MARKDOWN_AGENTS_SUBDIR = path.join('.ihui', 'agents')

/** 角色名合法形态：小写字母开头，仅 a-z 0-9 _ -，总长 2-40。 */
const AGENT_NAME_RE = /^[a-z][a-z0-9_-]{1,39}$/

/** max-iterations 上限（与子代理迭代预算同量级，防失控）。 */
export const MARKDOWN_AGENT_MAX_ITERATIONS_LIMIT = 100

const KNOWN_TOP_LEVEL_KEYS: ReadonlySet<string> = new Set([
  'name',
  'description',
  'model',
  'tools',
  'blocked-tools',
  'max-iterations',
])

export interface MarkdownAgentDefinition {
  readonly name: string
  readonly description: string
  /** 正文（去 frontmatter、trim 后）即子智能体的系统提示词。 */
  readonly systemPrompt: string
  readonly model?: string
  readonly allowedTools?: readonly string[]
  readonly blockedTools?: readonly string[]
  readonly maxIterations?: number
  /** 来源文件路径（诊断与追溯用）。 */
  readonly sourcePath: string
}

export type MarkdownAgentParseResult =
  | {
      readonly ok: true
      readonly agent: MarkdownAgentDefinition
      readonly warnings: readonly string[]
    }
  | {
      readonly ok: false
      readonly errors: readonly string[]
      readonly warnings: readonly string[]
    }

export interface MarkdownAgentDiagnostic {
  readonly path: string
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
}

export interface DiscoverMarkdownAgentsResult {
  readonly agents: readonly MarkdownAgentDefinition[]
  readonly diagnostics: readonly MarkdownAgentDiagnostic[]
}

/** 取一个顶格 `key: value` 行的 value 原文（不去引号；不存在返回 undefined）。 */
function findFieldLine(front: string, key: string): string | undefined {
  const re = new RegExp(`^${key}\\s*:(.*)$`)
  for (const line of front.split(/\r?\n/)) {
    const m = re.exec(line)
    if (m) return (m[1] ?? '').trim()
  }
  return undefined
}

/** 去掉成对引号（单引号或双引号）。 */
function unquote(raw: string): string {
  if (raw.length >= 2) {
    const first = raw[0]
    const last = raw[raw.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
      return raw.slice(1, -1)
    }
  }
  return raw
}

/** frontmatter 里出现过的顶格键（按出现顺序，可能有重复）。 */
function topLevelKeys(front: string): string[] {
  const keys: string[] = []
  for (const line of front.split(/\r?\n/)) {
    const m = /^([A-Za-z0-9_-]+)\s*:/.exec(line)
    if (m && m[1]) keys.push(m[1])
  }
  return keys
}

/** 解析行内数组 `[a, b]`；字段缺省返回 `{}`。 */
function parseInlineArray(
  front: string,
  key: string,
): { value?: string[]; error?: string } {
  const raw = findFieldLine(front, key)
  if (raw === undefined) return {}
  if (raw === '') return { value: [] }
  if (!raw.startsWith('[') || !raw.endsWith(']')) {
    return { error: `${key} 必须写成行内数组，如 [a, b]` }
  }
  const inner = raw.slice(1, -1).trim()
  if (inner === '') return { value: [] }
  const items = inner
    .split(',')
    .map((item) => unquote(item.trim()))
    .filter((item) => item.length > 0)
  return { value: items }
}

/**
 * 把一份 Markdown 文本解析成子智能体定义。
 * 所有字段级问题一次性收齐（不 fail-fast），调用方能把整份文件的毛病一次报全。
 */
export function parseMarkdownAgent(
  source: string,
  sourcePath = '<memory>',
): MarkdownAgentParseResult {
  const errors: string[] = []
  const warnings: string[] = []

  const fenced = parseSkillsFrontmatter(source)
  if (!fenced.ok) {
    errors.push(
      fenced.reason === 'missing_frontmatter'
        ? '缺少 frontmatter：文件必须以单独一行的 --- 围栏开头'
        : 'frontmatter 围栏未闭合：缺少结束的 --- 行',
    )
    return { ok: false, errors, warnings }
  }

  const { front, body } = fenced

  for (const key of topLevelKeys(front)) {
    if (!KNOWN_TOP_LEVEL_KEYS.has(key)) warnings.push(`未知字段 ${key}（已忽略）`)
  }

  const name = unquote(findFieldLine(front, 'name') ?? '')
  if (name === '') {
    errors.push('缺少必填字段 name')
  } else if (!AGENT_NAME_RE.test(name)) {
    errors.push(`name 非法：${name}（须小写字母开头，仅含 a-z 0-9 _ -，长度 2-40）`)
  }

  const description = unquote(findFieldLine(front, 'description') ?? '')
  if (description === '') errors.push('缺少必填字段 description')

  const systemPrompt = body.trim()
  if (systemPrompt === '') {
    errors.push('正文为空：frontmatter 之后必须写系统提示词')
  }

  const modelRaw = findFieldLine(front, 'model')
  const model = modelRaw ? unquote(modelRaw) : undefined

  const toolsResult = parseInlineArray(front, 'tools')
  if (toolsResult.error) errors.push(toolsResult.error)
  const blockedResult = parseInlineArray(front, 'blocked-tools')
  if (blockedResult.error) errors.push(blockedResult.error)

  const maxIterationsRaw = findFieldLine(front, 'max-iterations')
  let maxIterations: number | undefined
  if (maxIterationsRaw !== undefined) {
    const parsedNumber = Number(maxIterationsRaw)
    if (
      !Number.isInteger(parsedNumber)
      || parsedNumber < 1
      || parsedNumber > MARKDOWN_AGENT_MAX_ITERATIONS_LIMIT
    ) {
      errors.push(
        `max-iterations 非法：${maxIterationsRaw}（须 1-${MARKDOWN_AGENT_MAX_ITERATIONS_LIMIT} 的整数）`,
      )
    } else {
      maxIterations = parsedNumber
    }
  }

  if (errors.length > 0) return { ok: false, errors, warnings }

  const agent: MarkdownAgentDefinition = {
    name,
    description,
    systemPrompt,
    sourcePath,
    ...(model ? { model } : {}),
    ...(toolsResult.value ? { allowedTools: toolsResult.value } : {}),
    ...(blockedResult.value ? { blockedTools: blockedResult.value } : {}),
    ...(maxIterations !== undefined ? { maxIterations } : {}),
  }
  return { ok: true, agent, warnings }
}

/**
 * 按优先级从低到高的根目录列表扫描 `<root>/.ihui/agents/*.md`。
 * 同名角色后扫描的根覆盖先扫描的（约定：调用方传 [用户主目录, 工作区]，工作区胜出）。
 * 目录不存在静默跳过（常态）；读取失败 / 解析失败落 diagnostics，不静默丢文件。
 * 坏文件不影响同目录其他好文件加载。
 */
export function discoverMarkdownAgents(
  roots: readonly string[],
): DiscoverMarkdownAgentsResult {
  const byName = new Map<string, MarkdownAgentDefinition>()
  const diagnostics: MarkdownAgentDiagnostic[] = []

  for (const root of roots) {
    const dir = path.join(root, MARKDOWN_AGENTS_SUBDIR)
    let entries: string[]
    try {
      entries = fs
        .readdirSync(dir)
        .filter((entry) => entry.endsWith('.md'))
        .sort()
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code !== 'ENOENT' && code !== 'ENOTDIR') {
        diagnostics.push({
          path: dir,
          errors: [`目录读取失败：${err instanceof Error ? err.message : String(err)}`],
          warnings: [],
        })
      }
      continue
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry)
      let content: string
      try {
        content = fs.readFileSync(fullPath, 'utf-8')
      } catch (err) {
        diagnostics.push({
          path: fullPath,
          errors: [`文件读取失败：${err instanceof Error ? err.message : String(err)}`],
          warnings: [],
        })
        continue
      }
      const parsed = parseMarkdownAgent(content, fullPath)
      if (!parsed.ok) {
        diagnostics.push({ path: fullPath, errors: parsed.errors, warnings: parsed.warnings })
        continue
      }
      if (parsed.warnings.length > 0) {
        diagnostics.push({ path: fullPath, errors: [], warnings: parsed.warnings })
      }
      byName.set(parsed.agent.name, parsed.agent)
    }
  }

  const agents = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
  return { agents, diagnostics }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
