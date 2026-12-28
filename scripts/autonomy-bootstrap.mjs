#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 自治环一键落地(2026-12-14 立)。
 *
 * 解决的问题:自治环要在**任意一台**装了本仓的电脑上自己跑起来,不能每次靠人记三条命令。
 * 本脚本把「配通道 → 验腿 → 装调度 → 自检」四步收成一条命令,失败即停并点名原因。
 *
 * 用法:
 *   node scripts/autonomy-bootstrap.mjs --api-url http://127.0.0.1:8802 \
 *        --provider-key "ihui_xxx.sk_yyy" [--scope machine|user] [--install]
 *
 * 参数:
 *   --api-url       本机/可访问的 IHUI API 根(默认 http://127.0.0.1:8802;多机部署填公网根)
 *   --provider-base OpenAI 兼容根(默认 <api-url>/v1)
 *   --provider-key  自治专用密钥(仅放行免费模型);缺省读环境变量或 ~/.ihui/provider-key.txt
 *   --scope         写环境变量的作用域(Windows: machine 需管理员 / user;默认 user)
 *   --install       真装计划任务(需同时设 IHUI_ALLOW_SCHEDULED_TASKS=1;否则只打印命令)
 *   --model         发起腿模型(默认 nemotron-3.5-lightning:free)
 *
 * 退出码:0 已就绪;2 前置缺失/探活失败(不装半套)。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { resolvePowerShell } from './lib/pwsh-bin.mjs'

const argv = process.argv.slice(2)
const opt = {}
for (let i = 0; i < argv.length; i++) {
  const a = argv[i]
  if (!a.startsWith('--')) continue
  const key = a.slice(2)
  if (key === 'install') opt.install = true
  else if (argv[i + 1] && !argv[i + 1].startsWith('--')) opt[key] = argv[++i]
}
const say = (m) => console.log(m)
const die = (m) => {
  console.error(`❌ ${m}`)
  process.exit(2)
}

const repoRoot = resolve(opt['repo-root'] ?? process.cwd())
if (!existsSync(join(repoRoot, 'scripts', 'auto-evolve.mjs')))
  die(`这里不像 IHUI-AI 仓根(缺 scripts/auto-evolve.mjs):${repoRoot}`)

const nodeMajor = Number(process.versions.node.split('.')[0])
if (!Number.isFinite(nodeMajor) || nodeMajor < 22)
  die(`Node 需 >= 22,现为 ${process.version}`)

const apiUrl = String(opt['api-url'] ?? process.env.IHUI_API_URL ?? 'http://127.0.0.1:8802').replace(/\/+$/, '')
const providerBase = String(opt['provider-base'] ?? `${apiUrl}/v1`).replace(/\/+$/, '')
const model = String(opt.model ?? 'nemotron-3.5-lightning:free')
const keyFile = join(homedir(), '.ihui', 'provider-key.txt')
const providerKey = String(
  opt['provider-key'] ?? process.env.IHUI_PROVIDER_API_KEY ?? (existsSync(keyFile) ? readFileSync(keyFile, 'utf8').trim() : ''),
).trim()
if (!providerKey || !providerKey.startsWith('ihui_'))
  die('缺自治专用密钥(--provider-key / IHUI_PROVIDER_API_KEY / ~/.ihui/provider-key.txt)')
if (!providerKey.includes('.sk_'))
  die('密钥形态不对:需要组合凭据 ihui_xxx.sk_yyy(只有前半段会 401)')

say(`→ 仓根:${repoRoot}`)
say(`→ 通道:${providerBase}(模型 ${model})`)

// 1) 落密钥文件(仅本机,0600)
mkdirSync(join(homedir(), '.ihui'), { recursive: true })
writeFileSync(keyFile, `${providerKey}\n`, { mode: 0o600 })
say('✅ 密钥已写入 ~/.ihui/provider-key.txt')

// 2) 写环境变量。SYSTEM 跑的计划任务吃 Machine 档;同账号手动跑 User 档即可。
const scope = String(opt.scope ?? 'user') === 'machine' ? 'Machine' : 'User'
const pairs = {
  IHUI_PROVIDER: 'openai-compatible',
  IHUI_PROVIDER_BASE_URL: providerBase,
  IHUI_PROVIDER_API_KEY: providerKey,
  IHUI_API_URL: apiUrl,
}
if (process.platform === 'win32') {
  const ps = [
    '$ErrorActionPreference="Stop"',
    ...Object.entries(pairs).map(
      ([k, v]) => `[Environment]::SetEnvironmentVariable('${k}','${String(v).replace(/'/g, "''")}','${scope}')`,
    ),
  ].join('; ')
  try {
    execFileSync(resolvePowerShell(), ['-NoProfile', '-Command', ps], { stdio: 'pipe', windowsHide: true })
    say(`✅ 已写 ${scope} 级环境变量(共 ${Object.keys(pairs).length} 项)`)
    // SYSTEM 计划任务的环境块在服务启动时固化 ⇒ 再落一份固定机器路径的兜底(cli-fast 会读)。
    const machineFile = join(process.env.ProgramData ?? 'C:\\ProgramData', 'IHUI', 'autonomy.env')
    mkdirSync(dirname(machineFile), { recursive: true })
    writeFileSync(machineFile, Object.entries(pairs).map(([k, v]) => `${k}=${v}`).join('\n') + '\n', {
      mode: 0o600,
    })
    try {
      execFileSync('icacls', [machineFile, '/inheritance:r', '/grant:r', 'SYSTEM:F', 'Administrators:F'], {
        stdio: 'ignore',
      })
    } catch {
      /* ACL 收紧失败不阻断就绪(文件本身已在管理员目录) */
    }
    say(`✅ 已写机器兜底配置 ${machineFile}(SYSTEM/管理员可读)`)
  } catch (e) {
    die(`写环境变量失败(scope=${scope},machine 档需管理员):${String(e?.message ?? e).slice(0, 160)}`)
  }
} else {
  const envFile = join(homedir(), '.ihui', 'autonomy.env')
  writeFileSync(envFile, Object.entries(pairs).map(([k, v]) => `export ${k}='${v}'`).join('\n') + '\n', {
    mode: 0o600,
  })
  say(`✅ 已写 ${envFile}(cron 前 source 它即可)`)
}

// 3) 探活:一条最小对话请求,只认 HTTP 200。零费用模型,失败即停,不装半套。
const probe = await (async () => {
  try {
    const r = await fetch(`${providerBase}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${providerKey}` },
      body: JSON.stringify({ model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 64, stream: false }),
      signal: AbortSignal.timeout(90_000),
    })
    const text = await r.text()
    if (r.status !== 200) return { ok: false, why: `HTTP ${r.status}: ${text.slice(0, 200)}` }
    return { ok: true, body: text }
  } catch (e) {
    return { ok: false, why: String(e?.message ?? e).slice(0, 200) }
  }
})()
if (!probe.ok) die(`通道探活失败(不装调度,避免空转):${probe.why}`)
say('✅ 通道探活 200')

