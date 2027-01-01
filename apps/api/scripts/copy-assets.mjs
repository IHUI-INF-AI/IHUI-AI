// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 构建后资产复制:tsc 只编译 .ts,不会复制 src 下运行时 require 的 JSON 资产。
 * crew-role-loader.ts 通过 createRequire('./crew-roles.json') 加载内置角色表,
 * dist 缺该文件会导致运行时静默回退 fallback(2026-09-10 e2e CI 根修)。
 * 新增运行时 JSON 资产时在此追加。
 */
import { copyFileSync, cpSync, mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

const assets = [
  ['src/services/crew-roles.json', 'dist/services/crew-roles.json'],
  // 权威榜 Redis 不可用时的内置底稿；定时任务刷新成功后会写 Redis，不改这里。
  [
    'src/data/authoritative-leaderboard-fallback.json',
    'dist/data/authoritative-leaderboard-fallback.json',
  ],
  ['src/data/opencompass-snapshot.json', 'dist/data/opencompass-snapshot.json'],
]

for (const [src, dest] of assets) {
  const srcPath = join(root, src)
  const destPath = join(root, dest)
  if (!existsSync(srcPath)) {
    console.warn(`[copy-assets] 跳过(源不存在): ${src}`)
    continue
  }
  mkdirSync(dirname(destPath), { recursive: true })
  copyFileSync(srcPath, destPath)
  console.log(`[copy-assets] ${src} -> ${dest}`)
}

// Artifacts 离线捆绑库/字体（/a/_libs/*）与 marked 安全补丁随构建复制到 dist。
const assetDirs = [
  ['src/assets/fonts', 'dist/assets/fonts'],
  ['src/services/relay-magpie-artifacts-libs', 'dist/services/relay-magpie-artifacts-libs'],
  ['src/services/relay-magpie-artifacts-types', 'dist/services/relay-magpie-artifacts-types'],
]

for (const [src, dest] of assetDirs) {
  const srcPath = join(root, src)
  const destPath = join(root, dest)
  if (!existsSync(srcPath)) {
    console.warn(`[copy-assets] 跳过(源不存在): ${src}`)
    continue
  }
  cpSync(srcPath, destPath, { recursive: true })
  console.log(`[copy-assets] ${src} -> ${dest}`)
}
