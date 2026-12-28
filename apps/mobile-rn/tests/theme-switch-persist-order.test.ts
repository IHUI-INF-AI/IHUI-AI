// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 切主题的**时序**回归(2026-12-13 立,真机 1.32.5「切浅色重启又深色」).
 *
 * 病根不在取色,在两笔异步在半路被进程杀掉:
 *   ① zustand persist 的 AsyncStorage 写(`setItem` 是 Promise);
 *   ② `updatePreferences` 的云端推送。
 * 旧实现 `setTheme` 之后立即 `RNRestart.restart`,两笔都没完成 ⇒ 重启 hydrate 读回旧档,
 * 云端又停在旧值、冷启动把它拉回来。修法 = 「写盘落地 → 上推 → 再重启」。
 *
 * 这里钉三层:
 *  A. flushPersistWrites 真等得到在途写(而不是"调用后立刻返回");
 *  B. 写盘卡死时封顶返回 settled=false(不能把用户的切主题拖成"点了没反应");
 *  C. 装车证明:persistThemeThenRestart 里两笔 await 都排在 reloadForTheme 之前;
 *     以及 commitRnTheme「偏好变了但解析结果没变」也必须落盘(否则「跟随系统」永久丢失)。
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { File, Paths } from './__mocks__/expo-file-system'
import * as asyncStorage from './__mocks__/async-storage'
import { createAsyncStorageTransport, flushPersistWrites } from '../src/stores/storage-adapter'

const PREF_FILE = 'ihui-rn-theme-mode'
const RELAUNCH_FILE = 'ihui-rn-theme-relaunch'

describe('flushPersistWrites:重启前必须等到写盘落地', () => {
  beforeEach(() => {
    // 每个用例前把在途集清空:避免上一条故意挂住的写污染下一条的判读
    void flushPersistWrites(1)
  })

  it('写盘未完成时 flush 不返回,完成后才放行', async () => {
    const transport = createAsyncStorageTransport()
    let landed = false
    asyncStorage.setItem.mockImplementationOnce(async () => {
      await new Promise((r) => setTimeout(r, 40))
      landed = true
    })

    void transport.setItem('ihui-theme', '{"state":{"theme":"light"},"version":1}')
    // 这一刻写还在路上 —— 旧实现就是在这个时间点重启,所以会丢
    expect(landed).toBe(false)

    const res = await flushPersistWrites(2000)
    expect(landed).toBe(true)
    expect(res.settled).toBe(true)
    expect(res.remaining).toBe(0)
  })

  it('写盘卡死时按预算封顶返回 settled=false,不阻塞切主题', async () => {
    const transport = createAsyncStorageTransport()
    asyncStorage.setItem.mockImplementationOnce(
      () => new Promise<void>((r) => setTimeout(r, 300)),
    )
    void transport.setItem('ihui-theme', 'x')

    const res = await flushPersistWrites(50)
    expect(res.settled).toBe(false)

    // 收尾:把这条故意慢的写等完,免得泄漏到后续用例
    await flushPersistWrites(2000)
  })

  it('写失败也要从在途集里清掉(否则每次重启都白等一个已失败的写)', async () => {
    const transport = createAsyncStorageTransport()
    asyncStorage.setItem.mockImplementationOnce(async () => {
      throw new Error('disk full')
    })
    void transport.setItem('ihui-theme', 'x')
    const res = await flushPersistWrites(2000)
    expect(res.settled).toBe(true)
  })
})

