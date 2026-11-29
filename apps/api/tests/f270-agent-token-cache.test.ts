// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * F-270:Coze access_token 曾是全局单槽缓存 —— 先取 A 的 token,再取 B 时直接命中返回 A 的,
 * 越权/身份错配而响应完全同形。缓存必须按 clientId|userUuid|scope 分槽。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { generateKeyPairSync } from 'node:crypto'

vi.mock('jose', () => ({
  SignJWT: class {
    private payload: Record<string, unknown>
    constructor(payload: Record<string, unknown>) {
      this.payload = payload
    }
    setProtectedHeader(): this {
      return this
    }
    async sign(): Promise<string> {
      return `jwt-${String(this.payload.session_name ?? 'app')}`
    }
  },
}))

const fetchMock = vi.hoisted(() =>
  vi.fn(async (_url: unknown, init?: { headers?: Record<string, string> }) => {
    const auth = init?.headers?.Authorization ?? ''
    const subject = auth.replace('Bearer jwt-', '')
    return {
      ok: true,
      json: async () => ({ access_token: `token-${subject}`, expires_in: 3600 }),
    }
  }),
)

vi.stubGlobal('fetch', fetchMock)

import { clearTokenCache, getCozeAccessToken } from '../src/services/agent-auth-utils.js'

/** jose v6 会真实解析 PEM，测试必须给合法 RSA 私钥而不是任意字符串。 */
const TEST_PRIVATE_KEY = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
}).privateKey

beforeEach(() => {
  clearTokenCache()
  fetchMock.mockClear()
  process.env.COZE_OAUTH_APP_ID = 'app-1'
  process.env.COZE_PUBLIC_KEY_ID = 'kid-1'
  process.env.COZE_PRIVATE_KEY = TEST_PRIVATE_KEY
  delete process.env.COZE_PRIVATE_KEY_PATH
})

describe('F-270 外部智能体平台停用后的 token 出口', () => {
  it('总开关永久关闭时绝不签发 token,也不请求上游', async () => {
    const appToken = await getCozeAccessToken()
    const userToken = await getCozeAccessToken({ userUuid: 'user-a' })
    expect(appToken).toBeNull()
    expect(userToken).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
