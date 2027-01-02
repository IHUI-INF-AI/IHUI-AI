// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 把「Smooth 桌面任务栏」工具需要的二进制备齐到 `apps/desktop/src-tauri/resources/smooth/`：
 *   - smooth.exe      上游官方发布件（GPL-3.0-only，源码原件在 tools/smooth/）
 *   - manifest.json   版本 / 提交 / 大小 / SHA-256（从 tools/smooth/manifest.json 原样复制，随仓库跟踪）
 *
 * 来源优先级：已有且校验通过的文件 → `IHUI_SMOOTH_SRC` 指定目录 → 免费公开直链下载
 * （先镜像后官方；逐字节大小 + SHA-256 校验才落盘）。
 * `smooth.exe` 被根 .gitignore 的 `*.exe` 忽略，不进仓库；打包（beforeBuildCommand）与 `--check`
 * 都调本脚本。版本/摘要唯一真相源 = tools/smooth/manifest.json，本脚本不另抄一份。
 *
 * 用法：node scripts/desktop-smooth-bundle.mjs [--check]
 *   --check 只校验是否就位（缺失 / 摘要不符 → 退出码 1，不下载），供守门/发布前检查复用。
 */
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const srcManifestPath = path.join(root, 'tools', 'smooth', 'manifest.json')
const dstDir = path.join(root, 'apps', 'desktop', 'src-tauri', 'resources', 'smooth')
const checkOnly = process.argv.includes('--check')
const manifest = JSON.parse(fs.readFileSync(srcManifestPath, 'utf8'))
const asset = manifest.releaseAssets[process.arch === 'arm64' ? 'arm64' : 'x64']
const exeName = 'smooth.exe'
const dstExe = path.join(dstDir, exeName)
const dstManifest = path.join(dstDir, 'manifest.json')

// 下载地址链：先镜像后官方（与 scripts/smooth-tool.mjs 同口径；可用 SMOOTH_DOWNLOAD_MIRRORS 覆盖）。
const MIRRORS = (
  process.env.SMOOTH_DOWNLOAD_MIRRORS === undefined
    ? 'https://ghfast.top/,https://gh-proxy.com/,https://ghproxy.net/'
    : process.env.SMOOTH_DOWNLOAD_MIRRORS
)
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

function sha256File(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function valid(file) {
  try {
    return fs.statSync(file).size === asset.size && sha256File(file) === asset.sha256
  } catch {
    return false
  }
}

function download(dst) {
  const tmp = `${dst}.part`
  const urls = [...MIRRORS.map((m) => `${m.endsWith('/') ? m : `${m}/`}${asset.url}`), asset.url]
  for (const url of urls) {
    try {
      fs.rmSync(tmp, { force: true })
      execFileSync(
        'curl.exe',
        ['-fLsS', '--connect-timeout', '15', '--max-time', '150', '-o', tmp, url],
        {
          stdio: 'ignore',
          timeout: 170_000,
        },
      )
      if (valid(tmp)) {
        fs.renameSync(tmp, dst)
        return true
      }
    } catch {
      /* 试下一个地址 */
    }
    try {
      fs.rmSync(tmp, { force: true })
    } catch {
      /* 清残片失败不影响结论 */
    }
  }
  return false
}

fs.mkdirSync(dstDir, { recursive: true })

if (checkOnly) {
  if (!valid(dstExe)) {
    console.error(
      `[smooth-bundle] 缺少或摘要不符：${exeName}（期望 ${manifest.version} / ${asset.sha256.slice(0, 12)}…）`,
    )
    process.exit(1)
  }
  if (
    !fs.existsSync(dstManifest) ||
    fs.readFileSync(dstManifest, 'utf8') !== fs.readFileSync(srcManifestPath, 'utf8')
  ) {
    console.error('[smooth-bundle] manifest.json 未同步到 resources/smooth')
    process.exit(1)
  }
  console.log(`[smooth-bundle] 校验通过：Smooth ${manifest.version} 就位`)
  process.exit(0)
}

let copied = 0
let fetched = 0

if (!valid(dstExe)) {
  const explicit = process.env.IHUI_SMOOTH_SRC
  const from = explicit ? path.join(explicit, 'smooth.exe') : ''
  const fromBuild = path.join(root, 'tools', 'smooth', 'target', 'release', 'smooth.exe')
  const fromCache = path.join(
    root,
    '.cache',
    'smooth',
    `${manifest.name}-${manifest.version}-${process.arch === 'arm64' ? 'arm64' : 'x64'}.exe`,
  )
  const candidate = [from, fromBuild, fromCache].find((p) => p && valid(p)) || ''
  if (candidate) {
    fs.copyFileSync(candidate, dstExe)
    copied++
  } else if (download(dstExe)) {
    fetched++
  } else {
    console.error(
      `[smooth-bundle] 取不到 ${exeName}（Smooth ${manifest.version}）：请设置 IHUI_SMOOTH_SRC 指向含该文件的目录，或先跑 node scripts/desktop-smooth-bundle.mjs`,
    )
    process.exit(1)
  }
}

fs.writeFileSync(dstManifest, fs.readFileSync(srcManifestPath, 'utf8'))
if (!valid(dstExe)) {
  console.error(`[smooth-bundle] 落盘后校验仍不通过：${dstExe}`)
  process.exit(1)
}
console.log(
  `[smooth-bundle] 就绪：Smooth ${manifest.version}（复制 ${copied} 个，下载 ${fetched} 个，其余沿用已有文件）`,
)
