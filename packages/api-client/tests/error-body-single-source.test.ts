// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 非 2xx 响应体的派生逻辑原先在 client.ts 里有**三份副本**,而且已经漂成三个不同答案:
//   - 兜底文案一份全角括号、一份半角;
//   - `message` 与 `detail` 的优先级一份 message 优先、另一份 detail 覆盖;
//   - SSE 那一腿完全不做空白判定,`text ||` 让一个空格的 body 原样进 Error.message。
// 空白 body 不是格式洁癖:nginx 的空 404、被裁过的错误页都返回长度 1 的空白,调用方普遍写
// `showToast(res.error || t('…'))` —— 同一个 `||` 兜不住 truthy 的空白,真机拍到过
// 一个只有图标、没有文字的深色方块。
//
// 现在只有一份实现 `deriveFailureFromBody`,三条腿都从这里取。本文件的职责:
//   ① 出口自身的行为契约(优先级 / 兜底 / 非 JSON / errorCode);
//   ② **三条腿同形** —— 只测出口不够,还得证明每条腿真从它取值且拿到的答案一致;
//   ③ 源码级形状锁 —— 散落副本不得再被写回来(判"有没有第二份实现",不判"我这次改了几行")。
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import {
  deriveFailureFromBody,
  fetchAiServiceJson,
  fetchApi,
  fetchText,
  listMyGoals,
  setBaseUrl,
  setStreamBaseUrl,
  streamChat,
} from '../src/client.js'
import { setTransport, type Transport } from '../src/transport.js'

const CLIENT_SRC = fileURLToPath(new URL('../src/client.ts', import.meta.url))

function respond(status: number, body: string) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    text: async () => body,
    json: async () => JSON.parse(body),
  }
}

