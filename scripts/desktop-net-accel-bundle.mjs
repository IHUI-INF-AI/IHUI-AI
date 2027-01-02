// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 把「网络加速 · 8K」需要的二进制备齐到 `apps/desktop/src-tauri/resources/net-accel/`：
 *   - mihomo.exe（Mihomo Meta 内核，GPL-3.0，免费开源）
 *   - geoip.metadb / geosite.dat / country.mmdb（内核启动要读的数据库；缺了会联网下载，离线机器起不来）
 *   - wintun.dll（TUN 虚拟网卡驱动，WireGuard 官方免费发布；全机接管靠它）
 *   - ruleset/rule00..rule26.list（分流规则集，纯文本已随仓库跟踪，不归本脚本管）
 * JS 四件（cert/setup/accel/nodes/warp_tpl）已随仓库跟踪，本脚本只管二进制。
 *
 * 来源优先级：已有文件 → `IHUI_NET_ACCEL_SRC` 指定目录 → 免费公开直链下载（GitHub Releases）。
 * `.gitignore` 已忽略这些二进制，不进仓库；打包（beforeBuildCommand）与 `--check` 都调本脚本。
 *
 * 用法：node scripts/desktop-net-accel-bundle.mjs [--check]
 *   --check 只校验是否就位（Windows 必含原生 ihui-net-accel.exe），缺了直接退出码 1（不下载），供守门/发布前检查复用。
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { planBuildEnv } from './lib/msvc-env.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dstDir = path.join(root, 'apps', 'desktop', 'src-tauri', 'resources', 'net-accel')
const checkOnly = process.argv.includes('--check')

const REQUIRED = ['mihomo.exe', 'geoip.metadb', 'geosite.dat', 'country.mmdb', 'wintun.dll']

// 原生 Rust 加速器（无 Node 运行时底座）：源码随仓库跟踪，构建前由本脚本按需编译并复制到资源目录。
// Windows 正式打包必须带上原生版：构建失败直接阻断（不再静默回退占内存的 Node 版）；
// 仅显式设置 IHUI_NET_ACCEL_ALLOW_NODE_FALLBACK=1 时才允许开发机临时回退。
const allowNodeFallback = process.env.IHUI_NET_ACCEL_ALLOW_NODE_FALLBACK === '1'
const nativeDir = path.join(root, 'apps', 'desktop', 'src-tauri', 'net-accel-native')
const nativeManifest = path.join(nativeDir, 'Cargo.toml')
const nativeDst = path.join(dstDir, 'ihui-net-accel.exe')

function failNative(msg) {
  if (allowNodeFallback) {
    console.error(`${msg}（已显式允许临时回退 Node 版）`)
    return false
  }
  console.error(`${msg}。正式打包拒绝静默回退 Node 版；开发机确需回退请显式设置 IHUI_NET_ACCEL_ALLOW_NODE_FALLBACK=1`)
  process.exit(1)
}

function captureVsEnv(vcvars) {
  const buildDir = path.dirname(vcvars)
  const vsRoot = path.dirname(path.dirname(path.dirname(buildDir)))
  const shell = `${process.env.SystemRoot ?? 'C:\\Windows'}\\System32\\cmd.exe`
  const attempts = [
    { cwd: buildDir, command: 'chcp 65001 >nul && call vcvars64.bat && set' },
    { cwd: path.join(vsRoot, 'Common7', 'Tools'), command: 'chcp 65001 >nul && call VsDevCmd.bat -arch=x64 -host_arch=x64 && set' },
  ]
  for (const a of attempts) {
    try {
      return execFileSync(shell, ['/d', '/s', '/c', a.command], {
        cwd: a.cwd,
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 8 << 20,
      })
    } catch {
      /* 尝试下一种 VS 环境入口 */
    }
  }
  throw new Error('VS environment unavailable')
}

function nativeFresh() {
  try {
    if (!present(nativeDst)) return false
    const dstMs = fs.statSync(nativeDst).mtimeMs
    for (const p of [nativeManifest, path.join(nativeDir, 'Cargo.lock'), path.join(nativeDir, 'src', 'main.rs')]) {
      if (!fs.existsSync(p) || fs.statSync(p).mtimeMs > dstMs) return false
    }
    return true
  } catch {
    return false
  }
}

function ensureNativeBuild() {
  if (process.platform !== 'win32') return
  if (!fs.existsSync(nativeManifest)) {
    failNative('[net-accel-bundle] 缺少原生加速器源码目录')
    return
  }
  if (nativeFresh()) return
  const targetDir = process.env.CARGO_TARGET_DIR || path.join(root, 'apps', 'desktop', 'src-tauri', 'target')
  let env = { ...process.env, CARGO_TARGET_DIR: targetDir }
  if (process.env.INCLUDE && process.env.LIB) {
    env = { ...process.env, CARGO_TARGET_DIR: targetDir }
  } else {
    try {
      const plan = planBuildEnv({ env: process.env, existsSync: fs.existsSync, runCapture: captureVsEnv })
      if (plan.ok) env = { ...plan.env, CARGO_TARGET_DIR: targetDir }
    } catch {
      /* 用当前环境直接试编译 */
    }
  }
  let ok = false
  let last = ''
  for (const extra of [['--offline'], []]) {
    try {
      execFileSync('cargo', ['build', '--release', ...extra, '--manifest-path', nativeManifest], {
        env,
        stdio: 'ignore',
        timeout: 300_000,
        windowsHide: true,
      })
      ok = true
      break
    } catch (e) {
      last = String(e?.message || e)
    }
  }
  if (!ok) {
    failNative(`[net-accel-bundle] 原生加速器构建失败：${last}`)
    return
  }
  const built = path.join(targetDir, 'release', 'ihui-net-accel-native.exe')
  if (!present(built)) {
    failNative('[net-accel-bundle] 原生加速器构建后未找到产物')
    return
  }
  fs.copyFileSync(built, nativeDst)
  console.log('[net-accel-bundle] 原生 Rust 加速器已就绪：ihui-net-accel.exe')
}

