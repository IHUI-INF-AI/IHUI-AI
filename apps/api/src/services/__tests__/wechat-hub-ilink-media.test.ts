// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * iLink 媒体发送协议级回归（真实 HTTP 形状，mock 传输层）：
 * 下载 → getuploadurl → AES-128-ECB 加密上传 CDN → sendmessage item。
 * 真机发送仍需已登录 bot；本用例保证 token 就绪后的协议字段不漂移。
 */

import { createDecipheriv } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ILINK_PROACTIVE_ROUND_BUDGET,
  IlinkAdapter,
  isIlinkPollTimeoutError,
} from '../wechat-hub/ilink-adapter'

const MEDIA_BYTES = Buffer.from('fake-image-bytes-1234567890')

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('isIlinkPollTimeoutError', () => {
  it('把长轮询超时识别为可重试边界，不写账号错误态', () => {
    expect(isIlinkPollTimeoutError('The operation was aborted due to timeout')).toBe(true)
    expect(isIlinkPollTimeoutError('TimeoutError: timeout')).toBe(true)
    expect(isIlinkPollTimeoutError('iLink POST getupdates HTTP 401: unauthorized')).toBe(false)
  })
})

describe('IlinkAdapter.sendMedia 协议', () => {
  it('按 AES-128-ECB 加密上传并组装 image_item', async () => {
    const calls: Array<{ url: string; body: string | null }> = []
    let aeskeyHex = ''
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, init?: RequestInit) => {
        const url = String(input)
        const body =
          init?.body instanceof Buffer
            ? init.body.toString('base64')
            : typeof init?.body === 'string'
              ? init.body
              : null
        calls.push({ url, body })
        if (url.endsWith('/a.png')) {
          return new Response(new Uint8Array(MEDIA_BYTES), { status: 200 })
        }
        if (url.includes('getuploadurl')) {
          const parsed = JSON.parse(String(init?.body)) as { aeskey: string }
          aeskeyHex = parsed.aeskey
          return new Response(JSON.stringify({ upload_param: 'upload-token' }), { status: 200 })
        }
        if (url.includes('/upload?')) {
          return new Response(null, {
            status: 200,
            headers: { 'x-encrypted-param': 'download-token' },
          })
        }
        if (url.includes('sendmessage')) {
          return new Response('{"ret":0,"code":0,"message_id":7530650797550515288}', {
            status: 200,
          })
        }
        throw new Error(`unexpected fetch ${url}`)
      }),
    )

    const adapter = new IlinkAdapter()
    ;(adapter as unknown as { token: string }).token = 'bot-token'
    const result = await adapter.sendMedia('wxid-target', {
      kind: 'image',
      url: 'https://example.com/a.png',
    })

    expect(result.ok).toBe(true)
    expect(result.platformMessageId).toBe('7530650797550515288')
    expect(aeskeyHex).toMatch(/^[0-9a-f]{32}$/)

    const upload = calls.find((item) => item.url.includes('/upload?'))
    expect(upload?.body).toBeTruthy()
    const ciphertext = Buffer.from(upload?.body ?? '', 'base64')
    const decipher = createDecipheriv('aes-128-ecb', Buffer.from(aeskeyHex, 'hex'), null)
    const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()])
    expect(plain.equals(MEDIA_BYTES)).toBe(true)

    const sendCall = calls.find((item) => item.url.includes('sendmessage'))
    const sendBody = JSON.parse(sendCall?.body ?? '{}') as {
      msg: {
        item_list: Array<{
          type: number
          image_item: { media: { aes_key: string; encrypt_type: number } }
        }>
      }
    }
    const item = sendBody.msg.item_list[0]
    expect(item?.type).toBe(2)
    expect(item?.image_item.media.encrypt_type).toBe(1)
    expect(item?.image_item.media.aes_key).toBe(Buffer.from(aeskeyHex, 'ascii').toString('base64'))
  })
})

