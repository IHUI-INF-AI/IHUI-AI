// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, act } from '@testing-library/react'

import {
  TurnstileWidget,
  __resetTurnstileScriptLoaderForTests,
} from '@/components/login/TurnstileWidget'

/**
 * 2026-12-20 回归：人机验证 widget 在 <1024px 视口登录弹窗里永不渲染 → 密码登录恒 403
 * 「人机验证失败,请重试」。
 *
 * 根因：next/script 的 onReady 只在「第一个创建 script 的实例」load 回调里调一次
 * （见 next/dist/client/script.js）；脚本加载途中组件被卸载重挂时（LoginDialog 的
 * useIsMobile 首帧 false→true 翻转会把桌面/移动两棵子树整体换掉；弹窗关闭重开同理），
 * 新实例走 ScriptCache 分支只挂 onLoad，onReady 永远不触发 ⇒ sdkReady 恒 false。
 * 修复：TurnstileWidget 自己用模块级单例 Promise 加载 api.js，每个在位实例各自就绪。
 *
 * 本文件钉死三条：
 * 1) 脚本加载途中组件被卸载重挂，新实例在脚本 load 后仍能 render 出 widget（且脚本只注入一枚）；
 * 2) 脚本加载失败 → 显示失败提示，且下一次挂载会重新尝试加载（不是一次失败钉死）；
 * 3) window.turnstile 已存在时不重复注入 script。
 */

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) =>
    key === 'captchaLoadFailed'
      ? '人机验证组件加载失败（多为网络无法访问验证服务）。请检查网络后刷新页面重试；若仍失败，可改用登录弹窗中的「在浏览器中登录」按钮（走系统浏览器，不依赖本窗口的验证环境）。'
      : key,
}))

type TurnstileRenderOptions = {
  sitekey: string
  callback?: (token: string) => void
}

const renderMock = vi.fn((_container: HTMLElement, _options: TurnstileRenderOptions) => 'widget-1')
const removeMock = vi.fn((_widgetId: string) => undefined)
const resetMock = vi.fn((_widgetId: string) => undefined)

function installTurnstileApi(): void {
  Object.defineProperty(window, 'turnstile', {
    value: { render: renderMock, remove: removeMock, reset: resetMock },
    configurable: true,
    writable: true,
  })
}

function turnstileScripts(): HTMLScriptElement[] {
  return Array.from(
    document.querySelectorAll<HTMLScriptElement>('script[data-ihui-turnstile-script]'),
  )
}
function removeTurnstileScripts(): void {
  turnstileScripts().forEach((el) => el.remove())
}

beforeEach(() => {
  renderMock.mockClear()
  removeMock.mockClear()
  resetMock.mockClear()
  __resetTurnstileScriptLoaderForTests()
  removeTurnstileScripts()
  Reflect.deleteProperty(window as unknown as Record<string, unknown>, 'turnstile')
})

afterEach(() => {
  cleanup()
  __resetTurnstileScriptLoaderForTests()
  removeTurnstileScripts()
  Reflect.deleteProperty(window as unknown as Record<string, unknown>, 'turnstile')
})

describe('TurnstileWidget 加载途中重挂（2026-12-20 根因回归）', () => {
  it('脚本加载途中组件被卸载重挂：新实例仍能渲染 widget，且脚本只注入一枚', async () => {
    const first = render(<TurnstileWidget siteKey="site-key-z" onVerify={vi.fn()} />)
    // 首实例挂载即注入 api.js 脚本标签，等待加载
    expect(turnstileScripts()).toHaveLength(1)
    expect(turnstileScripts()[0].src).toContain('challenges.cloudflare.com/turnstile/v0/api.js')
    expect(renderMock).not.toHaveBeenCalled()

    // 模拟 isMobile 翻转：旧子树整体卸载
    first.unmount()

    // 新实例挂载（脚本仍在途中 —— 旧 next/script 实现下这个实例永远收不到 onReady）
    const onVerify = vi.fn()
    const second = render(<TurnstileWidget siteKey="site-key-z" onVerify={onVerify} />)
    expect(turnstileScripts()).toHaveLength(1) // 不重复注入
    expect(renderMock).not.toHaveBeenCalled()

    // 脚本加载完成：SDK 就位 + load 事件
    await act(async () => {
      installTurnstileApi()
      turnstileScripts()[0].dispatchEvent(new Event('load'))
      await Promise.resolve()
    })

    // 在位的第二个实例必须把 widget 画出来
    expect(renderMock).toHaveBeenCalledTimes(1)
    const [container, options] = renderMock.mock.calls[0]
    expect(container.isConnected).toBe(true)
    expect(options.sitekey).toBe('site-key-z')

    act(() => options.callback?.('token-after-remount'))
    expect(onVerify).toHaveBeenCalledWith('token-after-remount')

    second.unmount()
    expect(removeMock).toHaveBeenCalledWith('widget-1')
  })

  it('脚本加载失败：显示加载失败提示；再次挂载会重新尝试加载并能恢复', async () => {
    const first = render(<TurnstileWidget siteKey="site-key-z" onVerify={vi.fn()} />)
    expect(turnstileScripts()).toHaveLength(1)

    await act(async () => {
      turnstileScripts()[0].dispatchEvent(new Event('error'))
      await Promise.resolve()
    })

    expect(first.getByRole('alert').textContent).toContain('人机验证组件加载失败')
    // 坏脚本已摘除
    expect(turnstileScripts()).toHaveLength(0)
    first.unmount()

    // 再次挂载：重新注入脚本（不是把一次失败钉死成永久不可用）
    const second = render(<TurnstileWidget siteKey="site-key-z" onVerify={vi.fn()} />)
    expect(turnstileScripts()).toHaveLength(1)
    expect(renderMock).not.toHaveBeenCalled()

    await act(async () => {
      installTurnstileApi()
      turnstileScripts()[0].dispatchEvent(new Event('load'))
      await Promise.resolve()
    })

    expect(second.queryByRole('alert')).toBeNull()
    expect(renderMock).toHaveBeenCalledTimes(1)
  })

  it('window.turnstile 已就绪时不重复注入 script', () => {
    installTurnstileApi()
    render(<TurnstileWidget siteKey="site-key-z" onVerify={vi.fn()} />)

    expect(turnstileScripts()).toHaveLength(0)
    expect(renderMock).toHaveBeenCalledTimes(1)
  })
})