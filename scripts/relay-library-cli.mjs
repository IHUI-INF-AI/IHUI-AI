#!/usr/bin/env node
// Relay Agent Library CLI：对标 Magpie `magpie library`（指令 / MCP / 技能 / 应用 / 撤销）。
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import {
  applyLibrary,
  createLibrarySkill,
  installLibrarySkill,
  libraryStatus,
  loadLibrary,
  redactLibraryDocument,
  removeLibraryMcpServer,
  removeLibrarySkill,
  replaceLibraryMcpServers,
  setLibrarySkillEnabled,
  unapplyLibrary,
  updateLibraryInstructions,
  upsertLibraryMcpServer,
} from './lib/relay-agent-config/library.mjs'

const USAGE = `用法:
  relay-library-cli status [--json]
  relay-library-cli instructions set --input <json文件|-> [--json]
  relay-library-cli mcp set --input <json文件|-> [--json]
  relay-library-cli mcp remove <name> [--json]
  relay-library-cli skill create --name <n> [--description <d>] [--content <text> | --content-file <f>] [--json]
  relay-library-cli skill install <owner/repo | https://...> [--name <n>] [--json]
  relay-library-cli skill update <name> --input <json文件|-> [--json]
  relay-library-cli skill remove <name> [--json]
  relay-library-cli apply [agent...] [--dry-run] [--json]
  relay-library-cli unapply [agent...] [--dry-run] [--json]

支持的 Agent: claude-code / codex / gemini-cli / opencode / qwen-code
说明: apply/unapply 不写 agent 参数时作用于全部支持的 Agent；MCP 与技能冲突时不覆盖用户已有配置。`

function readInput(input) {
  const src = String(input ?? '').trim()
  if (!src) throw new Error('缺少 --input <json文件|->')
  const text = src === '-' ? readFileSync(0, 'utf8') : readFileSync(src, 'utf8')
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('--input 不是合法 JSON')
  }
}

function printApply(result) {
  if (result.agents.length === 0) {
    process.stdout.write('没有匹配的 Agent\n')
    return
  }
  const lines = []
  lines.push(`Library ${result.dryRun ? '预演（未写盘）' : '应用完成'}：变更 ${result.changed} 处`)
  for (const a of result.agents) {
    const parts = [`指令:${a.instructions.action}`]
    if (a.mcp.entries.length > 0) {
      parts.push(`MCP:${a.mcp.entries.map((e) => `${e.name}(${e.action})`).join('、')}`)
    }
    if (a.skills.entries.length > 0) {
      parts.push(`技能:${a.skills.entries.map((e) => `${e.name}(${e.action})`).join('、')}`)
    }
    lines.push(`- ${a.label}[${a.agent}] ${parts.join('；')}`)
    for (const n of a.notes) lines.push(`  注: ${n}`)
  }
  process.stdout.write(`${lines.join('\n')}\n`)
}

function printUnapply(result) {
  const lines = [
    `Library ${result.dryRun ? '预演（未写盘）' : '撤销完成'}：变更 ${result.changed} 处`,
  ]
  for (const a of result.agents) {
    const parts = [`指令:${a.instructions.action}`]
    if (a.mcp.entries.length > 0)
      parts.push(`MCP 移除:${a.mcp.entries.map((e) => e.name).join('、')}`)
    if (a.skills.entries.length > 0)
      parts.push(`技能移除:${a.skills.entries.map((e) => e.name).join('、')}`)
    lines.push(`- ${a.label}[${a.agent}] ${parts.join('；')}`)
  }
  process.stdout.write(`${lines.join('\n')}\n`)
}

