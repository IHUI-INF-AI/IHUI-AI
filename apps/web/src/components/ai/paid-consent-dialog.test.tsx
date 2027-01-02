// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const mocks = vi.hoisted(() => ({
  apiOrThrow: vi.fn(),
  toastSuccess: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  apiOrThrow: (...args: unknown[]) => mocks.apiOrThrow(...args),
}))
vi.mock('sonner', () => ({
  toast: { success: (...args: unknown[]) => mocks.toastSuccess(...args), error: vi.fn() },
}))
vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const withNs = (ns: string) => (key: string, values?: Record<string, unknown>) =>
    lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) => (values && k in values ? String(values[k]) : m))
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { PaidConsentDialog } from './paid-consent-dialog'
import {
  clearPaidConsentToken,
  takePaidConsentToken,
  useAiPaidConsentDialogStore,
} from '@/stores/ai-paid-consent-dialog'

const SWIFT_MODELS = [
  'gpt-image-2',
  'gpt-image-2.5',
  'gpt-image-2.5-flare',
  'gpt-image-2.5-sunburst',
  'gpt-image-2.6-flare',
  'gpt-image-2.6-sunburst',
]

const catalog = {
  channels: [
    {
      id: 1,
      name: 'SwiftAPI 生图',
      providerCode: 'swiftapi_image',
      models: SWIFT_MODELS.map((modelId) => ({ modelId, displayName: null })),
    },
    {
      id: 2,
      name: 'DeepSeek 直连',
      providerCode: 'deepseek',
      models: [
        { modelId: 'deepseek-chat', displayName: null },
        { modelId: 'deepseek-reasoner', displayName: null },
      ],
    },
  ],
}

function renderDialog() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <PaidConsentDialog />
    </QueryClientProvider>,
  )
}

