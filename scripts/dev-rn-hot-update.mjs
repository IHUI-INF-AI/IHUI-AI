#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 真机自动热更新(开发态,Windows)
 *
 * 背景:这台机器上的 Metro 会卡在 file-map 爬取 / 缓存反序列化,起不来;
 * 而 `expo export:embed` 离线打包稳定(约 20~60s)。所以这里用「保存 → 自动重打
 * bundle → 原子替换 → 自动点 Reload」的准热更新链路,不依赖 Metro。
 *
 * 用法:
 *   node scripts/dev-rn-hot-update.mjs
 *   node scripts/dev-rn-hot-update.mjs --serial 192.168.1.250:44867
 *   node scripts/dev-rn-hot-update.mjs --no-initial-reload
 *
 * 前置:手机开无线调试且 `adb devices` 能看到;pkg 为 zh.ai.sq.dev(调试包)。
 * 说明:构建产物落在 .ihui-agent/tmp/rn-hot-live,由本脚本自带 8081 静态服务回放;
 *       会先结束占用 8081 的旧 dev server。生产包不受影响。
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, watch } from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { execFileSync, spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APP = path.join(ROOT, 'apps/mobile-rn')
const OUT = path.join(ROOT, '.ihui-agent/tmp/rn-hot-live')
const STAGING = path.join(OUT, '.staging')
const PKG = 'zh.ai.sq.dev'
const ACTIVITY = `${PKG}/zh.ai.sq.MainActivity`
const PORT = 8081
const EXPO = path.join(APP, 'node_modules/.bin/expo.cmd')
const ADB =
  process.env.ADB ??
  path.join(process.env.LOCALAPPDATA ?? 'C:/Users/Administrator/AppData/Local', 'Android/Sdk/platform-tools/adb.exe')

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const value = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...m) => console.log(`[rn-hot ${new Date().toLocaleTimeString('zh-CN', { hour12: false })}]`, ...m)

function run(file, argv, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(file, argv, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], ...opts })
    let stdout = ''
    let stderr = ''
    child.stdout?.on('data', (d) => (stdout += d))
    child.stderr?.on('data', (d) => (stderr += d))
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve(stdout)
      else reject(new Error(`${path.basename(file)} 退出码 ${code}\n${stderr || stdout}`))
    })
  })
}

function adb(...argv) {
  return run(ADB, ['-s', serial, ...argv])
}

function detectSerial() {
  const out = execFileSync(ADB, ['devices'], { windowsHide: true }).toString()
  const line = out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .find((s) => s && !s.startsWith('List of devices') && /\tdevice$/.test(s))
  return line?.split(/\t/)[0]
}

const serial = value('--serial') ?? process.env.ANDROID_SERIAL ?? detectSerial()
if (!serial) {
  console.error('没有找到在线设备:先开无线调试,确保 adb devices 里有一台 device')
  process.exit(2)
}

/** 结束占用 8081 的旧 dev server,避免回放的是上一份 bundle */
function killPort(port) {
  try {
    const out = execFileSync('netstat', ['-ano', '-p', 'tcp'], { windowsHide: true }).toString()
    const pids = new Set()
    for (const line of out.split(/\r?\n/)) {
      if (line.includes(`:${port}`) && /LISTENING/i.test(line)) {
        const pid = line.trim().split(/\s+/).pop()
        if (pid && pid !== '0') pids.add(pid)
      }
    }
    for (const pid of pids) {
      try {
        execFileSync('taskkill', ['/PID', pid, '/F'], { windowsHide: true, stdio: 'ignore' })
        log(`已结束占用 ${port} 的旧进程 ${pid}`)
      } catch {
        /* 可能刚好自己退出 */
      }
    }
  } catch {
    /* netstat 不可用就跳过 */
  }
}

function startServer() {
  killPort(PORT)
  const bundle = path.join(OUT, 'index.bundle')
  const assets = path.join(OUT, 'assets')
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname === '/status') {
      res.writeHead(200, { 'content-type': 'text/plain' })
      res.end('packager-status:running')
      return
    }
    if ((url.pathname.endsWith('.bundle') || url.pathname === '/') && existsSync(bundle)) {
      const stat = statSync(bundle)
      res.writeHead(200, {
        'content-type': 'application/javascript; charset=utf-8',
        'content-length': stat.size,
        'cache-control': 'no-store',
      })
      createReadStream(bundle).pipe(res)
      return
    }
    const file = path.join(assets, decodeURIComponent(url.pathname.replace(/^\/assets\/?/, '')))
    if (file.startsWith(assets) && existsSync(file) && statSync(file).isFile()) {
      res.writeHead(200, { 'cache-control': 'no-store' })
      createReadStream(file).pipe(res)
      return
    }
    res.writeHead(404)
    res.end('not found')
  })
  return new Promise((resolve) => server.listen(PORT, '0.0.0.0', () => resolve(server)))
}

