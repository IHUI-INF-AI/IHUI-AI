// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 2026-12-24 李总真机指出:RN 对话输入框底栏按钮与 Web 不一致(左侧多出语音笔记波形、
 * 右侧语音钮画成 Mic 轮廓且尺寸偏大),要求彻底根治、杜绝再发生。
 *
 * 本套件用源码锁死跨端底栏唯一锚点(与 Web `.ai-input-toolbar` 同序):
 *   左: +                 (状态芯片/引用当前页面是 Web 桌面能力,不在本锁范围)
 *   右: 实时语音(AudioLines 32×32) → 模型选择(上限 160,对齐 Web max-w-40) → 发送(方形 32×32)
 * 以及两个曾经导致漂移的病根:
 *   ① 语音笔记曾以 voiceNoteNode 插槽常驻工具条 → 必须只从「+」面板进入(Web 同架构);
 *   ② 调用方不传 micLabel/micIconOnly 时 InputArea 回退成 40px Mic 图标 → 回退也必须是
 *      32px AudioLines,且所有 showVoiceMic 宿主显式走 micIconOnly。
 * 判据取自两端真实生产源码与测试同一把尺,注释里提一句不算。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..', '..')

function read(rel: string): string {
  try {
    return readFileSync(join(ROOT, rel), 'utf8')
  } catch {
    throw new Error(`源码读取失败:${rel} —— 取不到输入即未判定`)
  }
}

function stripComments(src: string): string {
  return src
    .split(/\r?\n/)
    .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
    .join('\n')
}

const WEB_INPUT = 'apps/web/src/components/chat/message-input.tsx'
const WEB_REALTIME = 'apps/web/src/components/chat/realtime-voice-button.tsx'
const WEB_MODEL_SELECTOR = 'apps/web/src/components/chat/model-selector.tsx'
const RN_INPUT_AREA = 'apps/mobile-rn/src/components/InputArea.tsx'
const RN_CHAT_INPUT_BAR = 'apps/mobile-rn/src/components/chat/ChatInputBar.tsx'
const RN_HOME = 'apps/mobile-rn/src/screens/HomeScreen.tsx'
const RN_AGENT_CHAT = 'apps/mobile-rn/src/screens/AgentChatScreen.tsx'
const RN_VOICE_NOTE = 'apps/mobile-rn/src/components/chat/VoiceNote.tsx'

