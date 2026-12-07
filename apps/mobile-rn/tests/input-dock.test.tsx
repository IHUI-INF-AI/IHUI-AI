// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// InputDock 是对话页输入卡的统一底部停靠层(2026-12-07):
// 之前 ChatInputBar 自己写 paddingBottom,AI 助手页完全没有兜安全区,
// 两屏一个"飘"一个"贴",卡片本体同源却看着不是一张卡。
//
// 本套件钉三件事:
// ① 停靠层必须实底(页面底色)且抬层级,滚动内容不能从卡片四周透出;
// ② 底部安全区必须兜住(键盘收起时 >0),顶部有 4 的呼吸位;
// ③ 三个对话宿主必须真的用同一个 InputDock,而不是各自再写一份 padding。
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { Text } from 'react-native'

import { InputDock, computeKeyboardLift } from '../src/components/InputDock'
import { tokens } from '../src/theme/active-tokens'

const HERE = dirname(fileURLToPath(import.meta.url))

function readSource(rel: string): string {
  return readFileSync(join(HERE, rel), 'utf8')
}

function cssColor(value: string): string {
  const probe = document.createElement('div')
  probe.style.color = value
  return probe.style.color
}

describe('InputDock 对话页统一停靠层', () => {
  it('实底 + 抬层级 + 顶部呼吸位 + 底部安全区:一张卡不再直接浮在页面底色上', () => {
    const { container } = render(
      <InputDock>
        <Text>输入卡</Text>
      </InputDock>,
    )
    const dock = container.firstElementChild as HTMLElement
    expect(dock).toBeTruthy()
    expect(dock.textContent).toContain('输入卡')
    expect(dock.style.backgroundColor).toBe(cssColor(tokens.surface.bg))
    expect(dock.style.zIndex).toBe('10')
    expect(Number.parseInt(dock.style.paddingTop || '0', 10)).toBeGreaterThan(0)
    // 测试替身的 insets.bottom=0 ⇒ 仍要兜住 12 的呼吸位,不能是 0
    expect(Number.parseInt(dock.style.paddingBottom || '0', 10)).toBeGreaterThan(0)
  })

  it('三个对话宿主都从同一生产出口引 InputDock,且不再各自抄一份底部安全区', () => {
    for (const rel of [
      '../src/components/chat/ChatInputBar.tsx',
      '../src/screens/AiAssistantN8nScreen.tsx',
      '../src/screens/AgentChatScreen.tsx',
    ]) {
      const code = readSource(rel)
      expect(code, `${rel} 没引 InputDock`).toMatch(
        /import\s*\{\s*InputDock\s*\}\s*from\s*'\.\.\/components\/InputDock'|import\s*\{\s*InputDock\s*\}\s*from\s*'\.\.\/\.\.\/components\/InputDock'/,
      )
      expect(code, `${rel} 没真渲染 <InputDock>`).toContain('<InputDock>')
      expect(code, `${rel} 仍在用旧的 insets.bottom + rpx(12) 自算底部安全区`).not.toContain(
        'Math.max(insets.bottom, rpx(12))',
      )
    }
  })

  it('Android 键盘升起时宿主要用完整键盘高度补 padding,工具条不能落进键盘后面', () => {
    // 2026-12-07 真机:edge-to-edge 下只靠 adjustResize,输入卡工具条会被键盘/候选词条盖住。
    // 两个不经过 ChatScreen 的宿主必须自己接 InputArea 的键盘高度回调。
    for (const rel of [
      '../src/screens/AiAssistantN8nScreen.tsx',
      '../src/screens/AgentChatScreen.tsx',
    ]) {
      const code = readSource(rel)
      expect(code, `${rel} 没把键盘高度透给 InputArea`).toContain(
        'onKeyboardHeightChange={setKeyboardHeight}',
      )
      expect(code, `${rel} 没在 Android 上补键盘 padding`).toMatch(
        /Platform\.OS === 'android' \? \{ paddingBottom: keyboardHeight \} : null/,
      )
    }
  })

  it('停靠层按真实底边与键盘顶边补差:重叠多少抬多少,已让开不重复抬', () => {
    // 真机实测:输入卡底边 1604,键盘顶边 1540 ⇒ 工具条还压住 64px。
    expect(computeKeyboardLift(1604, 1540)).toBe(64)
    // 停靠层已经被 KAV 抬到键盘上方 ⇒ 不许再抬,否则会飞出屏幕。
    expect(computeKeyboardLift(1500, 1540)).toBe(0)
    // 键盘收起 / 坐标缺失 ⇒ 零位移。
    expect(computeKeyboardLift(1604, null)).toBe(0)
    expect(computeKeyboardLift(1604, Number.NaN)).toBe(0)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
