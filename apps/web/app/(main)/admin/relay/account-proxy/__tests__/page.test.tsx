// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 账号代理旧页(2026-10-27 立,2026-12-12 并入账号池)契约取证。
 *
 * 账号级代理已在账号池表格的「代理」列与编辑弹窗里完整覆盖,旧页不再维护第二套
 * 列表/保存逻辑;这里钉死旧链 301 到账号池账号页签,防止书签/外部链接落空。
 */
// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect }))

import AccountProxyPage from '../page'

describe('账号代理旧页', () => {
  beforeEach(() => redirect.mockReset())

  it('旧链 301 到账号池账号页签', () => {
    AccountProxyPage()
    expect(redirect).toHaveBeenCalledWith('/admin/relay/account-pool?tab=accounts')
  })
})
