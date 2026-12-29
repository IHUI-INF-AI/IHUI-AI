#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import readline from 'node:readline'
import {
  AGENT_IDS,
  AGENT_LABELS,
  isAgentId,
  listAppliedAgents,
  maskSecret,
  readAllAgentStates,
  unapplyAgentConfig,
} from './lib/relay-agent-config/agents.mjs'
import {
  deleteProfile,
  getProfile,
  importProfileFromLocalAgents,
  listProfiles,
  upsertProfile,
  useProfile,
} from './lib/relay-agent-config/profiles.mjs'
import { diagnoseLocalConfig, formatDoctorLines } from './lib/relay-agent-config/doctor.mjs'

const MENU = [
  '1) 查看状态',
  '2) 列出 Profile',
  '3) 切换 Profile',
  '4) 保存 Profile',
  '5) 删除 Profile',
  '6) 导入本机配置',
  '7) 诊断配置',
  '11) 撤销 Agent 的网关接入',
  '0) 退出',
].join('\n')

function askFactory() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })
  const queued = []
  let waiter = null
  let closed = false
  rl.on('line', (line) => {
    if (waiter) {
      const done = waiter
      waiter = null
      done(line)
    } else {
      queued.push(line)
    }
  })
  rl.on('close', () => {
    closed = true
    if (waiter) {
      const done = waiter
      waiter = null
      done(null)
    }
  })
  return {
    async ask(prompt) {
      process.stdout.write(prompt)
      if (queued.length > 0) return queued.shift()
      if (closed) return null
      return new Promise((resolve) => {
        waiter = resolve
      })
    },
    close() {
      rl.close()
    },
  }
}

function statusLines(home) {
  const states = readAllAgentStates({ home })
  return AGENT_IDS.map((id) => {
    const state = states.find((s) => s.agent === id)
    const label = AGENT_LABELS[id] ?? id
    if (!state || (!state.baseUrl && !state.model)) return `  ${label}: 未接入`
    const base = state.baseUrl ? ` 网关=${state.baseUrl}` : ''
    const model = state.model ? ` 模型=${state.model}` : ''
    return `  ${label}:${base}${model}`
  }).join('\n')
}

function profileLines(home) {
  const list = listProfiles({ home })
  if (list.length === 0) return '还没有 profile。'
  return list
    .map((p) => {
      const models = p.models && typeof p.models === 'object' ? JSON.stringify(p.models) : '{}'
      return `${p.active ? '*' : ' '} ${p.name}  网关=${p.gatewayBaseUrl ?? '-'}  Key=${p.apiKeyMasked ?? '-'}  快模式=${p.fast ? '开' : '关'}  模型=${models}`
    })
    .join('\n')
}

/** 交互式终端菜单；管道输入也可驱动（测试与脚本自动化都走同一条路径）。 */
export async function runTui({ home } = {}) {
  const prompt = askFactory()
  const ask = (text) => prompt.ask(text)
  process.stdout.write('\nIHUI 网关 · Agent 接入终端\n')
  try {
    while (true) {
      process.stdout.write(`\n${MENU}\n`)
      const choice = (await ask('请选择> '))?.trim()
      if (!choice || choice === '0' || choice === 'q' || choice === 'exit') break
      try {
        if (choice === '1') {
          process.stdout.write(`${statusLines(home)}\n`)
        } else if (choice === '2') {
          process.stdout.write(`${profileLines(home)}\n`)
        } else if (choice === '3') {
          const list = listProfiles({ home })
          if (list.length === 0) {
            process.stdout.write('还没有 profile，请先保存或导入。\n')
            continue
          }
          const name = (await ask(`Profile 名称 (${list.map((p) => p.name).join(', ')}): `))?.trim()
          if (!name) continue
          const res = useProfile(name, { home })
          const changed = (res.results ?? []).filter((r) => r.changed).length
          process.stdout.write(`已切换 profile「${name}」，更新 ${changed} 个 Agent 配置\n`)
        } else if (choice === '4') {
          const name = (await ask('Profile 名称: '))?.trim()
          if (!name) continue
          const base = (await ask('网关地址 (如 https://aizhs.top): '))?.trim()
          const key = (await ask('API Key: '))?.trim()
          const model = (await ask('默认模型 (opencode，留空跳过): '))?.trim()
          const patch = {}
          if (base) patch.gatewayBaseUrl = base
          if (key) patch.apiKey = key
          if (model) patch.models = { opencode: model }
          upsertProfile(name, patch, { home })
          const saved = getProfile(name, { home })
          const masked = saved?.apiKeyMasked ?? (key ? maskSecret(key) : '-')
          process.stdout.write(`profile「${name}」已保存（Key=${masked}）\n`)
        } else if (choice === '5') {
          const name = (await ask('要删除的 Profile 名称: '))?.trim()
          if (!name) continue
          const res = deleteProfile(name, { home })
          process.stdout.write(res.deleted ? `已删除 profile「${name}」\n` : `profile 不存在: ${name}\n`)
        } else if (choice === '6') {
          const name = (await ask('导入为 Profile 名称: '))?.trim()
          if (!name) continue
          const from = (await ask('来源 Agent（留空=全部已配置）: '))?.trim()
          if (from && !isAgentId(from)) {
            process.stdout.write(`未知的 Agent: ${from}\n`)
            continue
          }
          const res = importProfileFromLocalAgents(name, { fromAgent: from || undefined, home })
          process.stdout.write(`已导入 profile「${name}」（来源: ${(res.sources ?? []).join(', ') || '无'}）\n`)
        } else if (choice === '7') {
          const findings = diagnoseLocalConfig({ home })
          const lines = formatDoctorLines(findings)
          process.stdout.write(`${Array.isArray(lines) ? lines.join('\n') : String(lines)}\n`)
        } else if (choice === '11') {
          process.stdout.write('撤销 Agent 的网关接入\n')
          const applied = listAppliedAgents({ home })
          if (applied.length > 0) {
            process.stdout.write(`已接入: ${applied.map((a) => a.agent).join(', ')}\n`)
          }
          const agent = (await ask('Agent（如 claude-code）: '))?.trim()
          if (!agent) continue
          if (!isAgentId(agent)) {
            process.stdout.write(`未知的 Agent: ${agent}\n`)
            continue
          }
          const res = unapplyAgentConfig(agent, { home })
          process.stdout.write(res.changed ? `已撤销 ${AGENT_LABELS[agent] ?? agent} 的网关接入\n` : `${AGENT_LABELS[agent] ?? agent} 没有可撤销的接入记录\n`)
        } else {
          process.stdout.write('无此选项，请重新输入。\n')
        }
      } catch (e) {
        process.stdout.write(`操作失败: ${e instanceof Error ? e.message : String(e)}\n`)
      }
    }
  } finally {
    prompt.close()
  }
}

if (process.argv[1] && import.meta.url === new URL(`file:///${process.argv[1].replace(/\\/g, '/')}`).href) {
  runTui({ home: process.env.IHUI_AGENT_CONFIG_HOME || process.env.HOME || process.env.USERPROFILE }).catch((e) => {
    process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`)
    process.exitCode = 1
  })
}
