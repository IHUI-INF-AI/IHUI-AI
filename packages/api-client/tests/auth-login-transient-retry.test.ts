// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 登录瞬时故障只补打一次(2026-12-01 立)。
 *
 * 病根:公网入口偶发 5xx/坏边缘时,登录横幅直接「服务器错误」;账号密码本身无问题,
 * 而 401/429 这类**带认证结论**的失败绝不能被重试洗成“网络抖动”,否则多耗密码次数。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/client.js', () => ({ fetchApi: vi.fn() }))
import { fetchApi } from '../src/client.js'
import { loginByAccount } from '../src/endpoints/auth.js'

const mockedFetchApi = vi.mocked(fetchApi)
const OK = {
  success: true as const,
  data: { accessToken: 't', refreshToken: 'r', user: { id: 'u' } },
}

describe('loginByAccount 瞬时重试边界', () => {
  beforeEach(() => mockedFetchApi.mockReset())

  it('5xx → 自动补打一次，第二次成功即返回成功', async () => {
    mockedFetchApi
      .mockResolvedValueOnce({ success: false, error: '服务器错误', status: 500 })
      .mockResolvedValueOnce(OK)
    await expect(loginByAccount('reviewer', 'Ihui@2026')).resolves.toEqual(OK)
    expect(mockedFetchApi).toHaveBeenCalledTimes(2)
  })

  it('401/429 → 绝不重试（不能多耗密码次数）', async () => {
    mockedFetchApi.mockResolvedValueOnce({
      success: false,
      error: '用户不存在或密码错误（剩余 3 次）',
      status: 401,
    })
    await expect(loginByAccount('reviewer', 'wrong')).resolves.toMatchObject({ status: 401 })
    expect(mockedFetchApi).toHaveBeenCalledTimes(1)

    mockedFetchApi.mockResolvedValueOnce({
      success: false,
      error: '操作过于频繁,请稍后再试',
      status: 429,
    })
    await expect(loginByAccount('reviewer', 'Ihui@2026')).resolves.toMatchObject({ status: 429 })
    // 第二次调用本身算 1 次；401 那次没有补打，所以累计正好 2。
    expect(mockedFetchApi).toHaveBeenCalledTimes(2)
  })

  it('无 status 的网络失败 → 补打一次；第二次仍失败则原样返回', async () => {
    mockedFetchApi
      .mockResolvedValueOnce({ success: false, error: '网络连接异常,请检查网络后重试' })
      .mockResolvedValueOnce({ success: false, error: '网络连接异常,请检查网络后重试' })
    await expect(loginByAccount('reviewer', 'Ihui@2026')).resolves.toMatchObject({
      error: '网络连接异常,请检查网络后重试',
    })
    expect(mockedFetchApi).toHaveBeenCalledTimes(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