// 免费公开直链（零付费；GitHub Releases，Mihomo Meta 官方仓库）
const DOWNLOADS = {
  'mihomo.exe':
    'https://github.com/MetaCubeX/mihomo/releases/download/v1.19.0/mihomo-windows-amd64-v1.19.0.exe',
  'geoip.metadb':
    'https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geoip.metadb',
  'geosite.dat': 'https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/geosite.dat',
  'country.mmdb':
    'https://github.com/MetaCubeX/meta-rules-dat/releases/download/latest/country.mmdb',
}

function present(p) {
  try {
    return fs.statSync(p).size > 1024
  } catch {
    return false
  }
}

function copyFrom(srcDir) {
  let copied = 0
  for (const name of REQUIRED) {
    const dst = path.join(dstDir, name)
    if (present(dst)) continue
    const src = path.join(srcDir, name)
    if (!present(src)) continue
    fs.copyFileSync(src, dst)
    copied++
  }
  return copied
}

function download(name) {
  const url = DOWNLOADS[name]
  const dst = path.join(dstDir, name)
  const tmp = `${dst}.part`
  try {
    execFileSync('curl.exe', ['-fL', '--retry', '3', '--connect-timeout', '20', '-o', tmp, url], {
      stdio: 'ignore',
      timeout: 180_000,
    })
    if (!present(tmp)) throw new Error('下载结果为空')
    fs.renameSync(tmp, dst)
    return true
  } catch {
    try {
      fs.rmSync(tmp, { force: true })
    } catch {
      /* 清残片失败不影响结论 */
    }
    return false
  }
}

// wintun.dll：TUN 虚拟网卡驱动（WireGuard 官方免费发布，无账号/零付费）。
// 官方包是 zip（含 amd64/x86/arm64 等目录），只要 amd64/wintun.dll；用系统自带 tar(bsdtar) 解压。
const WINTUN_ZIP = 'https://www.wintun.net/builds/wintun-0.14.1.zip'

function downloadWintun(dst) {
  const zip = `${dst}.zip`
  const tmp = `${dst}.unpack`
  try {
    execFileSync(
      'curl.exe',
      ['-fL', '--retry', '3', '--connect-timeout', '20', '-o', zip, WINTUN_ZIP],
      {
        stdio: 'ignore',
        timeout: 180_000,
      },
    )
    fs.rmSync(tmp, { recursive: true, force: true })
    fs.mkdirSync(tmp, { recursive: true })
    execFileSync('tar.exe', ['-xf', zip, '-C', tmp, 'wintun/bin/amd64/wintun.dll'], {
      stdio: 'ignore',
      timeout: 60_000,
    })
    const got = path.join(tmp, 'wintun', 'bin', 'amd64', 'wintun.dll')
    if (!present(got)) throw new Error('解压后缺少 wintun/bin/amd64/wintun.dll')
    fs.copyFileSync(got, dst)
    fs.rmSync(zip, { force: true })
    fs.rmSync(tmp, { recursive: true, force: true })
    return true
  } catch {
    try {
      fs.rmSync(zip, { force: true })
      fs.rmSync(tmp, { recursive: true, force: true })
    } catch {
      /* 清残片失败不影响结论 */
    }
    return false
  }
}

fs.mkdirSync(dstDir, { recursive: true })

const missing = REQUIRED.filter((n) => !present(path.join(dstDir, n)))

if (checkOnly) {
  if (missing.length > 0) {
    console.error(`[net-accel-bundle] 缺少二进制：${missing.join(', ')}`)
    process.exit(1)
  }
  if (process.platform === 'win32' && !present(nativeDst)) {
    failNative('[net-accel-bundle] 缺少 Windows 原生加速器 ihui-net-accel.exe（请先执行打包脚本构建）')
  }
  console.log('[net-accel-bundle] 校验通过：二进制齐全')
  process.exit(0)
}

let copied = 0
let fetched = 0

const explicit = process.env.IHUI_NET_ACCEL_SRC
if (missing.length > 0 && explicit && fs.existsSync(explicit)) {
  copied = copyFrom(explicit)
}

for (const name of REQUIRED) {
  const dst = path.join(dstDir, name)
  if (present(dst)) continue
  const ok = name === 'wintun.dll' ? downloadWintun(dst) : download(name)
  if (ok) {
    fetched++
  } else {
    console.error(
      `[net-accel-bundle] 取不到 ${name}：请设置 IHUI_NET_ACCEL_SRC 指向含该文件的目录后重试`,
    )
    process.exit(1)
  }
}

const still = REQUIRED.filter((n) => !present(path.join(dstDir, n)))
if (still.length > 0) {
  console.error(`[net-accel-bundle] 仍未就位：${still.join(', ')}`)
  process.exit(1)
}
ensureNativeBuild()
console.log(`[net-accel-bundle] 就绪（复制 ${copied} 个，下载 ${fetched} 个，其余沿用已有文件）`)
