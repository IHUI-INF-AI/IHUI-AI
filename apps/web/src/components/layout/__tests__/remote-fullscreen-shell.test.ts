// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const GLOBAL_SHELL = readFileSync(join(ROOT, 'src/components/layout/GlobalShell.tsx'), 'utf-8')
const MAIN_SHELL = readFileSync(join(ROOT, 'src/components/layout/MainShell.tsx'), 'utf-8')
const SSO_PAGE = readFileSync(join(ROOT, 'app/sso/mobile-auth/PageClient.tsx'), 'utf-8')

/**
 * 手机远控独占全屏壳层契约（2026-12-31 李总反馈「连接远控时出现乱七八糟的 Web 界面」）。
 * WebView 在 SSO 授权中转与 /remote 目标页加载期间，不允许露出侧栏/AI 面板/顶栏/工作区卡片。
 */
describe('手机远控独占全屏壳层契约', () => {
  it('GlobalShell 豁免 /remote 与 /sso/mobile-auth，连接期间不渲染侧栏/AI 面板/顶栏', () => {
    expect(GLOBAL_SHELL).toMatch(/AI_ENTRY_EXEMPT_PATHS = \[[^\]]*'\/remote'[^\]]*\] as const/)
    expect(GLOBAL_SHELL).toMatch(
      /AI_ENTRY_EXEMPT_PATHS = \[[^\]]*'\/sso\/mobile-auth'[^\]]*\] as const/,
    )
  })

  it('MainShell 在 /remote 走独占全屏容器，不套工作区卡片与留白', () => {
    expect(MAIN_SHELL).toContain("if (pathname === '/remote') {")
    expect(MAIN_SHELL).toContain('data-remote-standalone=""')
    expect(MAIN_SHELL).toContain('overflow-y-auto bg-background')
    expect(MAIN_SHELL).not.toContain("if (pathname === '/remote') return")
    expect(MAIN_SHELL.indexOf("if (pathname === '/remote')")).toBeGreaterThan(
      MAIN_SHELL.indexOf('useFlushWorkspaceScrollMemory()'),
    )
  })

  it('SSO 授权中转页占满视口，居中显示而不是 60vh 偏上', () => {
    expect(SSO_PAGE).toContain('min-h-dvh')
    expect(SSO_PAGE).not.toContain('min-h-[60vh]')
  })
})
