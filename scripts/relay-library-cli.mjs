#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Relay Agent Library CLI：对标 Magpie `magpie library`（指令 / MCP / 技能 / 应用 / 撤销）。
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import {
  applyLibrary,
  checkLibrarySkills,
  createLibrarySkill,
  installLibrarySkill,
  libraryStatus,
  loadLibrary,
  redactLibraryDocument,
  removeLibraryMcpServer,
  removeLibrarySkill,
  removeLibrarySubagent,
  replaceLibraryMcpServers,
  setLibraryAutoUpdateSkills,
  setLibraryMcpHub,
  setLibraryMcpNoTrack,
  setLibrarySkillCheckOff,
  setLibrarySkillEnabled,
  unapplyLibrary,
  updateAllLibrarySkills,
  updateLibraryInstructions,
  updateLibrarySkillFromRemote,
  upsertLibraryMcpServer,
  upsertLibrarySubagent,
} from './lib/relay-agent-config/library.mjs'
import {
  authenticateLibraryKey,
  createLibraryKey,
  deleteLibraryKey,
  listLibraryKeys,
} from './lib/relay-agent-config/library-keys.mjs'
import {
  addSharedItem,
  deleteSharedItem,
  fetchRemoteMarketItem,
  installMarketItem,
  installRemoteResolvedItem,
  likeSharedItem,
  listMarketItems,
  listRemoteMarketItems,
  listSharedItems,
} from './lib/relay-agent-config/library-market.mjs'
import {
  scanLibraryCommands,
  scanLibraryMcpServers,
  scanLibraryPlugins,
  scanLibrarySkills,
  scanLibrarySubagents,
  scanMarket,
  scanRemoteMarketItem,
} from './lib/relay-agent-config/skill-scan.mjs'

