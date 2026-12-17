// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 头像首字兜底只有一个出口 —— `@ihui/shared` 的 avatarInitial。
 *
 * 病根(2026-12-13 实测):同一件"取昵称首字做头像占位"在共享层被抄了五份 ——
 * AgentMyApps / AgentRecentUsed 走共享函数(对),而 FollowScreen / RankingScreen /
 * TeamScreen / TeamWorkspaceScreen 各抄一份
 *
 *   function initials(name) { if (!name) return '?'; return name.slice(0,1).toUpperCase() }
 *
 * 四个字一字不差。它比共享实现少了"跳过前缀符号"这一档:智能体/用户昵称常以
 * 「[视频]」「【官方】」「(测试)」开头,`slice(0,1)` 会把「[」「【」「(」画进头像,
 * 看起来像乱码。所以这不是"能跑就别动"的重复,是**同一判据的五份实现里四份是错的**。
 *
 * 这一格钉三件事:
 * ① 四屏一律从 '@ihui/shared' 取 avatarInitial,本地不再定义 initials;
 * ② 共享实现在"符号前缀 / emoji 前缀 / 空值 / 纯符号"四类输入上的行为;
 * ③ 端内与共享包都不许再把这份判据抄回去(静态扫描,与门 344 同一条规矩)。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { avatarInitial } from '../../../packages/shared/src/utils/avatar-initial'

const APP_SRC = resolve(__dirname, '../../../packages/app/src')
const RN_SRC = resolve(__dirname, '../src')

const SCREENS = [
  'features/agent-screen/AgentMyApps.tsx',
  'features/agent-screen/AgentRecentUsed.tsx',
  'features/follow/FollowScreen.tsx',
  'features/ranking/RankingScreen.tsx',
  'features/team/TeamScreen.tsx',
  'features/teams/TeamWorkspaceScreen.tsx',
  'features/team-detail/TeamDetailScreen.tsx',
  'features/user-public/UserPublicScreen.tsx',
]

/**
 * 允许保留"首字截断"的位置 —— 不是昵称,语义不同,收敛过去只会把平台名当人名处理。
 * 新增条目必须写清为什么不是同一件事(与门 108 的豁免纪律一致)。
 */
const ALLOWED_FIRST_CHAR = [
  // 平台名首字(小红书→小、抖音→抖):固定词,没有「[视频]」这类前缀,不需要跳符号
  'apps/mobile-rn/src/screens/PublishAccountsScreen.tsx',
]

const readApp = (rel: string) => readFileSync(resolve(APP_SRC, rel), 'utf8')

/** 递归取源码文件(跳过测试与快照)。 */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (name === '__tests__' || name === 'node_modules') continue
      walk(full, out)
      continue
    }
    if (/\.(ts|tsx)$/.test(name) && !/\.(test|spec)\./.test(name)) out.push(full)
  }
  return out
}

describe('头像首字兜底 / 单一出口', () => {
  it('各屏走共享 Avatar 或共享 avatarInitial(首字兜底不再本地另写)', () => {
    for (const rel of SCREENS) {
      const src = readApp(rel)
      const usesSharedAvatar = /import \{[^}]*\bAvatar\b[^}]*\} from '@ihui\/ui-native'/.test(src)
      const usesSharedInitial =
        /import \{[^}]*\bavatarInitial\b[^}]*\} from '@ihui\/shared'/.test(src) &&
        src.includes('avatarInitial(')
      expect(usesSharedAvatar || usesSharedInitial, rel).toBe(true)
    }
  })

  it('本地不再定义 initials 首字兜底(四份一字不差的副本已收敛)', () => {
    for (const rel of SCREENS) {
      const src = readApp(rel)
      expect(src, rel).not.toMatch(/function initials\s*\(/)
      expect(src, rel).not.toMatch(/\binitials\(/)
    }
  })

  it('端内同形实现也已收敛(Drawer / RankingScreen 的映射)', () => {
    for (const rel of ['../src/components/Drawer.tsx', '../src/screens/RankingScreen.tsx']) {
      const src = readFileSync(resolve(__dirname, rel), 'utf8')
      expect(src, rel).not.toMatch(/\.slice\(0,\s*1\)\.toUpperCase\(\)/)
    }
  })

  it('共享包与端内源码里都不许再把这份判据抄回去', () => {
    const offenders: string[] = []
    const allowed = new Set(
      ALLOWED_FIRST_CHAR.map((rel) => resolve(__dirname, '..', '..', '..', rel)),
    )
    for (const file of [...walk(APP_SRC), ...walk(RN_SRC)]) {
      if (allowed.has(file)) continue
      const src = readFileSync(file, 'utf8')
      if (/function initials\s*\(/.test(src)) offenders.push(`${file} (function initials)`)
      if (/\.slice\(0,\s*1\)\.toUpperCase\(\)/.test(src)) {
        offenders.push(`${file} (slice 首字兜底)`)
      }
    }
    expect(offenders).toEqual([])
  })

  it('共享实现跳过符号前缀与 emoji 前缀,全无有效字符回落 ?', () => {
    // 只跳符号、取第一个有效字符(中文/字母/数字);不解释前缀词义
    expect(avatarInitial('[视频]小明')).toBe('视')
    expect(avatarInitial('【官方】运营')).toBe('官')
    expect(avatarInitial('(测试)writer')).toBe('测')
    expect(avatarInitial('  alice ')).toBe('A')
    expect(avatarInitial('😀小刚')).toBe('小')
    expect(avatarInitial('【】[]()')).toBe('?')
    expect(avatarInitial('')).toBe('?')
    expect(avatarInitial(null)).toBe('?')
    expect(avatarInitial(undefined)).toBe('?')
  })

  it('旧 initials 会把符号画进头像 —— 反面样本,说明这不是等价替换', () => {
    const legacy = (name: string) => (name ? name.slice(0, 1).toUpperCase() : '?')
    expect(legacy('[视频]小明')).toBe('[')
    expect(legacy('【官方】运营')).toBe('【')
    expect(avatarInitial('[视频]小明')).toBe('视')
    expect(avatarInitial('【官方】运营')).toBe('官')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
