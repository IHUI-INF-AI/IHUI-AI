// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
//
// 「任务进行中 ⇒ 下翻按钮 / 停止键四周旋转激光光带;结束 ⇒ 自动停」判据(2026-11-21)。
// 用户校订(同日):光带只挂这两处,**不挂**模型下拉 / Agent 下拉。
//
// 三个面各判一次,不做单面冒充全链路:
//  ① 组件面:LaserHaloRing 只在 active=true 时挂一颗光环(active=false 必须不渲染);
//  ② 行为面:ScrollJumpButtons 的 isStreaming 翻转 ⇒ 下翻按钮的光带随开随灭;
//  ③ 接线面:message-input 的停止键(流式态才渲染)真挂了光环且 relative;
//     模型下拉 / Agent 下拉不得再出现光环(防回潮);动画/配色/降动效单源在 animations.css。
import * as fs from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

import { LaserHaloRing } from '../laser-halo-ring'
import { ScrollJumpButtons } from '../message-list/scroll-jump-buttons'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const CHAT_DIR = path.resolve(HERE, '..')
const WEB_SRC = path.resolve(CHAT_DIR, '..', '..')

/** 剥注释后的代码面(静态判据只看真代码,不看注释里的许诺) */
function codeFace(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\/\/.*$/, ''))
    .join('\n')
}

function readFace(relPath: string): string {
  return codeFace(fs.readFileSync(path.resolve(WEB_SRC, relPath), 'utf8'))
}

beforeAll(() => {
  // jsdom 没有 2D 画布实现；组件拿到 null 会安全退出，这里只需让渲染路径不报未实现错误
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    null as unknown as CanvasRenderingContext2D,
  )
})

afterEach(() => {
  cleanup()
})

describe('激光光带组件面', () => {
  it('active=true 挂一颗光环;active=false 不渲染任何节点', () => {
    const { container, unmount } = render(<LaserHaloRing active />)
    expect(container.querySelectorAll('.agent-laser-ring')).toHaveLength(1)
    expect(container.querySelector('.agent-laser-ring')?.getAttribute('aria-hidden')).toBe('true')
    unmount()

    const idle = render(<LaserHaloRing active={false} />)
    expect(idle.container.querySelector('.agent-laser-ring')).toBeNull()
  })
})

const JUMP_BASE = {
  isFarFromTop: false,
  isFarFromBottom: true,
  userScrolledUp: false,
  hasMessages: true,
  onJumpTop: () => {},
  onJumpLatest: () => {},
}

describe('行为面:下翻按钮随流式亮灭', () => {
  it('isStreaming=true ⇒ 下翻按钮带光带;转 false ⇒ 光带自动消失', () => {
    const view = render(<ScrollJumpButtons {...JUMP_BASE} isStreaming />)
    const bottom = screen.getByTestId('scroll-jump-bottom')
    expect(within(bottom).getByTestId('agent-laser-halo')).toBeTruthy()

    view.rerender(<ScrollJumpButtons {...JUMP_BASE} isStreaming={false} />)
    expect(
      within(screen.getByTestId('scroll-jump-bottom')).queryByTestId('agent-laser-halo'),
    ).toBeNull()
  })

  it('下翻按钮不可见(未离底)时不挂光带', () => {
    render(<ScrollJumpButtons {...JUMP_BASE} isFarFromBottom={false} isStreaming />)
    expect(screen.queryByTestId('agent-laser-halo')).toBeNull()
  })
})

