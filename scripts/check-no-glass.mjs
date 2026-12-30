#!/usr/bin/env node
// 全站液态玻璃零残留构建硬门(2026-12-31):与 no-glass 测试共用 scripts/lib/no-glass-scan.mjs 判据。
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { scanNoGlass } from './lib/no-glass-scan.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const violations = scanNoGlass(root)
if (violations.length > 0) {
  console.error('[no-glass] 发现液态玻璃/背景模糊/结构面半透明残留,中止构建:')
  console.error(violations.join('\n'))
  process.exit(1)
}
console.log('[no-glass] OK 产品面未发现 backdrop 模糊 / BlurView / expo-blur / 结构面半透明底')
