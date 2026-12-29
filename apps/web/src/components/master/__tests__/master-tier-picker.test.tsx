// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { MASTER_PERSONA_CHANGED_EVENT } from '@/hooks/use-master-persona'
import { MasterTierPicker } from '../master-tier-picker'
import { useAuthStore } from '@/stores/auth'

/**
 * 模型档位选择器回归锁（2026-12-16）：
 * 对话工具条里只留这一处能改「自动 / 快档 / 强档」，选中即写进总管偏好（与人格设置同一份），
 * 并广播给同页其它持有 useMasterPersona 的组件。
 */

const store = {
  modelTier: 'fast' as 'auto' | 'fast' | 'strong' | null,
  modelTierModels: { auto: null, fast: null, strong: null } as Record<string, string | null>,
}
const calls: Array<{ url: string; method?: string; body?: string }> = []

const MODEL_CATALOG = [
  {
    id: 'vendor/strong-model',
    name: '强档专用模型',
    provider: 'vendor',
    channel: 'platform',
    category: 'chat',
    model_tier: 'latest',
    points_multiplier: 0,
  },
  {
    id: 'vendor/strong-model',
    name: '强档专用模型重复通道',
    provider: 'vendor2',
    channel: 'platform',
    category: 'chat',
    model_tier: 'latest',
    points_multiplier: 0,
  },
  {
    id: 'person-deepseek-v4-1-flash-261017',
    name: 'DeepSeek V4.1 Flash',
    provider: 'doubao',
    channel: 'pool',
    pool_scope: 'ops',
    category: 'chat',
    model_tier: 'latest',
    points_multiplier: 0,
  },
  {
    id: 'grok-4.6',
    name: 'Grok 4.6',
    provider: 'cursor',
    channel: 'pool',
    pool_scope: 'personal',
    category: 'chat',
    model_tier: 'latest',
    points_multiplier: 0,
  },
]

function envelope(payload: unknown): Response {
  const body = JSON.stringify(payload)
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  } as Response
}

