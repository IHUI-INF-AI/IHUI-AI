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
const WEB_COMPOSER_FRAME = 'apps/web/src/components/chat/composer-frame.tsx'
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
    expect(rn).toMatch(/variant=\{micActive \? 'tertiary' : 'icon-muted'\}[\s\S]{0,120}size=\{micIconOnly \? 'icon' : 'sm'\}/)
    // 模型名上限与 Web max-w-40 同值（允许同文件具名常量,禁止改档）
    const chipMax =
      rn.includes('maxWidth: 160') ||
      (rn.includes('const CAT_CHIP_MAX_WIDTH_PX = 160') &&
        rn.includes('maxWidth: CAT_CHIP_MAX_WIDTH_PX'))
    expect(chipMax, '模型名截断上限须为 160（与 Web max-w-40 同值）').toBe(true)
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
    const webFrame = stripComments(read(WEB_COMPOSER_FRAME))
    const spec = stripComments(read('packages/shared/src/ui/master-composer-spec.ts'))
    expect(spec).toContain("MASTER_COMPOSER_STREAM_SLOTS = ['stop']")
    // Web:主操作位唯一实现 ComposerSendStopActions;流式分支只有 stopTestId(默认 stop-button),
    // 空闲分支才有 sendTestId(默认 send-button);不再出现旧三色按钮锚点
    expect(webInput).toContain('<ComposerSendStopActions')
    expect(webInput).not.toContain('MASTER_COMPOSER_STREAM_SLOTS[1]')
    const webStreamStart = webFrame.indexOf('{isStreaming ? (')
    const webStreamBlock = webFrame.slice(webStreamStart, webFrame.indexOf(') : (', webStreamStart))
    expect(webStreamStart).toBeGreaterThan(-1)
    expect(webFrame).toContain("stopTestId = 'stop-button'")
    expect(webFrame).toContain("sendTestId = 'send-button'")
    expect(webStreamBlock).toContain('data-testid={stopTestId}')
    expect(webStreamBlock).not.toContain('data-testid={sendTestId}')
    expect(webStreamBlock).not.toContain('value.trim()')
    expect(webInput).not.toContain('data-testid="steer-button"')
    expect(webInput).not.toContain('data-testid="interrupt-and-send-button"')
    expect(webStreamBlock).toContain('onClick={onStop}')
    expect(webStreamBlock).toContain('<LaserHaloRing active />')
    expect(webInput).toContain('<QueueInteractionBar')
    expect(webInput).toContain('onGuide={handleSideQueueGuide}')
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
    const queueBarStart = chatScreen.indexOf('<QueueInteractionBar')
    const queueBarCall = chatScreen.slice(
      queueBarStart,
      chatScreen.indexOf('/>', queueBarStart) + 2,
    )
    expect(queueBarCall).toContain('onGuide={handleQueueGuide}')
    expect(queueBarCall).not.toContain('onModeChange=')
    expect(queueBarCall).not.toContain('onInterruptAndRun=')
    expect(chatScreen).toMatch(/if \(isStreaming\) \{[\s\S]{0,200}enqueueRunningFollowUp\(text\)/)
    expect(chatScreen).toContain('planQueuedSteer(')
    expect(chatScreen).toContain('guideQueuedItem')
    expect(chatScreen).toContain('steerChatStream(')
    expect(chatScreen).toMatch(/messageId:\s*streamingAssistantId/)
    expect(chatScreen).toMatch(/messageId:\s*aiMsg\.id/)
  })

  it('流式主操作位配色收口:流式停止只用品牌 CTA,禁止中性次级与旧三色回潮', () => {
    const rnInput = stripComments(read(RN_INPUT_AREA))
    const webInput = stripComments(read(WEB_INPUT))
    const webFrame = stripComments(read(WEB_COMPOSER_FRAME))
    const styleOf = (name: string) =>
      rnInput.match(new RegExp(`\\b${name}:\\s*\\{([\\s\\S]*?)\\}`))?.[1] ?? ''
    // Web 基准:流式唯一停止钮走主 CTA,不再有草稿变化的中性描边次级形态
    expect(webFrame).toContain('relative bg-cta text-cta-foreground hover:bg-cta/90')
    expect(webFrame).not.toContain(
      'border border-line-container bg-card text-foreground hover:bg-secondary',
    )
    expect(webFrame).not.toMatch(/bg-amber-500|bg-violet-500|bg-sky-500/)
    // RN:同一品牌 CTA 走共享 Button 默认变体,不再借用状态色/中性次级/会被皮肤覆盖的品牌色
    const rnStopAt = rnInput.indexOf('testID="stop-button"')
    const rnStopBlock = rnInput.slice(
      rnInput.lastIndexOf('<Button', rnStopAt),
      rnInput.indexOf('</Button>', rnStopAt) + '</Button>'.length,
    )
    expect(rnStopBlock).toContain('variant="default"')
    expect(rnStopBlock).toContain('style={styles.sendInShell}')
    expect(rnStopBlock).not.toContain('stopInShell')
    expect(styleOf('sendInShell')).toContain('MASTER_COMPOSER_SPEC.toolbar.control')
    expect(rnInput).not.toContain('stopSecondaryInShell')
    expect(rnInput).not.toMatch(
      /rnHue\.sky\.dot|tokens\.aiInputGlow\.DEFAULT|tokens\.warning\.amber|tokens\.brandAccent|steerInShell|interruptInShell|streamActionDisabledInShell/,
    )
    // 无障碍文案走共享 i18n,不得写死中文
    expect(webInput).toContain("stopLabel={stopLabel ?? t('stop')}")
    expect(webFrame).toContain('aria-label={stopLabel}')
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
describe('运行中发送消息(队列优先 + 单条队列引导)跨端一致性锁(Web 基准)', () => {
  const WEB_SETTINGS = 'apps/web/app/(main)/chat/settings/page.tsx'
  const WEB_SEND_HOOK = 'apps/web/src/hooks/use-message-send.ts'
  const RN_SETTINGS = 'apps/mobile-rn/src/screens/ChatSettingsScreen.tsx'
  const RN_CHAT = 'apps/mobile-rn/src/screens/ChatScreen.tsx'
  const SHARED_QUEUE = 'packages/shared/src/chat/queue-interactions.ts'
  const MINIAPP_HOST = 'apps/miniapp-taro/src/pkg-ai/ai/side-queue-host.ts'
  const MINIAPP_CHAT = 'apps/miniapp-taro/src/pkg-ai/ai/chat.tsx'

  it('共享层保留历史偏好解析(CLI/扩展读旧配置),定义只此一份', () => {
    const shared = stripComments(read(SHARED_QUEUE))
    expect(shared).toContain("FOLLOW_UP_MODE_STORAGE_KEY = 'ihui.chat.followUpMode'")
    expect(shared).toMatch(/FOLLOW_UP_MODE_UI_ORDER[^\n]*\[\s*'queue'\s*,\s*'steer'\s*\]/)
    expect(shared).toMatch(/export function parseFollowUpMode\(/)
  })

  it('三端统一:运行中发送一律入队,点队列项走共享 planQueuedSteer 单条引导', () => {
    const webInput = stripComments(read(WEB_INPUT))
    const webSend = stripComments(read(WEB_SEND_HOOK))
    const chat = stripComments(read(RN_CHAT))
    const miniappChat = stripComments(read(MINIAPP_CHAT))
    // Web:输入条队列条只上抛单条引导,发送钩子共享 planQueuedSteer 判定
    expect(webInput).toContain('onGuide={handleSideQueueGuide}')
    expect(webSend).toContain('planQueuedSteer(')
    // RN:队列条接 handleQueueGuide,流式发送只入队,引导走 guideQueuedItem + steerChatStream
    const queueStart = chat.indexOf('<QueueInteractionBar')
    const queueCall = chat.slice(queueStart, chat.indexOf('/>', queueStart) + 2)
    expect(queueCall).toContain('onGuide={handleQueueGuide}')
    expect(queueCall).not.toContain('onModeChange=')
    expect(queueCall).not.toContain('onInterruptAndRun=')
    expect(chat).toMatch(/if \(isStreaming\) \{[\s\S]{0,200}enqueueRunningFollowUp\(text\)/)
    expect(chat).toContain('planQueuedSteer(')
    expect(chat).toContain('guideQueuedItem')
    expect(chat).toContain('steerChatStream(')
    expect(chat).toMatch(/messageId:\s*streamingAssistantId/)
    expect(chat).toMatch(/messageId:\s*aiMsg\.id/)
    // 小程序:同一共享判定;运行中发送不再有全局模式分流
    expect(miniappChat).toContain('planQueuedSteer(')
    expect(miniappChat).not.toContain('reloadMode(')
    // 排队项 id 在入队前求值,禁止在 setState updater 内读可变 ref
    const enqueue = chat.slice(
      chat.indexOf('const enqueueRunningFollowUp'),
      chat.indexOf('const guideQueuedItem'),
    )
    expect(enqueue).toMatch(/const id = [\s\S]{0,120}setSideQueue\(/)
    // done 帧插话能力声明必须进入准入判定,禁止写死未声明
    expect(chat).toContain('steerCapabilityOf(runtimeInterjection)')
    expect(chat).toMatch(/event\.capabilities\?\.interjection/)
  })

  it('设置页/聊天页不再暴露全局跟进方式开关(防回潮)', () => {
    const web = stripComments(read(WEB_SETTINGS))
    const settings = stripComments(read(RN_SETTINGS))
    const chat = stripComments(read(RN_CHAT))
    const host = stripComments(read(MINIAPP_HOST))
    const miniappChat = stripComments(read(MINIAPP_CHAT))
    expect(web).not.toContain('FOLLOW_UP_MODE_UI_ORDER')
    expect(web).not.toContain('setFollowUpQueueMode')
    expect(web).not.toContain('chat-settings-follow-up-')
    expect(settings).not.toContain('FOLLOW_UP_MODE_STORAGE_KEY')
    expect(settings).not.toContain('chat-settings-follow-up-')
    expect(chat).not.toContain('FOLLOW_UP_MODE_STORAGE_KEY')
    expect(chat).not.toContain("followUpMode === 'steer'")
    expect(chat).not.toContain('dispatchRunningSteer')
    expect(host).not.toContain('FOLLOW_UP_MODE_STORAGE_KEY')
    expect(miniappChat).not.toContain('reloadMode(')
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
