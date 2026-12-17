// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管页语音输入体验回归锁（2026-12-17）。
 *
 * 李总指出：去掉独立「连续对话」按钮后只剩一个无文字小图标，用户不知道怎么用；
 * 录音态的 30 条手绘波形也太难看。这里钉住三件事：
 * 1. InputArea 不再内联 30 条波形，统一改用独立组件 VoiceWaveform；
 * 2. 总管页麦克风是「图标 + 文字」入口（空闲「语音对话」/ 激活「结束语音」）；
 * 3. 录音实时音量从 useVoiceRecorder 以 Animated.Value 暴露并透传到波形，五语文案齐全。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const repoRoot = resolve(root, '../..')
const read = (relativePath: string): string => readFileSync(resolve(root, relativePath), 'utf8')

describe('总管页语音输入可发现性与波形组件', () => {
  it('InputArea 不再内联 30 条波形，改用独立 VoiceWaveform 且支持图标+文字按钮', () => {
    const src = read('src/components/InputArea.tsx')
    expect(src).toContain("from './VoiceWaveform'")
    expect(src).not.toContain('VOICE_BAR_COUNT = 30')
    expect(src).not.toContain('function VoiceWave()')
    expect(src).toContain('<VoiceWaveform active level={voiceLevel} />')
    expect(src).toContain('micLabel?: string')
    expect(src).toContain('micActiveLabel?: string')
    expect(src).toContain('voiceLevel?: Animated.Value')
  })

  it('VoiceWaveform 单时钟驱动 7 根波形并接入实时音量 Animated.Value', () => {
    const src = read('src/components/VoiceWaveform.tsx')
    expect(src).toContain('const BAR_COUNT = 7')
    expect(src).toContain('Animated.loop')
    expect(src).toContain('Animated.multiply')
    expect(src).toContain('level.interpolate')
    expect(src).not.toContain('duration: i *')
  })

  it('MasterInputSlot 只在支持连续对话的宿主显示语音对话/结束语音并透传实时音量', () => {
    const src = read('src/components/chat/MasterInputSlot.tsx')
    expect(src).toContain("t('masterVoice.voiceChat')")
    expect(src).toContain("t('masterVoice.endVoice')")
    expect(src).toContain('voiceLevel={voiceLevel}')
    expect(src).toContain('hasHandsFree')
  })

  it('useVoiceRecorder 以 Animated.Value 暴露实时音量，五语均补齐语音对话与结束语音文案', () => {
    const hook = read('src/hooks/use-voice-recorder.ts')
    expect(hook).toContain("import { Animated } from 'react-native'")
    expect(hook).toContain('level: levelRef.current')
    expect(hook).toContain('levelRef.current.setValue')
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const dict = JSON.parse(
        readFileSync(resolve(repoRoot, `packages/i18n/messages/shared/${locale}.json`), 'utf8'),
      ) as { masterVoice: { voiceChat?: string; endVoice?: string } }
      expect(dict.masterVoice.voiceChat).toBeTruthy()
      expect(dict.masterVoice.endVoice).toBeTruthy()
    }
  })
})