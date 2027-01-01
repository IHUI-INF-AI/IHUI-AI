// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repoRoot = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repoRoot, rel), 'utf8')

describe('远程控制 60 帧 + 单光标接线锁（2026-12-29 李总实报）', () => {
  it('四档画质全部是 60fps，数值唯一真相源在共享画质控制器', () => {
    const src = read('apps/web/app/(main)/remote/remote-shared.ts')
    const shared = read('packages/shared/src/constants/remote-quality-controller.ts')
    expect(src).toContain('REMOTE_QUALITY_PRESETS')
    expect(src).not.toMatch(/\bfps:\s*30\b/)
    expect(shared.match(/\bfps:\s*60\b/g)?.length ?? 0).toBeGreaterThanOrEqual(4)
    expect(shared).not.toMatch(/\bfps:\s*30\b/)
  })

  it('光标模式按被控端有无系统鼠标决定，不再按控制端是否触屏切光标', () => {
    const signaling = read('apps/web/app/(main)/remote/use-remote-p2p-signaling.ts')
    expect(signaling).toContain('clientCursor: virtualCursorRef.current')
    expect(signaling).toContain("cursorMode: virtualCursorRef.current ? 'virtual' : 'system'")
    expect(signaling).not.toContain('isCoarsePointerDevice')
    expect(signaling).toContain('rebuild: true')
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('applyHostCursorCapability')
    expect(page).toContain('virtualCursorRef')
    expect(page).not.toMatch(/\bfps:\s*30\b/)
    expect(page).toMatch(/fps:\s*QUALITY_PRESETS\.uhd\.fps/)
    expect(page).toContain('sendStart(true, true)')
    const control = read('apps/web/app/(main)/remote/use-remote-control-handler.ts')
    expect(control).toContain('msg.hasSystemCursor !== false')
    expect(control).toContain('sendStart(true, true)')
    const gestures = read('apps/web/app/(main)/remote/use-remote-gestures.ts')
    expect(gestures).toContain('if (!virtualCursorRef.current)')
  })

  it('触控光标用绝对 mouse_move 同步同一坐标，不再用相对 mouse_rel 造成两个落点', () => {
    const gestures = read('apps/web/app/(main)/remote/use-remote-gestures.ts')
    expect(gestures).not.toContain("type: 'mouse_rel'")
    expect(gestures).toContain("sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })")
  })

  it('被控端按自身系统光标能力决定是否跳过系统光标叠加，并保留并行缩放与两条管线光标守卫', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('def monitor_point(')
    expect(host).toContain('def monitor_bounds(')
    expect(host).toContain('def _host_has_system_cursor(')
    expect(host).toContain('_can_parallel_scale(')
    expect(host).toContain('_resize_rgb_split_into(')
    expect(host).toContain('_resize_rgb_thirds_into(')
    expect(host).toContain('client_cursor')
    expect(host.match(/if not self\.client_cursor:/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
    expect(host).toMatch(/os\.environ\.get\("IHUI_REMOTE_P2P",\s*"1"\)/)
    // P2P 直连打开后网页端要求按当前档位重建高码率管线；回落/直连假死时也要求重建安全档。
    const signaling = read('apps/web/app/(main)/remote/use-remote-p2p-signaling.ts')
    expect(signaling).toContain('video.onopen = () =>')
    expect(signaling).toContain("direct: linkRef.current === 'p2p'")
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('sendStartRef.current(true, true)')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
