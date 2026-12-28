// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 / 智能体单聊底部输入区回归锁（2026-12-17）。
 *
 * 李总真机指出总管页底部是共享层自绘的四格输入行，不是项目唯一统一的 AI 输入卡。
 * 这里用源码断言钉住：RN 两处总管宿主必须经共享输入槽注入 `MasterInputSlot`，
 * 而 `MasterInputSlot` 必须直接消费跨端唯一共享 `MasterComposer`（Web 同一份源码），
 * 并且保留页面水平留白角色 token，禁止再在总管宿主里自绘输入行或绕开共享组件。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const read = (relativePath: string): string => readFileSync(resolve(root, relativePath), 'utf8')

describe('总管 / 智能体单聊统一 AI 输入卡', () => {
  it('总管宿主与智能体单聊宿主都经 renderComposer 注入 MasterInputSlot', () => {
    for (const file of ['src/screens/MasterScreen.tsx', 'src/screens/MasterAgentChatScreen.tsx']) {
      const source = read(file)
      expect(source, file).toContain('renderComposer={')
      expect(source, file).toContain('<MasterInputSlot')
      expect(source, file).toContain("from '../components/chat/MasterInputSlot'")
    }
  })

  it('MasterInputSlot 消费跨端唯一共享 MasterComposer，不再自绘或另写输入卡', () => {
    const source = read('src/components/chat/MasterInputSlot.tsx')
    expect(source).toContain("from '@ihui/rn-app/components/MasterComposer'")
    expect(source).toContain('<MasterComposer')
    expect(source).toContain("from '../InputDock'")
    expect(source).toContain('<InputDock>')
    expect(source).not.toContain("from '../InputArea'")
    expect(source).not.toContain("from '../TextField'")
    expect(source).not.toContain('<TextField')
    expect(source).not.toContain('<TextInput')
    expect(source).toContain('paddingHorizontal: rnSpacingFor.pagePadX')
  })

  it('总管语音改走按住说话、松手即发送，不再保留短按连续对话/结束语音按钮', () => {
    const source = read('src/components/chat/MasterInputSlot.tsx')
    expect(source).not.toContain('OptionChip')
    expect(source).not.toContain('toggleRow')
    expect(source).not.toContain('Repeat')
    expect(source).toContain('holdToTalk')
    expect(source).toContain("t('ai.inputArea.holdToSpeak')")
    expect(source).toContain("t('ai.inputArea.releaseToSend')")
    expect(source).toContain("voiceMode={holdToTalk ? 'hold' : 'tap'}")
    expect(source).not.toContain('onVoiceHandsFreeToggle')
    expect(source).not.toContain('masterVoice.endVoice')
  })
})
