// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序端 AI 回复风格取数/改语言的单测(2026-12-05)。
 *
 * 守的是这一批里唯一有"写"动作的那条链:设置页改「AI 回答语言」时,
 * `PUT /api/settings/appearance` 收的是**整份快照** —— 只传语言会把另外十几项
 * 风格配置和 Web 的视觉配置一起冲掉。这里逐条钉住:
 *  ① 未预热 ⇒ 指令为空串(请求体与接线前逐字节一致);
 *  ② 拉到快照 ⇒ 只取风格字段,语言真进指令,视觉键被丢掉,并落本地存储;
 *  ③ 改语言 ⇒ 先读后写,别的键一个不少、只覆盖 aiLanguage,并回写缓存;
 *  ④ 写失败 ⇒ 返回 false 且不动缓存(不许界面显示已切、服务端没切)。
 *
 * 取材纪律:走真实 `src/lib/ai-style.ts`,只 mock 两个外部边界
 * (`@tarojs/taro` 存储 与 `@/utils/api-bridge` 网络),不复制任何判据。
 *
 * 为什么不 `vi.resetModules()` 逐用例重来:`@ihui/shared/chat` 的模块图重编译一次
 * 是分钟级(实测 transform 45s),逐用例重载会全部撞 15s 用例超时。改为一份实例 +
 * 有序断言,状态只往前推不清空。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'

const { store, bridge } = vi.hoisted(() => {
  const store = new Map<string, unknown>()
  const bridge = {
    get: vi.fn<(url: string) => Promise<unknown>>(),
    put: vi.fn<(url: string, data?: unknown) => Promise<unknown>>(),
  }
  return { store, bridge }
})

vi.mock('@tarojs/taro', () => ({
  default: {
    getStorageSync: (key: string) => (store.has(key) ? store.get(key) : ''),
    setStorageSync: (key: string, value: unknown) => {
      store.set(key, value)
    },
  },
}))

// 必须用**相对路径**指向同一个文件:`ai-style.ts` 内部是 `import('../utils/api-bridge')`,
// 换成别名 `@/utils/api-bridge` 在这套解析下不保证命中同一模块 id,命中不了就会去加载真的
// 网络层(用例整体等到超时)。`src/lib/__tests__/../../utils/api-bridge` == `src/utils/api-bridge`。
vi.mock('../../utils/api-bridge', () => bridge)

import * as aiStyle from '../ai-style'

beforeEach(() => {
  bridge.get.mockReset()
  bridge.put.mockReset()
})

describe('未预热时不写请求体', () => {
  it('getAiStyleDirective 返回空串,getCachedAiLanguage 返回 undefined', () => {
    expect(aiStyle.getAiStyleDirective()).toBe('')
    expect(aiStyle.getCachedAiLanguage()).toBeUndefined()
  })
})

describe('云端快照只取风格字段', () => {
  it('拉到 aiLanguage=en ⇒ 指令含英文约束,视觉键被丢掉,并落本地存储', () => {
    aiStyle.applyRemoteAppearance({ aiLanguage: 'en', tone: 'professional', primaryColor: '#123456' })

    expect(aiStyle.getCachedAiLanguage()).toBe('en')
    const directive = aiStyle.getAiStyleDirective()
    expect(directive).toContain('Always answer in English.')
    expect(directive).not.toContain('#123456')

    expect(store.size).toBe(1)
    const saved = JSON.parse(String([...store.values()][0])) as Record<string, unknown>
    expect(saved.aiLanguage).toBe('en')
    expect(saved.primaryColor).toBeUndefined()
  })
})

describe('改语言 = 读-改-写,不冲掉别的键', () => {
  it('只覆盖 aiLanguage,其余配置原样回写', async () => {
    bridge.get.mockResolvedValue({ config: { tone: 'friendly', aiOverview: true, aiLanguage: 'en' } })
    bridge.put.mockResolvedValue(undefined)

    const ok = await aiStyle.saveAiLanguage('zh-TW')

    expect(ok).toBe(true)
    expect(bridge.get).toHaveBeenCalledWith('/settings/appearance')
    expect(bridge.put).toHaveBeenCalledTimes(1)
    const [url, payload] = bridge.put.mock.calls[0] as [string, { config: Record<string, unknown> }]
    expect(url).toBe('/settings/appearance')
    expect(payload.config).toEqual({ tone: 'friendly', aiOverview: true, aiLanguage: 'zh-TW' })

    expect(aiStyle.getCachedAiLanguage()).toBe('zh-TW')
    expect(aiStyle.getAiStyleDirective()).toContain('始終使用繁體中文回答。')
  })
})

describe('写失败不许假成功', () => {
  it('PUT 抛错 ⇒ 返回 false,缓存与指令保持原样', async () => {
    bridge.get.mockResolvedValue({ config: { aiLanguage: 'zh-TW' } })
    bridge.put.mockRejectedValue(new Error('network down'))

    const ok = await aiStyle.saveAiLanguage('ko')

    expect(ok).toBe(false)
    expect(aiStyle.getCachedAiLanguage()).toBe('zh-TW')
    expect(aiStyle.getAiStyleDirective()).toContain('始終使用繁體中文回答。')
  })

  it('GET 就失败 ⇒ 一样返回 false,不发 PUT', async () => {
    bridge.get.mockRejectedValue(new Error('401'))

    const ok = await aiStyle.saveAiLanguage('ko')

    expect(ok).toBe(false)
    expect(bridge.put).not.toHaveBeenCalled()
    expect(aiStyle.getCachedAiLanguage()).toBe('zh-TW')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
