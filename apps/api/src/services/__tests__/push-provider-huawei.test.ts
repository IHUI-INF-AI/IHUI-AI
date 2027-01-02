// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 华为 Push V3 服务端契约（2026-11-30 立）。
 *
 * 判据：显式 provider=huawei 的 token 不落入 FCM/Expo；OAuth 用应用级
 * client_secret；消息体是 v1/messages:send 的 token 数组；点击动作/渠道/数据
 * 都进入 android.notification 与 message.data。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateKeyPairSync } from 'node:crypto'
import { env } from 'node:process'

const KEYS = [
  'HUAWEI_PUSH_APP_ID',
  'HUAWEI_PUSH_APP_SECRET',
  'HUAWEI_HARMONY_PUSH_PROJECT_ID',
  'HUAWEI_HARMONY_PUSH_APP_ID',
  'HUAWEI_HARMONY_PUSH_APP_SECRET',
  'HUAWEI_HARMONY_PUSH_TOKEN',
  'HUAWEI_PUSH_SERVICE_ACCOUNT_JSON',
] as const
const saved: Record<string, string | undefined> = {}
for (const key of KEYS) saved[key] = env[key]

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  for (const key of KEYS) {
    if (saved[key] === undefined) delete env[key]
    else env[key] = saved[key]
  }
})

async function sendOnce(responseCode: string, category?: 'IM' | 'WORK' | 'MARKETING') {
  env.HUAWEI_PUSH_APP_ID = '115751745'
  env.HUAWEI_PUSH_APP_SECRET = 'app-level-secret'
  const requests: Array<{ url: string; body?: string }> = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input)
      requests.push({ url, body: String(init?.body ?? '') })
      if (url.includes('/oauth2/v3/token')) {
        return new Response(JSON.stringify({ access_token: 'hw-at', expires_in: 3600 }), {
          status: 200,
        })
      }
      return new Response(
        JSON.stringify({
          code: responseCode,
          msg: responseCode === '80000000' ? 'Success' : 'fail',
          requestId: 'r1',
        }),
        { status: 200 },
      )
    }),
  )
  vi.resetModules()
  const { sendPush } = await import('../push-provider.js')
  const result = await sendPush(
    { token: 'hms-token-1', provider: 'huawei' },
    {
      title: '课程提醒',
      body: '今晚 19:00 开课',
      channelId: 'msg-marimba',
      clickUrl: 'https://www.aizhs.top/notifications',
      data: { kind: 'course', id: 1 },
      ...(category ? { category } : {}),
    },
  )
  return { result, requests }
}