describe('接线面:主对话与总管共用唯一输入框组件 + 单源动画', () => {
  it('唯一外壳/发送停止组件同时给停指键与整个输入框挂 LaserHaloRing', () => {
    const frame = readFace('components/chat/composer-frame.tsx')
    expect(frame).toContain("import { LaserHaloRing } from './laser-halo-ring'")
    expect((frame.match(/<LaserHaloRing/g) ?? []).length).toBe(2)
    expect(frame).toContain('<LaserHaloRing active={isStreaming} />')
    expect(frame).toMatch(/data-testid=\{stopTestId\}[\s\S]{0,240}<LaserHaloRing active \/>/)
    expect(frame).toContain('ai-input-shell flex flex-col relative rounded-xl border border-line-container bg-card')
    expect(frame).toContain('ai-input-toolbar flex min-w-0 flex-wrap items-center gap-1')
    expect(frame.indexOf('<LaserHaloRing active={isStreaming} />')).toBeLessThan(
      frame.indexOf('interface ComposerToolbarProps'),
    )
  })

  it('主对话与总管输入卡都只复用 ComposerShell/ComposerToolbar/ComposerSendStopActions，不得手写第二套', () => {
    for (const rel of [
      'components/chat/message-input.tsx',
      'components/master/web-master-composer.tsx',
    ]) {
      const face = readFace(rel)
      expect(face).toContain("from '@/components/chat/composer-frame'")
      expect(face).toContain('<ComposerShell')
      expect(face).toContain('<ComposerToolbar')
      expect(face).toContain('<ComposerSendStopActions')
      expect(face).not.toMatch(/<LaserHaloRing/)
      expect(face).not.toContain('ai-input-shell flex flex-col')
      expect(face).not.toContain('ai-input-toolbar flex min-w-0')
      expect(face).not.toMatch(/data-testid="(?:send-button|stop-button|master-composer-send|master-composer-stop)"/)
      expect(face).not.toMatch(/<Button[^>]*size="icon-3xs"[^>]*>\s*<(?:Send|Square)\b/)
    }
  })

  it('总管输入卡还复用共享 WebInputCore，不再自己手写 Textarea', () => {
    const face = readFace('components/master/web-master-composer.tsx')
    expect(face).toContain("import { WebInputCore")
    expect(face).toContain('<WebInputCore')
    expect(face).not.toContain('<Textarea')
    expect(face).not.toContain('MASTER_COMPOSER_SPEC.input.defaultLines')
  })

  it('模型下拉 / Agent 下拉不得挂光带(用户 2026-11-21 校订,防回潮)', () => {
    expect(readFace('components/chat/model-selector.tsx')).not.toMatch(/LaserHaloRing/)
    expect(readFace('components/chat/agent-picker.tsx')).not.toMatch(/LaserHaloRing/)
  })

  it('animations.css 单源:画布环贴按钮外沿、透明中心,且不借 mask-image/旧虚线拼接', () => {
    const css = fs.readFileSync(path.resolve(WEB_SRC, 'styles/animations.css'), 'utf8')
    expect(css).toContain('.agent-laser-ring {')
    expect(css).not.toContain('@keyframes agent-laser-sweep')
    expect(css).not.toContain('agent-laser-ring-tail')
    const laserBlock = css.match(/\.agent-laser-ring \{[^}]*\}/)?.[0] ?? ''
    expect(laserBlock).toContain('pointer-events: none')
    expect(laserBlock).toContain('inset: -8px')
    expect(laserBlock).not.toMatch(/mask-image/i)
    expect(laserBlock).not.toContain('stroke-dash')
  })

  it('进行中光带为连续 conic-gradient 画布环 + 外发光/亮头光斑，不得回退成碎段/虚线拼接', () => {
    const source = readFace('components/chat/laser-halo-ring.tsx')
    expect(source).toContain('createConicGradient')
    expect(source).toContain('requestAnimationFrame')
    expect(source).toContain('prefers-reduced-motion: reduce')
    expect(source).toContain("fill('evenodd')")
    expect(source).toContain('laserSpectrum')
    expect(source).toContain('--color-ai-input-glow')
    expect(source).toContain('shadowBlur')
    expect(source).toContain('createRadialGradient')
    expect(source).toContain('HALO_PAD = 8')
    expect(source).not.toContain('TAIL_LAYERS')
    expect(source).not.toContain('SEGMENT_LEN')
    expect(source).not.toContain('strokeDasharray')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
