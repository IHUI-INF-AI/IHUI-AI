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
  webComposerFrame: 'apps/web/src/components/chat/composer-frame.tsx',
  masterWeb: 'apps/web/src/components/master/web-master-composer.tsx',
  masterRn: 'packages/app/src/components/MasterComposer.tsx',
  masterWebPanel: 'apps/web/src/components/master/MasterChatPanel.tsx',
  masterRnScreen: 'apps/mobile-rn/src/screens/MasterScreen.tsx',
  masterMiniapp: 'apps/miniapp-taro/src/pages/master/index.tsx',
  // 队列条三端唯一实现:输入框上方的排队条只允许保留排队项与撤回/编辑/重排,
  // 不得再出现底部「打断并执行 / 模式切换」按钮排(2026-12-25 李总收口)。
  webQueue: 'apps/web/src/components/chat/queue-interaction-bar.tsx',
  rnQueue: 'apps/mobile-rn/src/components/ai/QueueInteractionBar.tsx',
  miniappQueue: 'apps/miniapp-taro/src/pkg-ai/ai/queue-interaction-bar.tsx',
  // 运行中发送消息(跟进方式)本地设置项:三端必须同源(2026-12-25 收口后的唯一入口)。
  sharedQueue: 'packages/shared/src/chat/queue-interactions.ts',
  webSettings: 'apps/web/app/(main)/chat/settings/page.tsx',
  rnSettings: 'apps/mobile-rn/src/screens/ChatSettingsScreen.tsx',
  miniappQueueHost: 'apps/miniapp-taro/src/pkg-ai/ai/side-queue-host.ts',
  miniappChat: 'apps/miniapp-taro/src/pkg-ai/ai/chat.tsx',
}

/** Web 对话工具条锚点:改这些文件必须同批出现 RN 对话工具条实现改动 */
const WEB_BATCH_ANCHORS = new Set([
  'apps/web/src/components/chat/message-input.tsx',
  'apps/web/src/components/chat/composer-frame.tsx',
  'apps/web/src/components/chat/realtime-voice-button.tsx',
  'apps/web/src/components/chat/model-selector.tsx',
  'apps/web/src/components/chat/chat-flow-canvas.tsx',
  'apps/web/src/components/chat/voice-note.tsx',
  'apps/web/src/components/chat/queue-interaction-bar.tsx',
  'apps/web/app/(main)/chat/settings/page.tsx',
])

/** RN 对话工具条锚点:改这些文件必须同批出现 Web 对话工具条实现改动 */
const RN_BATCH_ANCHORS = new Set([
  'apps/mobile-rn/src/components/InputArea.tsx',
  'apps/mobile-rn/src/components/chat/ChatInputBar.tsx',
  'apps/mobile-rn/src/components/chat/VoiceNote.tsx',
  'apps/mobile-rn/src/components/ai/QueueInteractionBar.tsx',
  'apps/mobile-rn/src/screens/ChatSettingsScreen.tsx',
  'packages/app/src/features/chat/ChatFlowCanvas.tsx',
])

