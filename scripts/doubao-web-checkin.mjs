#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 豆包网页签到写腿（无客户端）
 *
 * 2026-12-07 实证：豆包 campaign 写接口必须由页面自己的请求层发起（msToken/a_bogus
 * 由页面 JS 现算）。桌面客户端 `f6O` 模块只在客户端 bundle 里；网页端在
 * `/pc/agent-explore` 会加载 `incentiveTaskUgCampaignApiService`，它暴露
 * `GetCampaignV3Detail` / `DailyCheckIn`，且请求层自带签名。本脚本用服务端
 * 无头 Chromium 打开该页面，注入号池 cookie，直接调用页面内 API 模块。
 *
 * 不依赖豆包客户端，不读取/复制用户 Chrome 配置；每次运行使用临时
 * user-data-dir，退出即删。
 *
 * 输出：单行 JSON，字段 {ok,status,action,code,message,checked,reward,
 * continuous_days,detail_code}
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const arg = (name, fallback = '') => {
  const i = args.indexOf(name)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}

const cookieFile = arg('--cookie-file')
const scene = arg('--scene', 'pc_incentive_task_mvp_v3')
const waitMs = Number(arg('--wait-ms', '22000'))
const timeoutMs = Number(arg('--timeout-ms', '150000'))
const proxy = arg('--proxy')
const chromeArg = arg('--chrome')
const outputFile = arg('--output-file')
const cookieOut = arg('--cookie-out')
const url = arg('--url', 'https://www.doubao.com/pc/agent-explore')
const debugApi = args.includes('--debug-api')
const extraJson = arg('--checkin-extra')
let checkinExtra = {}
if (extraJson) {
  try { checkinExtra = JSON.parse(extraJson) } catch { checkinExtra = {} }
}

// stdout 在 SYSTEM 服务/并发窗口下偶发被截断；结果同时落输出文件，Python 侧
// 以文件为准，stdout 只做即时日志。
const emit = (obj) => {
  const line = JSON.stringify(obj)
  if (outputFile) {
    try { writeFileSync(outputFile, line, 'utf8') } catch {}
  }
  try { console.log(line) } catch {}
}

if (!cookieFile || !existsSync(cookieFile)) {
  emit({ ok: false, status: 'fail', action: 'checkin', code: null, message: '缺少 --cookie-file' })
  process.exit(0)
}
const cookie = readFileSync(cookieFile, 'utf8').trim()
if (!cookie) {
  emit({ ok: false, status: 'fail', action: 'checkin', code: null, message: 'cookie 为空' })
  process.exit(0)
}

