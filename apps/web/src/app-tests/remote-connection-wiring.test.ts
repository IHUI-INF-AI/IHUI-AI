// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('Web 远程连接稳定性接线锁', () => {
  it('连接 hook 统一使用共享退避策略与心跳超时常量', () => {
    const src = read('use-remote-connection.ts')
    expect(src).toContain('remoteReconnectDelay')
    expect(src).toContain('REMOTE_PING_TIMEOUT_MS')
    expect(src).toContain('drainRemoteInput')
    expect(src).toContain('lastPongAtRef')
    expect(src).not.toContain('}, 1500)')
  })

  it('P2P 断开使用共享宽限常量而不是立即回落', () => {
    const src = read('use-remote-p2p-signaling.ts')
    expect(src).toContain('REMOTE_P2P_DISCONNECT_GRACE_MS')
    expect(src).toContain("st === 'disconnected'")
  })

  it('远程页断线期间输入走共享有界队列，连接恢复后冲刷', () => {
    const page = read('page.tsx')
    expect(page).toContain('enqueueRemoteInput')
    expect(page).toContain('inputQueueRef')
    const hook = read('use-remote-connection.ts')
    expect(hook).toContain('drainRemoteInput(inputQueueRef.current)')
  })

  it('连接码模式建立成功后断线也自动重连，页面巡检统一走按模式分发的 connectRef', () => {
    const hook = read('use-remote-connection.ts')
    const page = read('page.tsx')
    expect(hook).toContain("parsed.type === 'paired'")
    expect(hook).toContain('pairEstablishedRef.current = true')
    expect(hook).toContain('connectWithCodeRef.current(lastPairCodeRef.current)')
    expect(hook).not.toContain("connectModeRef.current === 'ticket' && !reconnectTimerRef.current")
    expect(hook).not.toContain("connectModeRef.current !== 'ticket'")
    expect(page).not.toContain("setMessage(tr('frozenPair'))")
    expect(page).toContain('void connectRef.current(targetDeviceIdRef.current || undefined)')
  })

  it('连接握手超时、首次 4003 宽限与可见冻屏自愈都有接线锁', () => {
    const hook = read('use-remote-connection.ts')
    const page = read('page.tsx')
    expect(hook).toContain('REMOTE_CONNECT_TIMEOUT_MS')
    expect(hook).toContain('REMOTE_PAIR_INVALID_GRACE_MS')
    expect(hook).toContain('pairInvalidSinceRef.current')
    // 超过 4003 宽限也必须保持 waiting 无限重试，不能把连接码页面停在 error 死胡同。
    expect(hook).toContain('pairRetryHint')
    expect(hook).toContain("setPhase('waiting')")
    expect(hook).toContain('Math.max(lastPongAtRef.current, lastFrameAtRef.current)')
    expect(page).toContain("document.visibilityState !== 'hidden'")
    expect(page).not.toContain('pongSilent > 8000')
  })

  it('P2P 假死且中继已断时自动整链重连，不在连接码模式停在死胡同', () => {
    const page = read('page.tsx')
    const hook = read('use-remote-connection.ts')
    const handler = read('use-remote-control-handler.ts')
    // P2P 看门狗判断 WS 也不在时必须回到 waiting 并走统一 connectRef，而非永久 error。
    expect(page).not.toContain("setMessage(tr('p2pDeadRetry'))")
    expect(page).toContain('curWs.readyState === WebSocket.CLOSING')
    expect(page).toContain('void connectRef.current(targetDeviceIdRef.current || undefined)')
    // 页面切后台时冻结定时器不应误杀健康 P2P，回前台先给真帧宽限。
    expect(page).toContain("if (document.visibilityState === 'hidden') return")
    expect(page).toContain("if (linkRef.current === 'p2p') lastDcAtRef.current = Date.now()")
    // 连接码模式缺码时绝不能回落到票据连接逻辑。
    expect(hook).toContain("if (connectModeRef.current === 'pair') {")
    // p2p_answer 协商失败要释放旧连接并恢复中继推流，触发后续自动重试。
    expect(handler).toContain('cur.pc.close()')
    expect(handler).toContain('sendStart(true, true)')
    // 远控会话期间禁止直连探活把 fast 整页踢回 www。
    expect(page).toContain('DIRECT_KEEP_ROUTE_FLAG')
    expect(page).toContain("phase === 'streaming' || phase === 'waiting' || phase === 'connecting'")
  })

  it('移动端日常态只保留小菜单与右侧中部键盘快捷钮，旧右侧常驻工具栏已收口', () => {
    const panel = read('components/remote-floating-panel.tsx')
    const trigger = read('components/remote-mobile-rail.tsx')
    const menuStart = trigger.indexOf('export function MobileDockTrigger')
    const keyboardStart = trigger.indexOf('export function MobileKeyboardTrigger')
    const menuTrigger = trigger.slice(menuStart, keyboardStart)
    expect(menuStart).toBeGreaterThan(-1)
    expect(keyboardStart).toBeGreaterThan(menuStart)
    expect(trigger).toContain('MobileDockTrigger')
    expect(trigger).not.toContain('RailButton')
    // 日常态菜单钮收成 32px 小方钮 + 三点图标，固定在右上角避开画面右侧中段。
    expect(menuTrigger).toContain('size="icon"')
    expect(menuTrigger).toContain('Ellipsis')
    expect(trigger).toContain('rounded-lg')
    expect(menuTrigger).toContain('right-3 top-3')
    expect(menuTrigger).not.toContain('top-1/2')
    expect(menuTrigger).not.toContain('-translate-y-1/2')
    expect(menuTrigger).not.toContain('backdrop-blur')
    expect(menuTrigger).not.toContain('rounded-full')
    expect(menuTrigger).not.toContain('SlidersHorizontal')
    // 键盘快捷钮单独放在右侧中部，一点直接开/关输入坞。
    expect(trigger).toContain('Keyboard')
    expect(trigger).toContain('right-3 top-1/2 -translate-y-1/2')
    expect(trigger).toContain('data-testid="remote-mobile-keyboard-trigger"')
    expect(panel).toContain('!panelOpen && <MobileDockTrigger')
    expect(panel).toContain('MobileKeyboardTrigger')
    expect(panel).toContain('onToggleKeyboard')
    expect(panel).not.toContain('compact')
    expect(panel).toContain('data-testid="remote-exit-button"')
    expect(panel).toContain("t('exitRemote')")
    // 连接码/扫码流程在连接中、失败、断开后仍保留退出菜单，原生返回键撤掉后不留无出口死角。
    expect(read('page.tsx')).toContain('visible: isPhoneUi && (immersive || Boolean(pairCode)')
  })

  it('移动端远控面板按钮统一走项目 sm 32px 标准档，不再用 40/44px 偏高尺寸', () => {
    const ui = read('components/remote-mobile-ui.tsx')
    const panel = read('components/remote-floating-panel.tsx')
    const viewTab = read('components/remote-mobile-view-tab.tsx')
    const linkTab = read('components/remote-mobile-link-tab.tsx')
    const controlTab = read('components/remote-mobile-control-tab.tsx')
    expect(ui).not.toContain('size="lg"')
    expect(ui).not.toContain('min-h-[2.9rem]')
    expect(ui.match(/size="sm"/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    expect(panel).not.toContain('h-11 w-full')
    expect(panel).not.toContain('size="lg"')
    expect(viewTab).not.toContain('size="lg"')
    expect(linkTab).not.toContain('size="lg"')
    expect(controlTab).not.toContain('tall')
  })

  it('手机远控浮层禁止分割线，区块只用间距与背景对比区分', () => {
    const mobileFiles = [
      'components/remote-floating-panel.tsx',
      'components/remote-mobile-ui.tsx',
      'components/remote-mobile-control-tab.tsx',
      'components/remote-mobile-view-tab.tsx',
      'components/remote-mobile-tools-tab.tsx',
      'components/remote-mobile-link-tab.tsx',
      'components/remote-mobile-rail.tsx',
    ]
    const hrPattern = new RegExp(['<', 'hr\\b'].join(''))
    const splitPattern = new RegExp(['\\b', ['divide', '[xy]'].join('-'), '\\b'].join(''))
    const sidePattern = new RegExp(['\\b', ['border', '[tblr]'].join('-'), '\\b'].join(''))
    const legacyFooterClass = [['border', 't'].join('-'), 'border-white/10'].join(' ')
    for (const file of mobileFiles) {
      const src = read(file)
      expect(src, `${file} 不得出现横线标签`).not.toMatch(hrPattern)
      expect(src, `${file} 不得出现分栏线类名`).not.toMatch(splitPattern)
      expect(src, `${file} 不得出现单边描边类名`).not.toMatch(sidePattern)
    }
    expect(read('components/remote-floating-panel.tsx')).not.toContain(legacyFooterClass)
  })

  it('手机远控输入坞的特殊键分两行完整展示，不靠横向截断滚动', () => {
    const controls = read('components/remote-stage-controls.tsx')
    expect(controls).toContain('const navKeys')
    expect(controls).toContain('const modKeys')
    expect(controls).toContain('data-testid="remote-keyboard-deck-rows"')
    expect(controls).not.toContain('overflow-x-auto [scrollbar-width:none]')
    expect(controls).not.toContain('⊞ Win')
  })

  it('远控组件 className 拼接不丢分隔空格，避免选中态底色失效导致图标文字看不见', () => {
    const componentsDir = path.join(remoteDir, 'components')
    const broken: string[] = []
    for (const file of fs.readdirSync(componentsDir).filter((f) => f.endsWith('.tsx'))) {
      const lines = fs.readFileSync(path.join(componentsDir, file), 'utf8').split(/\r?\n/)
      lines.forEach((line, index) => {
        const match = line.match(/'\s*\+\s*$/)
        if (match?.index && /\S/.test(line[match.index - 1] ?? '')) {
          broken.push(`${file}:${index + 1}`)
        }
      })
    }
    expect(broken).toEqual([])
    expect(read('components/remote-mobile-ui.tsx')).toContain("'bg-white text-black")
  })

  it('移动端「退出远控」挂在菜单里并经 WebView 桥接返回原生，不再叠悬浮返回键', () => {
    const page = read('page.tsx')
    expect(page).toContain(
      "createWebviewBridgeEvent({ type: 'nav', action: 'back', status: 'ok' })",
    )
    expect(page).toContain('onExitRemote: exitRemote')
    expect(page).toContain('runBackOr(router')
    const rn = fs.readFileSync(
      path.resolve(__dirname, '../../../mobile-rn/src/screens/WebViewScreen.tsx'),
      'utf8',
    )
    expect(rn).toContain("parsed.type === 'nav' && parsed.action === 'back'")
    expect(rn).not.toContain('<BackChevron')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