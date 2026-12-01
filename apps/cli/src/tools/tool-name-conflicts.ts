// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具名冲突检测（第四十二轮）。
 *
 * 已有的一半在 `tools/index.ts` 的 `registerTool`：**完全同名 + 不同归属**时拒收后来者，
 * 并且写进 `registrationConflicts`。那一半没问题——不做静默覆盖是对的。
 *
 * 缺的是另一半：**归一化后同名**。`read_file` / `readFile` / `read-file` 在表里是三个
 * 不同的键，都会注册成功；但模型发 `readFile` 时 `resolveToolName` 归一化后命中多枚，
 * 按它的纪律（歧义不猜）返回 `undefined` —— **所有非精确写法永久失败**，而注册期一声不响。
 * 用户看到的是"工具不存在"，排查的人要翻到名字解析层才知道是自己注册了三遍。
 *
 * 所以这一层在注册期就把"会歧义"这件事说出来，并给出确定性的解法。
 */

import { normalizeToolName } from './tool-name-resolve.js'

export interface ToolNameConflict {
  /** 归一化键（同键即同冲突组） */
  key: string
  /** 'exact' = 完全同名；'normalized' = 只差格式 */
  kind: 'exact' | 'normalized'
  /** 冲突成员的原名（按注册顺序） */
  names: string[]
  /** exact = error（运行时直接不可用）；normalized = warn（运行时必然歧义） */
  severity: 'error' | 'warn'
  /** 人话：为什么会坏、怎么改 */
  detail: string
  /** 确定性别名建议：保留先注册者原名，后来者按来源补后缀 */
  suggestions: Array<{ name: string; renameTo: string }>
}

/** 一条可参与冲突检测的最小形状（不依赖完整 Tool，便于注册期与测试复用） */
export interface NamedToolLike {
  name: string
  /** 归属（MCP 服务器名 / 'builtin' / 'plugin:xxx'）；只在 exact 冲突里参与判定 */
  owner?: string
}

function ownerOf(tool: NamedToolLike): string {
  return tool.owner ?? 'builtin'
}

/**
 * 检测冲突。
 *
 * `exact`：完全同名。同归属（同一台 MCP 服务器重连刷新）**不算冲突** —— 那是覆盖，是
 * 正确行为。不同归属才算。
 *
 * `normalized`：归一化后同名（大小写、连字符、点号、空格全归零）。这一档连**同归属**
 * 也算：同一台服务器同时提供 `foo` 和 `foo_tool` 一样会让模型歧义。
 */
export function detectToolNameConflicts(tools: readonly NamedToolLike[]): ToolNameConflict[] {
  const conflicts: ToolNameConflict[] = []

  // ---- exact ----
  const byExact = new Map<string, NamedToolLike[]>()
  for (const tool of tools) {
    const bucket = byExact.get(tool.name) ?? []
    bucket.push(tool)
    byExact.set(tool.name, bucket)
  }
  for (const [name, bucket] of byExact) {
    const sources = new Set(bucket.map(ownerOf))
    if (sources.size <= 1) continue
    conflicts.push({
      key: name,
      kind: 'exact',
      names: [name],
      severity: 'error',
      detail: `同一个名字由 ${Array.from(sources).join(' / ')} 分别注册，先到者保留、后来者被拒收`,
      suggestions: Array.from(sources).map((source) => ({
        name,
        renameTo: source === 'builtin' ? name : `${source.replace(/[^a-zA-Z0-9]/g, '_')}__${name}`,
      })),
    })
  }

  // ---- normalized ----
  const byKey = new Map<string, NamedToolLike[]>()
  for (const tool of tools) {
    const key = normalizeToolName(tool.name)
    if (!key) continue
    const bucket = byKey.get(key) ?? []
    bucket.push(tool)
    byKey.set(key, bucket)
  }
  for (const [key, bucket] of byKey) {
    if (bucket.length <= 1) continue
    const names = Array.from(new Set(bucket.map((t) => t.name)))
    if (names.length <= 1) continue // 同名已在 exact 档处理
    conflicts.push({
      key,
      kind: 'normalized',
      names,
      severity: 'warn',
      detail:
        `这 ${names.length} 个名字归一化后都是 "${key}"：两个精确名各自还能用，` +
        '但模型写任何非精确变体（如 "read-file"、"ReadFile"）时 resolveToolName 会判歧义返回 undefined，' +
        '调用直接失败；而注册期此前没有一句告警',
      suggestions: names.map((name, index) => ({
        name,
        renameTo:
          index === 0
            ? name
            : `${names[0]}__${bucket[index] ? ownerOf(bucket[index]!).replace(/[^a-zA-Z0-9]/g, '_') : 'alt'}`,
      })),
    })
  }

  return conflicts.sort((a, b) => (a.severity === b.severity ? a.key.localeCompare(b.key) : a.severity === 'error' ? -1 : 1))
}

/** 汇总成一行一句的文本（注册期打日志 / 体检报告用） */
export function formatToolNameConflictReport(conflicts: readonly ToolNameConflict[]): string {
  if (conflicts.length === 0) return ''
  const lines = conflicts.map((conflict) => {
    const tag = conflict.severity === 'error' ? '错误' : '警告'
    const renames = conflict.suggestions
      .filter((s) => s.renameTo !== s.name)
      .map((s) => `${s.name} → ${s.renameTo}`)
      .join('；')
    return `[${tag}] ${conflict.kind === 'exact' ? '同名' : '归一化同名'}:${conflict.names.join(' / ')} — ${conflict.detail}` +
      (renames ? `（建议改名:${renames}）` : '')
  })
  return lines.join('\n')
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