function normPath(file) {
  return String(file || '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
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

/** Web 输入框底栏:右簇固定 voice → model → 共享 ComposerSendStopActions */
function extractWebComposerTokens(raw, frameRaw = '') {
  const src = stripComments(raw)
  const frame = stripComments(frameRaw)
  const actionsStart = src.indexOf('ai-input-toolbar-actions')
  if (actionsStart < 0) return null
  // 发送/停止已收口到 composer-frame 的共享组件:调用点必须复用,不得手写第二套
  const sendStart = src.indexOf('<ComposerSendStopActions', actionsStart)
  if (sendStart < 0 || !frame.includes('ai-input-toolbar-send')) return null
  const actions = src.slice(actionsStart, sendStart)
  const voiceIdx = actions.indexOf('<MemoRealtimeVoiceButton')
  const modelCandidates = [
    actions.indexOf('<MemoModelSelector'),
    actions.indexOf('props.modelSlot'),
  ].filter((i) => i >= 0)
  const modelIdx = modelCandidates.length > 0 ? Math.min(...modelCandidates) : -1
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

/** 共享发送/停止组件内的流式分支:只允许 {isStreaming ? ( ... ) : ( ... )} 内的一枚 Stop */
function extractWebStreamBlock(raw) {
  const src = stripComments(raw)
  const open = src.indexOf('{isStreaming ? (')
  if (open < 0) return ''
  const close = src.indexOf(') : (', open)
  return close > open ? src.slice(open, close) : ''
}

/** 共享发送/停止组件内按 data-testid 表达式取按钮块(核对底色/接线/光带) */
function hasBrandCtaTag(tag) {
  if (tag.includes('bg-cta')) return true
  return /variant\s*=\s*(?:"default"|\{[^}]*['"]default['"][^}]*\})/.test(tag)
}

function extractSharedComposerButton(raw, testExpr) {
  const src = stripComments(raw)
  const at = src.indexOf(testExpr)
  if (at < 0) return ''
  const start = src.lastIndexOf('<Button', at)
  const end = src.indexOf('>', at)
  return start >= 0 && end > start ? src.slice(start, end + 1) : ''
}

/** RN 流式主操作位绑定:sendInShellNode 只能二选一(停止 or 发送),不能再渲染发送簇 */
function extractRnStreamBinding(raw) {
  const src = stripComments(raw)
  const m = src.match(
    /const sendInShellNode = streamingControllable \? stopButtonNode : sendButtonNode/,
  )
  return m ? m[0] : ''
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
  const s = Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, stripComments(v || '')]))

  // 共享槽位契约是唯一真相源:改 spec 就必须两端同批跟上
  const slotMatch = s.spec.match(/right:\s*\[([^\]]+)\]/)
  const expectedSeq = slotMatch
    ? [...slotMatch[1].matchAll(/['"]([a-z0-9-]+)['"]/g)].map((m) => m[1])
    : []
  if (expectedSeq.length === 0) {
    violations.push('共享契约 MASTER_COMPOSER_TOOLBAR_SLOTS.right 缺失或无法解析')
  }

  const webSeq = extractWebComposerTokens(s.webInput, s.webComposerFrame)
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
  if (
    voiceNoteUses !== 1 ||
    s.webInput.indexOf('<VoiceNote') < s.webInput.indexOf('toolsMenuItems')
  ) {
    violations.push('Web 语音笔记必须只从「+ → 更多工具」进入(全文件仅 1 处 <VoiceNote>)')
  }
  if (/\bvoiceNoteNode\b/.test(s.rnInput)) {
    violations.push('RN InputArea 重新出现 voiceNoteNode 常驻底栏插槽')
  }
  const rnModelWidthOk =
    /maxWidth:\s*(?:160\b|CAT_CHIP_MAX_WIDTH_PX\b)/.test(s.rnInput) &&
    (!/maxWidth:\s*CAT_CHIP_MAX_WIDTH_PX\b/.test(s.rnInput) ||
      /(?:const|let)\s+CAT_CHIP_MAX_WIDTH_PX\s*=\s*160\b/.test(s.rnInput))
  if (!rnModelWidthOk) {
    violations.push('RN 模型按钮宽度上限未对齐 Web max-w-40(160)')
  }
  if (/icon-lg/.test(s.rnInput)) {
    violations.push('RN 底栏语音钮重新出现 40px 图标档(必须 32×32 AudioLines)')
  }
  if (
    !/variant=\{micActive \? 'tertiary' : 'icon-muted'\}[\s\S]{0,160}size="icon"/.test(s.rnInput)
  ) {
    violations.push('RN 回退语音钮不再是 32×32 icon(icon 档) AudioLines 分支')
  }
  if (/\bonInterruptAndSend\b/.test(s.rnChatBar) || /\bonSteer\b/.test(s.rnChatBar)) {
    violations.push(
      'RN ChatInputBar 重新透传 onInterruptAndSend/onSteer(旧三色三按钮已收口,只允许发送 + 停止)',
    )
  }

  // 流式主操作位(2026-12-25 李总二次收口,对齐豆包/Trae/Qoder):
  // 主操作位永远只有一枚 Stop(共享 MASTER_COMPOSER_STREAM_SLOTS 唯一源);同一排并列 Send+Stop 直接拒。
  // 草稿跟进/插话走键盘发送键或队列条,不再靠第二枚发送按钮。
  const streamMatch = s.spec.match(/MASTER_COMPOSER_STREAM_SLOTS\s*=\s*\[([^\]]+)\]/)
  const expectedStream = streamMatch
    ? [...streamMatch[1].matchAll(/['"]([a-z]+)['"]/g)].map((m) => m[1])
    : []
  if (expectedStream.join('>') !== 'stop') {
    violations.push('共享契约 MASTER_COMPOSER_STREAM_SLOTS 缺失或不是单槽 stop')
  }

  const webStreamBlock = extractWebStreamBlock(s.webComposerFrame)
  if (!webStreamBlock) {
    violations.push(
      'Web 共享输入框流式分支锚点缺失(ComposerSendStopActions 找不到 {isStreaming ? ( ... ) : ( )',
    )
  } else {
    if (!webStreamBlock.includes('data-testid={stopTestId}')) {
      violations.push('Web 共享流式分支缺少停止钮')
    }
    if (webStreamBlock.includes('data-testid={sendTestId}')) {
      violations.push('Web 流式分支重新并排出现发送钮(Send+Stop 同排,李总已否决)')
    }
    if (webStreamBlock.includes('value.trim()')) {
      violations.push('Web 流式停止钮重新按草稿非空切换形态(应恒为唯一主操作)')
    }
  }
  if (s.webInput.includes('MASTER_COMPOSER_STREAM_SLOTS[1]')) {
    violations.push('Web 重新出现流式第二槽(MasterComposerStreamSlots 只允许 stop 单槽)')
  }
  const webIdleSend = extractSharedComposerButton(s.webComposerFrame, 'data-testid={sendTestId}')
  if (
    !webIdleSend ||
    !hasBrandCtaTag(webIdleSend) ||
    !webIdleSend.includes('onClick={onSend}') ||
    !webIdleSend.includes('disabled={!canSend}')
  ) {
    violations.push('Web 空闲态发送钮缺失或未绑定 onSend / 主 CTA 底色 bg-cta / canSend')
  }
  const webStop = extractSharedComposerButton(s.webComposerFrame, 'data-testid={stopTestId}')
  if (
    !webStop ||
    !webStop.includes('onClick={onStop}') ||
    !webStop.includes('aria-label={stopLabel}') ||
    !webStop.includes('data-stream-slot={streamSlot}') ||
    !hasBrandCtaTag(webStop) ||
    webStop.includes('bg-secondary') ||
    webStop.includes('border-line-container')
  ) {
    violations.push('Web 停止钮未绑定 onStop/共享 i18n/唯一流式槽位/品牌 CTA 主色')
  }
  if (
    /bg-amber-500|bg-violet-500|bg-sky-500|data-testid="steer-button"|data-testid="interrupt-and-send-button"/.test(
      s.webInput + s.webComposerFrame,
    )
  ) {
    violations.push('Web 输入框重新出现旧三色按钮(Steer 琥珀 / 打断并发送 紫罗兰 / Stop 天蓝)')
  }
  const webStopPos = s.webComposerFrame.indexOf('data-testid={stopTestId}')
  if (
    webStopPos < 0 ||
    !/<LaserHaloRing active \/>/.test(s.webComposerFrame.slice(webStopPos, webStopPos + 400))
  ) {
    violations.push('Web 停止钮未挂 LaserHaloRing(任务进行中光带约定)')
  }
  if (!/<QueueInteractionBar\b/.test(s.webInput)) {
    violations.push('Web 输入框上方队列条(queue bar)缺失')
  }

  // 队列条三端同口径(2026-12-25 李总收口):只保留排队项与撤回/编辑/重排(Web 另有插到队首),
  // 底部「打断并执行 / 队列模式 / 插话优先 / 排队优先」按钮排与控制性/降级提示一律不得再出现。
  const queueBars = [
    ['Web', s.webQueue],
    ['RN', s.rnQueue],
    ['小程序', s.miniappQueue],
  ]
  const queueBarForbidden = [
    ['打断并执行控件', /interactionAllowed\(\s*['"]interruptAndRun['"]/],
    ['打断并执行 data 标记', /data-queue-op=["']interruptAndRun["']|queue-op-interrupt-and-run/],
    ['模式切换按钮', /data-queue-op=["']mode["']|queue-op-mode-|onModeChange\?\.\(/],
    [
      '模式标签/根属性',
      /data-queue-mode-label|data-queue-ops-mode|qk\(\s*['"]mode\.label['"]\s*\)/,
    ],
    ['模式降级句', /data-mode-degraded|queue-mode-degraded|degraded\.runtimeNoInterject/],
    ['模式/打断文案键', /qk\(\s*['"]interruptAndRun['"]\s*\)|qk\(\s*`mode\.\$\{|t\(\s*['"]mode\./],
  ]
  for (const [label, src] of queueBars) {
    for (const [what, re] of queueBarForbidden) {
      if (re.test(src)) {
        violations.push(
          `${label} 队列条重新出现${what}(底部按钮排已收口,对齐豆包/Trae/Qoder 只列排队项)`,
        )
      }
    }
  }

  const rnStreamBinding = extractRnStreamBinding(s.rnInput)
  if (!rnStreamBinding) {
    violations.push(
      'RN 流式主操作位未二选一(必须 sendInShellNode = streamingControllable ? stopButtonNode : sendButtonNode)',
    )
  }
  if (/styles\.sendCluster|hasDraft \? sendButtonNode/.test(s.rnInput)) {
    violations.push('RN 流式发送簇回潮(禁止 sendCluster / 草稿非空追加第二枚发送钮)')
  }
  if (
    !/returnKeyType=\{streamingControllable \? 'send' : 'default'\}/.test(s.rnInput) ||
    !/submitBehavior=\{streamingControllable \? 'submit' : 'newline'\}/.test(s.rnInput) ||
    !/onSubmitEditing=\{streamingControllable \? handleSubmit : undefined\}/.test(s.rnInput)
  ) {
    violations.push(
      'RN 流式态未把草稿跟进接到键盘发送键(returnKeyType/submitBehavior/onSubmitEditing 缺失)',
    )
  }
  const rnSendBtn = extractRnStreamButton(s.rnInput, 'send-button')
  const rnStopBtn = extractRnStreamButton(s.rnInput, 'stop-button')
  const rnStopStyle =
    extractRnStyle(s.rnInput, 'stopInShell') ||
    extractRnStyle(s.rnInput, 'sendInShell') ||
    extractRnStyle(s.rnInput, 'inShellButton')
  if (
    !rnSendBtn ||
    !rnSendBtn.includes('handleSubmit()') ||
    !rnSendBtn.includes('tokens.brand.ctaForeground')
  ) {
    violations.push('RN 空闲发送钮缺失(需触发 handleSubmit() + 品牌 CTA 前景色)')
  }
  const rnStopUsesBrandCta =
    rnStopBtn.includes('variant="default"') ||
    Boolean(rnStopStyle && rnStopStyle.includes('tokens.brand.cta'))
  if (
    !rnStopBtn ||
    !rnStopBtn.includes('onPress={onStop}') ||
    !rnStopUsesBrandCta ||
    !rnStopBtn.includes('tokens.brand.ctaForeground') ||
    rnStopBtn.includes('hasDraft') ||
    rnStopBtn.includes('stopSecondaryInShell') ||
    rnStopBtn.includes('surface.muted')
  ) {
    violations.push(
      'RN 停止钮未绑定 onStop 或改回草稿双态/非品牌主色(流式只允许一枚品牌 CTA 停止钮)',
    )
  }
  if (!rnStopUsesBrandCta) {
    violations.push(
      'RN 流式停止钮样式未对齐品牌 CTA(共享 Button variant="default" 或 tokens.brand.cta)',
    )
  }
  if (s.rnInput.includes('stopSecondaryInShell')) {
    violations.push('RN 输入框残留流式次级停止形态(stopSecondaryInShell/surface.muted)')
  }
  if (
    /rnHue\.sky\.dot|tokens\.aiInputGlow\.DEFAULT|tokens\.warning\.amber|tokens\.brandAccent|steerInShell|interruptInShell|streamActionDisabledInShell|steer-button|interrupt-and-send-button|onInterruptAndSend|onSteer/.test(
      s.rnInput,
    )
  ) {
    violations.push(
      'RN InputArea 重新出现旧三色按钮/旧 props(Steer 琥珀 / 打断并发送 紫罗兰 / Stop 天蓝)',
    )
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
  const queueBarStart = s.rnChatScreen.indexOf('<QueueInteractionBar')
  if (queueBarStart < 0) {
    violations.push('RN 输入框上方 QueueInteractionBar 缺失')
  } else {
    const queueBarCall = s.rnChatScreen.slice(
      queueBarStart,
      s.rnChatScreen.indexOf('/>', queueBarStart) + 2,
    )
    if (
      !queueBarCall.includes('onGuide={handleQueueGuide}') ||
      /\bonModeChange\b|\bonInterruptAndRun\b/.test(queueBarCall)
    ) {
      violations.push(
        'RN QueueInteractionBar 未接单条引导(onGuide)或回潮 onModeChange/onInterruptAndRun',
      )
    }
  }
  if (
    !/planQueuedSteer\(/.test(s.rnChatScreen) ||
    !/guideQueuedItem\b/.test(s.rnChatScreen) ||
    !/steerChatStream\(/.test(s.rnChatScreen) ||
    !/messageId:\s*streamingAssistantId/.test(s.rnChatScreen)
  ) {
    violations.push(
      'RN ChatScreen 未真实接线单条队列引导(缺 planQueuedSteer / guideQueuedItem / steerChatStream / messageId 寻址)',
    )
  }
  if (!/messageId:\s*aiMsg\.id/.test(s.rnChatScreen)) {
    violations.push(
      'RN 流请求 metadata 未携带 messageId:aiMsg.id(服务端 replayKey 无法定位 Steer 流)',
    )
  }
  if (!/isStreaming[\s\S]{0,400}enqueueRunningFollowUp\(text\)/.test(s.rnChatScreen)) {
    violations.push('RN ChatScreen 流式发送未统一先入队(enqueueRunningFollowUp(text) 缺失)')
  }

  // 共享层保留旧偏好解析(CLI/扩展仍用于读历史配置);聊天 UI 自 944458aa3b 起统一为
  // 「运行中发送一律入队 + 点队列项单条引导(onGuide/planQueuedSteer)」，禁止把全局模式选择器挂回设置页。
  if (!/FOLLOW_UP_MODE_STORAGE_KEY\s*=\s*['"]ihui\.chat\.followUpMode['"]/.test(s.sharedQueue)) {
    violations.push('共享层缺少 FOLLOW_UP_MODE_STORAGE_KEY 单一存储键')
  }
  if (
    !/FOLLOW_UP_MODE_UI_ORDER[^=]*=\s*\[[^\]]*['"]queue['"][^\]]*['"]steer['"]/.test(s.sharedQueue)
  ) {
    violations.push('共享层 FOLLOW_UP_MODE_UI_ORDER 缺失或顺序不是 queue → steer')
  }
  if (!/export function parseFollowUpMode\(/.test(s.sharedQueue)) {
    violations.push('共享层缺少 parseFollowUpMode(坏值回落 queue 的唯一解析)')
  }
  if (/chat-settings-follow-up-|FOLLOW_UP_MODE_UI_ORDER|setFollowUpQueueMode/.test(s.webSettings)) {
    violations.push(
      'Web 聊天设置页回潮「运行中发送消息」全局模式设置项(现设计为队列优先 + 单条队列引导)',
    )
  }
  if (
    /FOLLOW_UP_MODE_STORAGE_KEY|FOLLOW_UP_MODE_UI_ORDER|parseFollowUpMode|chat-settings-follow-up-/.test(
      s.rnSettings,
    )
  ) {
    violations.push('RN 聊天设置屏回潮全局跟进方式设置项(现设计为队列优先 + 单条队列引导)')
  }
  if (
    /FOLLOW_UP_MODE_STORAGE_KEY|followUpMode === 'steer'|dispatchRunningSteer/.test(s.rnChatScreen)
  ) {
    violations.push('RN ChatScreen 回潮全局 followUpMode 分流/私定存储键(应统一入队 + 单条引导)')
  }
  if (/FOLLOW_UP_MODE_STORAGE_KEY|isFollowUpMode\(/.test(s.miniappQueueHost)) {
    violations.push('小程序队列宿主回潮跟进方式偏好持久化(现设计为队列优先 + 单条队列引导)')
  }
  if (/reloadMode\(\)/.test(s.miniappChat)) {
    violations.push('小程序聊天页回潮全局跟进方式重读(应统一入队 + 单条引导)')
  }
  if (
    !/steerCapabilityOf\(runtimeInterjection\)/.test(s.rnChatScreen) ||
    !/event\.capabilities\?\.interjection/.test(s.rnChatScreen) ||
    !/typeof declared === 'boolean'/.test(s.rnChatScreen)
  ) {
    violations.push('RN 聊天页未消费 done 帧插话能力声明(单条引导准入判定需要真实能力)')
  }

  // 总管输入卡同族收口(2026-12-25 李总二次收口):流式主操作位同样只允许一枚 Stop;
  // 跟进排队走 Enter/键盘发送键(Web:submitOrQueue;RN:queueFollowUpNow),不得再并排第二枚发送钮。
  const masterWebShared = (s.masterWeb.match(/<ComposerSendStopActions\b/g) || []).length
  if (masterWebShared !== 1) {
    violations.push('Web 总管输入卡必须且只能复用一枚 ComposerSendStopActions')
  } else {
    const masterAt = s.masterWeb.indexOf('<ComposerSendStopActions')
    const masterEnd = s.masterWeb.indexOf('/>', masterAt)
    const masterCall = masterEnd > masterAt ? s.masterWeb.slice(masterAt, masterEnd + 2) : ''
    if (
      !masterCall.includes('isStreaming={isStreaming}') ||
      !masterCall.includes('onStop=') ||
      !masterCall.includes('sendTestId="master-composer-send"') ||
      !masterCall.includes('stopTestId="master-composer-stop"')
    ) {
      violations.push('Web 总管输入卡未把流式/停止与 master-composer 测试标记接到共享发送停止组件')
    }
  }
  if (
    /data-testid="master-composer-(?:send|stop|interrupt)"|master-composer-interrupt/.test(
      s.masterWeb,
    )
  ) {
    violations.push('Web 总管输入卡重新手写发送/停止/打断按钮(应只用 ComposerSendStopActions)')
  }
  if (
    /master-composer-interrupt|打断并发送/.test(s.masterWeb) ||
    !/onQueueFollowUp/.test(s.masterWeb) ||
    !/handleQueueFollowUp/.test(s.masterWeb) ||
    !/submitOrQueue/.test(s.masterWeb) ||
    !/isStreaming && value\.trim\(\)\.length > 0 && onQueueFollowUp/.test(s.masterWeb)
  ) {
    violations.push('Web 总管输入卡重新出现「打断并发送」或流式 Enter 未接队列跟进(submitOrQueue)')
  }
  const masterRnStream =
    /const sendInShellNode = streamingControllable \? stopButtonNode : sendButtonNode/.test(
      s.masterRn,
    )
  if (!masterRnStream) {
    violations.push(
      'RN 总管流式主操作位未二选一(必须 sendInShellNode = streamingControllable ? stopButtonNode : sendButtonNode)',
    )
  }
  if (/styles\.sendCluster|\{hasDraft && onQueueFollowUp/.test(s.masterRn)) {
    violations.push('RN 总管输入卡重新并排出现草稿发送钮(sendCluster/hasDraft && onQueueFollowUp)')
  }
  if (
    !/queueFollowUpNow/.test(s.masterRn) ||
    !/onSubmitEditing=\{loading && hasDraft && onQueueFollowUp \? queueFollowUpNow : undefined\}/.test(
      s.masterRn,
    ) ||
    !/submitBehavior=\{loading && hasDraft && onQueueFollowUp \? 'submit' : 'newline'\}/.test(
      s.masterRn,
    )
  ) {
    violations.push(
      'RN 总管输入卡未把流式草稿跟进接到键盘发送键(onSubmitEditing/submitBehavior 缺失)',
    )
  }
  const masterRnStop = extractRnStreamButton(s.masterRn, 'master-composer-stop')
  if (
    !masterRnStop ||
    !masterRnStop.includes('onPress={onStop}') ||
    !masterRnStop.includes('tk.brand.cta') ||
    masterRnStop.includes('hasDraft') ||
    masterRnStop.includes('tk.surface.muted')
  ) {
    violations.push(
      'RN 总管停止钮未绑定 onStop 或改回草稿双态/中性次级样式(应恒为品牌 CTA 唯一主操作)',
    )
  }
  if (
    /master-composer-interrupt|onInterruptAndSend|interruptInShell|rnCssLight\.info|brandAccent\.deep/.test(
      s.masterRn,
    ) ||
    !/onPress=\{\(\)\s*=>\s*(?:\{[\s\S]{0,160})?submitNow\(\)/.test(s.masterRn) ||
    !/testID="master-composer-send"/.test(s.masterRn)
  ) {
    violations.push('RN 总管输入卡重新出现紫罗兰/天蓝旧按钮或空闲发送钮接线缺失')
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
  if (
    !/followBar:\s*\{[\s\S]{0,160}position:\s*'absolute'[\s\S]{0,120}alignItems:\s*'center'/.test(
      s.rnFlow,
    )
  ) {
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
      stdio: ['ignore', 'pipe', 'pipe'],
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
      export const MASTER_COMPOSER_STREAM_SLOTS = ['stop'] as const`,
    webInput: `
      const toolsMenuItems = <div><VoiceNote conversationId={conversationId} variant="row" /></div>
      <QueueInteractionBar onGuide={(id) => guide(id)} />
      <div className="ai-input-toolbar-actions">
        <MemoRealtimeVoiceButton disabled={isStreaming} />
        <MemoModelSelector value={model} />
      </div>
      <ComposerSendStopActions
        isStreaming={isStreaming}
        canSend={canSend}
        onSend={() => void submitAndDismissLinkPreview()}
        onStop={onStop}
        sendLabel={sendLabel ?? t('send')}
        stopLabel={stopLabel ?? t('stop')}
      />`,
    webComposerFrame: `
      export function ComposerSendStopActions({ isStreaming, canSend, onSend, onStop, sendLabel, stopLabel, sendTestId = 'send-button', stopTestId = 'stop-button', streamSlot = MASTER_COMPOSER_STREAM_SLOTS[0] }) {
        return (
          <div className="ai-input-toolbar-send flex shrink-0 items-center gap-1">
            {isStreaming ? (
              <Tooltip content={stopLabel}>
                <Button variant="bare" type="button" onClick={onStop} className="relative bg-cta text-cta-foreground hover:bg-cta/90" aria-label={stopLabel} data-stream-slot={streamSlot} data-testid={stopTestId}>
                  <Square fill="currentColor" />
                  <LaserHaloRing active />
                </Button>
              </Tooltip>
            ) : (
              <Tooltip content={sendLabel}>
                <span className="inline-flex">
                  <Button variant="bare" type="button" onClick={onSend} disabled={!canSend} className={cn('ihui-send-action', canSend ? 'bg-cta text-cta-foreground hover:bg-cta/90' : '')} aria-label={sendLabel} data-testid={sendTestId}>
                    <Send />
                  </Button>
                </span>
              </Tooltip>
            )}
          </div>
        )
      }`,
    rnInput: `
      // toolbarRow
      <View style={styles.toolbarRow}>
        {micIconOnly ? <AudioLines size={16} /> : null}
        <View variant={micActive ? 'tertiary' : 'icon-muted'} size="icon" />
        {resolvedModelButtonNode}
        {sendInShellNode}
      </View>
      const sendButtonNode = <Button variant="default" testID="send-button" style={styles.sendInShell} onPress={() => { sendPlaneMotion.launch(); handleSubmit() }}><ArrowUp color={tokens.brand.ctaForeground} /></Button>
      const stopButtonNode = streamingControllable ? (
        <Button variant="default" testID="stop-button" style={styles.sendInShell} onPress={onStop}><Square color={tokens.brand.ctaForeground} fill={tokens.brand.ctaForeground} /></Button>
      ) : null
      const sendInShellNode = streamingControllable ? stopButtonNode : sendButtonNode
      returnKeyType={streamingControllable ? 'send' : 'default'}
      submitBehavior={streamingControllable ? 'submit' : 'newline'}
      onSubmitEditing={streamingControllable ? handleSubmit : undefined}
      const catChip = { maxWidth: 160 };
      const styles = {
        sendInShell: { width: 32, height: 32 },
      };`,
    rnChatBar: `const item = { key: 'voice-note' }; <VoiceNote hideTrigger visible={voiceNoteVisible} /><InputArea onStop={props.onStop} />`,
    rnChatScreen: `const p = <ChatInputBar onStop={stop} onSend={() => send()} />; const q = <QueueInteractionBar onGuide={handleQueueGuide} />; const guideQueuedItem = async (itemId) => { const plan = planQueuedSteer(sideQueue, itemId, {}); const sendSteer = await steerChatStream({ conversationId, messageId: streamingAssistantId, text: plan.item.text }) }; if (isStreaming) { enqueueRunningFollowUp(text) } metadata: { conversationId, messageId: aiMsg.id }; const c = steerCapabilityOf(runtimeInterjection); const declared = event.capabilities?.interjection; if (typeof declared === 'boolean') setRuntimeInterjection(declared)`,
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
    masterWeb: `const handleQueueFollowUp = () => {}; const submitOrQueue = () => { if (isStreaming && value.trim().length > 0 && onQueueFollowUp) { handleQueueFollowUp(); return } submit() }; const a = onQueueFollowUp; <ComposerSendStopActions isStreaming={isStreaming} canSend={canSubmit} onSend={submit} onStop={() => onStop?.()} sendLabel={sendAriaLabel} stopLabel={stopAriaLabel} sendTestId="master-composer-send" stopTestId="master-composer-stop" />`,
    masterRn: `const queueFollowUpNow = () => onQueueFollowUp(); const stopButtonNode = streamingControllable ? (
      <Button testID="master-composer-stop" style={[styles.sendInShell, { backgroundColor: tk.brand.cta }]} onPress={onStop}><Square color={tk.brand.ctaForeground} /></Button>
    ) : null; const sendButtonNode = <Button testID="master-composer-send" onPress={() => submitNow()} />; const sendInShellNode = streamingControllable ? stopButtonNode : sendButtonNode; const d = tk.brand.cta; onSubmitEditing={loading && hasDraft && onQueueFollowUp ? queueFollowUpNow : undefined} submitBehavior={loading && hasDraft && onQueueFollowUp ? 'submit' : 'newline'}`,
    masterWebPanel: `const p = <WebMasterComposer onStop={stop} onQueueFollowUp={queueFollowUp} />`,
    masterRnScreen: `const p = <SharedMasterScreen onStop={() => chat.stop()} onQueueFollowUp={(text) => { pendingFollowUpRef.current = text }} />`,
    masterMiniapp: `const p = <SharedMasterScreen onStop={() => chat.stop()} onQueueFollowUp={(text) => { pendingFollowUpRef.current = text }} />`,
    webQueue: `export function QueueInteractionBar() { return <div data-queue-ops="1"><button data-queue-op="reorderHandle" /><button data-queue-op="undo" /><button data-queue-op="edit" /></div> }`,
    rnQueue: `export function QueueInteractionBar() { return <View testID="queue-interaction-bar"><Button testID="queue-op-undo-x" /><Button testID="queue-op-edit-x" /></View> }`,
    miniappQueue: `export default function QueueInteractionBar() { return <View data-testid="queue-interaction-bar"><View data-testid="queue-op-undo-x" /></View> }`,
    sharedQueue: `export const FOLLOW_UP_MODE_STORAGE_KEY = 'ihui.chat.followUpMode' as const
export const FOLLOW_UP_MODE_UI_ORDER = ['queue', 'steer'] as const
export function parseFollowUpMode(v: unknown) { return v === 'steer' ? 'steer' : 'queue' }`,
    webSettings: `const theme = useTheme(); const d = <SelectableCard data-testid="chat-settings-theme-dark" />`,
    rnSettings: `const theme = useTheme(); const d = <Pressable testID="chat-settings-theme-dark" />`,
    miniappQueueHost: `const sideQueue = createSideQueueHost({ onGuide: handleSideQueueGuide })`,
    miniappChat: `useDidShow(() => { loadAgent() })`,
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
          "{micIconOnly ? <AudioLines size={16} /> : null}\n        <View variant={micActive ? 'tertiary' : 'icon-muted'} size=\"icon\" />\n        {resolvedModelButtonNode}",
          "{resolvedModelButtonNode}\n        {micIconOnly ? <AudioLines size={16} /> : null}\n        <View variant={micActive ? 'tertiary' : 'icon-muted'} size=\"icon\" />",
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
      'RN 流式主操作位漏掉 stopButtonNode',
      {
        ...base,
        rnInput: base.rnInput.replace(
          'const sendInShellNode = streamingControllable ? stopButtonNode : sendButtonNode',
          'const sendInShellNode = streamingControllable ? null : sendButtonNode',
        ),
      },
      1,
    ],
    [
      'Web 流式分支重新并排出现发送按钮',
      {
        ...base,
        webComposerFrame: base.webComposerFrame.replace(
          '<LaserHaloRing active />',
          '<LaserHaloRing active /><Button type="button" data-testid={sendTestId} />',
        ),
      },
      1,
    ],
    [
      'Web 共享停止钮丢失 onStop 接线',
      {
        ...base,
        webComposerFrame: base.webComposerFrame.replace('onClick={onStop}', 'onClick={() => {}}'),
      },
      1,
    ],
    [
      'Web 总管输入卡手写第二套停止钮',
      {
        ...base,
        masterWeb: base.masterWeb.replace(
          '<ComposerSendStopActions ',
          '<button data-testid="master-composer-stop" /><ComposerSendStopActions ',
        ),
      },
      1,
    ],
    [
      'RN 流式态重新用 sendCluster 并排发送+停止',
      {
        ...base,
        rnInput: base.rnInput.replace(
          'const sendInShellNode = streamingControllable ? stopButtonNode : sendButtonNode',
          'const sendInShellNode = streamingControllable ? (<View style={styles.sendCluster}>{hasDraft ? sendButtonNode : null}{stopButtonNode}</View>) : sendButtonNode',
        ),
      },
      1,
    ],
    [
      'RN 流式态漏掉键盘发送接线',
      {
        ...base,
        rnInput: base.rnInput.replace(
          "      submitBehavior={streamingControllable ? 'submit' : 'newline'}\n",
          '',
        ),
      },
      1,
    ],
    [
      'RN Stop 去掉品牌 CTA 默认变体/回退旧天蓝色',
      {
        ...base,
        rnInput: base.rnInput.replace(
          'variant="default" testID="stop-button"',
          'variant="ghost" testID="stop-button"',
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
      {
        ...base,
        rnChatScreen: base.rnChatScreen.replace('<ChatInputBar ', '<ChatInputBar onSteer={x} '),
      },
      1,
    ],
    [
      'RN ChatScreen 未接线单条队列引导',
      { ...base, rnChatScreen: base.rnChatScreen.replace(/steerChatStream\(/, 'fakeSteer(') },
      1,
    ],
    [
      'RN 队列条重新出现打断并执行按钮',
      {
        ...base,
        rnQueue: base.rnQueue.replace(
          '</View>',
          '<Button testID="queue-op-interrupt-and-run" /></View>',
        ),
      },
      1,
    ],
    [
      'Web 队列条重新出现模式切换按钮',
      {
        ...base,
        webQueue: base.webQueue.replace(
          '</div>',
          '<button data-queue-op="mode" data-mode="steer" /></div>',
        ),
      },
      1,
    ],
    [
      '小程序队列条重新出现模式切换按钮',
      {
        ...base,
        miniappQueue: base.miniappQueue.replace(
          '</View>',
          '<View data-testid="queue-op-mode-steer" /></View>',
        ),
      },
      1,
    ],
    [
      'Web 队列条重新出现降级句',
      {
        ...base,
        webQueue: base.webQueue.replace('</div>', '<span data-mode-degraded="x" /></div>'),
      },
      1,
    ],
    [
      'Web 总管流式分支重新并排发送按钮',
      {
        ...base,
        masterWeb: base.masterWeb.replace(
          '<ComposerSendStopActions ',
          '<button data-testid="master-composer-send" /><ComposerSendStopActions ',
        ),
      },
      1,
    ],
    [
      'Web 总管流式 Enter 未接队列(删 submitOrQueue)',
      {
        ...base,
        masterWeb: base.masterWeb.replace(/submitOrQueue/g, 'submitNowOnly'),
      },
      1,
    ],
    [
      'RN 总管停止钮回退草稿双态/中性次级',
      {
        ...base,
        masterRn: base.masterRn.replace(
          '{ backgroundColor: tk.brand.cta }',
          '{ backgroundColor: loading && hasDraft ? tk.surface.muted : tk.brand.cta }',
        ),
      },
      1,
    ],
    [
      'RN 总管流式键盘排队接线缺失',
      {
        ...base,
        masterRn: base.masterRn.replace(
          'onSubmitEditing={loading && hasDraft && onQueueFollowUp ? queueFollowUpNow : undefined} ',
          '',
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
    [
      'Web 设置页回潮全局跟进方式选择器',
      {
        ...base,
        webSettings: `const followUpMode = useChatStore((s) => s.followUpQueueMode); const setFollowUpMode = useChatStore((s) => s.setFollowUpQueueMode); {FOLLOW_UP_MODE_UI_ORDER.map((mode) => <SelectableCard data-testid={\`chat-settings-follow-up-\${mode}\`} />)}`,
      },
      1,
    ],
    [
      'RN 设置屏回潮全局跟进方式设置',
      {
        ...base,
        rnSettings: `const key = FOLLOW_UP_MODE_STORAGE_KEY; AsyncStorage.getItem(FOLLOW_UP_MODE_STORAGE_KEY)`,
      },
      1,
    ],
    [
      'RN ChatScreen 回潮全局 followUpMode 分流/私定存储键',
      {
        ...base,
        rnChatScreen:
          `const FOLLOW_UP_MODE_STORAGE_KEY = 'ihui.chat.followUpMode'; if (followUpMode === 'steer') dispatchRunningSteer(text);` +
          base.rnChatScreen,
      },
      1,
    ],
    [
      'RN QueueInteractionBar 回潮 onModeChange',
      {
        ...base,
        rnChatScreen: base.rnChatScreen.replace(
          '<QueueInteractionBar onGuide={handleQueueGuide} />',
          '<QueueInteractionBar onModeChange={setMode} />',
        ),
      },
      1,
    ],
    [
      'RN 流式发送回潮 dispatchRunningSteer 不再统一入队',
      {
        ...base,
        rnChatScreen: base.rnChatScreen.replace(
          'enqueueRunningFollowUp(text)',
          'dispatchRunningSteer(text)',
        ),
      },
      1,
    ],
    [
      '小程序宿主回潮全局跟进方式持久化',
      {
        ...base,
        miniappQueueHost: `const raw = Taro.getStorageSync(FOLLOW_UP_MODE_STORAGE_KEY); if (isFollowUpMode(raw)) Taro.setStorageSync(FOLLOW_UP_MODE_STORAGE_KEY, raw)`,
      },
      1,
    ],
    [
      '小程序聊天页回潮全局跟进方式重读',
      {
        ...base,
        miniappChat: `useDidShow(() => { reloadMode(); loadAgent() })`,
      },
      1,
    ],
    [
      'RN ChatScreen 写死插话能力未声明',
      {
        ...base,
        rnChatScreen: base.rnChatScreen.replace(
          'steerCapabilityOf(runtimeInterjection)',
          'steerCapabilityOf(undefined)',
        ),
      },
      1,
    ],
    [
      '仅改 Web 设置页不同步 RN 设置屏',
      { files: ['apps/web/app/(main)/chat/settings/page.tsx'] },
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
      console.error(
        `✗ 自测失败:${name} 期望${want ? '拦' : '放'} 实得:${violations.join(' | ') || '通过'}`,
      )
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