describe('对话输入框底栏按钮跨端一致性锁(Web 基准)', () => {
  it('Web 基准:右侧实时语音(AudioLines)+ 模型选择(max-w-40)+ 发送;语音笔记只在 + 菜单', () => {
    const web = stripComments(read(WEB_INPUT))
    const realtime = stripComments(read(WEB_REALTIME))
    expect(web).toContain('<MemoRealtimeVoiceButton')
    expect(web).toContain('<MemoModelSelector')
    expect(realtime).toContain('data-testid="realtime-voice-entry"')
    expect(realtime).toContain('<AudioLines')
    expect(realtime).toContain('h-4 w-4')
    // 语音笔记在「更多工具」抽屉里(带 variant="row"),不在底栏
    expect(web).toContain('<VoiceNote conversationId={conversationId} variant="row" />')
    expect(web.match(/<VoiceNote\b/g)?.length, 'Web 只允许 + 菜单内一处 VoiceNote').toBe(1)
    // Web 模型触发钮上限 max-w-40 = 160px(与 RN InputArea.catChip 同值)
    expect(stripComments(read(WEB_MODEL_SELECTOR))).toContain('max-w-40')
  })

  it('RN InputArea 底栏不再接受 voiceNoteNode 插槽,且不存在 40px Mic 回退', () => {
    const rn = stripComments(read(RN_INPUT_AREA))
    expect(rn).not.toContain('voiceNoteNode')
    expect(rn).not.toContain('icon-lg')
    // 回退语音钮未传 micLabel 也必须是 32×32 的 AudioLines(不再画 Mic 轮廓)
    expect(rn).toMatch(/variant=\{micActive \? 'tertiary' : 'icon-muted'\}[\s\S]{0,120}size="icon-sm"/)
    // 模型名上限与 Web max-w-40 同值
    expect(rn).toContain('maxWidth: 160')
  })

  it('RN 三个 showVoiceMic 宿主均显式传 micLabel + micIconOnly(走 AudioLines 32×32 分支)', () => {
    for (const rel of [RN_CHAT_INPUT_BAR, RN_HOME, RN_AGENT_CHAT]) {
      const code = stripComments(read(rel))
      expect(code, `${rel} 未传 micLabel`).toContain('micLabel=')
      expect(code, `${rel} 未传 micIconOnly`).toContain('micIconOnly')
      expect(code, `${rel} 不得再通过 voiceNoteNode 把语音笔记塞回底栏`).not.toContain(
        'voiceNoteNode',
      )
    }
    // 对话页主入口无障碍名对齐 Web 的「实时对话」语义(移动端现有键:实时语音对话)
    expect(stripComments(read(RN_CHAT_INPUT_BAR))).toContain("t('uiText.realtimeVoiceChat')")
  })

  it('VoiceNote 支持无触发钮受控面板,确保收进 + 面板后不会在底栏长出第二枚语音图标', () => {
    const vn = stripComments(read(RN_VOICE_NOTE))
    expect(vn).toContain('hideTrigger')
    expect(vn).toContain('visible?: boolean')
    expect(vn).toContain('onClose?: () => void')
    expect(vn).toContain('hideTrigger ? null :')
  })

  it('RN 底栏与 Web 同为「模型 → 发送」右簇,发送钮 32×32 同源规格', () => {
    const rn = stripComments(read(RN_INPUT_AREA))
    const modelIdx = rn.indexOf('resolvedModelButtonNode')
    const sendIdx = rn.indexOf('sendInShellNode}')
    expect(modelIdx, '未找到模型位').toBeGreaterThan(-1)
    expect(sendIdx, '未找到发送/停止位').toBeGreaterThan(modelIdx)
    expect(rn).toContain('MASTER_COMPOSER_SPEC.toolbar.control')
  })

  it('流式主操作位对齐豆包/Trae/Qoder:只保留一枚停止钮,跟进走键盘发送,不再并排 Send+Stop', () => {
    const rnInput = stripComments(read(RN_INPUT_AREA))
    const webInput = stripComments(read(WEB_INPUT))
    const spec = stripComments(read('packages/shared/src/ui/master-composer-spec.ts'))
    expect(spec).toContain("MASTER_COMPOSER_STREAM_SLOTS = ['stop']")
    // Web:流式分支只有 stop-button;空闲分支才有 send-button;不再出现旧三色按钮锚点
    const webStop = webInput.indexOf('data-testid="stop-button"')
    const webSend = webInput.indexOf('data-testid="send-button"')
    expect(webStop).toBeGreaterThan(-1)
    expect(webSend).toBeGreaterThan(webStop)
    expect(webInput).not.toContain('MASTER_COMPOSER_STREAM_SLOTS[1]')
    const webStreamStart = webInput.lastIndexOf('{isStreaming ? (', webStop)
    const webStreamBlock = webInput.slice(webStreamStart, webInput.indexOf(') : (', webStop))
    expect(webStreamStart).toBeGreaterThan(-1)
    expect(webStreamBlock).toContain('data-testid="stop-button"')
    expect(webStreamBlock).not.toContain('data-testid="send-button"')
    expect(webStreamBlock).not.toContain('value.trim()')
    expect(webInput).not.toContain('data-testid="steer-button"')
    expect(webInput).not.toContain('data-testid="interrupt-and-send-button"')
    expect(webInput).toContain('onClick={onStop}')
    expect(webInput.slice(webStop, webStop + 400)).toContain('<LaserHaloRing active />')
    expect(webInput).toContain('<QueueInteractionBar')
    expect(webInput).toContain('onGuide={handleSideQueueGuide}')
    expect(webInput).not.toContain('mode={followUpQueueMode}')
    expect(webInput).not.toContain('onModeChange={(mode: FollowUpMode)')
    // RN:同一单槽契约,流式只渲染 stopButtonNode;草稿发送改走键盘 submitBehavior
    expect(rnInput).not.toContain('testID="steer-button"')
    expect(rnInput).not.toContain('testID="interrupt-and-send-button"')
    expect(rnInput).not.toContain('onSteer')
    expect(rnInput).not.toContain('onInterruptAndSend')
    expect(rnInput).toContain('testID="send-button"')
    expect(rnInput).toContain('testID="stop-button"')
    expect(rnInput).toContain('const sendInShellNode = streamingControllable ? stopButtonNode : sendButtonNode')
    expect(rnInput).not.toContain('styles.sendCluster')
    expect(rnInput).not.toContain('hasDraft ? sendButtonNode')
    expect(rnInput).toContain("returnKeyType={streamingControllable ? 'send' : 'default'}")
    expect(rnInput).toContain("submitBehavior={streamingControllable ? 'submit' : 'newline'}")
    expect(rnInput).toContain('onSubmitEditing={streamingControllable ? handleSubmit : undefined}')
    const chatBar = stripComments(read(RN_CHAT_INPUT_BAR))
    expect(chatBar).not.toContain('onInterruptAndSend')
    expect(chatBar).not.toContain('onSteer')
    expect(chatBar).toContain('onStop={props.onStop}')
    const chatScreen = stripComments(read('apps/mobile-rn/src/screens/ChatScreen.tsx'))
    const chatBarCallStart = chatScreen.indexOf('<ChatInputBar')
    const chatBarCall = chatScreen.slice(
      chatBarCallStart,
      chatScreen.indexOf('/>', chatBarCallStart) + 2,
    )
    expect(chatBarCall).not.toContain('onInterruptAndSend')
    expect(chatBarCall).not.toContain('onSteer')
    expect(chatBarCall).toContain('onStop={stop}')
    expect(chatScreen).toContain('<QueueInteractionBar')
    expect(chatScreen).toContain('onGuide={handleQueueGuide}')
    expect(chatScreen).not.toContain('onModeChange=')
    expect(chatScreen).not.toContain('onInterruptAndRun=')
    expect(chatScreen).not.toContain("followUpMode === 'steer'")
    expect(chatScreen).toContain('planQueuedSteer(')
    expect(chatScreen).toContain('steerChatStream(')
    expect(chatScreen).toMatch(/messageId:\s*streamingAssistantId/)
    expect(chatScreen).toMatch(/messageId:\s*aiMsg\.id/)
  })

  it('流式主操作位配色收口:流式停止只用品牌 CTA,禁止中性次级与旧三色回潮', () => {
    const rnInput = stripComments(read(RN_INPUT_AREA))
    const webInput = stripComments(read(WEB_INPUT))
    const styleOf = (name: string) =>
      rnInput.match(new RegExp(`\\b${name}:\\s*\\{([\\s\\S]*?)\\}`))?.[1] ?? ''
    // Web 基准:流式唯一停止钮走主 CTA,不再有草稿变化的中性描边次级形态
    expect(webInput).toContain("'relative bg-cta text-cta-foreground hover:bg-cta/90'")
    expect(webInput).not.toContain(
      "'border border-line-container bg-card text-foreground hover:bg-secondary'",
    )
    expect(webInput).not.toMatch(/bg-amber-500|bg-violet-500|bg-sky-500/)
    // RN:同一品牌 CTA,不再借用状态色/中性次级/会被皮肤覆盖的品牌色
    expect(styleOf('stopInShell')).toContain('tokens.brand.cta')
    expect(rnInput).not.toContain('stopSecondaryInShell')
    expect(rnInput).not.toMatch(
      /rnHue\.sky\.dot|tokens\.aiInputGlow\.DEFAULT|tokens\.warning\.amber|tokens\.brandAccent|steerInShell|interruptInShell|streamActionDisabledInShell/,
    )
    // 无障碍文案走共享 i18n,不得写死中文
    expect(webInput).toContain("aria-label={stopLabel ?? t('stop')}")
    expect(rnInput).toContain("accessibilityLabel={stopLabel ?? t('iaa.stop')}")
    expect(rnInput).not.toContain('accessibilityLabel="打断并发送"')
  })
})

