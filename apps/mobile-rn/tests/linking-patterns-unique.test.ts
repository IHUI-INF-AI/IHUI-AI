// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * linking 路径唯一性回归：React Navigation 对同一 pattern 解析到两屏会报
 * "Found conflicting screens with the same pattern"，深链生成也会随之不稳定。
 * 2026-11-30 运行时实测：生成配置的 SecuritySettings='settings' 与 Settings='settings'
 * 冲突；本用例把整份 linking 配置展开后逐一比对 path 与 alias。
 */
import { getStateFromPath } from '@react-navigation/native'
import { describe, expect, it } from 'vitest'
import { linking } from '../src/navigation/linking'

type ScreenConfig = string | { path?: string; alias?: string | string[]; screens?: Record<string, ScreenConfig> }

function collect(
  screens: Record<string, ScreenConfig>,
  prefix: string,
  out: Array<{ pattern: string; screen: string }>,
  parent = '',
): void {
  for (const [name, config] of Object.entries(screens)) {
    if (typeof config === 'string') {
      const pattern = join(prefix, config)
      if (pattern) out.push({ pattern, screen: parent ? `${parent}/${name}` : name })
      continue
    }
    const ownPath = config.path ? join(prefix, config.path) : prefix
    if (config.path && ownPath) out.push({ pattern: ownPath, screen: parent ? `${parent}/${name}` : name })
    const aliases = config.alias ? (Array.isArray(config.alias) ? config.alias : [config.alias]) : []
    for (const alias of aliases) out.push({ pattern: join(prefix, alias), screen: `${parent ? `${parent}/` : ''}${name}#alias` })
    if (config.screens) collect(config.screens, ownPath, out, parent ? `${parent}/${name}` : name)
  }
}

function join(prefix: string, path: string): string {
  if (!path) return prefix
  return prefix ? `${prefix}/${path}`.replace(/\/+/g, '/') : path
}

describe('linking patterns', () => {
  it('path 与 alias 全局唯一，不出现同一 pattern 解析到两屏', () => {
    const entries: Array<{ pattern: string; screen: string }> = []
    collect(linking.config?.screens as Record<string, ScreenConfig>, '', entries)
    const byPattern = new Map<string, string[]>()
    for (const { pattern, screen } of entries) {
      const key = pattern.replace(/^\/+|\/+$/g, '')
      if (!key) continue
      byPattern.set(key, [...(byPattern.get(key) ?? []), screen])
    }
    const conflicts = [...byPattern.entries()].filter(([, screens]) => new Set(screens).size > 1)
    expect(conflicts, JSON.stringify(conflicts, null, 2)).toEqual([])
  })

  it('资讯深链命名空间为 news（查询串由 React Navigation 解析成 NewsMain 的 desk 参数）', () => {
    type ScreenConfig = { screens?: Record<string, unknown> }
    const screens = linking.config?.screens as Record<string, ScreenConfig>
    expect(screens.Main?.screens?.NewsMain).toBe('news')
  })

  it('总管「我的任务」深链 master/tasks 直达 MasterTasks 屏', () => {
    const state = getStateFromPath('master/tasks', linking.config)
    expect(state?.routes[state.routes.length - 1]?.name).toBe('MasterTasks')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