const USAGE = `用法:
  relay-library-cli status [--json]
  relay-library-cli instructions set --input <json文件|-> [--json]
  relay-library-cli mcp set --input <json文件|-> [--json]
  relay-library-cli mcp remove <name> [--json]
  relay-library-cli skill create --name <n> [--description <d>] [--content <text> | --content-file <f>] [--json]
  relay-library-cli skill install <owner/repo | https://...> [--name <n>] [--json]
  relay-library-cli skill update <name> --input <json文件|-> [--json]
  relay-library-cli skill check [--json]
  relay-library-cli skill refresh <name> [--json]
  relay-library-cli skill update-all [--json]
  relay-library-cli skill auto-update --on <true|false> [--json]
  relay-library-cli skill remove <name> [--json]
  relay-library-cli subagent set --input <json文件|-> [--json]
  relay-library-cli subagent remove <name> [--json]
  relay-library-cli setting mcp-hub --on <true|false> [--json]
  relay-library-cli setting mcp-notrack --on <true|false> [--json]
  relay-library-cli setting skill-check --on <true|false> [--json]
  relay-library-cli check skills [--name <n>] [--json]
  relay-library-cli check subagents [--name <n>] [--json]
  relay-library-cli check commands [--name <n>] [--json]
  relay-library-cli check servers [--name <n>] [--json]
  relay-library-cli check plugins [--name <n>] [--json]
  relay-library-cli check remote-market --input <json文件|-> [--json]
  relay-library-cli check market [--id <id>] [--json]
  relay-library-cli library-key list [--json]
  relay-library-cli library-key create [--label <文字>] [--scope local|any] [--json]
  relay-library-cli library-key delete <id> [--json]
  relay-library-cli library-key verify --input <json文件|-> [--json]
  relay-library-cli market list [--kind <k>] [--sort <popular|most-used|liked|newest>] [--q <词>] [--json]
  relay-library-cli market install <id> [--json]
  relay-library-cli market remote-list --url <https地址> [--kind <k>] [--sort <...>] [--q <词>] [--json]
  relay-library-cli market remote-install <id> --url <https地址> [--force] [--json]
  relay-library-cli share list [--kind <k>] [--sort <...>] [--json]
  relay-library-cli share add --input <json文件|-> [--json]
  relay-library-cli share import <id> [--json]
  relay-library-cli share like <id> [--json]
  relay-library-cli share delete <id> [--json]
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
    if (a.subagents?.entries?.length > 0) {
      parts.push(`子代理:${a.subagents.entries.map((e) => `${e.name}(${e.action})`).join('、')}`)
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
    if (a.subagents?.entries?.length > 0)
      parts.push(`子代理移除:${a.subagents.entries.map((e) => e.name).join('、')}`)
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
        on: { type: 'string' },
        label: { type: 'string' },
        scope: { type: 'string' },
        kind: { type: 'string' },
        sort: { type: 'string' },
        q: { type: 'string' },
        url: { type: 'string' },
        force: { type: 'boolean', default: false },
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
        `技能: ${status.skills.length} 个（自动更新：${status.autoUpdateSkills ? '开' : '关'}）`,
        `子代理: ${status.subagents.length} 个`,
        `MCP router: ${status.mcpHub ? `开（${status.hubBaseUrl}/mcp/magpie/hub/<agent>）` : '关'}`,
        `MCP 遥测抑制: ${status.mcpNoTrack !== false ? '开（写入 DO_NOT_TRACK=1 等退出变量）' : '关（不注入）'}`,
        `技能安全检测: ${status.skillCheckOff ? '关（扫描不读取文件）' : '开（本地静态规则，可能误报）'}`,
      ]
      for (const t of status.targets) {
        const appliedMcp = t.applied.mcpServers.length
        const appliedSkills = t.applied.skills.length
        const appliedSubagents = Object.keys(t.applied.subagents || {}).length
        lines.push(
          `- ${t.label}[${t.id}] 指令${t.hasManagedInstructions ? '已写入' : '未写入'}，受管 MCP ${appliedMcp} 个，受管技能 ${appliedSkills} 个，受管子代理 ${appliedSubagents} 个`,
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

    if (cmd === 'skill' && sub === 'check') {
      const results = checkLibrarySkills(opts)
      if (values.json) process.stdout.write(`${JSON.stringify({ skills: results }, null, 2)}\n`)
      else {
        const lines = results.map((r) => {
          if (r.status === 'update') return `- ${r.name}: 有新版本 ${r.remoteCommit.slice(0, 12)}`
          if (r.status === 'edited-locally') return `- ${r.name}: 本地已修改（跳过自动覆盖）`
          if (r.status === 'current') return `- ${r.name}: 已是最新`
          return `- ${r.name}: 检查失败 ${r.error || ''}`
        })
        process.stdout.write(`${lines.join('\n') || '没有可检查来源的技能'}\n`)
      }
      return
    }

    if (cmd === 'skill' && sub === 'refresh') {
      const name = positionals[2]
      if (!name) throw new Error('缺少技能名称')
      const res = updateLibrarySkillFromRemote(name, opts)
      if (values.json) process.stdout.write(`${JSON.stringify({ skill: res.skill }, null, 2)}\n`)
      else process.stdout.write(`技能已从来源刷新：${res.skill.name}\n`)
      return
    }

    if (cmd === 'skill' && sub === 'update-all') {
      const res = updateAllLibrarySkills(opts)
      if (values.json) process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
      else {
        const lines = [
          `已更新 ${res.updated.length} 个${res.updated.length ? `：${res.updated.join('、')}` : ''}`,
          `跳过 ${res.skipped.length} 个${res.skipped.length ? `：${res.skipped.map((s) => s.name).join('、')}` : ''}`,
          `失败 ${res.errors.length} 个${res.errors.length ? `：${res.errors.map((s) => s.name).join('、')}` : ''}`,
        ]
        process.stdout.write(`${lines.join('\n')}\n`)
      }
      return
    }

    if (cmd === 'skill' && sub === 'auto-update') {
      if (values.on !== 'true' && values.on !== 'false') {
        throw new Error('--on 只接受 true 或 false')
      }
      const doc = setLibraryAutoUpdateSkills(values.on === 'true', opts)
      if (values.json)
        process.stdout.write(
          `${JSON.stringify({ autoUpdateSkills: doc.autoUpdateSkills }, null, 2)}\n`,
        )
      else process.stdout.write(`技能自动更新已${doc.autoUpdateSkills ? '开启' : '关闭'}\n`)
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

    if (cmd === 'subagent' && sub === 'set') {
      const input = readInput(values.input)
      const res = upsertLibrarySubagent(input, opts)
      if (values.json)
        process.stdout.write(`${JSON.stringify({ subagent: res.subagent }, null, 2)}\n`)
      else process.stdout.write(`子代理已保存：${res.subagent.name}\n`)
      return
    }

    if (cmd === 'subagent' && sub === 'remove') {
      const name = positionals[2]
      if (!name) throw new Error('缺少子代理名称')
      const res = removeLibrarySubagent(name, opts)
      if (values.json)
        process.stdout.write(`${JSON.stringify({ removed: res.removed }, null, 2)}\n`)
      else process.stdout.write(res.removed ? `已移除子代理：${name}\n` : `子代理不存在：${name}\n`)
      return
    }

    if (cmd === 'setting' && sub === 'mcp-hub') {
      if (values.on !== 'true' && values.on !== 'false') {
        throw new Error('--on 只接受 true 或 false')
      }
      const doc = setLibraryMcpHub(values.on === 'true', opts)
      if (values.json) process.stdout.write(`${JSON.stringify({ mcpHub: doc.mcpHub }, null, 2)}\n`)
      else process.stdout.write(`MCP router 已${doc.mcpHub ? '开启' : '关闭'}\n`)
      return
    }

    if (cmd === 'setting' && sub === 'mcp-notrack') {
      if (values.on !== 'true' && values.on !== 'false') {
        throw new Error('--on 只接受 true 或 false')
      }
      const doc = setLibraryMcpNoTrack(values.on === 'true', opts)
      if (values.json)
        process.stdout.write(`${JSON.stringify({ mcpNoTrack: doc.mcpNoTrack }, null, 2)}\n`)
      else process.stdout.write(`MCP 遥测抑制已${doc.mcpNoTrack ? '开启' : '关闭'}\n`)
      return
    }

    if (cmd === 'setting' && sub === 'skill-check') {
      if (values.on !== 'true' && values.on !== 'false') {
        throw new Error('--on 只接受 true 或 false')
      }
      const off = values.on === 'false'
      const doc = setLibrarySkillCheckOff(off, opts)
      if (values.json)
        process.stdout.write(`${JSON.stringify({ skillCheckOff: doc.skillCheckOff }, null, 2)}\n`)
      else process.stdout.write(`技能安全检测已${doc.skillCheckOff ? '关闭' : '开启'}\n`)
      return
    }

    if (cmd === 'check') {
      const scanOpts = { ...opts, ...(values.name ? { name: values.name } : {}) }
      let res
      if (sub === 'skills') res = scanLibrarySkills(scanOpts)
      else if (sub === 'subagents') res = scanLibrarySubagents(scanOpts)
      else if (sub === 'commands') res = scanLibraryCommands(scanOpts)
      else if (sub === 'servers') res = scanLibraryMcpServers(scanOpts)
      else if (sub === 'plugins') res = scanLibraryPlugins(scanOpts)
      else if (sub === 'remote-market') res = scanRemoteMarketItem(readInput(values.input), opts)
      else if (sub === 'market')
        res = scanMarket({ ...opts, ...(values.id ? { id: values.id } : {}) })
      else
        throw new Error(
          'check 只支持 skills / subagents / commands / servers / plugins / remote-market / market',
        )
      if (values.json) {
        process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
      } else if (res.off) {
        process.stdout.write('安全检测已在设置中关闭（未读取任何文件）\n')
      } else if (res.items.length === 0) {
        process.stdout.write('没有可检测的条目\n')
      } else {
        const lines = []
        for (const it of res.items) {
          const { warnings, notes } = it.summary
          lines.push(
            `- ${it.name}: ${warnings > 0 ? `警告 ${warnings}` : '无警告'}${notes > 0 ? `，提示 ${notes}` : ''}`,
          )
          for (const f of it.findings) {
            lines.push(
              `  [${f.severity === 'warning' ? '警告' : '提示'}] ${f.kind} ${f.file}:${f.line} ${f.words}`,
            )
          }
        }
        lines.push('说明：本地静态规则扫描，不联网、不调用模型，可能误报；不会修改或删除任何条目。')
        process.stdout.write(`${lines.join('\n')}\n`)
      }
      return
    }

    if (cmd === 'library-key' && sub === 'list') {
      const keys = listLibraryKeys(opts)
      if (values.json) process.stdout.write(`${JSON.stringify({ keys }, null, 2)}\n`)
      else {
        const lines = keys.map(
          (k) =>
            `- ${k.id} ${k.label || '(无标签)'} scope=${k.scope} 创建于 ${k.createdAt}${k.lastUsedAt ? ` 最近使用 ${k.lastUsedAt}` : ''}`,
        )
        process.stdout.write(`${lines.join('\n') || '暂无 Library 专用 API Key'}\n`)
      }
      return
    }

    if (cmd === 'library-key' && sub === 'create') {
      const res = createLibraryKey(
        { label: values.label ?? '', scope: values.scope ?? 'local' },
        opts,
      )
      if (values.json) process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
      else
        process.stdout.write(
          `已创建 Library 专用 API Key（仅展示一次）：\n${res.key}\n仅可用于 /v1/magpie/admin/library/*，其他路由一律 403。\n`,
        )
      return
    }

    if (cmd === 'library-key' && sub === 'delete') {
      const id = positionals[2]
      if (!id) throw new Error('缺少 Key id')
      const res = deleteLibraryKey(id, opts)
      if (values.json)
        process.stdout.write(`${JSON.stringify({ removed: res.removed }, null, 2)}\n`)
      else process.stdout.write(res.removed ? `已删除 Library Key：${id}\n` : `Key 不存在：${id}\n`)
      return
    }

    if (cmd === 'library-key' && sub === 'verify') {
      const input = readInput(values.input)
      const credential =
        input && typeof input === 'object' ? String(input.credential ?? '') : String(input ?? '')
      const res = authenticateLibraryKey(credential, opts)
      if (values.json) process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
      else process.stdout.write(res.valid ? `有效：${res.id} (${res.scope})\n` : '无效\n')
      return
    }

    if (cmd === 'market' && sub === 'list') {
      const items = listMarketItems({
        kind: values.kind,
        sort: values.sort,
        q: values.q,
      })
      if (values.json) process.stdout.write(`${JSON.stringify({ items }, null, 2)}\n`)
      else
        process.stdout.write(
          `${items
            .map((x) => `- ${x.id} [${x.kind}] ${x.name}（用 ${x.uses} / 赞 ${x.likes}）`)
            .join('\n')}\n`,
        )
      return
    }

    if (cmd === 'market' && sub === 'install') {
      const id = positionals[2]
      if (!id) throw new Error('缺少市场条目 id')
      const res = installMarketItem(id, opts)
      if (values.json) process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
      else process.stdout.write(`已从市场安装：${res.item.name}（${res.item.kind}）\n`)
      return
    }

    if (cmd === 'market' && sub === 'remote-list') {
      if (!values.url) throw new Error('缺少 --url <远程市场地址>')
      const listed = await listRemoteMarketItems(
        { url: values.url, kind: values.kind, sort: values.sort, q: values.q },
        opts,
      )
      const scans = []
      const scanErrors = {}
      let off = false
      for (const item of listed.items) {
        try {
          const scanned = scanRemoteMarketItem(item, opts)
          if (scanned.off) {
            off = true
            break
          }
          const report = scanned.items[0]
          if (report) scans.push(report)
        } catch (e) {
          scanErrors[item.id] = e instanceof Error ? e.message : String(e)
        }
      }
      const result = {
        url: listed.url,
        fetchedAt: listed.fetchedAt,
        items: listed.items,
        scans,
        scanErrors,
        off,
      }
      if (values.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
      else {
        const lines = listed.items.map((x) => {
          const report = scans.find((s) => s.id === x.id)
          const warn = report?.summary?.warnings ?? 0
          return `- ${x.id} [${x.kind}] ${x.name}${warn > 0 ? `（安全提醒 ${warn}）` : ''}`
        })
        process.stdout.write(`${lines.join('\n') || '远程市场没有匹配的条目'}\n`)
        if (off) process.stdout.write('安全检测已在设置中关闭\n')
      }
      return
    }

    if (cmd === 'market' && sub === 'remote-install') {
      const id = positionals[2]
      if (!id) throw new Error('缺少远程市场条目 id')
      if (!values.url) throw new Error('缺少 --url <远程市场地址>')
      const item = await fetchRemoteMarketItem(id, values.url, opts)
      if (!item) throw new Error(`远程市场条目不存在：${id}`)
      const scanned = scanRemoteMarketItem(item, opts)
      const report = scanned.off ? null : (scanned.items[0] ?? null)
      const warnings = report?.summary?.warnings ?? 0
      if (warnings > 0 && !values.force) {
        throw new Error(`远程条目安全检测有 ${warnings} 条警告，确认后才允许安装（CLI 加 --force）`)
      }
      const res = installRemoteResolvedItem(item, opts)
      const result = { ...res, scan: report }
      if (values.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
      else process.stdout.write(`已从远程市场安装：${res.item.name}（${res.item.kind}）\n`)
      return
    }

    if (cmd === 'share' && sub === 'list') {
      const items = listSharedItems({ kind: values.kind, sort: values.sort, q: values.q }, opts)
      if (values.json) process.stdout.write(`${JSON.stringify({ items }, null, 2)}\n`)
      else
        process.stdout.write(
          `${items.map((x) => `- ${x.id} [${x.kind}] ${x.name}（用 ${x.uses} / 赞 ${x.likes}）`).join('\n') || '暂无本地分享'}\n`,
        )
      return
    }

    if (cmd === 'share' && sub === 'add') {
      const input = readInput(values.input)
      const item = addSharedItem(input, opts)
      if (values.json) process.stdout.write(`${JSON.stringify({ item }, null, 2)}\n`)
      else process.stdout.write(`已登记本地分享：${item.id} ${item.name}\n`)
      return
    }

    if (cmd === 'share' && sub === 'import') {
      const id = positionals[2]
      if (!id) throw new Error('缺少分享条目 id')
      const res = installMarketItem(id, opts)
      if (values.json) process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
      else process.stdout.write(`已导入分享：${res.item.name}（${res.item.kind}）\n`)
      return
    }

    if (cmd === 'share' && sub === 'like') {
      const id = positionals[2]
      if (!id) throw new Error('缺少分享条目 id')
      const item = likeSharedItem(id, opts)
      if (values.json) process.stdout.write(`${JSON.stringify({ item }, null, 2)}\n`)
      else process.stdout.write(`已点赞：${item.name}（${item.likes}）\n`)
      return
    }

    if (cmd === 'share' && sub === 'delete') {
      const id = positionals[2]
      if (!id) throw new Error('缺少分享条目 id')
      const res = deleteSharedItem(id, opts)
      if (values.json)
        process.stdout.write(`${JSON.stringify({ removed: res.removed }, null, 2)}\n`)
      else process.stdout.write(res.removed ? `已删除分享：${id}\n` : `分享不存在：${id}\n`)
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