// 4) 调度:策略禁止静默装计划任务,必须显式 IHUI_ALLOW_SCHEDULED_TASKS=1。
const installCmd = `node ${join(repoRoot, 'scripts', 'auto-evolve.mjs')} --install-task --apply`
if (!opt.install) {
  say('ℹ 未传 --install,只做就绪检查。要装每小时调度请执行(需管理员 + 显式放行):')
  say(`   $env:IHUI_ALLOW_SCHEDULED_TASKS=1; ${installCmd}`)
} else if (process.env.IHUI_ALLOW_SCHEDULED_TASKS !== '1') {
  die('拒绝静默装计划任务:请先设 IHUI_ALLOW_SCHEDULED_TASKS=1(2026-11-22 定案)')
} else {
  try {
    const out = execFileSync(process.execPath, [join(repoRoot, 'scripts', 'auto-evolve.mjs'), '--install-task', '--apply'], {
      cwd: repoRoot,
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
    })
    say(out.trim())
  } catch (e) {
    die(`装计划任务失败:${String(e?.message ?? e).slice(0, 200)}`)
  }
}

// 5) 发起腿自检(真起一次会话,零费用)
try {
  const out = execFileSync(process.execPath, [join(repoRoot, 'scripts', 'auto-evolve.mjs'), '--probe'], {
    cwd: repoRoot,
    encoding: 'utf8',
    timeout: 10 * 60_000,
    windowsHide: true,
    env: { ...process.env, ...pairs },
  })
  say(out.trim().split('\n').slice(-3).join('\n'))
} catch (e) {
  die(`发起腿自检未过:${String(e?.message ?? e).slice(0, 200)}`)
}

say('✅ 自治环已就绪:调度的每小时班次会自己取票、写码、过门、落账;腿坏时会在 24h 内自愈换腿。')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