describe('① 唯一出口的行为契约', () => {
  it('空白 body ⇒ 走兜底文案,兜底串带状态码(全角括号是下游 getSSEErrorInfo 认的形态之一)', () => {
    expect(deriveFailureFromBody(' ', 500)).toEqual({ message: '请求失败（500）' })
    expect(deriveFailureFromBody('', 404).message).toContain('404')
  })

  it('message 优先于 detail(自家 api 契约是 {code,message,data};detail 只作 FastAPI 透传的补位)', () => {
    const r = deriveFailureFromBody(JSON.stringify({ message: '额度不足', detail: 'quota' }), 400)
    expect(r.message).toBe('额度不足')
  })

  it('只有 detail 时用它 —— 否则 toast 会显示整段原始 JSON 文本', () => {
    const r = deriveFailureFromBody(JSON.stringify({ detail: '字段校验失败' }), 422)
    expect(r.message).toBe('字段校验失败')
  })

  it('message 是空白 ⇒ 不得当成有效文案,继续找 detail,再落兜底', () => {
    expect(deriveFailureFromBody(JSON.stringify({ message: '   ' }), 400).message).not.toBe('   ')
    expect(
      deriveFailureFromBody(JSON.stringify({ message: '  ', detail: '名称重复' }), 400),
    ).toEqual({ message: '名称重复' })
  })

  it('errorCode 一并取出;非 JSON 普通文本保留原文不抛错', () => {
    expect(
      deriveFailureFromBody(JSON.stringify({ message: 'm', errorCode: 'RATE_LIMIT' }), 429),
    ).toEqual({ message: 'm', errorCode: 'RATE_LIMIT' })
    expect(deriveFailureFromBody('Forbidden', 403).message).toBe('Forbidden')
  })

  it('付费拦截响应保留渠道与模型元信息,顶层与 detail 两种形态都认', () => {
    const top = deriveFailureFromBody(
      JSON.stringify({
        message: '平台付费模型「qwen-plus」尚未获得管理员授权，已拦截',
        errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
        providerCode: 'dashscope',
        modelId: 'qwen-plus',
      }),
      403,
    )
    expect(top).toMatchObject({
      errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
      providerCode: 'dashscope',
      modelId: 'qwen-plus',
    })

    const nested = deriveFailureFromBody(
      JSON.stringify({
        detail: {
          message: '平台付费模型「wanx-v1」尚未获得管理员授权，已拦截',
          errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
          providerCode: 'dashscope',
          model_id: 'wanx-v1',
        },
      }),
      403,
    )
    expect(nested).toMatchObject({
      errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
      providerCode: 'dashscope',
      modelId: 'wanx-v1',
    })

    const multi = deriveFailureFromBody(
      JSON.stringify({
        message: '平台付费模型「qwen-plus」尚未获得管理员授权，已拦截',
        errorCode: 'PAID_CHANNEL_NOT_AUTHORIZED',
        providerCode: 'dashscope',
        modelId: 'qwen-plus',
        requiredModels: [
          { providerCode: 'dashscope', model_id: 'qwen-plus' },
          { providerCode: 'dashscope', modelId: 'wanx-v1' },
          { providerCode: 'dashscope', modelId: 'wan2.5-t2v-plus' },
        ],
      }),
      403,
    )
    expect(multi.requiredModels).toEqual([
      { providerCode: 'dashscope', modelId: 'qwen-plus' },
      { providerCode: 'dashscope', modelId: 'wanx-v1' },
      { providerCode: 'dashscope', modelId: 'wan2.5-t2v-plus' },
    ])
  })

  // 2026-12-12(门 73):FastAPI 透传族的第三种写法是 `{detail:{code,message}}` —— 结论码住在
  // `detail.code` 而不是 `detail.errorCode`(实测样本 `/api/master/schedule` 的
  // `{detail:{code:'SCHEDULE_QUOTA_REACHED'}}`)。旧实现只认 errorCode ⇒ 端上想给友好文案
  // 只能自己再解析一遍 detail,而这正是本文件要拦的"第二份派生逻辑"。
  it('detail.code 也认 —— 否则端上按结论格分流时会退化成解析原始 JSON', () => {
    const r = deriveFailureFromBody(
      JSON.stringify({ detail: { code: 'SCHEDULE_QUOTA_REACHED', message: '配额已满' } }),
      409,
    )
    expect(r.message).toBe('配额已满')
    expect(r.errorCode).toBe('SCHEDULE_QUOTA_REACHED')
  })

  it('同名两处都给时 detail.errorCode 优先于 detail.code(链:顶层 > errorCode > code)', () => {
    const r = deriveFailureFromBody(
      JSON.stringify({ detail: { errorCode: 'RATE_LIMIT', code: 'FALLBACK_CODE' } }),
      429,
    )
    expect(r.errorCode).toBe('RATE_LIMIT')
  })

  it('detail.code 是空白串 ⇒ 不当中结论码(与 message 的 trim 守卫同一取向)', () => {
    const r = deriveFailureFromBody(JSON.stringify({ detail: { code: '   ' } }), 400)
    expect(r.errorCode).toBeUndefined()
  })
})

