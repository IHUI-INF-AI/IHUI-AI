#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * upload-miniapp.mjs — 微信小程序 CI 上传(替代「开发者工具手工点上传」)
 *
 * 背景: docs/RELEASE.md 的 miniapp 发版链路长期停在「打开微信开发者工具 → 上传」,
 *       无法在 CI / 无人值守环境复现。本脚本用官方 miniprogram-ci 走同一套上传接口。
 *
 * 用法:
 *   node scripts/upload-miniapp.mjs --version 0.0.5 --desc "发版说明"
 *   node scripts/upload-miniapp.mjs --key D:\keys\private.wx27028e276ffdbc5d.key --robot 1
 *
 * 前置:
 *   1. 已构建产物: pnpm --filter @ihui/miniapp-taro build:weapp  → apps/miniapp-taro/dist/
 *   2. 上传密钥: 微信公众平台 → 开发管理 → 开发设置 → 小程序代码上传密钥(下载后自行保管,不入库)
 *      路径来源优先级: --key > 环境变量 WX_MINIAPP_PRIVATE_KEY > apps/miniapp-taro/private.<appid>.key
 *   3. 依赖: miniprogram-ci(pnpm --filter @ihui/miniapp-taro add -D miniprogram-ci)
 *
 * 退出码: 0 成功 / 1 参数或产物问题 / 2 缺密钥或依赖(未执行上传)
 */
import './legacy-uuid-v4.cjs'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { failWithCross as fail } from './lib/script-utils.mjs'
import { createRequire } from 'node:module'
import { join, dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const APP_DIR = join(ROOT, 'apps', 'miniapp-taro')
const PROJECT_CONFIG = join(APP_DIR, 'project.config.json')
const DIST_DIR = join(APP_DIR, 'dist')
// 微信上传接口白名单按 IPv4 配置；但本机开着 TUN 代理时，系统 DNS 给微信域名
// 返回 fake-ip，代理内核会自行按域名重解析并优先走 IPv6，出口变成宽带 IPv6，
// 触发 -10008 invalid ip。这里对微信域名用公网 DoH 取真实 A 记录并把真实 IPv4
// 交给 Node 直连，TUN 看到的是真实 IPv4 目的地，代理内核便只走 IPv4 出口。
const ipv4FirstRequire = createRequire(import.meta.url)
const dnsModule = ipv4FirstRequire('node:dns')
const netModule = ipv4FirstRequire('node:net')
dnsModule.setDefaultResultOrder('ipv4first')
netModule.setDefaultAutoSelectFamily(false)
const originalDnsLookup = dnsModule.lookup
const wechatIPv4Cache = new Map()
const WECHAT_HOST_RE = /(^|\.)(servicewechat\.com|weixin\.qq\.com|qq\.com)$/i
function resolveWechatRealIPv4(hostname) {
  const key = hostname.toLowerCase()
  if (!wechatIPv4Cache.has(key)) {
    wechatIPv4Cache.set(
      key,
      fetch(`https://dns.alidns.com/resolve?name=${encodeURIComponent(key)}&type=A`, {
        headers: { accept: 'application/dns-json' },
        signal: AbortSignal.timeout(8000),
      })
        .then((res) => (res.ok ? res.json() : { Answer: [] }))
        .then((json) => [
          ...new Set(
            (json.Answer || [])
              .filter((a) => a.type === 1 && /^\d{1,3}(?:\.\d{1,3}){3}$/.test(String(a.data)))
              .map((a) => String(a.data)),
          ),
        ])
        .catch(() => []),
    )
  }
  return wechatIPv4Cache.get(key)
}
dnsModule.lookup = function lookupWeChatIPv4(hostname, options, callback) {
  if (typeof options === 'function') { callback = options; options = {} }
  const opts = typeof options === 'number' ? { family: options } : { ...(options || {}) }
  if (typeof hostname === 'string' && WECHAT_HOST_RE.test(hostname)) {
    resolveWechatRealIPv4(hostname).then((ips) => {
      if (!ips.length) {
        originalDnsLookup.call(dnsModule, hostname, { ...opts, family: 4 }, callback)
        return
      }
      const list = ips.map((address) => ({ address, family: 4 }))
      if (opts.all) callback(null, list)
      else callback(null, list[0].address, 4)
    })
    return
  }
  return originalDnsLookup.call(dnsModule, hostname, opts, callback)
}

// summer-compiler 默认 10 分钟自毁；本项目 10MB/2500+ 文件在高负载构建机上
// 会超过该阈值，显式放宽到 30 分钟，避免编译完成前子进程被自杀。
globalThis.TEST_COMPILER_PROCESS_TIMEOUT = 30 * 60 * 1000

// miniprogram-ci 在 Node 下默认 fork summer-compiler 子进程；10MB/2500+ 文件
// 时子进程初始化在部分机器上会超过 ready 阈值。用官方 debug 开关让它在本进程
// 内跑同一个 compiler handler，绕开 fork/IPC 的启动不确定性。
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem(key) {
      return null
    },
    async getItemAsync(key) {
      return null
    },
  },
})

