#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * check-chat-toolbar-parity.mjs — 对话输入框 / 画布工具栏跨端同步守门
 *
 * 立因(2026-12-24 李总):「这些东西应该是自动对齐、同步开发调整的,为啥总出现这问题」。
 * 旧守门 R50 只锁 RN 输入框双圈,R51 只锁 RN 内部几个锚点;两端结构没有对账,
 * 改 Web 不同步 RN、或改 RN 不同步 Web 都能提交,于是底栏语音笔记/缩放按钮反复漂移。
 *
 * 本守门补上跨端这道闸:
 *   1) 结构对账:Web 与 RN 的输入框底栏右簇必须同为 voice → model → send,
 *      语音笔记必须只在「+」菜单、不得常驻底栏;
 *      画布顶栏右簇必须同为 zoom-out → zoom-reset → zoom-in → fit,
 *      底部只允许「回到最新输出」悬浮钮,不得出现缩放条。
 *   2) 同批开发:暂存了 Web 对话工具条锚点文件却没有任何 RN 锚点改动(或反过来),
 *      直接拒提交——逼着两端同批改、同批验。
 *
 * 判定面:
 *   --staged   索引面(提交链用,默认)
 *   --worktree 工作区(人工逃生舱)
 *   --head      HEAD 面(CI 全量)
 * 退出码: 0 通过 / 1 违约 / 2 未判定
 * 应急: HUSKY_SKIP_CHAT_TOOLBAR_PARITY=1 git commit ...(须在提交信息写「跨端:仅Web/仅RN(原因)」)
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const FILES = {
  spec: 'packages/shared/src/ui/master-composer-spec.ts',
  webInput: 'apps/web/src/components/chat/message-input.tsx',
  webFlow: 'apps/web/src/components/chat/chat-flow-canvas.tsx',
  rnInput: 'apps/mobile-rn/src/components/InputArea.tsx',
  rnChatBar: 'apps/mobile-rn/src/components/chat/ChatInputBar.tsx',
  rnHome: 'apps/mobile-rn/src/screens/HomeScreen.tsx',
  rnAgentChat: 'apps/mobile-rn/src/screens/AgentChatScreen.tsx',
  rnVoiceNote: 'apps/mobile-rn/src/components/chat/VoiceNote.tsx',
  rnChatScreen: 'apps/mobile-rn/src/screens/ChatScreen.tsx',
  rnFlow: 'packages/app/src/features/chat/ChatFlowCanvas.tsx',
  masterWeb: 'apps/web/src/components/master/web-master-composer.tsx',
  masterRn: 'packages/app/src/components/MasterComposer.tsx',
  masterWebPanel: 'apps/web/src/components/master/MasterChatPanel.tsx',
  masterRnScreen: 'apps/mobile-rn/src/screens/MasterScreen.tsx',
  masterMiniapp: 'apps/miniapp-taro/src/pages/master/index.tsx',
}

/** Web 对话工具条锚点:改这些文件必须同批出现 RN 对话工具条实现改动 */
const WEB_BATCH_ANCHORS = new Set([
  'apps/web/src/components/chat/message-input.tsx',
  'apps/web/src/components/chat/realtime-voice-button.tsx',
  'apps/web/src/components/chat/model-selector.tsx',
  'apps/web/src/components/chat/chat-flow-canvas.tsx',
  'apps/web/src/components/chat/voice-note.tsx',
])

/** RN 对话工具条锚点:改这些文件必须同批出现 Web 对话工具条实现改动 */
const RN_BATCH_ANCHORS = new Set([
  'apps/mobile-rn/src/components/InputArea.tsx',
  'apps/mobile-rn/src/components/chat/ChatInputBar.tsx',
  'apps/mobile-rn/src/components/chat/VoiceNote.tsx',
  'packages/app/src/features/chat/ChatFlowCanvas.tsx',
])

function normPath(file) {
  return String(file || '').replace(/\\/g, '/').replace(/^\.\//, '')
}

/** 去注释后再做结构对账,注释里写一句不算 */
function stripComments(src) {
  return String(src)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/\r?\n/)
    .filter((line) => !/^\s*(\/\/|\*)/.test(line))
    .join('\n')
}

/** 按出现顺序收集 (token, index),用于比较两端槽位顺序 */
function orderedTokens(pairs) {
  return pairs
    .filter(([, idx]) => idx >= 0)
    .sort((a, b) => a[1] - b[1])
    .map(([token]) => token)
}

/** Web 输入框底栏:右簇固定 voice → model → send */
function extractWebComposerTokens(raw) {
  const src = stripComments(raw)
  const actionsStart = src.indexOf('ai-input-toolbar-actions')
  const sendStart = src.indexOf('ai-input-toolbar-send', actionsStart)
  if (actionsStart < 0 || sendStart < 0) return null
  const actions = src.slice(actionsStart, sendStart)
  const voiceIdx = actions.indexOf('<MemoRealtimeVoiceButton')
  const modelIdx = Math.min(
    ...[actions.indexOf('<MemoModelSelector'), actions.indexOf('props.modelSlot')].filter(
      (i) => i >= 0,
    ),
  )
  const seq = orderedTokens([
    ['voice', voiceIdx],
    ['model', modelIdx],
  ])
  return [...seq, 'send']
}