describe('Huawei Push V3', () => {
  it('用应用级 OAuth 凭据发送并保留点击/渠道/数据', async () => {
    const { result, requests } = await sendOnce('80000000')
    expect(result.success).toBe(true)
    expect(result.provider).toBe('huawei')

    const tokenRequest = requests[0]
    expect(tokenRequest?.url).toContain('/oauth2/v3/token')
    expect(tokenRequest?.body).toContain('client_id=115751745')
    expect(tokenRequest?.body).toContain('client_secret=app-level-secret')

    const sendRequest = requests[1]
    expect(sendRequest?.url).toBe('https://push-api.cloud.huawei.com/v1/115751745/messages:send')
    expect(sendRequest?.body).toContain('"token":["hms-token-1"]')
    expect(sendRequest?.body).toContain('"channel_id":"msg-marimba"')
    expect(sendRequest?.body).toContain('"type":2')
    const parsed = JSON.parse(sendRequest?.body ?? '{}') as {
      message?: {
        data?: string
        android?: { category?: string; notification?: { category?: string; importance?: string } }
      }
    }
    expect(parsed.message?.android?.category).toBeUndefined()
    expect(parsed.message?.android?.notification?.category).toBeUndefined()
    expect(parsed.message?.android?.notification?.importance).toBeUndefined()
    expect(JSON.parse(parsed.message?.data ?? '{}')).toMatchObject({ kind: 'course', id: 1 })
  })

  it('category 写入 AndroidConfig.category 下方，并为 IM/WORK 同步声明强提醒 importance=NORMAL', async () => {
    const { result, requests } = await sendOnce('80000000', 'WORK')
    expect(result.success).toBe(true)
    const parsed = JSON.parse(requests[1]?.body ?? '{}') as {
      message?: {
        android?: {
          category?: string
          notification?: { category?: string; importance?: string }
        }
      }
    }
    expect(parsed.message?.android?.category).toBe('WORK')
    expect(parsed.message?.android?.notification?.category).toBeUndefined()
    expect(parsed.message?.android?.notification?.importance).toBe('NORMAL')
  })

  it('MARKETING 不透传强提醒 importance，保持营销消息静默', async () => {
    const { result, requests } = await sendOnce('80000000', 'MARKETING')
    expect(result.success).toBe(true)
    const parsed = JSON.parse(requests[1]?.body ?? '{}') as {
      message?: { android?: { category?: string; notification?: { importance?: string } } }
    }
    expect(parsed.message?.android?.category).toBe('MARKETING')
    expect(parsed.message?.android?.notification?.importance).toBeUndefined()
  })

  it('非成功码按失败返回，不伪造 sent', async () => {
    const { result } = await sendOnce('80300002')
    expect(result.success).toBe(false)
    expect(result.provider).toBe('huawei')
    expect(result.error).toContain('80300002')
  })

  it('并发多台华为 Android 设备冷缓存共享同一次 OAuth 换取', async () => {
    env.HUAWEI_PUSH_APP_ID = '115751745'
    env.HUAWEI_PUSH_APP_SECRET = 'app-level-secret'
    const urls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown) => {
        const url = String(input)
        urls.push(url)
        if (url.includes('/oauth2/v3/token')) {
          await new Promise((resolve) => setTimeout(resolve, 20))
          return new Response(JSON.stringify({ access_token: 'hw-at', expires_in: 3600 }), {
            status: 200,
          })
        }
        return new Response(JSON.stringify({ code: '80000000', msg: 'Success', requestId: 'r1' }), {
          status: 200,
        })
      }),
    )
    vi.resetModules()
    const { sendPushBatch } = (await import('../push-provider.js')) as unknown as {
      sendPushBatch: (
        targets: Array<{ token: string; provider: 'huawei' }>,
        msg: Record<string, unknown>,
      ) => Promise<Array<{ success: boolean }>>
    }

    const results = await sendPushBatch(
      [
        { token: 'hms-token-a', provider: 'huawei' },
        { token: 'hms-token-b', provider: 'huawei' },
      ],
      { title: 't', body: 'b' },
    )
    expect(results.every((r) => r.success)).toBe(true)
    expect(urls.filter((u) => u.includes('/oauth2/v3/token')).length).toBe(1)
    expect(urls.filter((u) => u.includes('messages:send')).length).toBe(2)
  })
  it('访问令牌过期（80200003）时清缓存重换一次并重试成功', async () => {
    env.HUAWEI_PUSH_APP_ID = '115751745'
    env.HUAWEI_PUSH_APP_SECRET = 'app-level-secret'
    let tokenCalls = 0
    const sendAuths: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/oauth2/v3/token')) {
          tokenCalls += 1
          return new Response(
            JSON.stringify({ access_token: `hw-at-${tokenCalls}`, expires_in: 3600 }),
            { status: 200 },
          )
        }
        const headers = init?.headers as Record<string, string> | undefined
        sendAuths.push(headers?.Authorization ?? '')
        const expired = sendAuths.length === 1
        return new Response(
          JSON.stringify({
            code: expired ? '80200003' : '80000000',
            msg: expired ? 'token expired' : 'Success',
            requestId: 'r-expired-retry',
          }),
          { status: expired ? 401 : 200 },
        )
      }),
    )
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const result = await sendPush(
      { token: 'hms-token-expired', provider: 'huawei' },
      { title: 't', body: 'b' },
    )
    expect(result.success).toBe(true)
    expect(result.messageId).toBe('r-expired-retry')
    expect(tokenCalls).toBe(2)
    expect(sendAuths).toEqual(['Bearer hw-at-1', 'Bearer hw-at-2'])
  })
})

