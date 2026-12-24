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
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { failWithCross as fail } from './lib/script-utils.mjs'
import { createRequire } from 'node:module'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const APP_DIR = join(ROOT, 'apps', 'miniapp-taro')
const PROJECT_CONFIG = join(APP_DIR, 'project.config.json')
const DIST_DIR = join(APP_DIR, 'dist')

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
      return key === 'compilerInMainProcess' ? '1' : null
    },
    async getItemAsync(key) {
      return key === 'compilerInMainProcess' ? '1' : null
    },
  },
})

// summer-compiler 是独立 fork 的子进程，主进程里的 Module._load 垫片不会继承；
// 通过 NODE_OPTIONS 预加载同一垫片，保证 request 的 uuid/v4 调用在子进程也可解析。
const LEGACY_UUID_SHIM = join(ROOT, 'scripts', 'legacy-uuid-v4.cjs')
if (existsSync(LEGACY_UUID_SHIM)) {
  const flag = `--require=${LEGACY_UUID_SHIM}`
  process.env.NODE_OPTIONS = [process.env.NODE_OPTIONS, flag].filter(Boolean).join(' ')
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
    setting: { es6: true, minify: true, autoPrefixWXSS: true },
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