/** RN 输入框底栏:toolbarRow 内固定 voice → model → send */
function extractRnComposerTokens(raw) {
  const src = stripComments(raw)
  const rowStart = src.indexOf('styles.toolbarRow')
  if (rowStart < 0) return null
  const row = src.slice(rowStart)
  const modelIdx = row.indexOf('resolvedModelButtonNode')
  const sendIdx = row.indexOf('sendInShellNode}')
  const voiceIdx = row.indexOf('micIconOnly')
  const seq = orderedTokens([
    ['voice', voiceIdx],
    ['model', modelIdx],
    ['send', sendIdx],
  ])
  return seq.length === 3 ? seq : null
}

/** Web 流式发送簇:草稿非空才出现的 Send → 恒常驻 Stop(唯一顺序见共享契约);禁止常驻 Steer/打断并发送 */
function extractWebStreamTokens(raw) {
  const src = stripComments(raw)
  if (
    src.includes('data-testid="steer-button"') ||
    src.includes('data-testid="interrupt-and-send-button"')
  ) {
    return null
  }
  const send = src.indexOf('data-testid="send-button"')
  const stop = src.indexOf('data-testid="stop-button"', send)
  const seq = orderedTokens([
    ['send', send],
    ['stop', stop],
  ])
  return seq.length === 2 ? seq : null
}

/** RN 流式发送簇:sendCluster 内按契约顺序 Send → Stop,且空草稿不渲染发送 */
function extractRnStreamTokens(raw) {
  const src = stripComments(raw)
  if (
    src.includes('testID="steer-button"') ||
    src.includes('testID="interrupt-and-send-button"') ||
    /\bonSteer\b/.test(src) ||
    /\bonInterruptAndSend\b/.test(src)
  ) {
    return null
  }
  const clusterStart = src.indexOf('<View style={styles.sendCluster}>')
  if (clusterStart < 0) return null
  const clusterEnd = src.indexOf('</View>', clusterStart)
  if (clusterEnd < 0) return null
  const cluster = src.slice(clusterStart, clusterEnd)
  if (!cluster.includes('hasDraft ? sendButtonNode : null')) return null
  const seq = orderedTokens([
    ['send', cluster.indexOf('sendButtonNode')],
    ['stop', cluster.indexOf('stopButtonNode')],
  ])
  return seq.length === 2 ? seq : null
}

/** Web 流式按钮开标签(按 data-testid 定位,用于核对底色类与无障碍标签) */
function extractWebStreamButton(raw, testid) {
  const src = stripComments(raw)
  const at = src.indexOf(`data-testid="${testid}"`)
  if (at < 0) return ''
  const start = src.lastIndexOf('<button', at)
  const end = src.indexOf('>', at)
  return start >= 0 && end > start ? src.slice(start, end + 1) : ''
}

/** RN 流式按钮块(按 testID 定位到闭合标签,用于核对无障碍标签与样式锚点) */
function extractRnStreamButton(raw, testid) {
  const src = stripComments(raw)
  const at = src.indexOf(`testID="${testid}"`)
  if (at < 0) return ''
  const start = src.lastIndexOf('<Button', at)
  const end = src.indexOf('</Button>', at)
  return start >= 0 && end > start ? src.slice(start, end + '</Button>'.length) : ''
}

/** RN 样式对象源码(按样式名截到第一个闭合花括号) */
function extractRnStyle(raw, name) {
  const m = stripComments(raw).match(new RegExp(`\\b${name}:\\s*\\{([\\s\\S]*?)\\}`))
  return m ? m[1] : ''
}

/** Web 画布顶栏右簇:zoom-out → zoom-reset → zoom-in → fit */
function extractWebFlowTokens(raw) {
  const src = stripComments(raw)
  const zoomOut = src.indexOf("t('flow.zoomOut')")
  const reset = src.indexOf('onClick={resetZoom}', zoomOut)
  const zoomIn = src.indexOf("t('flow.zoomIn')", reset)
  const fit = src.indexOf('onClick={fitView}', zoomIn)
  const seq = orderedTokens([
    ['zoom-out', zoomOut],
    ['zoom-reset', reset],
    ['zoom-in', zoomIn],
    ['fit', fit],
  ])
  return seq.length === 4 ? seq : null
}

/** RN 画布顶栏右簇:按 Web 同序的四个 testID */
function extractRnFlowTokens(raw) {
  const src = stripComments(raw)
  const seq = orderedTokens([
    ['zoom-out', src.indexOf('testID="flow-zoom-out"')],
    ['zoom-reset', src.indexOf('testID="flow-reset-zoom"')],
    ['zoom-in', src.indexOf('testID="flow-zoom-in"')],
    ['fit', src.indexOf('testID="flow-fit-button"')],
  ])
  return seq.length === 4 ? seq : null
}