beforeEach(() => {
  // useMasterPersona 的取数受登录守卫约束：未登录不发请求，档位会一直停在默认「自动档」。
  useAuthStore.setState({ isAuthenticated: true })
  store.modelTier = 'fast'
  store.modelTierModels = { auto: null, fast: null, strong: null }
  calls.length = 0
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      calls.push({ url: String(url), method: init?.method, body: init?.body as string | undefined })
      if (String(url).includes('/api/chat/models')) {
        return Promise.resolve(
          envelope({ code: 0, message: 'ok', data: { models: MODEL_CATALOG, unavailable: [] } }),
        )
      }
      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>
        store.modelTier = (body.modelTier as 'auto' | 'fast' | 'strong' | null) ?? null
        if (body.modelTierModels && typeof body.modelTierModels === 'object') {
          store.modelTierModels = body.modelTierModels as Record<string, string | null>
        }
      }
      return Promise.resolve(
        envelope({
          code: 0,
          message: 'ok',
          data: {
            style: null,
            proactivity: null,
            preferredName: null,
            modelTier: store.modelTier,
            modelTierModels: store.modelTierModels,
          },
        }),
      )
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterTierPicker', () => {
  it('先显示当前档位，点开列三项，选「强档」保存到偏好并广播', async () => {
    const seen: Array<unknown> = []
    const onChanged = (event: Event) => seen.push((event as CustomEvent).detail)
    window.addEventListener(MASTER_PERSONA_CHANGED_EVENT, onChanged)
    try {
      render(<MasterTierPicker />)

      const trigger = await screen.findByTestId('master-tier-picker-trigger')
      await waitFor(() => expect(trigger.getAttribute('aria-label')).toContain('快档'))

      fireEvent.click(trigger)
      expect(screen.getByRole('option', { name: /自动/ })).toBeTruthy()
      expect(screen.getByRole('option', { name: /强档/ })).toBeTruthy()
      // 与主对话模型选择器同一视觉语言：无边框无底色、hover 才出 accent；菜单与触发钮左对齐防裁切
      expect(trigger.className).toContain('hover:bg-accent')
      expect(trigger.className).not.toContain('border-line-divider')
      expect(screen.getByRole('listbox').className).toContain('left-0')
      // 选项必须竖排：标题一行、说明另起一行，避免窄菜单里标题和说明挤在同一行
      const strongOption = screen.getByRole('option', { name: /强档/ })
      expect(strongOption.className).toContain('flex-col')
      expect(strongOption.className).toContain('items-start')
      expect(strongOption.className).toContain('w-full')

      fireEvent.click(screen.getByRole('option', { name: /强档/ }))

      await waitFor(() => {
        const put = calls.find(
          (call) => call.url.endsWith('/api/master/profile') && call.method === 'PUT',
        )
        expect(put).toBeTruthy()
        expect(JSON.parse(String(put?.body ?? '{}'))).toMatchObject({ modelTier: 'strong' })
      })
      await waitFor(() => expect(trigger.getAttribute('aria-label')).toContain('强档'))
      expect(seen.at(-1)).toMatchObject({ modelTier: 'strong' })
    } finally {
      window.removeEventListener(MASTER_PERSONA_CHANGED_EVENT, onChanged)
    }
  })

  it('选「自动档」时把 modelTier 存成 null（回到跟随部署默认）', async () => {
    render(<MasterTierPicker />)
    const trigger = await screen.findByTestId('master-tier-picker-trigger')
    await waitFor(() => expect(trigger.getAttribute('aria-label')).toContain('快档'))

    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('option', { name: /自动/ }))

    await waitFor(() => {
      const put = calls.find(
        (call) => call.url.endsWith('/api/master/profile') && call.method === 'PUT',
      )
      expect(JSON.parse(String(put?.body ?? '{}'))).toMatchObject({ modelTier: null })
    })
  })

  it('每个档位可从统一模型目录单独指定模型并保存', async () => {
    render(<MasterTierPicker />)
    const trigger = await screen.findByTestId('master-tier-picker-trigger')
    await waitFor(() => expect(trigger.getAttribute('aria-label')).toContain('快档'))

    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('button', { name: '选择强档模型' }))
    fireEvent.change(await screen.findByPlaceholderText('搜索模型'), {
      target: { value: '强档专用' },
    })
    fireEvent.click(await screen.findByRole('option', { name: /强档专用模型/ }))

    await waitFor(() => {
      const put = calls.find(
        (call) => call.url.endsWith('/api/master/profile') && call.method === 'PUT',
      )
      const body = JSON.parse(String(put?.body ?? '{}'))
      expect(body).toMatchObject({
        modelTierModels: { strong: 'vendor/strong-model' },
      })
      // 未改动的档位不再随整包重复提交，避免偏好未拉回时覆盖服务端原值。
      expect(body).not.toHaveProperty('modelTier')
    })
    await waitFor(() => expect(screen.getByText('模型：强档专用模型')).toBeTruthy())
  })

  it('号池模型保存为带提供方前缀的句柄，个人号池模型不混进档位列表', async () => {
    render(<MasterTierPicker />)
    const trigger = await screen.findByTestId('master-tier-picker-trigger')
    await waitFor(() => expect(trigger.getAttribute('aria-label')).toContain('快档'))

    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('button', { name: '选择强档模型' }))
    expect(screen.queryByRole('option', { name: /Grok 4\.6/ })).toBeNull()
    fireEvent.click(await screen.findByRole('option', { name: /DeepSeek V4\.1 Flash/ }))

    await waitFor(() => {
      const put = calls.find(
        (call) => call.url.endsWith('/api/master/profile') && call.method === 'PUT',
      )
      expect(JSON.parse(String(put?.body ?? '{}'))).toMatchObject({
        modelTierModels: { strong: 'doubao/person-deepseek-v4-1-flash-261017' },
      })
    })
  })

  it('已指定模型的档位打开面板就显示可读模型名，不先暴露原始模型 id', async () => {
    store.modelTierModels = { auto: null, fast: null, strong: 'vendor/strong-model' }
    render(<MasterTierPicker />)
    const trigger = await screen.findByTestId('master-tier-picker-trigger')
    await waitFor(() => expect(trigger.getAttribute('aria-label')).toContain('快档'))

    fireEvent.click(trigger)
    expect(await screen.findByText('模型：强档专用模型')).toBeTruthy()
    expect(screen.queryByText('模型：vendor/strong-model')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
