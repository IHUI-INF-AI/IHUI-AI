// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 AI 输入卡跨端结构契约回归锁（2026-12-18）。
 *
 * 李总要求「多端真正同一个组件，除非明确要求某一端单独变化」：
 * - 档位选择器本体必须只有一份共享实现，Web 与 RN 都只留薄壳；
 * - RN 输入卡的文本区/手柄/工具条必须直接读共享 spec，不许端内再抄数字；
 * - Web 基准类名必须留在原地，谁改 Web 就会触发本测试，逼着同批更新共享 spec 与 RN。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { MASTER_COMPOSER_SPEC } from '../master-composer-spec'

function repoRoot(): string {
  let dir = dirname(fileURLToPath(import.meta.url))
  while (!existsSync(join(dir, 'pnpm-workspace.yaml'))) dir = dirname(dir)
  return dir
}

const ROOT = repoRoot()
const read = (rel: string): string => {
  const full = join(ROOT, rel)
  expect(existsSync(full), `${rel} 必须存在`).toBe(true)
  return readFileSync(full, 'utf8')
}
const stripComments = (src: string): string =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const norm = (src: string): string => src.replace(/\s+/g, ' ')

const SHARED_PICKER = 'packages/app/src/components/MasterTierPicker.tsx'
const WEB_PICKER = 'apps/web/src/components/master/master-tier-picker.tsx'
const RN_PICKER = 'apps/mobile-rn/src/components/chat/MasterTierPicker.tsx'
const RN_INPUT = 'apps/mobile-rn/src/components/InputArea.tsx'
const WEB_INPUT_CORE = 'apps/web/src/components/chat/web-input-core.tsx'
const WEB_MESSAGE_INPUT = 'apps/web/src/components/chat/composer-frame.tsx'
const RN_FIELD = 'packages/app/src/components/TextField.tsx'
const SHARED_COMPOSER = 'packages/app/src/components/MasterComposer.tsx'

describe('master composer shared spec', () => {
  it('把 Web 基准的正文、手柄、工具条与档位面板几何收成一份', () => {
    expect(MASTER_COMPOSER_SPEC.shell.radius).toBe(12)
    expect(MASTER_COMPOSER_SPEC.shell.borderWidth).toBe(1)
    expect(MASTER_COMPOSER_SPEC.handle).toMatchObject({
      width: 56,
      height: 6,
      radius: 6,
      borderWidth: 1,
    })
    expect(MASTER_COMPOSER_SPEC.input).toMatchObject({
      defaultLines: 3,
      fontSize: 14,
      lineHeight: 19.25,
      wrapperPadX: 4,
      wrapperPadTop: 8,
      padLeft: 6,
      padRight: 12,
      padTop: 0,
      padBottom: 0,
      placeholderOpacity: 0.7,
      maxHeight: 320,
      clearButton: 24,
      clearRight: 12,
      clearTop: 4,
      counterRight: 12,
      counterOpacity: 0.6,
    })
    expect(MASTER_COMPOSER_SPEC.handle.dragStep).toBe(8)
    expect(MASTER_COMPOSER_SPEC.toolbar).toMatchObject({
      padX: 8,
      padTop: 4,
      padBottom: 8,
      gap: 4,
      control: 32,
      icon: 16,
    })
    expect(MASTER_COMPOSER_SPEC.tierPicker.trigger).toMatchObject({
      height: 32,
      padX: 10,
      gap: 4,
      radius: 6,
      borderWidth: 1,
      fontSize: 11,
      icon: 14,
      chevron: 14,
    })
    expect(MASTER_COMPOSER_SPEC.tierPicker.panel).toMatchObject({
      width: 260,
      radius: 12,
      borderWidth: 1,
      pad: 6,
      gap: 4,
      offset: 6,
      edge: 8,
    })
  })
})

