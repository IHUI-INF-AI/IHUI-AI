// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
/**
 * Ctrl+U 唤起 AI 总管 —— 契约回归(2026-12-04 立)
 *
 * 钉住三件事,任一条被人改掉都会让「随叫随到」静默失灵:
 *  1. 注册表里确有一条 master 动作,出厂 chord = Ctrl+U,派发 global-shortcut:master;
 *  2. 该事件**不在** SHORTCUT_ROUTES —— 那张表是路由跳转表,进去会把用户从
 *     正在看的页面带走,与"叫个人过来问一句"的心智相反;
 *  3. 处理器真的挂在 ai-side-panel(而不是只有声明)。
 *
 * 为什么读源码而不渲染:<AiSidePanel /> 挂着流式、浏览器画中画、终端坞等十余个
 * effect,为一条快捷键搭整套 mock 得不偿失;本仓已有同型先例
 * (tests/use-global-shortcuts-panel-rows.test.tsx 第 39 行起)。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

describe('Ctrl+U — AI 总管唤起', () => {
  it('注册表:master 动作存在,出厂键 Ctrl+U,事件 global-shortcut:master', () => {
    const source = read('../src/hooks/use-global-shortcuts.ts')
    const match = /\{\s*key:\s*'Ctrl\+U'\s*,\s*description:\s*'[^']*'\s*,\s*event:\s*'([^']+)'\s*,\s*action:\s*'([^']+)'\s*\}/.exec(
      source,
    )
    expect(match, 'use-global-shortcuts.ts 里找不到 Ctrl+U 注册项').not.toBeNull()
    expect(match?.[1]).toBe('global-shortcut:master')
    expect(match?.[2]).toBe('master')
  })

  it('不进 SHORTCUT_ROUTES:唤起是就地开面板,不是路由跳转', () => {
    const provider = read('../src/providers/global-hooks-provider.tsx')
    const routes = /const SHORTCUT_ROUTES[\s\S]*?\n\}/.exec(provider)
    expect(routes, 'global-hooks-provider.tsx 里找不到 SHORTCUT_ROUTES').not.toBeNull()
    expect(routes?.[0]).not.toContain('global-shortcut:master')
  })

  it('处理器真挂在 ai-side-panel(不是只有声明)', () => {
    const panel = read('../src/components/ai/ai-side-panel.tsx')
    expect(panel).toContain("addEventListener('global-shortcut:master'")
    expect(panel).toContain("removeEventListener('global-shortcut:master'")
    // 处理器必须调 openMaster —— 只监听不动作等于没接。
    // 窗口从 `const onMaster = () => {` 起算:注释里也出现了事件名,从事件名起算会截在注释段。
    const effect = /const onMaster = \(\) => \{[\s\S]{0,600}?\}, \[openMaster\]\)/.exec(panel)
    expect(effect, '找不到 global-shortcut:master 的 effect 收口').not.toBeNull()
    expect(effect?.[0]).toContain('openMaster()')
  })

  it('帮助面板有对应描述键(缺键会在非中文语言下回显硬编码中文)', () => {
    const provider = read('../src/providers/global-hooks-provider.tsx')
    expect(provider).toContain("'Ctrl+U': 'desc.ctrlU'")
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
