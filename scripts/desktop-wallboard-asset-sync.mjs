// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 辅助工具(不是门禁):校验桌面壁纸宿主「打包资源」与「运行脚本目录」是同一份二进制。
 *
 * 为什么要有这道门(2026-12-13 实报):`apps/desktop/src-tauri/wallboard/WallWebViewer.exe`
 * 与 `scripts/desktop/wallboard-wallpaper/WallWebViewer.exe` 曾各存一版(24576B vs 25088B),
 * 前者缺 `mode.txt` 写入 —— 装出来的安装包认 `--user` 却不让登录引导知道"这机器已被用户改成
 * 首页常驻"，每次登录又把 admin 大屏装配回来，用户的选择被静默覆盖。
 * 两份二进制无法靠肉眼发现分叉，只能按内容比对。
 *
 * 判据:两个文件的 SHA-256 必须相等,且打包目录必须四个文件齐全(exe + 3 个 WebView2 运行库)。
 * 真源:`scripts/desktop/wallboard-wallpaper/`(编译与调试都在那里),打包目录只是分发副本。
 *
 * 用法:`node scripts/desktop-wallboard-asset-sync.mjs`(只校验);加 `--write` 则把真源复制到打包目录
 * 退出码:0 = 一致;1 = 不一致或缺文件。
 */

import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_DIR = join(ROOT, 'scripts', 'desktop', 'wallboard-wallpaper')
const PKG_DIR = join(ROOT, 'apps', 'desktop', 'src-tauri', 'wallboard')
const EXE = 'WallWebViewer.exe'
const RUNTIME = ['Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll']

function sha256(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

const problems = []
const WRITE = process.argv.includes('--write')

if (WRITE && existsSync(join(SRC_DIR, EXE))) {
  mkdirSync(PKG_DIR, { recursive: true })
  copyFileSync(join(SRC_DIR, EXE), join(PKG_DIR, EXE))
  console.log('[L-WB] 已把真源宿主复制到打包目录')
}

for (const name of [EXE, ...RUNTIME]) {
  if (!existsSync(join(PKG_DIR, name))) problems.push(`打包目录缺文件: apps/desktop/src-tauri/wallboard/${name}`)
}
if (!existsSync(join(SRC_DIR, EXE))) problems.push(`真源目录缺文件: scripts/desktop/wallboard-wallpaper/${EXE}`)

if (problems.length === 0) {
  const a = sha256(join(SRC_DIR, EXE))
  const b = sha256(join(PKG_DIR, EXE))
  if (a !== b) {
    problems.push(
      `宿主二进制分叉: scripts=${a.slice(0, 16)} (${readFileSync(join(SRC_DIR, EXE)).length}B) ` +
        `packages=${b.slice(0, 16)} (${readFileSync(join(PKG_DIR, EXE)).length}B)`,
    )
  }
}

if (problems.length > 0) {
  console.error('[L-WB] 壁纸宿主打包资源与真源不一致:')
  for (const p of problems) console.error('  · ' + p)
  console.error('  → 修复: copy scripts/desktop/wallboard-wallpaper/WallWebViewer.exe apps/desktop/src-tauri/wallboard/WallWebViewer.exe')
  process.exit(1)
}

console.log('[L-WB] state=ok 壁纸宿主打包资源与真源一致(4 文件齐全, exe sha 相同)')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
