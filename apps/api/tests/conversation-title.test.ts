// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../src/utils/ai-service-fetch.js', () => ({ aiServiceFetch: vi.fn() }))

import {
  generateConversationTitle,
  sanitizeGeneratedTitle,
  TITLE_MAX_CHARS,
  DEFAULT_CONVERSATION_TITLE,
} from '../src/utils/conversation-title.js'
import { aiServiceFetch } from '../src/utils/ai-service-fetch.js'
import { resolveDefaultChatModel } from '../src/utils/retired-providers.js'

describe('sanitizeGeneratedTitle(四竞品对齐 V2 #15 会话标题自动生成)', () => {
  it('普通标题原样保留(去首尾空白)', () => {
    expect(sanitizeGeneratedTitle('帮我修复登录 bug')).toBe('帮我修复登录 bug')
    expect(sanitizeGeneratedTitle('  SQLite 迁移方案  ')).toBe('SQLite 迁移方案')
  })

  it('去除成对包裹引号(中英文引号)', () => {
    expect(sanitizeGeneratedTitle('"登录页修复"')).toBe('登录页修复')
    expect(sanitizeGeneratedTitle('“SQLite 迁移”')).toBe('SQLite 迁移')
    expect(sanitizeGeneratedTitle('「标题清洗」')).toBe('标题清洗')
    expect(sanitizeGeneratedTitle("'API 重构'")).toBe('API 重构')
  })

  it('去除「标题:」类前缀', () => {
    expect(sanitizeGeneratedTitle('标题:登录修复')).toBe('登录修复')
    expect(sanitizeGeneratedTitle('Title: Login fix')).toBe('Login fix')
    expect(sanitizeGeneratedTitle('标题：会话标题')).toBe('会话标题')
  })

  it('剥 Markdown 星号与行首编号(脏标记绝不入库)', () => {
    expect(sanitizeGeneratedTitle('**登录修复**')).toBe('登录修复')
    expect(sanitizeGeneratedTitle('1. **登录修复**')).toBe('登录修复')
    expect(sanitizeGeneratedTitle('# **登录修复**')).toBe('登录修复')
  })

  it('思考链残留判废(保持默认标题,不写假标题)', () => {
    expect(sanitizeGeneratedTitle('1. **分析用户的请求: **')).toBeNull()
    expect(sanitizeGeneratedTitle('(think)')).toBeNull()
  })

  it('think 块整段剥掉后保留真标题', () => {
    expect(sanitizeGeneratedTitle('<think>用户想修登录</think>登录页修复')).toBe('登录页修复')
  })

  it('多行输出只取首行', () => {
    expect(sanitizeGeneratedTitle('登录修复\n这是解释\n第二行')).toBe('登录修复')
  })

  it('超长标题硬截断到 TITLE_MAX_CHARS', () => {
    const long = '这是一个非常长的标题超过了二十四个字符的限制需要被截断处理才行啊朋友'
    const result = sanitizeGeneratedTitle(long)
    expect(result).not.toBeNull()
    expect(result!.length).toBe(TITLE_MAX_CHARS)
  })

  it('空/纯空白输入返回 null(调用方静默保持默认标题)', () => {
    expect(sanitizeGeneratedTitle('')).toBeNull()
    expect(sanitizeGeneratedTitle('   \n  ')).toBeNull()
    expect(sanitizeGeneratedTitle('""')).toBeNull() // 仅引号包裹空串
  })

  it('引号必须成对才剥(半边引号不得被削掉)', () => {
    // 2026-11-23:原实现只看"首尾都在引号集合里",`"abc」` 会被误剥成 `abc`
    expect(sanitizeGeneratedTitle('"项目」')).toBe('"项目」')
    expect(sanitizeGeneratedTitle('“项目」')).toBe('“项目」')
  })

  it('超长标题截断不切半个 emoji', () => {
    // TITLE_MAX_CHARS 按码位截,20 个 🚀 恰好占满上限且不留半个代理对
    expect(sanitizeGeneratedTitle('🚀'.repeat(30))).toBe('🚀'.repeat(TITLE_MAX_CHARS))
  })

  it('DEFAULT_CONVERSATION_TITLE 与 DB schema 默认值一致(仅默认标题才被覆盖)', () => {
    expect(DEFAULT_CONVERSATION_TITLE).toBe('新对话')
  })
})

describe('generateConversationTitle 首次失败换兜底模型(2026-12-23)', () => {
  const mockedFetch = vi.mocked(aiServiceFetch)
  const okJson = (body: unknown) => ({
    ok: true,
    status: 200,
    json: async () => body,
  }) as unknown as Response
  const httpFail = (status = 500) => ({
    ok: false,
    status,
    json: async () => ({}),
  }) as unknown as Response
  const modelOf = (callIndex: number): string => {
    // aiServiceFetch(request, path, init) —— init 是第三个参数
    const init = mockedFetch.mock.calls[callIndex]?.[2] as RequestInit | undefined
    return String(JSON.parse(String(init?.body ?? '{}')).model ?? '')
  }

  beforeEach(() => {
    mockedFetch.mockReset()
  })

  it('会话模型是图片模型等整条失败时，换兜底对话模型再试一次并拿到标题', async () => {
    mockedFetch.mockResolvedValueOnce(httpFail(500)).mockResolvedValueOnce(okJson({ content: '修复登录页按钮对齐' }))

    const title = await generateConversationTitle(
      null,
      '帮我把登录页的按钮对齐修一下',
      'swiftapi_image/gpt-image-2',
    )

    expect(title).toBe('修复登录页按钮对齐')
    expect(mockedFetch).toHaveBeenCalledTimes(2)
    expect(modelOf(0)).toBe('swiftapi_image/gpt-image-2')
    expect(modelOf(1)).toBe(resolveDefaultChatModel())
  })

  it('上游回 error/stub 也算整条失败，同样换兜底模型', async () => {
    mockedFetch
      .mockResolvedValueOnce(okJson({ error: true, error_message: 'model not support' }))
      .mockResolvedValueOnce(okJson({ content: '会话标题测试' }))

    const title = await generateConversationTitle(null, '随便聊聊', 'some-non-chat-model')

    expect(title).toBe('会话标题测试')
    expect(mockedFetch).toHaveBeenCalledTimes(2)
  })

  it('首次就成功时不换模型，只调一次', async () => {
    mockedFetch.mockResolvedValueOnce(okJson({ content: '首次就成功' }))

    const title = await generateConversationTitle(null, '帮我看看这个报错', 'glm-5.4')

    expect(title).toBe('首次就成功')
    expect(mockedFetch).toHaveBeenCalledTimes(1)
    expect(modelOf(0)).toBe('glm-5.4')
  })

  it('模型答了但整条是思考残渣时判废，不换模型，首轮用用户原话兜底', async () => {
    mockedFetch.mockResolvedValueOnce(okJson({ content: '1. **分析用户的请求:**' }))

    const title = await generateConversationTitle(null, '帮我把登录页的按钮对齐修一下', 'glm-5.4')

    expect(mockedFetch).toHaveBeenCalledTimes(1)
    expect(title).toBe('帮我把登录页的按钮对齐修一下')
  })

  it('两次都失败时首轮仍用用户原话兜底，绝不返回 null 挂着「新对话」', async () => {
    mockedFetch.mockResolvedValue(httpFail(502))

    const title = await generateConversationTitle(null, '整理一下本周的发布计划', 'swiftapi_image/gpt-image-2')

    expect(mockedFetch).toHaveBeenCalledTimes(2)
    expect(title).toBe('整理一下本周的发布计划')
  })
})