function findChrome() {
  if (chromeArg && existsSync(chromeArg)) return chromeArg
  const env = process.env.DOUBAO_WEB_CHROME || process.env.CHROME_PATH
  if (env && existsSync(env)) return env
  const local = process.env.LOCALAPPDATA || ''
  const candidates = []
  // Playwright 缓存（本机已有，避免要求用户安装 Chrome）
  if (local) {
    const pw = join(local, 'ms-playwright')
    try {
      const { readdirSync } = require('node:fs')
      for (const d of readdirSync(pw)) {
        if (d.startsWith('chromium-')) candidates.push(join(pw, d, 'chrome-win64', 'chrome.exe'))
        if (d.startsWith('chromium_headless_shell-')) candidates.push(join(pw, d, 'chrome-win64', 'headless_shell.exe'))
      }
    } catch {}
  }
  candidates.push(
    join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(process.env.PROGRAMFILES || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(process.env['PROGRAMFILES(X86)'] || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(process.env.PROGRAMFILES || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(process.env['PROGRAMFILES(X86)'] || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  )
  return candidates.find((p) => p && existsSync(p)) || ''
}

const chrome = findChrome()
if (!chrome) {
  emit({ ok: false, status: 'fail', action: 'checkin', code: null, message: '未找到 Chromium/Chrome 可执行文件' })
  process.exit(0)
}

let port = 0
const profile = mkdtempSync(join(tmpdir(), 'ihui-doubao-web-'))
const portFile = join(profile, 'DevToolsActivePort')
const sleep = (ms) => new Promise((res) => setTimeout(res, ms))
const chromeArgs = [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-features=Translate,MediaRouter',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  'about:blank',
]
if (proxy) {
  chromeArgs.splice(1, 0, `--proxy-server=${proxy}`, '--proxy-bypass-list=127.0.0.1;localhost;<local>')
}
const proc = spawn(chrome, chromeArgs, { stdio: 'ignore' })
let ws = null
const cleanup = () => {
  try { ws?.close() } catch {}
  try { proc.kill() } catch {}
  try { rmSync(profile, { recursive: true, force: true }) } catch {}
}
process.on('exit', cleanup)
process.on('SIGINT', () => { cleanup(); process.exit(0) })
process.on('SIGTERM', () => { cleanup(); process.exit(0) })

let exitCode = 0
try {
  const deadline = Date.now() + timeoutMs
  // --remote-debugging-port=0：由 Chromium 选空闲端口并写 DevToolsActivePort，
  // 避免并发窗口下固定随机端口撞车导致“rc=0 无输出”。
  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      try {
        const first = readFileSync(portFile, 'utf8').split('\n')[0].trim()
        const parsed = Number(first)
        if (parsed > 0) { port = parsed; break }
      } catch {}
    }
    await sleep(200)
  }
  if (!port) throw new Error('Chromium DevToolsActivePort 未生成')
  let list = null
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`)
      if (res.ok) { list = await res.json(); break }
    } catch {}
    await sleep(350)
  }
  if (!list) throw new Error('Chromium 调试端口未就绪')
  const page = list.find((t) => t.type === 'page')
  if (!page) throw new Error('Chromium 无 page target')

  ws = new WebSocket(page.webSocketDebuggerUrl)
  let seq = 0
  const pending = new Map()
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} 超时`)) }, 20000)
    pending.set(id, (msg) => { clearTimeout(timer); resolve(msg) })
    ws.send(JSON.stringify({ id, method, params }))
  })
  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data)
      if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id) }
    } catch {}
  }
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject })

  // 客户端 UA 与号池一致；页面 API 层自行签名。
  await send('Network.setUserAgentOverride', {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) SamanthaDoubao/2.33.5 Chrome/147.0.7727.149 Safari/537.36',
    platform: 'Win32',
  })
  for (const part of cookie.split('; ')) {
    const i = part.indexOf('=')
    if (i <= 0) continue
    await send('Network.setCookie', {
      name: part.slice(0, i),
      value: part.slice(i + 1),
      domain: '.doubao.com',
      path: '/',
      secure: true,
    })
  }
  await send('Page.navigate', { url })
  await sleep(Math.min(waitMs, 18000))

  const expression = `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const deadline = Date.now() + ${Math.max(5000, Math.min(waitMs, 45000))};
    let req = null;
    const findReq = () => {
      if (req) return req;
      const key = Object.keys(window).find((k) => /rspackChunk|webpackChunk/i.test(k));
      if (!key) return null;
      try {
        window[key].push([[('ihui_web_checkin_' + Date.now())], {}, (r) => { req = r }]);
      } catch (e) {}
      return req;
    };
    let api = null;
    let modId = null;
    while (Date.now() < deadline) {
      const r = findReq();
      if (r && r.m) {
        for (const mid of Object.keys(r.m)) {
          try {
            const mod = r(mid);
            if (mod && mod.incentiveTaskUgCampaignApiService) {
              api = mod.incentiveTaskUgCampaignApiService; modId = mid; break;
            }
            if (mod && mod.ugCampaignApiService && mod.ugCampaignApiService.DailyCheckIn) {
              api = mod.ugCampaignApiService; modId = mid; break;
            }
          } catch (e) {}
        }
      }
      if (api) break;
      await sleep(1200);
    }
    if (!api) {
      return JSON.stringify({ code: 'no_api', message: '页面未加载签到 API 模块（可能未登录/页面改版）', href: location.href });
    }
    if (${debugApi ? 'true' : 'false'}) {
      return JSON.stringify({
        code: 'api_debug',
        apiKeys: Object.keys(api),
        apiOwnKeys: Object.getOwnPropertyNames(api),
        apiProtoKeys: Object.getOwnPropertyNames(Object.getPrototypeOf(api) || {}),
        dailyCheckInSource: String(api.DailyCheckIn || '').slice(0, 4000),
        detailSource: String(api.GetCampaignV3Detail || '').slice(0, 4000),
        modId,
      });
    }
    let detail = null;
    try {
      detail = await api.GetCampaignV3Detail({ campaign_group_code: '${scene}' });
    } catch (e) {
      return JSON.stringify({ code: 'detail_throw', message: String(e).slice(0, 240), modId });
    }
    const tasks = (detail && detail.data && detail.data.tasks) || [];
    const task = tasks.find((t) => t && (t.task_kind === 'daily_signin' || t.task_kind === 'daily_checkin'));
    const daily = task && (task.daily_checkin || task.daily_signin) || {};
    const alreadyChecked = daily.checked_in_today === true || daily.checked_in === true;
    const detailSummary = detail && {
      code: detail.code,
      msg: detail.msg || detail.message || '',
      taskKinds: tasks.map((t) => t && t.task_kind).filter(Boolean),
      dailyTask: task || null,
      daily: {
        checked_in_today: daily.checked_in_today ?? null,
        checked_in: daily.checked_in ?? null,
        reward_amount: daily.reward_amount ?? null,
        continuous_days: daily.continuous_days ?? null,
      },
    };
    if (detail && detail.code === 0 && alreadyChecked) {
      return JSON.stringify({
        code: 0, message: '今日已签到', checked: true, detailCode: 0,
        reward: daily.reward_amount ?? null, continuous_days: daily.continuous_days ?? null, modId,
        detail: detailSummary,
      });
    }
    if (detail && detail.code !== 0) {
      return JSON.stringify({
        code: detail.code, message: detail.msg || detail.message || '详情查询失败',
        checked: false, detailCode: detail.code, modId, detail: detailSummary,
      });
    }
    let res = null;
    try {
      res = await api.DailyCheckIn({ scene: '${scene}', ...${JSON.stringify(checkinExtra)} });
    } catch (e) {
      return JSON.stringify({ code: 'checkin_throw', message: String(e).slice(0, 240), checked: false, detailCode: 0, modId, detail: detailSummary });
    }
    const data = (res && res.data) || {};
    return JSON.stringify({
      code: res && res.code,
      message: (res && (res.msg || res.message)) || '',
      checked: data.checked_in === true,
      reward: data.reward_amount ?? null,
      continuous_days: data.continuous_days ?? null,
      detailCode: 0,
      modId,
      detail: detailSummary,
    });
  })()`
  const out = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: Math.min(timeoutMs, 60000) })
  const value = out?.result?.result?.value
  if (!value) throw new Error(`页面求值无结果: ${JSON.stringify(out?.result?.exceptionDetails || {}).slice(0, 240)}`)
  const data = JSON.parse(value)
  // 会话自续期腿(2026-12-08):页面活动可能重发 sid_guard/sessionid;把页面侧
  // 最终 cookie jar 全量导出,Python 侧据此回写,避免豆包会话 30 天到期后失效。
  if (cookieOut) {
    try {
      const all = await send('Network.getAllCookies', {})
      const jar = (all?.result?.cookies || []).filter((c) => String(c.domain || '').includes('doubao.com'))
      const header = jar.map((c) => `${c.name}=${c.value}`).join('; ')
      if (header) writeFileSync(cookieOut, header, 'utf8')
      data.cookie_count = jar.length
    } catch (e) {
      data.cookie_capture_error = String(e).slice(0, 160)
    }
  }
  const ok = data.code === 0
  emit({
    ok,
    status: ok ? 'ok' : 'fail',
    action: ok ? 'claim_ok' : 'checkin',
    code: data.code,
    message: data.message || (ok ? '签到成功' : ''),
    checked: data.checked === true,
    reward: data.reward ?? null,
    continuous_days: data.continuous_days ?? null,
    detail_code: data.detailCode ?? null,
    detail: data.detail ?? null,
    cookie_count: data.cookie_count ?? null,
    cookie_capture_error: data.cookie_capture_error ?? null,
    module_id: data.modId ?? null,
    api_keys: data.apiKeys ?? null,
    api_own_keys: data.apiOwnKeys ?? null,
    api_proto_keys: data.apiProtoKeys ?? null,
    daily_checkin_source: data.dailyCheckInSource ?? null,
    detail_source: data.detailSource ?? null,
  })
} catch (e) {
  exitCode = 1
  emit({ ok: false, status: 'fail', action: 'checkin', code: null, message: String(e).slice(0, 300) })
} finally {
  cleanup()
  // 不用 process.exit():Windows 管道下同步退出可能截断 stdout，导致上层看到
  // “rc=0 但无输出”。让事件循环自然收尾，flushed 后再退出。
  process.exitCode = exitCode
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