async function build() {
  rmSync(STAGING, { recursive: true, force: true })
  mkdirSync(STAGING, { recursive: true })
  const started = Date.now()
  log('开始打包…')
  const out = await run(
    'cmd.exe',
    [
      '/c',
      EXPO,
      'export:embed',
      '--platform',
      'android',
      '--dev',
      'true',
      '--entry-file',
      'App.tsx',
      '--bundle-output',
      path.join(STAGING, 'index.bundle'),
      '--assets-dest',
      path.join(STAGING, 'assets'),
      '--max-workers',
      '8',
    ],
    {
      cwd: APP,
      env: {
        ...process.env,
        // 接口地址交给 apps/mobile-rn/.env 决定(当前为生产 https://api.aizhs.top)。
        // 这里绝不再硬编码 localhost:8802:本地 token 与生产接口不是同一套签发方,
        // 一旦打包指向本地,手机上的生产登录态会被 401 清掉(2026-12-03 真机事故)。
      },
    },
  )
  const bundle = path.join(STAGING, 'index.bundle')
  if (!existsSync(bundle)) throw new Error(`打包没有产出 bundle\n${out.slice(-2000)}`)
  // 原子换入:先删旧文件再 rename,窗口期没有请求(App 只在 reload 后拉)
  rmSync(path.join(OUT, 'index.bundle'), { force: true })
  renameSync(bundle, path.join(OUT, 'index.bundle'))
  rmSync(path.join(OUT, 'assets'), { recursive: true, force: true })
  if (existsSync(path.join(STAGING, 'assets'))) renameSync(path.join(STAGING, 'assets'), path.join(OUT, 'assets'))
  rmSync(STAGING, { recursive: true, force: true })
  log(`打包完成 ${((Date.now() - started) / 1000).toFixed(1)}s`)
}

/**
 * 加载新 bundle:结束进程再启动。
 *
 * 为什么不用 Dev Menu 的 Reload:那是全英文弹窗,而且它只复用手机里缓存的 bundle,
 * 实测不会重新拉 8081 的新包(缓存文件时间戳不变)。force-stop/start 会重新拉包,
 * 也不会弹任何英文菜单;登录态在 SecureStore 里,重启后仍在。
 */
async function reload() {
  log('重启应用加载新 bundle(不打开 Dev Menu)…')
  await adb('shell', 'am', 'force-stop', PKG).catch(() => {})
  await sleep(800)
  await adb('shell', 'am', 'start', '-n', ACTIVITY)
  await sleep(3000)
  log('已触发重载,手机等待新 bundle 解析…')
}

let timer = null
let building = false
let pending = false

async function rebuild() {
  if (building) {
    pending = true
    return
  }
  building = true
  try {
    await build()
    await reload()
  } catch (e) {
    log(`失败:${e.message}`)
  } finally {
    building = false
    if (pending) {
      pending = false
      schedule()
    }
  }
}

function schedule() {
  if (timer) clearTimeout(timer)
  timer = setTimeout(rebuild, 1200)
}

function shouldWatch(file) {
  if (!/\.(tsx?|jsx?|json)$/.test(file)) return false
  return !/(node_modules|\.expo|android|ios|\.git)(\\|\/)/.test(file)
}

async function main() {
  mkdirSync(OUT, { recursive: true })
  log(`设备 ${serial}`)
  await startServer()
  log(`静态回放服务 http://0.0.0.0:${PORT} → ${OUT}`)
  await adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`).catch(() => {})
  log('已建立 adb reverse')

  if (!flag('--no-initial-build')) {
    await build().catch((e) => log(`首次打包失败:${e.message}`))
  } else {
    log('跳过首次打包(--no-initial-build)')
  }
  if (!flag('--no-initial-reload')) await reload()
  else log('跳过首次重载(--no-initial-reload)')

  const targets = [
    path.join(APP, 'src'),
    path.join(APP, 'App.tsx'),
    // 共享层改动同样要触发:头像/设置/顶栏等多在 packages/app,只盯 App 内 src 会漏掉
    path.join(ROOT, 'packages/app/src'),
    path.join(ROOT, 'packages/ui-native/src'),
    path.join(ROOT, 'packages/types/src'),
  ]
  for (const target of targets) {
    if (!existsSync(target)) continue
    if (statSync(target).isDirectory()) {
      watch(target, { recursive: true }, (_event, file) => {
        if (file && shouldWatch(file)) {
          log(`检测到改动 ${file}`)
          schedule()
        }
      })
      log(`监听 ${path.relative(ROOT, target)}`)
    } else {
      watch(target, () => {
        log(`检测到改动 ${path.basename(target)}`)
        schedule()
      })
    }
  }
  log('就绪:保存 src 下任意 ts/tsx 文件,约 20~60s 后手机自动重载')
  log('Ctrl+C 结束')
}

process.on('SIGINT', () => {
  log('退出')
  process.exit(0)
})

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
