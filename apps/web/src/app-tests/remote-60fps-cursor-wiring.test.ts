// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repoRoot = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repoRoot, rel), 'utf8')

describe('远程控制 60 帧 + 单光标接线锁（2026-12-29 李总实报）', () => {
  it('四档画质全部是 60fps，不再有 30fps 档位', () => {
    const src = read('apps/web/app/(main)/remote/remote-shared.ts')
    expect(src).toContain('QUALITY_PRESETS')
    expect(src.match(/\bfps:\s*60\b/g)?.length ?? 0).toBeGreaterThanOrEqual(4)
    expect(src).not.toMatch(/\bfps:\s*30\b/)
  })

  it('触屏端声明 clientCursor，且切换画质/首连会要求被控端按新参数重建', () => {
    const signaling = read('apps/web/app/(main)/remote/use-remote-p2p-signaling.ts')
    expect(signaling).toContain('clientCursor: isCoarsePointerDevice()')
    expect(signaling).toContain('rebuild: true')
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).not.toMatch(/\bfps:\s*30\b/)
    expect(page).toMatch(/fps:\s*QUALITY_PRESETS\.uhd\.fps/)
    expect(page).toContain('sendStart(true, true)')
    const control = read('apps/web/app/(main)/remote/use-remote-control-handler.ts')
    expect(control).toContain('sendStart(true, true)')
  })

  it('触控光标用绝对 mouse_move 同步同一坐标，不再用相对 mouse_rel 造成两个落点', () => {
    const gestures = read('apps/web/app/(main)/remote/use-remote-gestures.ts')
    expect(gestures).not.toContain("type: 'mouse_rel'")
    expect(gestures).toContain("sendInput({ type: 'mouse_move', x: pointer.x, y: pointer.y })")
  })

  it('被控端按当前推流显示器换算坐标，并在触屏端接管光标时跳过系统光标叠加', () => {
    const host = read('apps/desktop/remote-host/host.py')
    expect(host).toContain('def monitor_point(')
    expect(host).toContain('def monitor_bounds(')
    expect(host).toContain('client_cursor')
    expect(host).toContain('if not self.client_cursor:')
    expect(host).toMatch(/os\.environ\.get\("IHUI_REMOTE_P2P",\s*"1"\)/)
    // P2P 直连打开后网页端要求按当前档位重建高码率管线；回落/直连假死时也要求重建安全档。
    const signaling = read('apps/web/app/(main)/remote/use-remote-p2p-signaling.ts')
    expect(signaling).toContain('video.onopen = () =>')
    expect(signaling).toContain('direct: linkRef.current === \'p2p\'')
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain('sendStartRef.current(true, true)')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