// summer-compiler 是独立 fork 的子进程，主进程里的 Module._load 垫片不会继承；
// 通过 NODE_OPTIONS 预加载同一垫片，保证 request 的 uuid/v4 调用在子进程也可解析。
const LEGACY_UUID_SHIM = join(ROOT, 'scripts', 'legacy-uuid-v4.cjs')
if (existsSync(LEGACY_UUID_SHIM)) {
  const flag = `--require=${LEGACY_UUID_SHIM}`
  process.env.NODE_OPTIONS = [process.env.NODE_OPTIONS, flag].filter(Boolean).join(' ')
  if (!process.execArgv.includes(flag)) process.execArgv.push(flag)
  // miniprogram-ci 的 summer 插件钩子通过 worker_threads 或 child_process.fork 执行，
  // 两条路径都会用自定义 env 覆盖环境变量（不带 NODE_OPTIONS），因此给两者显式注入 --require 垫片。
  const cp = createRequire(import.meta.url)('node:child_process')
  const origFork = cp.fork
  if (!origFork.__ihuiShimPatched) {
    const patchedFork = function (modulePath, args, options) {
      const next = { ...(options || {}) }
      const execArgv = next.execArgv ? [...next.execArgv] : [...process.execArgv]
      if (!execArgv.includes(flag)) execArgv.push(flag)
      next.execArgv = execArgv
      return origFork.call(this, modulePath, args || [], next)
    }
    patchedFork.__ihuiShimPatched = true
    cp.fork = patchedFork
  }
  const wt = createRequire(import.meta.url)('node:worker_threads')
  const OrigWorker = wt.Worker
  if (OrigWorker && !OrigWorker.__ihuiShimPatched) {
    const PatchedWorker = class extends OrigWorker {
      constructor(filename, options = {}) {
        const execArgv = options.execArgv ? [...options.execArgv] : [...process.execArgv]
        if (!execArgv.includes(flag)) execArgv.push(flag)
        super(filename, { ...options, execArgv })
      }
    }
    PatchedWorker.__ihuiShimPatched = true
    wt.Worker = PatchedWorker
  }
}

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (!a.startsWith('--')) continue
    const key = a.slice(2)
    const next = argv[i + 1]
    if (next && !next.startsWith('--')) {
      out[key] = next
      i += 1
    } else {
      out[key] = true
    }
  }
  return out
}


const args = parseArgs(process.argv.slice(2))

// 默认直接在 apps/miniapp-taro 上传；`--project` 可指向只含
// project.config.json + dist 的发布暂存目录，避免 miniprogram-ci 扫描
// 整个工作区 node_modules（实测会长时间占满单核且无进度）。
const projectDir = args.project ? resolve(args.project) : APP_DIR
const projectConfigPath = join(projectDir, 'project.config.json')