describe('② 三条腿必须给出同一个答案', () => {
  beforeEach(() => {
    setBaseUrl('http://localhost:8803')
    setStreamBaseUrl('http://localhost:8803')
  })

  afterEach(() => {
    setTransport(undefined as unknown as Transport)
    vi.unstubAllGlobals()
  })

  it('腿 1 fetchApi:空白 body ⇒ 非空 error + status 仍在', async () => {
    setTransport(vi.fn(async () => respond(404, ' ')) as unknown as Transport)
    const r = await fetchApi('/api/plaza/list')
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.error).toBe('请求失败（404）')
      expect(r.status).toBe(404)
    }
  })

  it('腿 2 fetchAiServiceJson:同一条 body 得到同一句文案(漂之前这里是半角括号)', async () => {
    setTransport(vi.fn(async () => respond(404, ' ')) as unknown as Transport)
    const r = await fetchAiServiceJson('/mcp/tools')
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error).toBe('请求失败（404）')
  })

  it('腿 3 streamChat:SSE 那一腿原先完全不 trim,空白 body 会抛出 message 为空的 Error', async () => {
    const fetchMock = vi.fn(async () => respond(502, '  '))
    vi.stubGlobal('fetch', fetchMock)
    const promise = streamChat({
      model: 'test-model',
      messages: [{ role: 'user', content: 'hi' }],
      maxRetries: 0,
    } as unknown as Parameters<typeof streamChat>[0])
    const err = await promise.catch((e: unknown) => e)
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).name).toBe('SSEError')
    expect((err as Error).message.trim()).not.toBe('')
    expect((err as Error).message).toContain('502')
    // 状态码仍走结构化字段,不靠文案正则(守门 135 同一条取向)
    expect((err as Error & { code?: number }).code).toBe(502)
  })

  it('腿 3 对照:body 自带文案时按 SSE 约定追加 `（status）`,且已含状态码就不重复追加', async () => {
    const fetchMock = vi.fn(async () =>
      respond(401, JSON.stringify({ message: 'Invalid or expired token' })),
    )
    vi.stubGlobal('fetch', fetchMock)
    const err = await streamChat({
      model: 'test-model',
      messages: [{ role: 'user', content: 'hi' }],
      maxRetries: 0,
    } as unknown as Parameters<typeof streamChat>[0]).catch((e: unknown) => e)
    expect((err as Error).message).toBe('Invalid or expired token（401）')
  })
})

