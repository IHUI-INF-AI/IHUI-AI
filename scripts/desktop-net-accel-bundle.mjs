// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 把「网络加速 · 8K」需要的二进制备齐到 `apps/desktop/src-tauri/resources/net-accel/`：
 *   - mihomo.exe（Mihomo Meta 内核，GPL-3.0，免费开源）
 *   - geoip.metadb / geosite.dat / country.mmdb（内核启动要读的数据库；缺了会联网下载，离线机器起不来）
 * JS 四件（cert/setup/accel/nodes/warp_tpl）已随仓库跟踪，本脚本只管二进制。
 *
 * 来源优先级：已有文件 → `IHUI_NET_ACCEL_SRC` 指定目录 → 免费公开直链下载（GitHub Releases）。
 * `.gitignore` 已忽略这些二进制，不进仓库；打包（beforeBuildCommand）与 `--check` 都调本脚本。
 *
 * 用法：node scripts/desktop-net-accel-bundle.mjs [--check]
 *   --check 只校验是否就位，缺了直接退出码 1（不下载），供守门/发布前检查复用。
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dstDir = path.join(root, 'apps', 'desktop', 'src-tauri', 'resources', 'net-accel')
const checkOnly = process.argv.includes('--check')

const REQUIRED = ['mihomo.exe', 'geoip.metadb', 'geosite.dat', 'country.mmdb']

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

fs.mkdirSync(dstDir, { recursive: true })

const missing = REQUIRED.filter((n) => !present(path.join(dstDir, n)))

if (checkOnly) {
  if (missing.length > 0) {
    console.error(`[net-accel-bundle] 缺少二进制：${missing.join(', ')}`)
    process.exit(1)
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
  if (download(name)) {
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
console.log(`[net-accel-bundle] 就绪（复制 ${copied} 个，下载 ${fetched} 个，其余沿用已有文件）`)
