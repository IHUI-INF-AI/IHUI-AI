// 生产运维桥统一入口：仅在独立生产机（存在生产目录）上加载桥脚本；开发机无副作用。
import { existsSync } from 'node:fs'

if (
  process.platform === 'win32' &&
  (existsSync('D:\\DevEnv\\ihui-prod') || existsSync('D:\\IHUI-AI'))
) {
  await import('./prod-ops-bridge.mjs')
}