describe('Huawei HarmonyOS Push Kit V3', () => {
  it('走 v3/{projectId}、push-type:0、Harmony notification 结构', async () => {
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID = '461323198430636223'
    env.HUAWEI_HARMONY_PUSH_TOKEN = 'harmony-jwt'
    delete env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON
    // 用 RequestInit['headers'] 而不是全局 HeadersInit：本包 tsconfig lib 只开 ES2023，
    // 没有 DOM 环境，直接写 HeadersInit 会 TS2304；这条断言只关心抓到的请求快照。
    const requests: Array<{ url: string; headers?: RequestInit['headers']; body?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, init?: RequestInit) => {
        requests.push({
          url: String(input),
          headers: init?.headers,
          body: String(init?.body ?? ''),
        })
        return new Response(
          JSON.stringify({ code: '80000000', msg: 'Success', requestId: 'hr1' }),
          {
            status: 200,
          },
        )
      }),
    )
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const result = await sendPush(
      { token: 'harmony-token-1', provider: 'huawei-harmony' },
      {
        title: '课程提醒',
        body: '今晚 19:00 开课',
        clickUrl: 'https://www.aizhs.top/notifications',
        data: { kind: 'course', id: 1 },
        category: 'WORK',
      },
    )
    expect(result.success).toBe(true)
    expect(result.provider).toBe('huawei-harmony')
    expect(requests[0]?.url).toBe(
      'https://push-api.cloud.huawei.com/v3/461323198430636223/messages:send',
    )
    expect(requests[0]?.headers).toMatchObject({ 'push-type': '0' })
    const body = JSON.parse(requests[0]?.body ?? '{}') as {
      payload?: { notification?: { clickAction?: Record<string, unknown> }; extraData?: string }
      target?: { token?: string[] }
    }
    expect(body.target?.token).toEqual(['harmony-token-1'])
    expect(body.payload?.notification?.clickAction).toMatchObject({
      actionType: 1,
      action: 'ihui.push.open',
      uri: 'ihui://push',
    })
    expect((body.payload?.notification as { category?: string } | undefined)?.category).toBe('WORK')
    expect(JSON.parse(body.payload?.extraData ?? '{}')).toMatchObject({ kind: 'course', id: 1 })
  })

  it('未传 category 的 Harmony 消息回落 MARKETING，不再全局写死 IM', async () => {
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID = '461323198430636223'
    env.HUAWEI_HARMONY_PUSH_TOKEN = 'harmony-jwt'
    delete env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON
    const requests: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: unknown, init?: RequestInit) => {
        requests.push(String(init?.body ?? ''))
        return new Response(
          JSON.stringify({ code: '80000000', msg: 'Success', requestId: 'hr3' }),
          { status: 200 },
        )
      }),
    )
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const result = await sendPush(
      { token: 'harmony-token-3', provider: 'huawei-harmony' },
      { title: '运营活动', body: '新功能上线' },
    )
    expect(result.success).toBe(true)
    const body = JSON.parse(requests[0] ?? '{}') as {
      payload?: { notification?: { category?: string } }
    }
    expect(body.payload?.notification?.category).toBe('MARKETING')
  })

  it('HarmonyOS 用独立服务账号 JWT 换 token，不复用 Android、不回落 OAuth', async () => {
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID = '461323198430636223'
    delete env.HUAWEI_HARMONY_PUSH_TOKEN
    delete env.HUAWEI_HARMONY_PUSH_APP_ID
    delete env.HUAWEI_HARMONY_PUSH_APP_SECRET
    // HarmonyOS v3 只认服务账号 PS256 JWT；OAuth Access Token 会返回 80200001
    // （实现见 getHuaweiHarmonyAccessToken 的注释）。这里用真 RSA 私钥签一枚可验签的 JWT。
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    })
    env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON = JSON.stringify({
      project_id: '461323198430636223',
      key_id: 'harmony-key-id',
      private_key: privateKey,
      sub_account: 'harmony-sub-account',
      token_uri: 'https://oauth-login.cloud.huawei.com/oauth2/v3/token',
    })
    const requests: Array<{
      url: string
      body?: string
      headers?: RequestInit['headers']
    }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: unknown, init?: RequestInit) => {
        requests.push({
          url: String(input),
          body: String(init?.body ?? ''),
          headers: init?.headers,
        })
        return new Response(
          JSON.stringify({ code: '80000000', msg: 'Success', requestId: 'hr2' }),
          { status: 200 },
        )
      }),
    )
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const result = await sendPush(
      { token: 'harmony-token-2', provider: 'huawei-harmony' },
      { title: 't', body: 'b' },
    )
    expect(result.success).toBe(true)
    // 不再先打 OAuth 端点:应只有一条消息发送请求
    expect(requests).toHaveLength(1)
    expect(requests[0]?.url).toBe(
      'https://push-api.cloud.huawei.com/v3/461323198430636223/messages:send',
    )
    const auth = (requests[0]?.headers as Record<string, string> | undefined)?.Authorization
    expect(auth).toMatch(/^Bearer eyJ/)
    const jwt = String(auth).replace(/^Bearer /, '')
    const [, payloadB64] = jwt.split('.')
    const payload = JSON.parse(Buffer.from(String(payloadB64), 'base64url').toString('utf8')) as {
      iss?: string
      aud?: string
    }
    expect(payload.iss).toBe('harmony-sub-account')
    expect(payload.aud).toBe('https://oauth-login.cloud.huawei.com/oauth2/v3/token')
    const header = JSON.parse(
      Buffer.from(jwt.split('.')[0] ?? '', 'base64url').toString('utf8'),
    ) as { alg?: string; kid?: string }
    expect(header).toMatchObject({ alg: 'PS256', kid: 'harmony-key-id' })
  })

  it('未配置项目 ID 时明确失败，不回落 Android v1', async () => {
    delete env.HUAWEI_HARMONY_PUSH_PROJECT_ID
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const result = await sendPush(
      { token: 'harmony-token-1', provider: 'huawei-harmony' },
      { title: 't', body: 'b' },
    )
    expect(result.success).toBe(false)
    expect(result.error).toContain('HUAWEI_HARMONY_PUSH_PROJECT_ID')
  })

  it('HTTP 400 仍解析业务码：80300007 tokenFormatError 才判为失效 token', async () => {
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID = '461323198430636223'
    env.HUAWEI_HARMONY_PUSH_TOKEN = 'harmony-jwt'
    delete env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              code: '80300007',
              msg: JSON.stringify({
                failure: 1,
                illegalTokens: { tokenFormatError: ['harmony-token-1'] },
              }),
              requestId: 'hr-dead',
            }),
            { status: 400 },
          ),
      ),
    )
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const { isDeadPushTokenError } = await import('../push-token-error.js')
    const result = await sendPush(
      { token: 'harmony-token-1', provider: 'huawei-harmony' },
      { title: 't', body: 'b' },
    )
    expect(result.success).toBe(false)
    expect(result.error).toContain('Huawei Harmony code=80300007')
    expect(isDeadPushTokenError(result.error)).toBe(true)
  })

  it('80300007 noPushTypeRight 是全局权益问题，不当成失效 token', async () => {
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID = '461323198430636223'
    env.HUAWEI_HARMONY_PUSH_TOKEN = 'harmony-jwt'
    delete env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              code: '80300007',
              msg: JSON.stringify({
                failure: 1,
                illegalTokens: { noPushTypeRight: ['harmony-token-1'] },
              }),
              requestId: 'hr-right',
            }),
            { status: 200 },
          ),
      ),
    )
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const { isDeadPushTokenError } = await import('../push-token-error.js')
    const result = await sendPush(
      { token: 'harmony-token-1', provider: 'huawei-harmony' },
      { title: 't', body: 'b' },
    )
    expect(result.success).toBe(false)
    expect(isDeadPushTokenError(result.error)).toBe(false)
  })

  it('80100000 按 msg.success/failure 区分真正成功与失效 token', async () => {
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID = '461323198430636223'
    env.HUAWEI_HARMONY_PUSH_TOKEN = 'harmony-jwt'
    delete env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON
    let call = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        call += 1
        return new Response(
          JSON.stringify({
            code: '80100000',
            msg:
              call === 1
                ? JSON.stringify({ success: 1, failure: 0 })
                : JSON.stringify({
                    failure: 1,
                    illegalTokens: { tokenFormatError: ['harmony-token-1'] },
                  }),
            requestId: `hr-part-${call}`,
          }),
          { status: 200 },
        )
      }),
    )
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const { isDeadPushTokenError } = await import('../push-token-error.js')
    const ok = await sendPush(
      { token: 'harmony-token-1', provider: 'huawei-harmony' },
      { title: 't', body: 'b' },
    )
    expect(ok.success).toBe(true)
    const failed = await sendPush(
      { token: 'harmony-token-1', provider: 'huawei-harmony' },
      { title: 't', body: 'b' },
    )
    expect(failed.success).toBe(false)
    expect(isDeadPushTokenError(failed.error)).toBe(true)
  })

  it('80200005 JWT 过期时清缓存重签并重试一次', async () => {
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID = '461323198430636223'
    delete env.HUAWEI_HARMONY_PUSH_TOKEN
    delete env.HUAWEI_HARMONY_PUSH_APP_ID
    delete env.HUAWEI_HARMONY_PUSH_APP_SECRET
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    })
    env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON = JSON.stringify({
      project_id: '461323198430636223',
      key_id: 'harmony-key-id',
      private_key: privateKey,
      sub_account: 'harmony-sub-account',
      token_uri: 'https://oauth-login.cloud.huawei.com/oauth2/v3/token',
    })
    const auths: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_input: unknown, init?: RequestInit) => {
        auths.push(
          String((init?.headers as Record<string, string> | undefined)?.Authorization ?? ''),
        )
        const expired = auths.length === 1
        return new Response(
          JSON.stringify({
            code: expired ? '80200005' : '80000000',
            msg: expired ? 'Jwt token expired.' : 'Success',
            requestId: 'hr-retry',
          }),
          { status: 200 },
        )
      }),
    )
    vi.resetModules()
    const { sendPush } = await import('../push-provider.js')
    const result = await sendPush(
      { token: 'harmony-token-retry', provider: 'huawei-harmony' },
      { title: 't', body: 'b' },
    )
    expect(result.success).toBe(true)
    expect(auths).toHaveLength(2)
    expect(auths[0]).not.toBe(auths[1])
  })

  it('仅配置 OAuth AppId/Secret 不算已配置，必须提供服务账号 JWT 或静态令牌', async () => {
    env.HUAWEI_HARMONY_PUSH_PROJECT_ID = '461323198430636223'
    env.HUAWEI_HARMONY_PUSH_APP_ID = 'harmony-app-id'
    env.HUAWEI_HARMONY_PUSH_APP_SECRET = 'harmony-app-secret'
    env.HUAWEI_PUSH_APP_ID = '115751745'
    env.HUAWEI_PUSH_APP_SECRET = 'app-level-secret'
    delete env.HUAWEI_PUSH_SERVICE_ACCOUNT_JSON
    delete env.HUAWEI_HARMONY_PUSH_TOKEN
    vi.resetModules()
    const { isHuaweiHarmonyPushConfigured } = await import('../push-provider.js')
    expect(isHuaweiHarmonyPushConfigured()).toBe(false)
    env.HUAWEI_HARMONY_PUSH_TOKEN = 'harmony-jwt'
    expect(isHuaweiHarmonyPushConfigured()).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