describe('master tier picker single implementation', () => {
  it('共享组件直接消费共享 spec 与共享选项/说明', () => {
    const src = stripComments(read(SHARED_PICKER))
    expect(src).toContain("from '@ihui/shared/ui/master-composer-spec'")
    expect(src).toContain('MASTER_COMPOSER_SPEC')
    expect(src).toContain('MODEL_TIER_OPTIONS')
    expect(src).toContain('MODEL_TIER_PANEL_HINT')
    expect(src).toContain('measureInWindow')
    expect(src).toContain('SPEC.trigger.height')
    expect(src).toContain('SPEC.panel.width')
  })

  it('档位选择器不得用 Pressable 函数式 style（NativeWind interop 会吞掉整份内联样式）', () => {
    const src = stripComments(read(SHARED_PICKER))
    expect(src).toContain("from '@ihui/ui-native'")
    expect(src).toContain('<Tappable')
    expect(src).not.toMatch(/style=\{\s*\(/)
  })

  it('Web 走原生选择器，RN 保留共享薄壳，两端都不得直引 react-native 渲染', () => {
    const web = stripComments(read(WEB_PICKER))
    const rn = stripComments(read(RN_PICKER))
    expect(web).not.toContain('@ihui/rn-app')
    expect(web).not.toContain('react-native')
    expect(web).toContain("from './master-persona-options'")
    expect(web).toContain('MODEL_TIER_OPTIONS')
    expect(web).toContain('MODEL_TIER_PANEL_HINT')
    expect(web).toContain('role="listbox"')
    expect(rn).toContain("from '@ihui/rn-app/components/MasterTierPicker'")
    expect(rn).not.toMatch(/\bGauge\b/)
    expect(rn).not.toContain('MODEL_TIER_OPTIONS.map')
    expect(rn).not.toMatch(/\bAppModal\b|\bPortalPanel\b/)
  })
})

describe('RN composer follows the shared Web-baseline spec', () => {
  const src = stripComments(read(RN_INPUT))
  const field = stripComments(read(RN_FIELD))
  const sharedComposer = stripComments(read(SHARED_COMPOSER))

  it('文本区不再在 web 外层留白之外再叠一层内边距', () => {
    expect(src).toContain("from '@ihui/shared/ui/master-composer-spec'")
    expect(src).toContain('paddingHorizontal: MASTER_COMPOSER_SPEC.input.wrapperPadX')
    expect(src).toContain('paddingTop: MASTER_COMPOSER_SPEC.input.wrapperPadTop')
    expect(src).toContain('MASTER_COMPOSER_SPEC.input.placeholderOpacity')
    expect(src).toContain('composer')
    expect(field).toContain("from '@ihui/shared/ui/master-composer-spec'")
    expect(field).toContain('paddingLeft: MASTER_COMPOSER_SPEC.input.padLeft')
    expect(field).toContain('paddingRight: MASTER_COMPOSER_SPEC.input.padRight')
    expect(field).toContain('paddingTop: MASTER_COMPOSER_SPEC.input.padTop')
    expect(field).toContain('paddingBottom: MASTER_COMPOSER_SPEC.input.padBottom')
    expect(field).toContain('lineHeight: MASTER_COMPOSER_SPEC.input.lineHeight')
  })

  it('手柄、工具条、外壳都从共享 spec 取数', () => {
    expect(src).toContain('MASTER_COMPOSER_SPEC.shell.radius')
    expect(src).toContain('MASTER_COMPOSER_SPEC.shell.borderWidth')
    expect(src).toContain('MASTER_COMPOSER_SPEC.handle.width')
    expect(src).toContain('MASTER_COMPOSER_SPEC.handle.height')
    expect(src).toContain('MASTER_COMPOSER_SPEC.handle.borderWidth')
    expect(src).toContain('MASTER_COMPOSER_SPEC.toolbar.gap')
    expect(src).toContain('MASTER_COMPOSER_SPEC.toolbar.control')
    expect(src).not.toMatch(
      /expandHandle:\s*\{[^}]*backgroundColor:\s*tokens\.line\.containerStrong/,
    )
  })

  it('行为级对齐 Web：拖拽调高、清空/计数、流式排队跟进与停止', () => {
    expect(src).toContain('PanResponder')
    expect(src).toContain('MASTER_COMPOSER_SPEC.handle.dragStep')
    expect(src).toContain('MASTER_COMPOSER_SPEC.input.maxHeight')
    expect(src).toContain('clearInTextRow')
    expect(sharedComposer).toContain('SPEC.input.clearButton')
    expect(src).toContain('MASTER_COMPOSER_SPEC.input.counterRight')
    expect(src).toContain('streamingControllable')
    expect(src).toContain('streamingControllable ? stopButtonNode : sendButtonNode')
    expect(src).toContain("submitBehavior={streamingControllable ? 'submit' : 'newline'}")
    expect(src).toContain('onSubmitEditing={streamingControllable ? handleSubmit : undefined}')
    expect(src).toContain('onStop')
    expect(src).not.toContain('hasDraft && onQueueFollowUp')
    expect(src).not.toContain('styles.sendCluster')
    expect(src).not.toContain('stopSecondaryInShell')
    expect(src).not.toContain('interruptInShell')
    expect(src).not.toContain('steerInShell')
    expect(src).not.toContain('onInterruptAndSend')
    expect(src).not.toContain('onSteer')
    expect(src).not.toContain('isExpanded')
    expect(src).not.toContain('AppModal')
  })

  it('RN 宿主接线停止/排队跟进，+ 不再弹错位的新对话确认框', () => {
    const screen = stripComments(read('apps/mobile-rn/src/screens/MasterScreen.tsx'))
    expect(screen).toContain('onStop={() => chat.stop()}')
    expect(screen).toContain('onQueueFollowUp=')
    expect(screen).toContain('pendingFollowUpRef')
    expect(screen).not.toContain("appAlert('新对话'")
    const slot = stripComments(read('apps/mobile-rn/src/components/chat/MasterInputSlot.tsx'))
    expect(slot).toContain('onStop={state.onStop}')
    expect(slot).toContain('onQueueFollowUp={state.queueFollowUp}')
    expect(slot).toContain('<AddPanel')
  })

  it('共享会话语义支持停止与打断：旧请求回包按轮次号丢弃', () => {
    const hook = stripComments(read('packages/app/src/features/master/use-master-chat.ts'))
    const stream = stripComments(read('packages/app/src/features/master/master-chat-stream.ts'))
    expect(hook).toContain('const stop = useCallback')
    expect(hook).toContain('runSeqRef')
    expect(hook).toContain('AbortController')
    expect(hook).toContain('signal: controller?.signal')
    expect(stream).toContain('signal?: AbortSignal')
    expect(stream).toContain("err.name === 'AbortError'")
  })
})

describe('master composer single implementation (Web + RN)', () => {
  const SHARED_COMPOSER = 'packages/app/src/components/MasterComposer.tsx'
  const WEB_COMPOSER = 'apps/web/src/components/master/web-master-composer.tsx'
  const RN_SLOT = 'apps/mobile-rn/src/components/chat/MasterInputSlot.tsx'
  const RN_VOICE = 'apps/mobile-rn/src/components/VoiceWaveform.tsx'
  const SHARED_VOICE = 'packages/app/src/components/VoiceWaveform.tsx'
  const pkg = read('packages/app/package.json')

  it('共享输入卡消费共享 spec、共享 Enter 判据与共享波形，不引 DOM', () => {
    const src = stripComments(read(SHARED_COMPOSER))
    expect(src).toContain("from '@ihui/shared/ui/master-composer-spec'")
    expect(src).toContain("from '@ihui/shared/chat/enter-submit'")
    expect(src).toContain("from './VoiceWaveform'")
    expect(src).toContain("from 'react-native'")
    expect(src).not.toMatch(/from ['"]react-dom['"]/)
    expect(src).toContain('PanResponder')
    expect(src).toContain('SPEC.input.maxHeight')
    expect(src).toContain('SPEC.handle.dragStep')
    expect(src).toContain('onQueueFollowUp')
    expect(src).toContain('onStop')
    expect(src).toContain('toolbarRowVoiceHidden')
    expect(src).toContain('shellVoice')
    expect(src).toContain('Keyboard')
    expect(src).toContain('shouldSubmitOnEnter')
    // 外圈描边只由 shell 承担，通过 InputShellProvider 让内层 TextField 结构上无法画出双圈
    expect(src).toContain('InputShellProvider')
    expect(src).toContain('<InputShellProvider>')
  })

  it('RN 宿主是共享薄壳，Web 宿主走 Web 原生输入卡且不引 RN 包', () => {
    const web = stripComments(read(WEB_COMPOSER))
    const core = stripComments(read(WEB_INPUT_CORE))
    const enterPolicy = stripComments(read('apps/web/src/components/chat/enter-submit-policy.ts'))
    const rn = stripComments(read(RN_SLOT))
    expect(web).not.toContain('@ihui/rn-app')
    expect(web).not.toContain('react-native')
    expect(web).toContain('<WebInputCore')
    expect(web).toContain('sendTestId="master-composer-send"')
    expect(web).toContain('stopTestId="master-composer-stop"')
    expect(web).not.toContain('master-composer-interrupt')
    expect(web).toContain('onQueueFollowUp')
    expect(core).toContain('<Textarea')
    expect(core).toContain('shouldSubmitOnEnter')
    expect(enterPolicy).toContain("from '@ihui/shared/chat/enter-submit'")
    expect(rn).toContain("from '@ihui/rn-app/components/MasterComposer'")
    expect(rn).toContain('<MasterComposer')
    expect(rn).not.toContain("from '../InputArea'")
    expect(rn).not.toContain('<InputArea')
    expect(read('apps/web/src/components/chat/chat-stream-panel.tsx')).toContain('composerSlot')
    expect(read('apps/web/src/components/master/MasterChatPanel.tsx')).toContain(
      '<WebMasterComposer',
    )
  })

  it('共享包导出 MasterComposer 与 VoiceWaveform，RN 波形只做转发壳', () => {
    expect(pkg).toContain('"./components/MasterComposer"')
    expect(pkg).toContain('"./components/VoiceWaveform"')
    const shim = stripComments(read(RN_VOICE))
    expect(shim).toContain("from '@ihui/rn-app/components/VoiceWaveform'")
    const voice = stripComments(read(SHARED_VOICE))
    expect(voice).toContain('const BAR_COUNT = 7')
    expect(voice).toContain('Animated.loop')
    expect(voice).toContain('Animated.multiply')
    expect(voice).toContain("Platform.OS !== 'web'")
  })
})

describe('Web baseline stays pinned to the same spec', () => {
  it('web 输入核心的手柄/文本区类名与 spec 同值', () => {
    const core = norm(stripComments(read(WEB_INPUT_CORE)))
    expect(core).toContain('px-1 pt-2')
    expect(core).toContain('h-1.5 w-14')
    expect(core).toContain('rounded-md border border-line-container bg-card')
    expect(core).toContain("height: customHeight ?? '3lh'")
    expect(core).toContain('text-body leading-snug')
    expect(core).toContain("'py-0'")
    expect(core).toContain("'pr-3'")
    expect(core).toContain('absolute right-3 top-1 inline-flex')
    expect(core).toContain('bottom-0 left-3 right-3 flex justify-end')
  })

  it('web 输入壳与工具条类名与 spec 同值', () => {
    const input = norm(stripComments(read(WEB_MESSAGE_INPUT)))
    expect(input).toContain('rounded-xl border border-line-container bg-card')
    expect(input).toContain('px-2 pb-2 pt-1')
    expect(input).toContain('gap-1')
  })
})

describe('master chat protocol single implementation (Web + RN)', () => {
  it('两端请求体、历史/工具映射、SSE 切帧解码与轮次推进都走 @ihui/shared/master/chat', () => {
    const webModel = stripComments(
      read('apps/web/src/components/master/master-chat-panel-model.ts'),
    )
    expect(webModel).toContain("from '@ihui/shared/master/chat'")
    expect(webModel).toContain('buildMasterChatBody')
    expect(webModel).toContain('toMasterToolCalls')
    const webReader = stripComments(
      read('apps/web/src/components/master/master-chat-stream-reader.ts'),
    )
    expect(webReader).toContain("from '@ihui/shared/master/chat'")
    expect(webReader).toContain('parseMasterSseEvent')
    const webSend = stripComments(read('apps/web/src/components/master/use-master-chat-send.ts'))
    expect(webSend).toContain("from '@ihui/shared/master/chat'")
    expect(webSend).toContain('reduceMasterTurn')
    expect(webSend).toContain('masterTurnText')
    const rnHook = stripComments(read('packages/app/src/features/master/use-master-chat.ts'))
    expect(rnHook).toContain("from '@ihui/shared/master/chat'")
    expect(rnHook).toContain('buildMasterChatBody')
    expect(rnHook).toContain('masterName')
    expect(rnHook).toContain('pageContext')
    const rnStream = stripComments(read('packages/app/src/features/master/master-chat-stream.ts'))
    expect(rnStream).toContain("from '@ihui/shared/master/chat'")
    expect(rnStream).toContain('parseMasterSseEvent')
    expect(rnStream).toContain('reduceMasterTurn')
    const rnFeed = stripComments(read('packages/app/src/features/master/master-chat-feed.ts'))
    expect(rnFeed).toContain('projectMasterHistory')
    const rnSse = stripComments(read('packages/app/src/features/master/sse-parse.ts'))
    expect(rnSse).toContain('createSseFrameParser')
    const rnHost = stripComments(read('apps/mobile-rn/src/screens/MasterScreen.tsx'))
    expect(rnHost).toContain('masterName,')
    expect(rnHost).toContain('pageContext: chatPageContext')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
