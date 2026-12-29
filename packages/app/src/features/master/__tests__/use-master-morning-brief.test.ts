// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MORNING_BRIEF_STORAGE_KEY, morningDayKey } from '@ihui/shared'
import sharedZh from '../../../../../i18n/messages/shared/zh-CN.json'

import { registerMasterT } from '../master-i18n'
import { useMasterMorningBrief } from '../use-master-morning-brief'
import type { MasterChatStorage, MasterRequest } from '../master-chat-types'

function makeChineseT() {
  return (key: string, params?: Record<string, unknown>) => {
    let current: unknown = sharedZh
    for (const part of key.split('.')) {
      current =
        current && typeof current === 'object'
          ? (current as Record<string, unknown>)[part]
          : undefined
    }
    return typeof current === 'string'
      ? current.replace(/\{(\w+)\}/g, (match, name: string) =>
          params && name in params ? String(params[name]) : match,
        )
      : key
  }
}

function makeStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial))
  const storage: MasterChatStorage = {
    getItem: vi.fn(async (key: string) => store.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      store.set(key, value)
    }),
    removeItem: vi.fn(async (key: string) => {
      store.delete(key)
    }),
  }
  return { storage, store }
}

function yesterdayIso(): string {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0, 0).toISOString()
}

describe('useMasterMorningBrief', () => {
  beforeEach(() => {
    registerMasterT(makeChineseT() as Parameters<typeof registerMasterT>[0])
  })

  afterEach(() => {
    registerMasterT(null)
  })

  it('昨天有顶层运行：播晨报并写当天水位，收起后消失', async () => {
    const { storage, store } = makeStorage()
    const request = vi.fn(async () => ({
      success: true,
      data: {
        items: [
          { status: 'succeeded', endedAt: yesterdayIso() },
          { status: 'failed', endedAt: yesterdayIso() },
          { status: 'succeeded', endedAt: yesterdayIso(), parentRunId: 'p1' },
        ],
      },
    })) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterMorningBrief({ request, storage }))
    await waitFor(() => expect(result.current.brief).not.toBeNull())
    expect(result.current.brief?.title).toBe('早，昨天的账我看过了')
    expect(result.current.brief?.detail).toContain('跑了 2 件，1 件没成')
    expect(store.get(MORNING_BRIEF_STORAGE_KEY)).toBe(morningDayKey(new Date()))
    act(() => result.current.dismiss())
    expect(result.current.brief).toBeNull()
  })

  it('当天已经播过：不请求、不播报', async () => {
    const { storage, store } = makeStorage({
      [MORNING_BRIEF_STORAGE_KEY]: morningDayKey(new Date()),
    })
    const request = vi.fn() as unknown as MasterRequest
    const { result } = renderHook(() => useMasterMorningBrief({ request, storage }))
    await waitFor(() => expect(storage.getItem).toHaveBeenCalled())
    expect(request).not.toHaveBeenCalled()
    expect(result.current.brief).toBeNull()
    expect(store.get(MORNING_BRIEF_STORAGE_KEY)).toBe(morningDayKey(new Date()))
  })

  it('接口失败：保持沉默且不落水位，下次进来还会再试', async () => {
    const { storage, store } = makeStorage()
    const request = vi.fn(async () => ({ success: false })) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterMorningBrief({ request, storage }))
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    expect(result.current.brief).toBeNull()
    expect(store.has(MORNING_BRIEF_STORAGE_KEY)).toBe(false)
  })

  it('昨天一件没跑：不播报，但当天不再反复查', async () => {
    const { storage, store } = makeStorage()
    const request = vi.fn(async () => ({
      success: true,
      data: { items: [] },
    })) as unknown as MasterRequest
    const { result } = renderHook(() => useMasterMorningBrief({ request, storage }))
    await waitFor(() =>
      expect(store.get(MORNING_BRIEF_STORAGE_KEY)).toBe(morningDayKey(new Date())),
    )
    expect(result.current.brief).toBeNull()
  })

  it('失焦时不读不请求，回到总管（enabled 变 true）才判断并播报', async () => {
    const { storage } = makeStorage()
    const request = vi.fn(async () => ({
      success: true,
      data: { items: [{ status: 'succeeded', endedAt: yesterdayIso() }] },
    })) as unknown as MasterRequest
    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useMasterMorningBrief({ request, storage, enabled }),
      { initialProps: { enabled: false } },
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(storage.getItem).not.toHaveBeenCalled()
    expect(request).not.toHaveBeenCalled()
    expect(result.current.brief).toBeNull()

    rerender({ enabled: true })
    await waitFor(() => expect(result.current.brief).not.toBeNull())
    expect(result.current.brief?.detail).toContain('跑了 1 件')
  })
})
