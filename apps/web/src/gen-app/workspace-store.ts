// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用工作区标签状态：最多 5 个，按用户持久化。

'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { GenAppMode } from './types'

export const GEN_APP_MAX_TABS = 5

export interface GenAppTab {
  key: string
  mode: GenAppMode
  appId?: string
  code?: string
  title: string
  shortCode?: string
  pagePath: string
  fullscreen: boolean
  lastActiveAt: number
}

interface RegisterInput {
  mode: GenAppMode
  appId?: string
  code?: string
  title?: string
  shortCode?: string
  pagePath?: string
}

interface GenAppWorkspaceState {
  tabs: GenAppTab[]
  activeKey: string | null
  limitOpen: boolean
  registerTab: (input: RegisterInput) => { ok: boolean; key: string }
  updateTab: (key: string, patch: Partial<GenAppTab>) => void
  activateTab: (key: string) => void
  closeTab: (key: string) => string | null
  setFullscreen: (key: string, value: boolean) => void
  setLimitOpen: (value: boolean) => void
  clearTabs: () => void
}

function tabKey(input: RegisterInput): string {
  return `${input.mode}:${input.appId ?? input.code ?? ''}`
}

export const useGenAppWorkspace = create<GenAppWorkspaceState>()(
  persist(
    (set, get) => ({
      tabs: [],
      activeKey: null,
      limitOpen: false,

      registerTab: (input) => {
        const key = tabKey(input)
        const existing = get().tabs.find((tab) => tab.key === key)
        if (existing) {
          set((s) => ({
            activeKey: key,
            tabs: s.tabs.map((tab) =>
              tab.key === key
                ? {
                    ...tab,
                    title: input.title || tab.title,
                    shortCode: input.shortCode || tab.shortCode,
                    pagePath: input.pagePath ?? tab.pagePath,
                    lastActiveAt: Date.now(),
                  }
                : tab,
            ),
          }))
          return { ok: true, key }
        }
        if (get().tabs.length >= GEN_APP_MAX_TABS) {
          set({ limitOpen: true })
          return { ok: false, key }
        }
        const tab: GenAppTab = {
          key,
          mode: input.mode,
          appId: input.appId,
          code: input.code,
          title: input.title || '生成应用',
          shortCode: input.shortCode,
          pagePath: input.pagePath || '',
          fullscreen: false,
          lastActiveAt: Date.now(),
        }
        set((s) => ({
          tabs: [...s.tabs, tab],
          activeKey: key,
          limitOpen: false,
        }))
        return { ok: true, key }
      },

      updateTab: (key, patch) =>
        set((s) => ({
          tabs: s.tabs.map((tab) => (tab.key === key ? { ...tab, ...patch } : tab)),
        })),

      activateTab: (key) =>
        set((s) => ({
          activeKey: key,
          tabs: s.tabs.map((tab) => (tab.key === key ? { ...tab, lastActiveAt: Date.now() } : tab)),
        })),

      closeTab: (key) => {
        const { tabs, activeKey } = get()
        const index = tabs.findIndex((tab) => tab.key === key)
        if (index < 0) return activeKey
        const nextTabs = tabs.filter((tab) => tab.key !== key)
        let nextActive: string | null = activeKey
        if (activeKey === key) {
          const fallback = nextTabs[index - 1] ?? nextTabs[index] ?? null
          nextActive = fallback?.key ?? null
        }
        set({ tabs: nextTabs, activeKey: nextActive })
        return nextActive
      },

      setFullscreen: (key, value) =>
        set((s) => ({
          tabs: s.tabs.map((tab) => (tab.key === key ? { ...tab, fullscreen: value } : tab)),
        })),

      setLimitOpen: (value) => set({ limitOpen: value }),
      clearTabs: () => set({ tabs: [], activeKey: null, limitOpen: false }),
    }),
    {
      name: 'ihui-gen-app-workspace',
      partialize: (s) => ({ tabs: s.tabs, activeKey: s.activeKey }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<GenAppWorkspaceState> | undefined
        const tabs = Array.isArray(saved?.tabs)
          ? saved.tabs
              .filter((tab): tab is GenAppTab => !!tab && typeof tab.key === 'string')
              .slice(0, GEN_APP_MAX_TABS)
          : []
        return {
          ...current,
          tabs,
          activeKey: tabs.some((tab) => tab.key === saved?.activeKey)
            ? (saved?.activeKey ?? null)
            : (tabs[0]?.key ?? null),
          limitOpen: false,
        }
      },
    },
  ),
)

export function activeGenAppTab(state: GenAppWorkspaceState): GenAppTab | null {
  return state.tabs.find((tab) => tab.key === state.activeKey) ?? null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