if (!existsSync(projectConfigPath)) fail(`找不到 ${projectConfigPath}`)
const projectConfig = JSON.parse(readFileSync(projectConfigPath, 'utf8'))
const appid = args.appid || projectConfig.appid
if (!appid) fail('project.config.json 缺 appid')

// miniprogram-ci 的打包器在个别 chunk 上会拿到空 code（10854.js），
// 上传前把真实产物目录交给 packer 兜底，避免整个上传被单文件中断。
process.env.IHUI_MINI_DIST = resolve(
  projectDir,
  String(projectConfig.miniprogramRoot || './').replace(/^\.\//, ''),
)

if (!existsSync(DIST_DIR) || !statSync(DIST_DIR).isDirectory()) {
  fail('缺少构建产物 apps/miniapp-taro/dist/,请先执行 pnpm --filter @ihui/miniapp-taro build:weapp')
}

const keyPath = resolve(
  args.key || process.env.WX_MINIAPP_PRIVATE_KEY || join(APP_DIR, `private.${appid}.key`),
)
if (!existsSync(keyPath)) {
  fail(
    [
      `找不到上传密钥: ${keyPath}`,
      '  在 微信公众平台 → 开发管理 → 开发设置 → 小程序代码上传密钥 下载,然后:',
      `  node scripts/upload-miniapp.mjs --key <密钥路径>`,
      '  或设置环境变量 WX_MINIAPP_PRIVATE_KEY。密钥禁止入库。',
    ].join('\n'),
    2,
  )
}

let ci
try {
  // miniprogram-ci 是 CJS 包，内部依赖 request@2.88 的 uuid/v4 子路径没有
  // 声明在 exports；Node 的 ESM import 会先做 exports 校验并直接抛
  // ERR_PACKAGE_PATH_NOT_EXPORTED，看起来像"依赖没装"。用 createRequire
  // 走 CJS 解析面，并把 request 仍按 uuid@3 语义调用的 `uuid/v4` 映射到
  // 当前 uuid 的 v4 导出；否则改锁文件会牵动整棵依赖树。
  // miniprogram-ci 声明在 apps/miniapp-taro 的 devDependencies(pnpm 隔离安装),
  // 根脚本必须从该 workspace 的 package.json 解析；从 scripts/ 解析必然 MODULE_NOT_FOUND。
  const appRequire = createRequire(join(APP_DIR, 'package.json'))
  const Module = createRequire(import.meta.url)('node:module')
  const originalLoad = Module._load
  Module._load = function loadWithLegacyUuid(request, parent, isMain) {
    if (request === 'uuid/v4') {
      // request@2.88 仍用 uuid@3 的 uuid/v4；原生 UUIDv4 与旧 API 返回形态一致。
      return () => randomUUID()
    }
    if (
      request === 'lru-cache' &&
      parent &&
      String(parent.filename || '').includes('@babel' + sep + 'helper-compilation-targets')
    ) {
      // pnpm 提升目录下 Babel 7.29 的 helper 会解析到 lru-cache@11 的命名导出对象；
      // 该 helper 仍按 v5 语义 new 构造函数，这里回退到同名 LRUCache 类。
      const loaded = originalLoad.call(this, request, parent, isMain)
      if (typeof loaded !== 'function' && loaded && typeof loaded.LRUCache === 'function') return loaded.LRUCache
      return loaded
    }
    return originalLoad.call(this, request, parent, isMain)
  }
  ci = appRequire('miniprogram-ci')
} catch (err) {
  fail(
    [
      '无法加载 miniprogram-ci(依赖缺失或安装损坏)。安装后重试:',
      '  pnpm --filter @ihui/miniapp-taro add -D miniprogram-ci',
      `实际错误: ${err instanceof Error ? err.message : String(err)}`,
    ].join('\n'),
    2,
  )
}

// miniprogram-ci 的编译归档在个别 chunk(AST 缓存命中路径)会返回非字符串值，
// pack() 只接受 string/Buffer，导致 pack invalid data 中断上传；
// 这里只把异常项用真实构建产物 dist 兜底，其余编译结果原样保留。
try {
  const packRequire = createRequire(join(APP_DIR, 'package.json'))
  const packEntry = join(dirname(packRequire.resolve('miniprogram-ci')), 'ci', 'utils', 'pack.js')
  const packMod = packRequire(packEntry)
  if (packMod && typeof packMod.pack === 'function' && !packMod.pack.__ihuiWrapped) {
    const origPack = packMod.pack
    const wrappedPack = (archive) => {
      const fixed = { ...archive }
      const distRoot = process.env.IHUI_MINI_DIST
      const archiveKeys = Object.keys(fixed)
      const indexKey = archiveKeys.find((k) => k.replace(/^\//, '') === 'pages/index/index.js')
      console.error('[archive-summary]', JSON.stringify({ total: archiveKeys.length, js: archiveKeys.filter((k) => k.endsWith('.js')).length, indexKey: indexKey || null, indexType: indexKey ? typeof fixed[indexKey] : null, sampleJs: archiveKeys.filter((k) => k.endsWith('.js')).slice(0, 8) }))
      for (const [key, value] of Object.entries(fixed)) {
        if (typeof value === 'string' || Buffer.isBuffer(value)) continue
        const cleanKey = key.replace(/^[/\\]+/, '')
        const candidate = distRoot ? join(distRoot, ...cleanKey.split('/')) : ''
        const exists = Boolean(candidate && existsSync(candidate) && statSync(candidate).isFile())
        console.error('[pack-fallback]', JSON.stringify({ key, type: typeof value, ctor: value && value.constructor ? value.constructor.name : '', dist: exists, size: exists ? statSync(candidate).size : 0 }))
        if (exists) fixed[key] = readFileSync(candidate)
      }
      return origPack(fixed)
    }
    wrappedPack.__ihuiWrapped = true
    packMod.pack = wrappedPack
  }
} catch (packWrapError) {
  console.error('[pack-fallback] wrap failed:', packWrapError instanceof Error ? packWrapError.message : String(packWrapError))
}

const now = new Date()
const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`

/**
 * 对外版本号真源(2026-11-28 全端统一):仓库根 app-version.json。
 * 小程序端的版本号由微信平台在审核发布时落库(`getAccountInfoSync().miniProgram.version`),
 * 所以「统一」体现在**上传时传的那个 version**——它必须与 RN/Web 是同一个号。
 * 读不到真源时保留旧的时间戳兜底,不制造假版本号。
 */
function readMarketingVersion() {
  try {
    const value = JSON.parse(readFileSync(join(ROOT, 'app-version.json'), 'utf8')).version
    return typeof value === 'string' && /^\d+\.\d+(?:\.\d+)?$/.test(value.trim())
      ? value.trim()
      : ''
  } catch {
    return ''
  }
}

const version = args.version || process.env.MINIAPP_VERSION || readMarketingVersion() || `0.0.${stamp}`
const desc = args.desc || `IHUI-AI 小程序 ${version}`
const robot = Number(args.robot || 1)

console.log(`→ appid    : ${appid}`)
console.log(`→ 工程目录 : ${projectDir}`)
console.log(`→ 产物目录 : ${DIST_DIR}`)
console.log(`→ 版本     : ${version}`)
console.log(`→ 描述     : ${desc}`)
console.log(`→ robot    : ${robot}`)

const project = new ci.Project({
  appid,
  type: 'miniProgram',
  projectPath: projectDir,
  privateKeyPath: keyPath,
  ignores: ['node_modules/**/*', 'src/**/*', 'scripts/**/*'],
})

try {
  await ci.upload({
    project,
    version,
    desc,
    robot,
    setting: { es6: true, minify: true, minifyJS: false, autoPrefixWXSS: true },
    onProgressUpdate: (t) => {
      if (t && typeof t === 'object' && '_msg' in t) console.log(`  ${t._msg}`)
    },
  })
  console.log('✅ 上传成功,请到 微信公众平台 → 版本管理 提交审核')
} catch (err) {
  console.error('❌ 上传失败:', err instanceof Error ? err.message : err)
  process.exit(1)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

