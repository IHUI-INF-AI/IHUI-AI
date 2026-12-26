// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * 日常运维监控/告警面免两步验证回归锁(2026-12-24 机主定案)。
 *
 * 背景:管理员账号不启用 TOTP,而 requireAdmin 会叠加 checkAdminTotpGate。列出的六个插件
 * 全部是只读监控或告警面,若任一文件回退到 requireAdmin,生产页面(数据大屏、监控面板、
 * 告警列表等)会对管理员整页 403「必须开启 TOTP 两步验证」。
 * requireAdminWithoutTotp 仍校验人用 JWT + 系统管理员;本组不得扩大到其他管理后台。
 */

const FILES = [
  'routes/admin-ops-wallboard.ts',
  'routes/admin-deploy-progress.ts',
  'routes/admin-monitor-panels.ts',
  'routes/admin-monitoring-routes.ts',
  'routes/admin-extended/monitor-routes.ts',
  'routes/monitor.ts',
] as const

describe('运维监控面统一走 requireAdminWithoutTotp', () => {
  for (const rel of FILES) {
    it(`${rel} 不再挂带 TOTP 闸的 requireAdmin`, () => {
      const src = readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8')
      expect(src).toContain('requireAdminWithoutTotp')
      expect(src).not.toMatch(/\brequireAdmin\s*\)/)
    })
  }
})