describe('PaidConsentDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    cleanup()
    clearPaidConsentToken()
    useAiPaidConsentDialogStore.getState().close()
    mocks.apiOrThrow.mockImplementation(async (url: string) => {
      if (url === '/api/ai/paid-channel-catalog') return catalog
      return { token: 'consent-token', expiresIn: 120 }
    })
  })

  afterEach(() => {
    cleanup()
    useAiPaidConsentDialogStore.getState().close()
    clearPaidConsentToken()
  })

  it('默认只展示本次请求渠道，可展开全部渠道并按关键词搜索', async () => {
    useAiPaidConsentDialogStore.getState().open({
      providerCode: 'swiftapi_image',
      modelId: 'gpt-image-2',
      messageId: 'msg-1',
    })
    renderDialog()

    expect(
      await screen.findByText('只显示本次请求需要的模型（1 个）'),
    ).toBeTruthy()
    let checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checks).toHaveLength(1)
    expect(checks.filter((c) => c.checked || c.getAttribute('aria-checked') === 'true')).toHaveLength(1)
    expect(checks[0]!.checked || checks[0]!.getAttribute('aria-checked') === 'true').toBe(true)
    expect(screen.queryByText('DeepSeek 直连')).toBeNull()
    expect(screen.getByRole('button', { name: '同意并继续' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '查看全部付费渠道' }))
    await screen.findByText('显示全部付费渠道（2 个）')
    checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checks).toHaveLength(8)
    expect(screen.getByText('DeepSeek 直连')).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText('搜索渠道或模型名…'), {
      target: { value: 'reasoner' },
    })
    await screen.findByText('正在全部付费渠道中搜索')
    checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checks).toHaveLength(1)
    expect(screen.getByText('deepseek-reasoner')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '只看本次模型' }))
    expect(
      await screen.findByText('只显示本次请求需要的模型（1 个）'),
    ).toBeTruthy()
    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  })

  it('勾满 64 个后禁用其余模型并提示上限', async () => {
    const manyModels = Array.from({ length: 65 }, (_, i) => ({
      modelId: `model-${i + 1}`,
      displayName: null,
    }))
    mocks.apiOrThrow.mockImplementation(async (url: string) => {
      if (url === '/api/ai/paid-channel-catalog') {
        return {
          channels: [
            { id: 9, name: '大渠道', providerCode: 'many', models: manyModels },
          ],
        }
      }
      return { token: 'consent-token', expiresIn: 120 }
    })
    useAiPaidConsentDialogStore.getState().open({
      providerCode: 'many',
      modelId: 'model-1',
      messageId: 'msg-2',
    })
    renderDialog()

    await screen.findByText('只显示本次请求需要的模型（1 个）')
    fireEvent.click(screen.getByRole('button', { name: '查看全部付费渠道' }))
    await screen.findByText('显示全部付费渠道（1 个）')
    let checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checks).toHaveLength(65)
    for (let i = 1; i < 64; i += 1) fireEvent.click(checks[i]!)

    checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checks.filter((c) => c.checked || c.getAttribute('aria-checked') === 'true')).toHaveLength(64)
    expect(screen.getByText('已勾选 64 个')).toBeTruthy()
    expect(
      screen.getByText('已达到单次最多选择 64 个模型的上限；取消勾选后可改选其他模型。'),
    ).toBeTruthy()
    expect(checks[64]!.disabled).toBe(true)

    fireEvent.click(checks[0]!)
    checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checks.filter((c) => c.checked || c.getAttribute('aria-checked') === 'true')).toHaveLength(63)
    expect(checks[64]!.disabled).toBe(false)
  })

  it('关闭后再次打开同一请求时重新只勾选本次请求的模型', async () => {
    useAiPaidConsentDialogStore.getState().open({
      providerCode: 'swiftapi_image',
      modelId: 'gpt-image-2',
      messageId: 'msg-4',
    })
    renderDialog()
    await screen.findByText('只显示本次请求需要的模型（1 个）')
    let checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checks).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: '查看全部付费渠道' }))
    await screen.findByText('显示全部付费渠道（2 个）')
    checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    fireEvent.click(checks[1]!)
    expect(checks.filter((c) => c.checked || c.getAttribute('aria-checked') === 'true')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: '暂不允许' }))
    await waitFor(() => expect(useAiPaidConsentDialogStore.getState().request).toBeNull())
    useAiPaidConsentDialogStore.getState().open({
      providerCode: 'swiftapi_image',
      modelId: 'gpt-image-2',
      messageId: 'msg-4',
    })
    await screen.findByText('只显示本次请求需要的模型（1 个）')
    checks = screen.getAllByRole('checkbox') as HTMLInputElement[]
    expect(checks).toHaveLength(1)
    expect(checks.filter((c) => c.checked || c.getAttribute('aria-checked') === 'true')).toHaveLength(1)
  })

  it('同意后提交所选模型、保存短票并触发原请求重试', async () => {
    const onRetry = vi.fn()
    useAiPaidConsentDialogStore.getState().open({
      providerCode: 'swiftapi_image',
      modelId: 'gpt-image-2',
      messageId: 'msg-3',
      onRetry,
    })
    renderDialog()

    await screen.findByText('只显示本次请求需要的模型（1 个）')
    fireEvent.click(screen.getByRole('button', { name: '同意并继续' }))

    await waitFor(() => {
      const postCall = mocks.apiOrThrow.mock.calls.find(
        ([url, init]) => url === '/api/ai/paid-channel-consent' && init?.method === 'POST',
      )
      expect(postCall).toBeTruthy()
      expect(JSON.parse(String(postCall?.[1]?.body))).toEqual({
        allowedModels: [{ providerCode: 'swiftapi_image', modelId: 'gpt-image-2' }],
      })
    })
    expect(useAiPaidConsentDialogStore.getState().request).toBeNull()
    expect(takePaidConsentToken('gpt-image-2')).toBe('consent-token')
    await waitFor(() => expect(onRetry).toHaveBeenCalledTimes(1))
  })
})