const RN_FLOW_CANVAS = 'packages/app/src/features/chat/ChatFlowCanvas.tsx'
const WEB_FLOW_CANVAS = 'apps/web/src/components/chat/chat-flow-canvas.tsx'

describe('对话画布工具栏跨端一致性锁(Web 基准)', () => {
  it('Web 基准:缩放簇在顶栏右簇(缩小→百分比→放大→适配),底部只悬浮回到最新', () => {
    const web = stripComments(read(WEB_FLOW_CANVAS))
    const zoomOut = web.indexOf("t('flow.zoomOut')")
    const reset = web.indexOf('onClick={resetZoom}', zoomOut)
    const zoomIn = web.indexOf("t('flow.zoomIn')", reset)
    const fit = web.indexOf('onClick={fitView}', zoomIn)
    expect(zoomOut).toBeGreaterThan(-1)
    expect(reset).toBeGreaterThan(zoomOut)
    expect(zoomIn).toBeGreaterThan(reset)
    expect(fit).toBeGreaterThan(zoomIn)
    // 底部悬浮层只有回到最新按钮
    const back = web.indexOf("t('flow.backToLatest')")
    expect(back).toBeGreaterThan(-1)
    expect(web.slice(back)).not.toContain("t('flow.zoomIn')")
  })

  it('RN 顶栏右簇按 Web 同序排列四个缩放控件,底部不再出现缩放按钮', () => {
    const rn = stripComments(read(RN_FLOW_CANVAS))
    const zoomOut = rn.indexOf('testID="flow-zoom-out"')
    const reset = rn.indexOf('testID="flow-reset-zoom"')
    const zoomIn = rn.indexOf('testID="flow-zoom-in"')
    const fit = rn.indexOf('testID="flow-fit-button"')
    expect(zoomOut).toBeGreaterThan(-1)
    expect(reset).toBeGreaterThan(zoomOut)
    expect(zoomIn).toBeGreaterThan(reset)
    expect(fit).toBeGreaterThan(zoomIn)
    // 每个缩放控件只出现一次:底部不允许再复制一份 + / -
    expect(rn.match(/testID="flow-zoom-in"/g)?.length).toBe(1)
    expect(rn.match(/testID="flow-zoom-out"/g)?.length).toBe(1)
    expect(rn).not.toContain('bottomBar')
    expect(rn).not.toContain('zoomControls')
  })

  it('RN「回到最新输出」是底部居中悬浮层,不再带通栏底栏描边', () => {
    const rn = stripComments(read(RN_FLOW_CANVAS))
    const followBar = rn.slice(rn.indexOf('followBar: {'))
    expect(followBar).toMatch(/position: 'absolute'[\s\S]{0,160}alignItems: 'center'/)
    expect(rn).toContain('stylesStatic.followBar')
    expect(rn).not.toContain('borderTopColor: tk.line.divider }]}>')
  })
})
describe('队列优先 + 单条引导 跨端一致性锁(豆包工作 / Trae / Qoder 口径)', () => {
  const WEB_SETTINGS = 'apps/web/app/(main)/chat/settings/page.tsx'
  const RN_SETTINGS = 'apps/mobile-rn/src/screens/ChatSettingsScreen.tsx'
  const RN_CHAT = 'apps/mobile-rn/src/screens/ChatScreen.tsx'
  const WEB_BAR = 'apps/web/src/components/chat/queue-interaction-bar.tsx'
  const WEB_INPUT = 'apps/web/src/components/chat/input-area.tsx'
  const WEB_CHIPS = 'apps/web/src/components/chat/context-chips-row.tsx'
  const WEB_SEND = 'apps/web/src/hooks/use-message-send.ts'
  const WEB_CTRL = 'apps/web/src/components/chat/use-message-input-controller.tsx'
  const SHARED_STEER = 'packages/shared/src/chat/steer-admission.ts'
  const MINIAPP_HOST = 'apps/miniapp-taro/src/pkg-ai/ai/side-queue-host.ts'
  const MINIAPP_CHAT = 'apps/miniapp-taro/src/pkg-ai/ai/chat.tsx'
  const MINIAPP_BAR = 'apps/miniapp-taro/src/pkg-ai/ai/queue-interaction-bar.tsx'
  const MINIAPP_SHELL = 'apps/miniapp-taro/src/pkg-ai/ai/chat-shell-extras.tsx'

  it('共享层单一真相源:planQueuedSteer 同时被三端消费,设置页不得回潮全局插话模式', () => {
    const shared = stripComments(read(SHARED_STEER))
    expect(shared).toContain('export function planQueuedSteer')
    expect(shared).toContain('export function steerCapabilityOf')
    const web = stripComments(read(WEB_SETTINGS))
    const rn = stripComments(read(RN_SETTINGS))
    expect(web).not.toContain('FOLLOW_UP_MODE_')
    expect(web).not.toContain('followUpQueueMode')
    expect(web).not.toContain('chat-settings-follow-up-')
    expect(rn).not.toContain('FOLLOW_UP_MODE_')
    expect(rn).not.toContain('AsyncStorage')
    expect(rn).not.toContain('chat-settings-follow-up-')
    const host = stripComments(read(MINIAPP_HOST))
    expect(host).not.toContain('FOLLOW_UP_MODE')
    expect(host).not.toContain('reloadMode')
    expect(host).not.toContain('setMode')
  })

  it('三端队列条都有标题与每条独立引导,不再有底部打断/模式控件', () => {
    const webBar = stripComments(read(WEB_BAR))
    const rnBar = stripComments(read('apps/mobile-rn/src/components/ai/QueueInteractionBar.tsx'))
    const miniBar = stripComments(read(MINIAPP_BAR))
    for (const src of [webBar, rnBar, miniBar]) {
      expect(src).toContain('queueTitle')
      expect(src).toContain('guide')
      expect(src).toContain('onGuide')
      expect(src).not.toContain('interruptAndRun')
      expect(src).not.toContain('onModeChange?.(')
      expect(src).not.toContain('onInterruptAndRun?.(')
    }
    expect(rnBar).not.toContain('effectiveMode')
    expect(miniBar).not.toContain('effectiveMode')
  })

  it('Web 运行中发送恒先入队,引导只走共享 planQueuedSteer', () => {
    const send = stripComments(read(WEB_SEND))
    const ctrl = stripComments(read(WEB_CTRL))
    expect(send).not.toContain("followUpQueueMode === 'steer'")
    expect(send).toContain('guidePendingMessage')
    expect(send).toContain('planQueuedSteer(')
    expect(send).toContain('steerChatStream(')
    expect(ctrl).not.toContain('followUpQueueMode')
    expect(ctrl).toContain('handleQueueGuidePending')
    expect(ctrl).toContain('handleSideQueueGuide')
    expect(ctrl).toContain('planQueuedSteer(')
    const chips = stripComments(read(WEB_CHIPS))
    expect(chips).toContain('onQueueGuide')
    expect(chips).toContain('queueTitle')
    void WEB_INPUT
  })

  it('RN 运行中发送恒先入队,单条引导走共享 planQueuedSteer', () => {
    const chat = stripComments(read(RN_CHAT))
    const enqueue = chat.slice(
      chat.indexOf('const enqueueRunningFollowUp'),
      chat.indexOf('const guideQueuedItem'),
    )
    expect(enqueue).toMatch(/const id = [\s\S]{0,160}setSideQueue\(/)
    expect(chat).toContain('const guideQueuedItem')
    expect(chat).toContain('planQueuedSteer(sideQueue, itemId')
    expect(chat).toContain('steerCapabilityOf(runtimeInterjection)')
    expect(chat).toMatch(/event\.capabilities\?\.interjection/)
    expect(chat).not.toContain('FOLLOW_UP_MODE')
    expect(chat).not.toContain('followUpMode')
    expect(chat).toContain('enqueueRunningFollowUp(text)')
  })

  it('小程序运行中发送恒先入队,单条引导走共享 planQueuedSteer', () => {
    const chat = stripComments(read(MINIAPP_CHAT))
    expect(chat).not.toContain('reloadMode')
    expect(chat).not.toContain("mode === 'steer'")
    expect(chat).not.toContain('effectiveMode')
    expect(chat).toContain('handleSideQueueGuide')
    expect(chat).toContain('planQueuedSteer(host.items, itemId')
    expect(chat).toContain('steerChatStream(')
    expect(chat).toContain('messageId: assistantMsg.id')
    const shell = stripComments(read(MINIAPP_SHELL))
    expect(shell).toContain('onGuide={(itemId) => void handleSideQueueGuide(itemId)}')
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