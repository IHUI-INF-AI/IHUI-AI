// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  discoverMarkdownAgents,
  parseMarkdownAgent,
} from '../src/personas/markdown-agents.js'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-markdown-agents-'))
  tempDirs.push(dir)
  return dir
}

function writeAgent(root: string, fileName: string, content: string): void {
  const dir = path.join(root, '.ihui', 'agents')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, fileName), content, 'utf-8')
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

const VALID_AGENT = `---
name: security-reviewer
description: 安全审查专家（改动涉及鉴权/密钥/输入校验时派它）
model: auto
tools: [read_file, grep, glob]
blocked-tools: [write_file, run_command]
max-iterations: 8
---
你是一名安全审查专家，只读不改。
输出结构化审查报告。
`

describe('parseMarkdownAgent', () => {
  it('完整字段解析成功，正文即 systemPrompt（trim）', () => {
    const result = parseMarkdownAgent(VALID_AGENT, '/tmp/security-reviewer.md')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.agent).toEqual({
      name: 'security-reviewer',
      description: '安全审查专家（改动涉及鉴权/密钥/输入校验时派它）',
      systemPrompt: '你是一名安全审查专家，只读不改。\n输出结构化审查报告。',
      model: 'auto',
      allowedTools: ['read_file', 'grep', 'glob'],
      blockedTools: ['write_file', 'run_command'],
      maxIterations: 8,
      sourcePath: '/tmp/security-reviewer.md',
    })
    expect(result.warnings).toEqual([])
  })

  it('可选字段可省略（只有 name/description/正文）', () => {
    const result = parseMarkdownAgent('---\nname: docs-writer\ndescription: 文档撰写\n---\n写清楚的文档。')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.agent.model).toBeUndefined()
    expect(result.agent.allowedTools).toBeUndefined()
    expect(result.agent.blockedTools).toBeUndefined()
    expect(result.agent.maxIterations).toBeUndefined()
  })

  it('缺 frontmatter 围栏 → 失败并点名', () => {
    const result = parseMarkdownAgent('# 不是带 frontmatter 的 agent 文件')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.join('\n')).toContain('frontmatter')
  })

  it('围栏未闭合 → 失败并点名', () => {
    const result = parseMarkdownAgent('---\nname: x-agent\ndescription: x\n')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.join('\n')).toContain('未闭合')
  })

  it('缺 name / 非法 name / 缺 description / 空正文 → 一次性收齐全部错误', () => {
    const result = parseMarkdownAgent('---\nname: 9Bad Name\ntools: read_file\n---\n   ')
    expect(result.ok).toBe(false)
    if (result.ok) return
    const text = result.errors.join('\n')
    expect(text).toContain('name 非法')
    expect(text).toContain('description')
    expect(text).toContain('正文为空')
  })

  it('缺 name 时给出「缺少必填字段 name」', () => {
    const result = parseMarkdownAgent('---\ndescription: x\n---\n正文')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors).toContain('缺少必填字段 name')
  })

  it('tools 不是行内数组 → 失败并点名', () => {
    const result = parseMarkdownAgent('---\nname: a-agent\ndescription: x\ntools: read_file\n---\n正文')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.join('\n')).toContain('tools 必须写成行内数组')
  })

  it('空数组 tools: [] 合法（显式不过滤）', () => {
    const result = parseMarkdownAgent('---\nname: a-agent\ndescription: x\ntools: []\n---\n正文')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.agent.allowedTools).toEqual([])
  })

  it('max-iterations 越界 / 非整数 → 失败并点名；上界 100 合法', () => {
    const bad = parseMarkdownAgent('---\nname: a-agent\ndescription: x\nmax-iterations: 0\n---\n正文')
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.errors.join('\n')).toContain('max-iterations 非法')

    const badFloat = parseMarkdownAgent('---\nname: a-agent\ndescription: x\nmax-iterations: 2.5\n---\n正文')
    expect(badFloat.ok).toBe(false)

    const max = parseMarkdownAgent('---\nname: a-agent\ndescription: x\nmax-iterations: 100\n---\n正文')
    expect(max.ok).toBe(true)
    if (max.ok) expect(max.agent.maxIterations).toBe(100)
  })

  it('未知顶层键只记 warning，不拦', () => {
    const result = parseMarkdownAgent('---\nname: a-agent\ndescription: x\nthinking: high\n---\n正文')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.warnings).toEqual(['未知字段 thinking（已忽略）'])
  })

  it('带版权水印横幅的文件照常解析（复用 skills frontmatter 的横幅跳过）', () => {
    const withBanner = `<!--\n  © 2026 IHUI AI · 版权所有者\n  [IHUI-AI-PROVENANCE]:xxx\n-->\n\n${VALID_AGENT}`
    const result = parseMarkdownAgent(withBanner)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.agent.name).toBe('security-reviewer')
  })
})

describe('discoverMarkdownAgents', () => {
  it('目录不存在 → 空结果且无诊断（常态不报错）', () => {
    const root = makeTempDir()
    expect(discoverMarkdownAgents([root])).toEqual({ agents: [], diagnostics: [] })
  })

  it('多文件加载：坏文件进 diagnostics、不拖累好文件；结果按 name 排序', () => {
    const root = makeTempDir()
    writeAgent(root, 'b.md', VALID_AGENT)
    writeAgent(root, 'a.md', '---\nname: alpha-agent\ndescription: 甲\n---\n甲的提示词')
    writeAgent(root, 'broken.md', '---\nname: Bad Name\ndescription: 坏文件\n---\n')

    const result = discoverMarkdownAgents([root])
    expect(result.agents.map((a) => a.name)).toEqual(['alpha-agent', 'security-reviewer'])
    expect(result.diagnostics).toHaveLength(1)
    expect(result.diagnostics[0]!.path.endsWith('broken.md')).toBe(true)
    expect(result.diagnostics[0]!.errors.join('\n')).toContain('name 非法')
  })

  it('非 .md 文件被忽略', () => {
    const root = makeTempDir()
    writeAgent(root, 'notes.txt', VALID_AGENT)
    expect(discoverMarkdownAgents([root]).agents).toEqual([])
  })

  it('后扫描的根覆盖同名角色（调用方按 [用户目录, 工作区] 传入 → 工作区胜）', () => {
    const userRoot = makeTempDir()
    const workspaceRoot = makeTempDir()
    writeAgent(userRoot, 'reviewer.md', '---\nname: my-reviewer\ndescription: 用户级\n---\n用户级提示词')
    writeAgent(workspaceRoot, 'reviewer.md', '---\nname: my-reviewer\ndescription: 工作区级\n---\n工作区提示词')

    const result = discoverMarkdownAgents([userRoot, workspaceRoot])
    expect(result.agents).toHaveLength(1)
    expect(result.agents[0]!.description).toBe('工作区级')
    expect(result.agents[0]!.systemPrompt).toBe('工作区提示词')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
