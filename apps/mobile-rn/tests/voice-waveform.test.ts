// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 总管页语音输入体验回归锁（2026-12-17）。
 *
 * 李总指出：去掉独立「连续对话」按钮后只剩一个无文字小图标，用户不知道怎么用；
 * 录音态的 30 条手绘波形也太难看；后续再指出录音态不该再有「结束语音」和发送按钮，
 * 应像微信/豆包一样按住说话、松手即发送。这里钉住四件事：
 * 1. InputArea 不再内联 30 条波形，统一改用独立组件 VoiceWaveform；
 * 2. 总管页麦克风是「按住说话」图文入口，按下即录、松手结束，录音态隐藏发送钮与按钮本体；
 * 3. 录音实时音量从 useVoiceRecorder 以 Animated.Value 暴露并透传到波形；
 * 4. 五语按住说话/松开发送文案齐全。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const repoRoot = resolve(root, '../..')
const read = (relativePath: string): string => readFileSync(resolve(root, relativePath), 'utf8')
const readRepo = (relativePath: string): string =>
  readFileSync(resolve(repoRoot, relativePath), 'utf8')

describe('总管页语音输入可发现性与波形组件', () => {
  it('InputArea 不再内联 30 条波形，改用独立 VoiceWaveform 且支持图标+文字按钮', () => {
    const src = read('src/components/InputArea.tsx')
    expect(src).toContain("from './VoiceWaveform'")
    expect(src).not.toContain('VOICE_BAR_COUNT = 30')
    expect(src).not.toContain('function VoiceWave()')
    expect(src).toContain('<VoiceWaveform active level={voiceLevel} color={tokens.text.primary} />')
    expect(src).toContain('micLabel?: string')
    expect(src).toContain('micActiveLabel?: string')
    expect(src).toContain('voiceLevel?: Animated.Value')
  })

  it('VoiceWaveform 单时钟驱动 7 根波形并接入实时音量 Animated.Value（跨端唯一实现）', () => {
    const shim = read('src/components/VoiceWaveform.tsx')
    expect(shim).toContain("from '@ihui/rn-app/components/VoiceWaveform'")
    const src = readRepo('packages/app/src/components/VoiceWaveform.tsx')
    expect(src).toContain('const BAR_COUNT = 7')
    expect(src).toContain('Animated.loop')
    expect(src).toContain('Animated.multiply')
    expect(src).toContain('level.interpolate')
    expect(src).not.toContain('duration: i *')
    expect(src).toContain("Platform.OS !== 'web'")
  })

  it('总管输入卡改为按住说话、松手即发送，录音中不出现结束语音/发送钮', () => {
    const slot = read('src/components/chat/MasterInputSlot.tsx')
    expect(slot).toContain("from '@ihui/rn-app/components/MasterComposer'")
    expect(slot).toContain('<MasterComposer')
    expect(slot).toContain("t('ai.inputArea.holdToSpeak')")
    expect(slot).toContain("t('ai.inputArea.releaseToSend')")
    expect(slot).toContain('holdToTalk')
    expect(slot).toContain("voiceMode={holdToTalk ? 'hold' : 'tap'}")
    expect(slot).toContain('voiceLevel={voiceLevel}')
    expect(slot).not.toContain("t('masterVoice.endVoice')")

    const composer = readRepo('packages/app/src/components/MasterComposer.tsx')
    expect(composer).toContain('voiceUiActive ? styles.toolbarRowVoiceHidden : styles.toolbarRow')
    expect(composer).toContain('{voiceUiActive ? null : sendInShellNode}')
    const composerStyles = readRepo('packages/app/src/components/master-composer-styles.ts')
    expect(composer).toContain('style={voiceRecording ? styles.micHoldHidden : undefined}')
    expect(composerStyles).toContain('micHoldHidden:')
    expect(composerStyles).toContain('toolbarRowVoiceHidden:')
    expect(composerStyles).toContain('minHeight: 0,')
    expect(composer).toContain(
      '<VoiceWaveform active level={voiceLevel} color={tk.text.primary} />',
    )
    expect(composer).toContain('onPressIn={')
    expect(composer).toContain('onPressOut={')
    // 共享输入卡用 React Native 原语写一份，两端薄壳都不再各自复制输入卡代码
    expect(composer).toContain("from 'react-native'")
    expect(composer).not.toContain("from 'react-dom'")

    const input = read('src/components/InputArea.tsx')
    expect(input).toContain('micHoldToTalk?: boolean')
    expect(input).toContain('style={voiceRecording ? styles.micHoldHidden : undefined}')
    expect(input).toContain('{voiceUiActive ? null : sendInShellNode}')
    expect(input).toContain('micHoldHidden:')
    // 录音/转写态不再预留底部工具条空间：整行移出文档流透明挂载，卡片收成单行紧凑高度
    expect(input).toContain(
      'style={voiceUiActive ? styles.toolbarRowVoiceHidden : styles.toolbarRow}',
    )
    expect(input).toContain('toolbarRowVoiceHidden:')
    expect(input).toContain('minHeight: 0,')
    expect(input).toContain('voiceUiActive ? null : resolvedModelButtonNode')
    expect(input).toContain('micIconOnly?: boolean')
    expect(input).toContain('<AudioLines size={ICON_SIZES.md}')

    const screen = read('src/screens/MasterScreen.tsx')
    expect(screen).toContain('holdToTalk')
    expect(screen).toContain('<MasterTierPicker')
    expect(screen).not.toContain("appAlert('新对话'")
    expect(screen).toContain('onVoiceEnd={() => void voice.stop()}')
    expect(screen).not.toContain('onVoiceHandsFreeToggle')
    expect(screen).not.toContain('masterVoice.endVoice')
  })

  it('useVoiceRecorder 以 Animated.Value 暴露实时音量，五语均补齐按住说话/松开发送文案', () => {
    const hook = read('src/hooks/use-voice-recorder.ts')
    expect(hook).toContain("import { Animated } from 'react-native'")
    expect(hook).toContain('level: levelRef.current')
    expect(hook).toContain('levelRef.current.setValue')
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const dict = JSON.parse(
        readFileSync(resolve(repoRoot, `packages/i18n/messages/shared/${locale}.json`), 'utf8'),
      ) as { ai: { inputArea: { holdToSpeak?: string; releaseToSend?: string } } }
      expect(dict.ai.inputArea.holdToSpeak).toBeTruthy()
      expect(dict.ai.inputArea.releaseToSend).toBeTruthy()
    }
  })
})