describe('IlinkAdapter 扫码登录', () => {
  it('取码后持续轮询，确认即落 token 并转在线', async () => {
    vi.useFakeTimers()
    const credentials: Array<Record<string, string>> = []
    const statuses: string[] = []
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input)
      if (url.includes('get_bot_qrcode')) {
        return new Response(
          JSON.stringify({ qrcode: 'qr-login', qrcode_img_content: 'https://qr.test/1' }),
          { status: 200 },
        )
      }
      if (url.includes('get_qrcode_status')) {
        return new Response(JSON.stringify({ status: 'confirmed', bot_token: 'bot-token' }), {
          status: 200,
        })
      }
      if (url.includes('getupdates')) return new Promise<Response>(() => {})
      throw new Error(`unexpected fetch ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const adapter = new IlinkAdapter()
    await adapter.connect({
      account: {
        id: 'acc-ilink',
        userId: 'user-1',
        label: 'iLink',
        backend: 'ilink',
        status: 'disconnected',
        credentials: {},
        cursor: null,
        metadata: {},
        allowlistEnabled: false,
      },
      onEvent: async () => {},
      onStatus: async (status) => {
        statuses.push(status)
      },
      onCursor: async () => {},
      onCredentials: async (patch) => {
        credentials.push(patch)
      },
      onMetadata: async () => {},
      logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
    })

    expect(adapter.getQrCode()?.qrcode).toBe('qr-login')
    expect(adapter.getQrCode()?.imageUrl).toMatch(/^data:image\/png;base64,/)
    expect(statuses).toContain('awaiting_scan')
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('get_qrcode_status'))).toBe(
      false,
    )

    await vi.advanceTimersByTimeAsync(2_500)
    expect(adapter.getStatus()).toBe('online')
    expect(credentials[0]).toEqual({ token: 'bot-token' })
    expect(adapter.getQrCode()).toBeNull()

    await adapter.disconnect()
    vi.useRealTimers()
  })
})

describe('IlinkAdapter 主动推送健康度', () => {
  function makeAdapter(initialPushHealth?: Record<string, unknown>) {
    const patches: Array<Record<string, unknown>> = []
    const adapter = new IlinkAdapter()
    const internal = adapter as unknown as {
      token: string
      contacts: Record<string, { contextToken: string }>
      ctx: Record<string, unknown>
    }
    internal.token = 'bot-token'
    internal.ctx = {
      account: {
        id: 'acc-ilink',
        userId: 'user-1',
        label: 'iLink',
        backend: 'ilink',
        status: 'online',
        credentials: { token: 'bot-token' },
        cursor: null,
        metadata: initialPushHealth ? { pushHealth: initialPushHealth } : {},
        allowlistEnabled: false,
      },
      onEvent: async () => {},
      onStatus: async () => {},
      onCursor: async () => {},
      onCredentials: async () => {},
      onMetadata: async (patch: Record<string, unknown>) => {
        patches.push(patch)
      },
      logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
    }
    return { adapter, internal, patches }
  }

  it('没有上下文令牌时本地拒绝并标记主动推送待续期，不白发请求', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { adapter, patches } = makeAdapter()

    const result = await adapter.sendText('wxid-target', '你好')

    expect(result.status).toBe('local-rejected')
    expect(result.rejectedBy).toBe('ilink-context-token-missing')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(patches[0]?.pushHealth).toMatchObject({ ready: false })
    expect(String((patches[0]?.pushHealth as { reason?: string }).reason)).toContain('上下文')
  })

  it('平台返回 prepare failed 时标记主动推送不可用，不假装在线可用', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ ret: -2, errmsg: 'prepare failed' }), { status: 200 }),
      ),
    )
    const { adapter, internal, patches } = makeAdapter()
    internal.contacts['wxid-target'] = { contextToken: 'ctx-token' }

    const result = await adapter.sendText('wxid-target', '通知正文')

    expect(result.status).toBe('business-rejected')
    expect(result.reason).toBe('prepare failed')
    expect(patches.at(-1)?.pushHealth).toMatchObject({ ready: false })
    expect(String((patches.at(-1)?.pushHealth as { reason?: string }).reason)).toContain('过期')
  })

  it('发送成功后把主动推送健康度恢复为可用', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ ret: 0, code: 0, message_id: 7540283586558291080 }), {
            status: 200,
          }),
      ),
    )
    const { adapter, internal, patches } = makeAdapter({
      ready: false,
      reason: '旧上下文已过期',
    })
    internal.contacts['wxid-target'] = { contextToken: 'ctx-token' }

    const result = await adapter.sendText('wxid-target', '恢复了')

    expect(result.status).toBe('delivered')
    // 成功后会再落一次本轮计数(pushRoundSent)，所以按字段找最近一次健康度回写而不是取最后一条。
    const healthPatches = patches.filter((patch) => 'pushHealth' in patch)
    expect(healthPatches.at(-1)?.pushHealth).toMatchObject({ ready: true, reason: null })
  })
})

describe('IlinkAdapter 主动消息轮次额度守卫', () => {
  function makeAdapter(roundSent: number) {
    const patches: Array<Record<string, unknown>> = []
    const adapter = new IlinkAdapter()
    const internal = adapter as unknown as {
      token: string
      roundSent: number
      contacts: Record<string, { contextToken: string }>
      ctx: Record<string, unknown>
      parseInbound: (message: Record<string, unknown>) => unknown
    }
    internal.token = 'bot-token'
    internal.roundSent = roundSent
    internal.contacts['wxid-target'] = { contextToken: 'ctx-token' }
    internal.ctx = {
      account: {
        id: 'acc-ilink',
        userId: 'user-1',
        label: 'iLink',
        backend: 'ilink',
        status: 'online',
        credentials: { token: 'bot-token' },
        cursor: null,
        metadata: {},
        allowlistEnabled: false,
      },
      onEvent: async () => {},
      onStatus: async () => {},
      onCursor: async () => {},
      onCredentials: async () => {},
      onMetadata: async (patch: Record<string, unknown>) => {
        patches.push(patch)
      },
      logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
    }
    return { adapter, internal, patches }
  }

  it('发满自留额度后本地拦下，不打平台接口也不把推送健康度判死', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { adapter, patches } = makeAdapter(ILINK_PROACTIVE_ROUND_BUDGET)

    const result = await adapter.sendText('wxid-target', '通知正文')

    expect(result.ok).toBe(false)
    expect(result.status).toBe('business-rejected')
    expect(result.rejectedBy).toBe('ilink-round-budget')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(patches.some((patch) => 'pushHealth' in patch)).toBe(false)
  })

  it('发送成功后本轮计数 +1 并落库，下一次到线即拦', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ ret: 0, code: 0, message_id: 7540283586558291080 }), {
            status: 200,
          }),
      ),
    )
    const { adapter, internal, patches } = makeAdapter(ILINK_PROACTIVE_ROUND_BUDGET - 1)

    const result = await adapter.sendText('wxid-target', '本轮第 8 条')

    expect(result.ok).toBe(true)
    expect(internal.roundSent).toBe(ILINK_PROACTIVE_ROUND_BUDGET)
    expect(patches.at(-1)?.pushRoundSent).toBe(ILINK_PROACTIVE_ROUND_BUDGET)
  })

  it('收到带上下文令牌的入站消息后本轮计数清零并落库', () => {
    const { internal, patches } = makeAdapter(ILINK_PROACTIVE_ROUND_BUDGET)

    internal.parseInbound({
      message_id: '7540283586558291081',
      from_user_id: 'wxid-target',
      context_token: 'ctx-new',
      item_list: [{ type: 1, text_item: { text: '1' } }],
    })

    expect(internal.roundSent).toBe(0)
    expect(patches.at(-1)?.pushRoundSent).toBe(0)
  })
})

describe('IlinkAdapter 长轮询状态自愈', () => {
  it('连续 3 次失败写成 error 后，轮询恢复成功必须回写 online', async () => {
    vi.useFakeTimers()
    const statuses: string[] = []
    let polls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input)
        if (!url.includes('getupdates')) throw new Error(`unexpected fetch ${url}`)
        polls += 1
        if (polls <= 3) throw new Error('fetch failed')
        if (polls === 4) {
          return new Response(
            JSON.stringify({ ret: 0, code: 0, msgs: [], get_updates_buf: 'cursor-1' }),
            { status: 200 },
          )
        }
        // 第 5 轮起挂起：模拟真实长轮询 hold，避免成功即立刻再发下一轮。
        return new Promise<Response>((resolve) => {
          setTimeout(
            () =>
              resolve(
                new Response(JSON.stringify({ ret: 0, code: 0, msgs: [] }), { status: 200 }),
              ),
            60_000,
          )
        })
      }),
    )

    const adapter = new IlinkAdapter()
    await adapter.connect({
      account: {
        id: 'acc-ilink',
        userId: 'user-1',
        label: 'iLink',
        backend: 'ilink',
        status: 'disconnected',
        credentials: { token: 'bot-token' },
        cursor: null,
        metadata: {},
        allowlistEnabled: false,
      },
      onEvent: async () => {},
      onStatus: async (status) => {
        statuses.push(status)
      },
      onCursor: async () => {},
      onCredentials: async () => {},
      onMetadata: async () => {},
      logger: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
    })

    await vi.advanceTimersByTimeAsync(10) // 第 1 次失败（2s 退避）
    await vi.advanceTimersByTimeAsync(2_000) // 第 2 次失败（4s 退避）
    await vi.advanceTimersByTimeAsync(4_000) // 第 3 次失败 → error（6s 退避）
    expect(adapter.getStatus()).toBe('error')
    expect(statuses.at(-1)).toBe('error')

    await vi.advanceTimersByTimeAsync(6_000) // 第 4 次成功 → 必须当场回 online
    expect(adapter.getStatus()).toBe('online')
    expect(statuses.at(-1)).toBe('online')

    await adapter.disconnect()
    await vi.advanceTimersByTimeAsync(60_000)
    vi.useRealTimers()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