export async function runLibraryCli(argv = process.argv.slice(2)) {
  let parsed
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        json: { type: 'boolean', default: false },
        input: { type: 'string' },
        home: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        content: { type: 'string' },
        'content-file': { type: 'string' },
        'dry-run': { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    })
    parsed = parsed
  } catch (e) {
    process.stderr.write(`错误: ${e instanceof Error ? e.message : String(e)}\n`)
    process.exitCode = 2
    return
  }
  const { values, positionals } = parsed
  if (values.help || positionals.length === 0) {
    process.stdout.write(`${USAGE}\n`)
    return
  }
  const opts = values.home ? { home: values.home } : {}
  const cmd = positionals[0]
  const sub = positionals[1]
  try {
    if (cmd === 'status') {
      const status = libraryStatus(opts)
      if (values.json) {
        process.stdout.write(`${JSON.stringify(status, null, 2)}\n`)
        return
      }
      const lines = [
        `Library 目录: ${status.libraryDir}`,
        `共享指令: ${status.instructions.shared.trim() ? `${status.instructions.shared.length} 字符` : '未设置'}`,
        `指令集: ${status.instructions.sets.length} 个`,
        `MCP 服务器: ${status.mcpServers.length} 个`,
        `技能: ${status.skills.length} 个`,
      ]
      for (const t of status.targets) {
        const appliedMcp = t.applied.mcpServers.length
        const appliedSkills = t.applied.skills.length
        lines.push(
          `- ${t.label}[${t.id}] 指令${t.hasManagedInstructions ? '已写入' : '未写入'}，受管 MCP ${appliedMcp} 个，受管技能 ${appliedSkills} 个`,
        )
      }
      process.stdout.write(`${lines.join('\n')}\n`)
      return
    }

    if (cmd === 'instructions' && sub === 'set') {
      const input = readInput(values.input)
      const patch =
        input && typeof input === 'object' && !Array.isArray(input) && 'instructions' in input
          ? input.instructions
          : input
      const doc = updateLibraryInstructions(patch, opts)
      if (values.json) {
        process.stdout.write(`${JSON.stringify({ instructions: doc.instructions }, null, 2)}\n`)
      } else {
        process.stdout.write(
          `指令已保存：共享 ${doc.instructions.shared.length} 字符，指令集 ${doc.instructions.sets.length} 个\n`,
        )
      }
      return
    }

    if (cmd === 'mcp' && sub === 'set') {
      const input = readInput(values.input)
      let doc
      if (Array.isArray(input)) doc = replaceLibraryMcpServers(input, opts)
      else if (input && Array.isArray(input.servers))
        doc = replaceLibraryMcpServers(input.servers, opts)
      else if (input && Array.isArray(input.mcpServers))
        doc = replaceLibraryMcpServers(input.mcpServers, opts)
      else doc = upsertLibraryMcpServer(input, opts)
      if (values.json) {
        process.stdout.write(
          `${JSON.stringify({ mcpServers: redactLibraryDocument(doc).mcpServers }, null, 2)}\n`,
        )
      } else {
        process.stdout.write(`已保存：当前共 ${doc.mcpServers.length} 个 MCP 服务器\n`)
      }
      return
    }

    if (cmd === 'mcp' && sub === 'remove') {
      const name = positionals[2]
      if (!name) throw new Error('缺少 MCP 服务器名称')
      const res = removeLibraryMcpServer(name, opts)
      if (values.json)
        process.stdout.write(`${JSON.stringify({ removed: res.removed }, null, 2)}\n`)
      else
        process.stdout.write(
          res.removed ? `已移除 MCP 服务器：${name}\n` : `MCP 服务器不存在：${name}\n`,
        )
      return
    }

    if (cmd === 'skill' && sub === 'create') {
      const name = values.name
      if (!name) throw new Error('缺少 --name')
      let content = values.content
      if (values['content-file'] !== undefined) {
        content = readFileSync(values['content-file'], 'utf8')
      }
      const res = createLibrarySkill(
        { name, description: values.description ?? '', content: content ?? '' },
        opts,
      )
      if (values.json) process.stdout.write(`${JSON.stringify({ skill: res.skill }, null, 2)}\n`)
      else process.stdout.write(`技能已创建：${res.skill.name}\n`)
      return
    }

    if (cmd === 'skill' && sub === 'install') {
      const source = positionals[2]
      if (!source) throw new Error('缺少技能来源（owner/repo 或 https 地址）')
      const res = installLibrarySkill(source, { name: values.name }, opts)
      if (values.json) process.stdout.write(`${JSON.stringify({ skill: res.skill }, null, 2)}\n`)
      else process.stdout.write(`技能已安装到 Library：${res.skill.name}\n`)
      return
    }

    if (cmd === 'skill' && sub === 'update') {
      const name = positionals[2]
      if (!name) throw new Error('缺少技能名称')
      const patch = readInput(values.input)
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
        throw new Error('--input 必须是 JSON 对象')
      }
      const doc = setLibrarySkillEnabled(name, patch, opts)
      const skill = doc.skills.find((s) => s.name === name)
      if (values.json) process.stdout.write(`${JSON.stringify({ skill }, null, 2)}\n`)
      else process.stdout.write(`技能已更新：${name}\n`)
      return
    }

    if (cmd === 'skill' && sub === 'remove') {
      const name = positionals[2]
      if (!name) throw new Error('缺少技能名称')
      const res = removeLibrarySkill(name, opts)
      if (values.json)
        process.stdout.write(`${JSON.stringify({ removed: res.removed }, null, 2)}\n`)
      else process.stdout.write(res.removed ? `已移除技能：${name}\n` : `技能不存在：${name}\n`)
      return
    }

    if (cmd === 'apply') {
      const agents = positionals.slice(1)
      const res = applyLibrary({ agents, dryRun: values['dry-run'] === true }, opts)
      if (values.json) process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
      else printApply(res)
      return
    }

    if (cmd === 'unapply') {
      const agents = positionals.slice(1)
      const res = unapplyLibrary({ agents, dryRun: values['dry-run'] === true }, opts)
      if (values.json) process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
      else printUnapply(res)
      return
    }

    // 只读查看当前 Library 文档
    if (cmd === 'show') {
      const doc = redactLibraryDocument(loadLibrary(opts))
      process.stdout.write(`${JSON.stringify(doc, null, 2)}\n`)
      return
    }

    throw new Error(`未知命令：${[cmd, sub].filter(Boolean).join(' ')}（--help 查看用法）`)
  } catch (e) {
    process.stderr.write(`错误: ${e instanceof Error ? e.message : String(e)}\n`)
    process.exitCode = 1
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await runLibraryCli()
}