/** 纯判据:输入各端源码文本,返回违约列表(空 = 通过) */
export function evaluateToolbarParity(sources) {
  const violations = []
  const s = Object.fromEntries(
    Object.entries(sources).map(([k, v]) => [k, stripComments(v || '')]),
  )

  // 共享槽位契约是唯一真相源:改 spec 就必须两端同批跟上
  const slotMatch = s.spec.match(/right:\s*\[([^\]]+)\]/)
  const expectedSeq = slotMatch
    ? [...slotMatch[1].matchAll(/['"]([a-z0-9-]+)['"]/g)].map((m) => m[1])
    : []
  if (expectedSeq.length === 0) {
    violations.push('共享契约 MASTER_COMPOSER_TOOLBAR_SLOTS.right 缺失或无法解析')
  }

  const webSeq = extractWebComposerTokens(s.webInput)
  const rnSeq = extractRnComposerTokens(s.rnInput)
  if (!webSeq) violations.push('Web 输入框底栏锚点缺失(找不到 ai-input-toolbar-actions/send)')
  if (!rnSeq) violations.push('RN 输入框底栏锚点缺失(找不到 toolbarRow 内的语音/模型/发送位)')
  if (webSeq && expectedSeq.length > 0 && webSeq.join('>') !== expectedSeq.join('>')) {
    violations.push(
      `Web 底栏右簇未跟上共享契约:契约=${expectedSeq.join(' > ')} / Web=${webSeq.join(' > ')}`,
    )
  }
  if (rnSeq && expectedSeq.length > 0 && rnSeq.join('>') !== expectedSeq.join('>')) {
    violations.push(
      `RN 底栏右簇未跟上共享契约:契约=${expectedSeq.join(' > ')} / RN=${rnSeq.join(' > ')}`,
    )
  }
  if (webSeq && rnSeq && webSeq.join('>') !== rnSeq.join('>')) {
    violations.push(`输入框底栏右簇漂移:Web=${webSeq.join(' > ')} / RN=${rnSeq.join(' > ')}`)
  }

  // 语音笔记只在「+」菜单:Web 全文件只允许出现一次 VoiceNote,且在 toolsMenuItems 内
  const voiceNoteUses = (s.webInput.match(/<VoiceNote\b/g) || []).length
  if (voiceNoteUses !== 1 || s.webInput.indexOf('<VoiceNote') < s.webInput.indexOf('toolsMenuItems')) {
    violations.push('Web 语音笔记必须只从「+ → 更多工具」进入(全文件仅 1 处 <VoiceNote>)')
  }
  if (/\bvoiceNoteNode\b/.test(s.rnInput)) {
    violations.push('RN InputArea 重新出现 voiceNoteNode 常驻底栏插槽')
  }
  if (!/maxWidth:\s*160\b/.test(s.rnInput)) {
    violations.push('RN 模型按钮宽度上限未对齐 Web max-w-40(160)')
  }
  if (/icon-lg/.test(s.rnInput)) {
    violations.push('RN 底栏语音钮重新出现 40px 图标档(必须 32×32 AudioLines)')
  }
  if (!/variant=\{micActive \? 'tertiary' : 'icon-muted'\}[\s\S]{0,160}size="icon-sm"/.test(s.rnInput)) {
    violations.push('RN 回退语音钮不再是 32×32 icon-sm AudioLines 分支')
  }
  if (/\bonInterruptAndSend\b/.test(s.rnChatBar) || /\bonSteer\b/.test(s.rnChatBar)) {
    violations.push('RN ChatInputBar 重新透传 onInterruptAndSend/onSteer(旧三色三按钮已收口,只允许发送 + 停止)')
  }

  // 流式发送簇:共享 MASTER_COMPOSER_STREAM_SLOTS 是唯一真相源(参照豆包/Trae/Qoder):
  // 主操作位只有 Send(草稿非空才出现) → Stop(恒常驻);不再有常驻 Steer / 打断并发送。
  const streamMatch = s.spec.match(/MASTER_COMPOSER_STREAM_SLOTS\s*=\s*\[([^\]]+)\]/)
  const expectedStream = streamMatch
    ? [...streamMatch[1].matchAll(/['"]([a-z]+)['"]/g)].map((m) => m[1])
    : []
  if (expectedStream.join('>') !== 'send>stop') {
    violations.push('共享契约 MASTER_COMPOSER_STREAM_SLOTS 缺失或不是 send > stop')
  }
  const webStream = extractWebStreamTokens(s.webInput)
  const rnStream = extractRnStreamTokens(s.rnInput)
  if (!webStream) violations.push('Web 流式发送簇锚点缺失(只允许 send/stop 两枚,不得常驻 steer/interrupt)')
  if (!rnStream) violations.push('RN 流式发送簇锚点缺失(只允许 send/stop 两枚,且 send 仅草稿非空时渲染)')
  if (webStream && expectedStream.length > 0 && webStream.join('>') !== expectedStream.join('>')) {
    violations.push(
      `Web 流式发送簇未跟上共享契约:契约=${expectedStream.join(' > ')} / Web=${webStream.join(' > ')}`,
    )
  }
  if (rnStream && expectedStream.length > 0 && rnStream.join('>') !== expectedStream.join('>')) {
    violations.push(
      `RN 流式发送簇未跟上共享契约:契约=${expectedStream.join(' > ')} / RN=${rnStream.join(' > ')}`,
    )
  }
  if (webStream && rnStream && webStream.join('>') !== rnStream.join('>')) {
    violations.push(`流式发送簇漂移:Web=${webStream.join(' > ')} / RN=${rnStream.join(' > ')}`)
  }

  // 主操作位配色与无障碍:只走品牌 CTA + 中性次级停止,禁止回潮三色状态按钮。
  const webSend = extractWebStreamButton(s.webInput, 'send-button')
  const webStop = extractWebStreamButton(s.webInput, 'stop-button')
  if (!webSend || !webSend.includes('bg-cta')) {
    violations.push('Web 流式发送钮未使用主 CTA 底色 bg-cta')
  }
  if (
    !webStop ||
    !webStop.includes('onClick={onStop}') ||
    !webStop.includes("aria-label={stopLabel ?? t('stop')}")
  ) {
    violations.push('Web 停止钮缺失 onStop 或无共享 i18n 无障碍标签')
  }
  if (
    /bg-amber-500|bg-violet-500|bg-sky-500|data-testid="steer-button"|data-testid="interrupt-and-send-button"/.test(
      s.webInput,
    )
  ) {
    violations.push('Web 输入框重新出现旧三色按钮(Steer 琥珀 / 打断并发送 紫罗兰 / Stop 天蓝)')
  }
  const webStopPos = s.webInput.indexOf('data-testid="stop-button"')
  if (webStopPos < 0 || !/<LaserHaloRing active \/>/.test(s.webInput.slice(webStopPos, webStopPos + 400))) {
    violations.push('Web 停止钮未挂 LaserHaloRing(任务进行中光带约定)')
  }
  if (!/<QueueInteractionBar\b/.test(s.webInput) || !/onModeChange=/.test(s.webInput)) {
    violations.push('Web 输入框上方队列条(queue bar)或跟进行为模式切换缺失')
  }

  const rnSendBtn = extractRnStreamButton(s.rnInput, 'send-button')
  const rnStopBtn = extractRnStreamButton(s.rnInput, 'stop-button')
  const rnStopStyle = extractRnStyle(s.rnInput, 'stopInShell')
  const rnStopSecondaryStyle = extractRnStyle(s.rnInput, 'stopSecondaryInShell')
  if (
    !rnSendBtn ||
    !rnSendBtn.includes('onPress={handleSubmit}') ||
    !rnSendBtn.includes('tokens.brand.ctaForeground')
  ) {
    violations.push('RN 流式发送钮缺失(需 onPress={handleSubmit} + 品牌 CTA 前景色)')
  }
  if (
    !rnStopBtn ||
    !rnStopBtn.includes('onPress={onStop}') ||
    !rnStopBtn.includes('styles.stopInShell') ||
    !rnStopBtn.includes('styles.stopSecondaryInShell')
  ) {
    violations.push('RN 停止钮未绑定独立 onStop 或 stopInShell/stopSecondaryInShell 双态样式')
  }
  for (const [label, styleSrc, need] of [
    ['Stop(空草稿)', rnStopStyle, 'tokens.brand.cta'],
    ['Stop(有草稿次级)', rnStopSecondaryStyle, 'tokens.surface.muted'],
  ]) {
    if (!styleSrc || !styleSrc.includes(need)) {
      violations.push(`RN 流式${label}样式未对齐 ${need}`)
    }
  }
  if (
    /rnHue\.sky\.dot|tokens\.aiInputGlow\.DEFAULT|tokens\.warning\.amber|tokens\.brandAccent|steerInShell|interruptInShell|streamActionDisabledInShell|steer-button|interrupt-and-send-button|onInterruptAndSend|onSteer/.test(
      s.rnInput,
    )
  ) {
    violations.push('RN InputArea 重新出现旧三色按钮/旧 props(Steer 琥珀 / 打断并发送 紫罗兰 / Stop 天蓝)')
  }
  const chatBarStart = s.rnChatScreen.indexOf('<ChatInputBar')
  const chatBarCall =
    chatBarStart >= 0
      ? s.rnChatScreen.slice(chatBarStart, s.rnChatScreen.indexOf('/>', chatBarStart) + 2)
      : ''
  if (/\bonInterruptAndSend\b/.test(chatBarCall) || /\bonSteer\b/.test(chatBarCall)) {
    violations.push('RN ChatScreen 重新把 onInterruptAndSend/onSteer 传进输入条')
  }
  if (!/onStop=\{stop\}/.test(s.rnChatScreen)) {
    violations.push('RN ChatScreen 未给输入条接独立 onStop')
  }
  if (
    !/<QueueInteractionBar\b/.test(s.rnChatScreen) ||
    !/onModeChange=/.test(s.rnChatScreen) ||
    !/onInterruptAndRun=/.test(s.rnChatScreen)
  ) {
    violations.push('RN 输入框上方 QueueInteractionBar 缺失或未接模式切换/队列内打断执行')
  }
  if (
    !/dispatchRunningSteer/.test(s.rnChatScreen) ||
    !/steerChatStream\(/.test(s.rnChatScreen) ||
    !/messageId:\s*streamingAssistantId/.test(s.rnChatScreen)
  ) {
    violations.push('RN ChatScreen 未真实接线 Steer(缺 dispatchRunningSteer / steerChatStream / messageId 寻址)')
  }
  if (!/messageId:\s*aiMsg\.id/.test(s.rnChatScreen)) {
    violations.push('RN 流请求 metadata 未携带 messageId:aiMsg.id(服务端 replayKey 无法定位 Steer 流)')
  }
  if (!/followUpMode === 'steer'/.test(s.rnChatScreen)) {
    violations.push("RN ChatScreen 未按 followUpMode='steer' 让流式发送走插话(其余入队)")
  }

  // 总管输入卡同族收口:Web/RN 共用同一契约(草稿发送排队 → 恒常驻停止),不得再回退紫罗兰打断钮
  if (
    /master-composer-interrupt|打断并发送/.test(s.masterWeb) ||
    !/onQueueFollowUp/.test(s.masterWeb) ||
    !/handleQueueFollowUp/.test(s.masterWeb)
  ) {
    violations.push('Web 总管输入卡重新出现「打断并发送」或未接队列跟进(onQueueFollowUp)')
  }
  if (
    /master-composer-interrupt|onInterruptAndSend|interruptInShell|rnCssLight\.info|brandAccent\.deep/.test(
      s.masterRn,
    ) ||
    !/queueFollowUpNow/.test(s.masterRn) ||
    !/hasDraft && onQueueFollowUp/.test(s.masterRn) ||
    !/tk\.surface\.muted/.test(s.masterRn)
  ) {
    violations.push('RN 总管输入卡重新出现紫罗兰/天蓝旧按钮或停止钮未走双态中性样式')
  }
  if (
    /onInterruptAndSend/.test(s.masterWebPanel) ||
    !/onQueueFollowUp=\{queueFollowUp\}/.test(s.masterWebPanel)
  ) {
    violations.push('Web 总管面板未把队列跟进接到输入卡或仍在传旧打断回调')
  }
  if (
    /onInterruptAndSend/.test(s.masterRnScreen) ||
    !/onQueueFollowUp=/.test(s.masterRnScreen) ||
    !/pendingFollowUpRef/.test(s.masterRnScreen)
  ) {
    violations.push('RN 总管屏未接队列跟进或仍在传旧打断回调')
  }
  if (
    /onInterruptAndSend/.test(s.masterMiniapp) ||
    !/onQueueFollowUp=/.test(s.masterMiniapp) ||
    !/pendingFollowUpRef/.test(s.masterMiniapp)
  ) {
    violations.push('小程序总管页未接队列跟进或仍在传旧打断回调')
  }

  // + 面板必须提供语音笔记入口,且不得用常驻触发钮
  if (!/key:\s*'voice-note'/.test(s.rnChatBar) || !/hideTrigger/.test(s.rnChatBar)) {
    violations.push('RN ChatInputBar 的 + 面板缺少 voice-note 项或 VoiceNote 未隐藏常驻触发钮')
  }
  for (const [label, host] of [
    ['HomeScreen', s.rnHome],
    ['AgentChatScreen', s.rnAgentChat],
  ]) {
    if (!/key:\s*'voice-note'/.test(host) || !/hideTrigger/.test(host)) {
      violations.push(`RN ${label} 的 + 面板缺少 voice-note 项或 VoiceNote 未隐藏常驻触发钮`)
    }
    if (/\bvoiceNoteNode\b/.test(host)) {
      violations.push(`RN ${label} 重新把语音笔记塞回底栏 voiceNoteNode`)
    }
  }
  if (!/visible\?: boolean/.test(s.rnVoiceNote) || !/hideTrigger\?/.test(s.rnVoiceNote)) {
    violations.push('RN VoiceNote 受控面板能力(visible/onClose/hideTrigger)回退')
  }

  // 画布工具栏:两端顶栏同序,底部只留回到最新
  const webFlowSeq = extractWebFlowTokens(s.webFlow)
  const rnFlowSeq = extractRnFlowTokens(s.rnFlow)
  if (!webFlowSeq) violations.push('Web 画布顶栏缩放簇锚点缺失')
  if (!rnFlowSeq) violations.push('RN 画布顶栏缩放簇锚点缺失')
  if (webFlowSeq && rnFlowSeq && webFlowSeq.join('>') !== rnFlowSeq.join('>')) {
    violations.push(`画布顶栏右簇漂移:Web=${webFlowSeq.join(' > ')} / RN=${rnFlowSeq.join(' > ')}`)
  }
  const rnZoomIn = (s.rnFlow.match(/testID="flow-zoom-in"/g) || []).length
  const rnZoomOut = (s.rnFlow.match(/testID="flow-zoom-out"/g) || []).length
  if (rnZoomIn !== 1 || rnZoomOut !== 1) {
    violations.push('RN 画布缩放钮必须各只有 1 份(顶部一份,底部不得复制)')
  }
  if (/\b(?:bottomBar|zoomControls)\b/.test(s.rnFlow)) {
    violations.push('RN 画布重新出现底部缩放条(bottomBar/zoomControls)')
  }
  if (!/followBar:\s*\{[\s\S]{0,160}position:\s*'absolute'[\s\S]{0,120}alignItems:\s*'center'/.test(s.rnFlow)) {
    violations.push('RN 画布「回到最新输出」未采用底部居中悬浮层')
  }
  const webBack = s.webFlow.slice(s.webFlow.indexOf("t('flow.backToLatest')"))
  if (webBack.includes("t('flow.zoomIn')")) {
    violations.push('Web 画布底部重新出现了缩放控件(基准已变,同步更新 RN 与判据)')
  }

  return violations
}

/** 判据:暂存两端锚点必须同批出现(单端改工具条直接拒提交) */
export function evaluateSameBatch(files) {
  const list = (Array.isArray(files) ? files : []).map(normPath)
  const web = list.filter((f) => WEB_BATCH_ANCHORS.has(f))
  const rn = list.filter((f) => RN_BATCH_ANCHORS.has(f))
  const violations = []
  if (web.length > 0 && rn.length === 0) {
    violations.push(
      `本次只改了 Web 对话工具条锚点(${web.join(', ')}),未见同批 RN 工具条改动(${[...RN_BATCH_ANCHORS].join(', ')})`,
    )
  }
  if (rn.length > 0 && web.length === 0) {
    violations.push(
      `本次只改了 RN 对话工具条锚点(${rn.join(', ')}),未见同批 Web 基准改动(${[...WEB_BATCH_ANCHORS].join(', ')})`,
    )
  }
  return violations
}

function gitShow(revPath) {
  try {
    return execFileSync('git', ['show', revPath], {
      cwd: ROOT,
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    return null
  }
}

function loadFace(face) {
  if (face === 'head' || face === 'staged') {
    const prefix = face === 'head' ? 'HEAD:' : ':'
    const out = {}
    for (const [key, rel] of Object.entries(FILES)) {
      const text = gitShow(`${prefix}${rel}`)
      if (text === null) {
        console.error(`❌ 取不到 ${face} 面文件:${rel}(未判定)`)
        process.exit(2)
      }
      out[key] = text
    }
    return out
  }
  const out = {}
  for (const [key, rel] of Object.entries(FILES)) {
    const full = join(ROOT, rel)
    if (!existsSync(full)) {
      console.error(`❌ 找不到源文件:${rel}(未判定)`)
      process.exit(2)
    }
    out[key] = readFileSync(full, 'utf8')
  }
  return out
}

function stagedFiles() {
  try {
    return execFileSync('git', ['diff', '--cached', '--name-only'], {
      cwd: ROOT,
      encoding: 'utf8',
      windowsHide: true,
    })
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
  } catch {
    console.error('❌ 取不到暂存文件清单(未判定)')
    process.exit(2)
  }
}

function selfTest() {
  const base = {
    spec: `export const MASTER_COMPOSER_TOOLBAR_SLOTS = { left: ['plus'], right: ['voice', 'model', 'send'] } as const
      export const MASTER_COMPOSER_STREAM_SLOTS = ['send', 'stop'] as const`,
    webInput: `
      const toolsMenuItems = <div><VoiceNote conversationId={conversationId} variant="row" /></div>
      <div className="ai-input-toolbar-actions">
        <MemoRealtimeVoiceButton disabled={isStreaming} />
        <MemoModelSelector value={model} />
      </div>
      <QueueInteractionBar onModeChange={(mode) => setMode(mode)} />
      {value.trim() ? (
        <button onClick={() => void submitAndDismissLinkPreview()} className="bg-cta text-cta-foreground" aria-label={t('send')} data-testid="send-button" />
      ) : null}
      <button onClick={onStop} className="relative bg-cta text-cta-foreground" aria-label={stopLabel ?? t('stop')} data-testid="stop-button">
        <Square /><LaserHaloRing active />
      </button>
      <div className="ai-input-toolbar-send"><button onClick={() => void submit()} className="bg-cta" data-testid="send-button" /></div>`,
    rnInput: `
      // toolbarRow
      <View style={styles.toolbarRow}>
        {micIconOnly ? <AudioLines size={16} /> : null}
        <View variant={micActive ? 'tertiary' : 'icon-muted'} size="icon-sm" />
        {resolvedModelButtonNode}
        {sendInShellNode}
      </View>
      const sendButtonNode = <Button testID="send-button" style={styles.sendInShell} onPress={handleSubmit}><ArrowUp color={tokens.brand.ctaForeground} /></Button>
      const stopButtonNode = <Button testID="stop-button" style={[styles.sendInShell, hasDraft ? styles.stopSecondaryInShell : styles.stopInShell]} onPress={onStop}><Square /></Button>
      <View style={styles.sendCluster}>{hasDraft ? sendButtonNode : null}{stopButtonNode}</View>
      const catChip = { maxWidth: 160 };
      const styles = {
        stopInShell: { backgroundColor: tokens.brand.cta },
        stopSecondaryInShell: { backgroundColor: tokens.surface.muted },
      };`,
    rnChatBar: `const item = { key: 'voice-note' }; <VoiceNote hideTrigger visible={voiceNoteVisible} /><InputArea onStop={props.onStop} />`,
    rnChatScreen: `const p = <ChatInputBar onStop={stop} onSend={() => send()} />; const q = <QueueInteractionBar onModeChange={setMode} onInterruptAndRun={run} />; if (followUpMode === 'steer') dispatchRunningSteer(text); const sendSteer = () => steerChatStream({ conversationId, messageId: streamingAssistantId, text }); metadata: { conversationId, messageId: aiMsg.id }`,
    rnHome: `const item = { key: 'voice-note' }; <VoiceNote hideTrigger />`,
    rnAgentChat: `const item = { key: 'voice-note' }; <VoiceNote hideTrigger />`,
    rnVoiceNote: `interface P { visible?: boolean; hideTrigger?: boolean }`,
    webFlow: `const x = t('flow.zoomOut'); const y = <Button onClick={resetZoom}>100%</Button>; const z = t('flow.zoomIn'); const f = <Button onClick={fitView}>fit</Button>; const b = t('flow.backToLatest');`,
    rnFlow: `
      <Button testID="flow-zoom-out" />
      <Button testID="flow-reset-zoom" />
      <Button testID="flow-zoom-in" />
      <Button testID="flow-fit-button" />
      const styles = { followBar: { position: 'absolute', alignItems: 'center' } };`,
    masterWeb: `const h = handleQueueFollowUp; const a = onQueueFollowUp; <button data-testid="master-composer-send" onClick={h} /><button data-testid="master-composer-stop" onClick={() => onStop?.()} />`,
    masterRn: `const queueFollowUpNow = () => onQueueFollowUp(); const x = hasDraft && onQueueFollowUp && !sendBlocked ? sendButtonNode : null; const c = tk.surface.muted; const d = tk.brand.cta;`,
    masterWebPanel: `const p = <WebMasterComposer onStop={stop} onQueueFollowUp={queueFollowUp} />`,
    masterRnScreen: `const p = <SharedMasterScreen onStop={() => chat.stop()} onQueueFollowUp={(text) => { pendingFollowUpRef.current = text }} />`,
    masterMiniapp: `const p = <SharedMasterScreen onStop={() => chat.stop()} onQueueFollowUp={(text) => { pendingFollowUpRef.current = text }} />`,
  }
  const cases = [
    ['合规基线', base, 0],
    [
      'RN 底栏重新出现 voiceNoteNode',
      { ...base, rnInput: base.rnInput + '\nconst x = voiceNoteNode' },
      1,
    ],
    [
      'RN 底栏顺序颠倒(model 在 voice 前)',
      {
        ...base,
        rnInput: base.rnInput.replace(
          '{micIconOnly ? <AudioLines size={16} /> : null}\n        <View variant={micActive ? \'tertiary\' : \'icon-muted\'} size="icon-sm" />\n        {resolvedModelButtonNode}',
          '{resolvedModelButtonNode}\n        {micIconOnly ? <AudioLines size={16} /> : null}\n        <View variant={micActive ? \'tertiary\' : \'icon-muted\'} size="icon-sm" />',
        ),
      },
      1,
    ],
    [
      'RN 画布底部冒出缩放条',
      {
        ...base,
        rnFlow: base.rnFlow + '\nconst old = bottomBar',
      },
      1,
    ],
    [
      'RN + 面板漏掉语音笔记',
      {
        ...base,
        rnChatBar: `<VoiceNote hideTrigger />`,
      },
      1,
    ],
    [
      'Web 把语音笔记挪回底栏',
      {
        ...base,
        webInput: base.webInput.replace(
          '</div>',
          '</div><VoiceNote conversationId={conversationId} variant="row" />',
        ),
      },
      1,
    ],
    ['仅改 Web 不同步 RN', { files: ['apps/web/src/components/chat/message-input.tsx'] }, 1],
    [
      '共享契约新增槽位但两端未跟进',
      {
        ...base,
        spec: `export const MASTER_COMPOSER_TOOLBAR_SLOTS = { left: ['plus'], right: ['voice', 'model', 'attach', 'send'] } as const`,
      },
      1,
    ],
    [
      'Web 重新常驻 Steer 按钮',
      {
        ...base,
        webInput: base.webInput.replace(
          '<QueueInteractionBar',
          '<button className="bg-amber-500" data-testid="steer-button" /><QueueInteractionBar',
        ),
      },
      1,
    ],
    [
      'RN 重新常驻「打断并发送」按钮',
      {
        ...base,
        rnInput: base.rnInput.replace(
          'const sendButtonNode =',
          'const interruptButtonNode = <Button testID="interrupt-and-send-button" style={styles.interruptInShell}><ArrowUp /></Button>\nconst sendButtonNode =',
        ),
      },
      1,
    ],
    [
      'RN 流式发送簇漏掉 stopButtonNode',
      {
        ...base,
        rnInput: base.rnInput.replace('{stopButtonNode}', ''),
      },
      1,
    ],
    [
      'Web 流式发送簇缺失 Send(只剩 Stop)',
      {
        ...base,
        webInput: base.webInput.replace(
          'className="bg-cta text-cta-foreground" aria-label={t(\'send\')} data-testid="send-button"',
          'className="bg-cta text-cta-foreground" aria-label={t(\'send\')} data-testid="draft-send-missing"',
        ),
      },
      1,
    ],
    [
      'RN Stop 颜色回退旧天蓝色',
      {
        ...base,
        rnInput: base.rnInput.replace(
          'backgroundColor: tokens.brand.cta',
          'backgroundColor: rnHue.sky.dot',
        ),
      },
      1,
    ],
    [
      'RN 发送钮颜色回退非 CTA',
      {
        ...base,
        rnInput: base.rnInput.replace('tokens.brand.ctaForeground', 'rnCssLight.white95'),
      },
      1,
    ],
    [
      'RN ChatScreen 重新把 onSteer 传进输入条',
      { ...base, rnChatScreen: base.rnChatScreen.replace('<ChatInputBar ', '<ChatInputBar onSteer={x} ') },
      1,
    ],
    [
      'RN ChatScreen 未接线 Steer',
      { ...base, rnChatScreen: base.rnChatScreen.replace(/steerChatStream\(/, 'fakeSteer(') },
      1,
    ],
    [
      'RN 队列条缺模式切换入口',
      { ...base, rnChatScreen: base.rnChatScreen.replace('onModeChange={setMode} ', '') },
      1,
    ],
    [
      '总管输入卡(Web)回退打断并发送按钮',
      {
        ...base,
        masterWeb: base.masterWeb.replace(
          'data-testid="master-composer-send"',
          'data-testid="master-composer-interrupt"',
        ),
      },
      1,
    ],
    [
      '总管输入卡(RN)回退紫罗兰强调色',
      { ...base, masterRn: `${base.masterRn} brandAccent.deep` },
      1,
    ],
    [
      '小程序总管页漏接队列跟进',
      { ...base, masterMiniapp: base.masterMiniapp.replace(/onQueueFollowUp=\{[^}]*\}/, '') },
      1,
    ],
    ['两端同批改', { files: [...WEB_BATCH_ANCHORS, ...RN_BATCH_ANCHORS] }, 0],
  ]
  let failed = 0
  for (const [name, payload, want] of cases) {
    const violations = payload.files
      ? evaluateSameBatch(payload.files)
      : evaluateToolbarParity(payload)
    if ((violations.length > 0 ? 1 : 0) !== want) {
      failed += 1
      console.error(`✗ 自测失败:${name} 期望${want ? '拦' : '放'} 实得:${violations.join(' | ') || '通过'}`)
    }
  }
  if (failed > 0) process.exit(1)
  console.log(`✅ 对话工具条跨端对账自测通过(${cases.length} 例)`)
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) {
    selfTest()
    return
  }
  const face = args.includes('--head')
    ? 'head'
    : args.includes('--worktree')
      ? 'worktree'
      : 'staged'
  const sources = loadFace(face)
  const violations = evaluateToolbarParity(sources)
  if (face === 'staged') {
    violations.push(...evaluateSameBatch(stagedFiles()))
  }
  if (violations.length > 0) {
    console.error(`❌ 对话工具条跨端同步守门失败(${face} 面):`)
    for (const v of violations) console.error(`  - ${v}`)
    console.error(
      '修复:两端按 Web 基准同批改;底栏右簇 voice → model → send、语音笔记放 + 菜单;画布顶栏 - → 100% → + → 适配、底部只留回到最新。' +
        '确属单端兼容修复时在提交信息写「跨端:仅Web/仅RN(原因)」并用 HUSKY_SKIP_CHAT_TOOLBAR_PARITY=1 跳过。',
    )
    process.exit(1)
  }
  console.log(`✅ 对话工具条跨端对账通过(${face} 面)`)
}

if (process.argv[1] && normPath(process.argv[1]).endsWith('check-chat-toolbar-parity.mjs')) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