describe('装车证明:两笔异步都排在重启之前', () => {
  const ctx = readFileSync(
    resolve(__dirname, '../src/context/ThemeContext.tsx'),
    'utf8',
  )

  it('persistThemeThenRestart 先 await 写盘与上推,最后才 reloadForTheme', () => {
    const start = ctx.indexOf('async function persistThemeThenRestart')
    expect(start).toBeGreaterThan(-1)
    const body = ctx.slice(start, ctx.indexOf('async function syncThemeWithCloud'))
    expect(body).toMatch(/await flushPersistWrites\(/)
    expect(body).toMatch(/await pushThemeToCloud\(/)
    const indexPath = body.indexOf('await pushThemeToCloud(')
    const reloadIndex = body.indexOf('reloadForTheme()')
    expect(reloadIndex).toBeGreaterThan(indexPath)
  })

  it('切换入口不再"写完 store 立即重启"(两条入口都走 persistThemeThenRestart)', () => {
    const setMode = ctx.slice(
      ctx.indexOf('const setThemeMode = useCallback'),
      ctx.indexOf('const setSkin = useCallback'),
    )
    const withSkin = ctx.slice(
      ctx.indexOf('const setThemeWithSkin = useCallback'),
      ctx.indexOf('return {\n    themeMode'),
    )
    expect(setMode).toMatch(/persistThemeThenRestart\(next, visualChanged\)/)
    expect(setMode).not.toMatch(/if \(commitRnTheme\(next\)\) reloadForTheme\(\)/)
    expect(withSkin).toMatch(/persistThemeThenRestart\(next, themeChanged \|\| skinChanged\)/)
  })

  it('同步的"本端切换即上推"订阅腿已撤(它不等结果,必然断在重启前)', () => {
    expect(ctx).not.toMatch(/themeStore\.useThemeStore\.subscribe\(\(state, previous\)/)
  })
})

describe('偏好落盘:解析结果没变也不能丢', () => {
  let theme: typeof import('../src/theme/active-tokens')

  beforeAll(async () => {
    // 模块求值前清掉上一条用例留下的偏好/标记,让初始态 = 偏好 system、系统 light
    const pref = new File(Paths.document, PREF_FILE)
    if (pref.exists) pref.delete()
    const relaunch = new File(Paths.document, RELAUNCH_FILE)
    if (relaunch.exists) relaunch.delete()
    theme = await import('../src/theme/active-tokens')
  })

  it('系统浅色下选「跟随系统」:视觉不变(false),但偏好必须写进文件', () => {
    // Appearance 替身恒 light ⇒ 初始解析结果就是 light
    expect(theme.currentRnTheme()).toBe('light')
    const pref = new File(Paths.document, PREF_FILE)

    // 从 system 改选 light:视觉不变,不得为了"省一次重启"把偏好扔了
    expect(theme.commitRnTheme('light')).toBe(false)
    expect(pref.textSync()).toBe('v2:light')
    expect(theme.currentRnThemePreference()).toBe('light')

    // 再从 light 改回 system:仍不变,文件必须写成 system 而不是停在 light
    expect(theme.commitRnTheme('system')).toBe(false)
    expect(pref.textSync()).toBe('v2:system')
    expect(theme.currentRnThemePreference()).toBe('system')
  })

  it('视觉真变时返回 true(调用方据此重启)', () => {
    const pref = new File(Paths.document, PREF_FILE)
    if (pref.exists) pref.delete()
    // 先回到浅色,再切深色
    theme.commitRnTheme('light')
    expect(theme.commitRnTheme('dark')).toBe(true)
    expect(theme.currentRnTheme()).toBe('dark')
    theme.commitRnTheme('light')
  })
})

describe('切主题重启标记:读即消费,只影响一次', () => {
  it('没有标记时返回 false;写过之后只真一次', async () => {
    const theme = await import('../src/theme/active-tokens')
    const relaunch = new File(Paths.document, RELAUNCH_FILE)
    if (relaunch.exists) relaunch.delete()

    expect(theme.consumeThemeRelaunchMark()).toBe(false)

    relaunch.write('v1:1')
    expect(theme.consumeThemeRelaunchMark()).toBe(true)
    // 第二次必须已经消费掉:否则用户之后每次正常冷启动都会跳过品牌开屏
    expect(theme.consumeThemeRelaunchMark()).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