describe('②-b 机器错误页绝不当用户文案(2026-12-18 www 530 整页 HTML 事故)', () => {
  const CF_HTML_530 =
    '<!doctype html><html lang="en"><head><title>Cloudflare Tunnel error | www.aizhs.top</title></head>' +
    '<body><h1>Error 1033</h1><p>Argo Tunnel error</p></body></html>'

  beforeEach(() => {
    setBaseUrl('http://localhost:8803')
    setStreamBaseUrl('http://localhost:8803')
  })

  afterEach(() => {
    setTransport(undefined as unknown as Transport)
    vi.unstubAllGlobals()
  })

  it('Cloudflare 530 整页 HTML ⇒ 友好文案,不含任何 HTML 源码', () => {
    const r = deriveFailureFromBody(CF_HTML_530, 530)
    expect(r.message).toBe('服务暂不可用,请稍后重试')
    expect(r.message).not.toMatch(/<html|<!doctype|error code/i)
  })

  it('Cloudflare 纯文本 `error code: 1033` ⇒ 同样换成友好文案', () => {
    expect(deriveFailureFromBody('error code: 1033', 530).message).toBe('服务暂不可用,请稍后重试')
    expect(deriveFailureFromBody('error code: 1033', 502).message).toBe('网关异常,请稍后重试')
  })

  it('nginx/网关默认 HTML 错误页(502/503/504/500)⇒ 按状态码给对应中文提示', () => {
    const page = (t: string) =>
      `<!DOCTYPE html><html><head><title>${t}</title></head><body>${t}</body></html>`
    expect(deriveFailureFromBody(page('502 Bad Gateway'), 502).message).toBe('网关异常,请稍后重试')
    expect(deriveFailureFromBody(page('503 Service Temporarily Unavailable'), 503).message).toBe(
      '服务暂不可用,请稍后重试',
    )
    expect(deriveFailureFromBody(page('504 Gateway Time-out'), 504).message).toBe(
      '网关超时,请稍后重试',
    )
    expect(deriveFailureFromBody(page('500 Internal Server Error'), 500).message).toBe(
      '服务器开小差了,请稍后重试',
    )
  })

  it('结构化 JSON 的 message 本身是 HTML 文档 ⇒ 同样净化(不让包装层绕过)', () => {
    const r = deriveFailureFromBody(JSON.stringify({ message: CF_HTML_530, code: 500 }), 500)
    expect(r.message).toBe('服务器开小差了,请稍后重试')
  })

  it('阳性对照:普通纯文本 / 中文业务文案 / 正常 JSON message 逐字保留,不误伤', () => {
    expect(deriveFailureFromBody('Not Found', 404).message).toBe('Not Found')
    expect(
      deriveFailureFromBody(JSON.stringify({ message: '库存不足,无法下单' }), 400).message,
    ).toBe('库存不足,无法下单')
    // 不是文档标记的尖括号文本(例如比较符号)不得误判成 HTML
    expect(deriveFailureFromBody('a < b', 400).message).toBe('a < b')
    // 带中文的 HTML 也照样净化(shared 的 isMostlyEnglish 原本会放它原样上屏)
    expect(deriveFailureFromBody('<html><body>网关错误 530</body></html>', 503).message).toBe(
      '服务暂不可用,请稍后重试',
    )
  })

  it('fetchApi 收到 530 HTML ⇒ 失败分支是友好文案,status 仍保留', async () => {
    setTransport(vi.fn(async () => respond(530, CF_HTML_530)) as unknown as Transport)
    const r = await fetchApi('/api/news/articles')
    expect(r.success).toBe(false)
    if (!r.success) {
      expect(r.error).toBe('服务暂不可用,请稍后重试')
      expect(r.status).toBe(530)
    }
  })

  it('fetchText 收到 530 HTML ⇒ Error.message 不含源码;普通文本 `404: not found` 原样', async () => {
    setTransport(vi.fn(async () => respond(530, CF_HTML_530)) as unknown as Transport)
    const err = await fetchText('/api/news/articles').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toBe('530: 服务暂不可用,请稍后重试')
    expect((err as Error).message).not.toContain('<html')

    setTransport(vi.fn(async () => respond(404, 'not found')) as unknown as Transport)
    const err2 = await fetchText('/api/news/articles').catch((e: unknown) => e)
    expect((err2 as Error).message).toBe('404: not found')
  })

  it('streamChat 收到 530 HTML ⇒ SSEError 文案友好且仍带状态码后缀', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respond(530, CF_HTML_530)),
    )
    const err = await streamChat({
      model: 'test-model',
      messages: [{ role: 'user', content: 'hi' }],
      maxRetries: 0,
    } as unknown as Parameters<typeof streamChat>[0]).catch((e: unknown) => e)
    expect((err as Error).name).toBe('SSEError')
    expect((err as Error).message).toBe('服务暂不可用,请稍后重试（530）')
  })

  it('裸 fetch 直连 ai-service 的失败详情(listMyGoals 族)同样不把 HTML 拼进 Error.message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respond(530, CF_HTML_530)),
    )
    const err = await listMyGoals(10).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toBe('listMyGoals failed: HTTP 530: 服务暂不可用,请稍后重试')
    expect((err as Error).message).not.toContain('<html')
  })
})

describe('③ 形状锁:副本不得写回来', () => {
  const src = readFileSync(CLIENT_SRC, 'utf8')
  const countOf = (needle: string) => src.split(needle).length - 1

  it('出口只有一份实现,且三条腿都真的调用它', () => {
    expect(countOf('export function deriveFailureFromBody(')).toBe(1)
    // 1 处定义 + 3 处调用
    expect(countOf('deriveFailureFromBody(')).toBe(4)
  })

  it('散落副本的三种指纹必须归零:空白判据 / JSON.parse(text) / 半角兜底串', () => {
    // 出口内部各留一处;出口之外再出现就是第二份真相(用"总次数"锁死,不是"我这次有没有写")
    expect(countOf('JSON.parse(text)')).toBe(1)
    expect(countOf('text.trim() ||')).toBe(1)
    expect(countOf('请求失败(${response.status})')).toBe(0)
    expect(countOf('text || `请求失败')).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
