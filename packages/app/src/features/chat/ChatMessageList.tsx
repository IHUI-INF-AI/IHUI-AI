// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { FlatList, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import {
  STROKE_WIDTH,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import {
  canComputeJumpVisibility,
  computeJumpVisibility,
  initialStreamFollowState,
  JUMP_FAR_THRESHOLD,
  readScrollEventTop,
  readScrollJumpGeometry,
  reduceStreamFollowOnReachBottom,
  reduceStreamFollowOnScroll,
  resetStreamFollowForNewRound,
  shouldStickToBottom,
  type JumpVisibility,
  type ScrollJumpReading,
  type StreamFollowState,
} from '@ihui/shared/chat'
import { stripInlineMarkdown } from '@ihui/shared/utils/strip-inline-markdown'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ChatScreenMessage, TFunction } from '../../types'

import { AppImage, AppModal, Button, Tappable } from '@ihui/ui-native'
/**
 * 块 2:AI 聊天消息列表 —— 跨端共享(纯展示,零平台 API)
 *
 * 冻结语义(与 A3 spec §2.2 逐条对应):
 * ① keyExtractor=(item)=>item.id;renderItem({item,index});不排序、不过滤
 * ② 流式末条 assistant 且正文为空才追加 thinking 占位
 * ③ 默认气泡 delayLongPress=500
 * ④ 图片点击内置全屏 Modal
 * ⑤ 三反引号代码块展开/复制(复制只走 onCopyText)
 * ⑥ reasoning 折叠,默认收起
 */

export interface ChatMessageListProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  /** 顺序即渲染顺序,组件内不得排序/过滤 */
  data: readonly ChatScreenMessage[]
  isStreaming?: boolean
  /** 富内容覆盖;传入时逐项渲染,组件只负责宿主语义 */
  renderItem?: (item: ChatScreenMessage, index: number) => ReactNode
  /** 按行 id 锚定的条尾节点(声明式数据;共享层按 item.id 取用,不做业务判断) */
  tailNodes?: ReadonlyMap<string, ReactNode>
  /** 锚不到任何行的条尾节点(共享层落在列表尾) */
  orphanTailNode?: ReactNode
  /** 列表头节点(声明式;共享层只负责挂载位置) */
  headerNode?: ReactNode
  renderFooter?: () => ReactNode
  /** 流式末条占位节点;不传用内置 thinking 占位 */
  thinkingNode?: ReactNode
  showThinkingPlaceholder?: boolean
  onLongPressMessage?: (item: ChatScreenMessage, index: number) => void
  onMessageRef?: (id: string, node: View | null) => void
  onListRef?: (ref: FlatList<ChatScreenMessage> | null) => void
  /** 复制代码块正文;不传则复制按钮不渲染 */
  onCopyText?: (text: string) => void
  itemSeparator?: ReactNode | null
  style?: StyleProp<ViewStyle>
  contentContainerStyle?: StyleProp<ViewStyle>
  /** 小程序 rn-compat 列表样式名(小端 CSS 承载高度/滚动域);RN 忽略 */
  className?: string
  /** 小程序滚动锚(与页内 scrollTop 状态同源);RN 忽略 */
  scrollTop?: number
  /** 小程序滚动动画开关;RN 忽略 */
  scrollWithAnimation?: boolean
  /**
   * D3(2026-11-12):流式贴底开关。默认关 —— 既有宿主行为零变化;
   * RN 聊天屏显式传入,根治"流式输出不跟底、新内容长在视口下方看不见"。
   */
  followStream?: boolean
  /**
   * 滚动事件入口(宿主注入)。两种事件形状(原生的 contentOffset / 小程序的 detail)
   * 由 `readScrollEventTop` 收口,本层不写平台分支。
   *
   * 为什么必须由宿主给:本组件是"纯展示、零平台 API",自己不发滚动事件;
   * 而 followStream 若只拿到"内容在长"这一条信息,判据就永远认为用户在底部 ⇒
   * 流式中每帧拽底、用户根本滑不动(那正是第一版的缺陷)。
   */
  onScroll?: (event: unknown) => void
  /** 到达底部(onEndReached 一族)⇒ 恢复跟随。 */
  onEndReached?: () => void
  /**
   * 跳顶 / 跳到最新浮层所需的读数上报(2026-11-26 加,缺省不报 ⇒ 既有宿主一字不变)。
   *
   * 为什么是"上报给宿主画"而不是本层自己画:本层是纯展示、零平台 API 的列表,
   * 浮动箭头的盒子与定位属宿主壳层职责(RN 侧 HomeScreen/AgentScreen 的
   * ScrollJumpButton 就画在屏层),在本层包一层 absolute 容器会撬动既有布局。
   *
   * visibility 为 null 表示**本端取不到完整几何**(小程序 ScrollView 不供给视口高)
   * ⇒ 宿主必须降级为"只用滚动位置 + 用户上滚意图"这条可靠事实,不得按 0 距离判定。
   * 事件形状折算唯一收口在 `readScrollJumpGeometry`,判据唯一真相源在 `computeJumpVisibility`。
   */
  onScrollGeometry?: (reading: ScrollJumpReading, visibility: JumpVisibility | null) => void
}

export interface ChatMessageBubbleProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  item: ChatScreenMessage
  /** 最后一条 assistant 且流式中:正文为空时显示 thinking 占位 */
  isLastAi?: boolean
  onLongPress?: () => void
  onCopyText?: (text: string) => void
}

type RichSegment =
  | { kind: 'text'; value: string }
  | { kind: 'code'; value: string; lang: string }
  | { kind: 'image'; uri: string }

const CODE_FENCE = /```([a-zA-Z0-9+-]*)\n?([\s\S]*?)```/g
const IMAGE_MARK = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g

/** 正文切分:代码块优先,其余段再切 markdown 图片。 */
function splitRichContent(content: string): RichSegment[] {
  const out: RichSegment[] = []
  let cursor = 0
  CODE_FENCE.lastIndex = 0
  let match: RegExpExecArray | null = CODE_FENCE.exec(content)
  while (match !== null) {
    if (match.index > cursor) pushText(out, content.slice(cursor, match.index))
    out.push({ kind: 'code', value: match[2] ?? '', lang: match[1] ?? '' })
    cursor = match.index + match[0].length
    match = CODE_FENCE.exec(content)
  }
  if (cursor < content.length) pushText(out, content.slice(cursor))
  return out.length > 0 ? out : [{ kind: 'text', value: content }]
}

function pushText(out: RichSegment[], text: string) {
  if (!text) return
  // 只处理**本次传入的这一片**:pushText 会被 splitRichContent 多次调用,遍历整个 out
  // 会把前面已处理的文本段重复去标记(而且那是 O(n²))。
  const before = out.length
  let cursor = 0
  IMAGE_MARK.lastIndex = 0
  let match: RegExpExecArray | null = IMAGE_MARK.exec(text)
  while (match !== null) {
    if (match.index > cursor) out.push({ kind: 'text', value: text.slice(cursor, match.index) })
    out.push({ kind: 'image', uri: match[1]! })
    cursor = match.index + match[0].length
    match = IMAGE_MARK.exec(text)
  }
  if (cursor < text.length) out.push({ kind: 'text', value: text.slice(cursor) })
  // 纯文本段去行内标记:本气泡没有富文本渲染器,`**加粗**` 的星号会原样露出来。
  for (let i = before; i < out.length; i++) {
    const seg = out[i]
    if (seg !== undefined && seg.kind === 'text') {
      out[i] = { kind: 'text', value: stripInlineMarkdown(seg.value) }
    }
  }
}

export function ChatMessageBubble({
  t,
  colorScheme = 'light',
  item,
  isLastAi = false,
  onLongPress,
  onCopyText,
}: ChatMessageBubbleProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [openCode, setOpenCode] = useState<Record<number, boolean>>({})
  const [previewUri, setPreviewUri] = useState<string | null>(null)
  const [reasoningOpen, setReasoningOpen] = useState(false)

  const isUser = item.role === 'user'
  const reasoning = (item as ChatScreenMessage & { reasoning?: string }).reasoning
  const content = item.content || (isLastAi ? t('chat.thinking') : '')
  const segments = useMemo(() => splitRichContent(content), [content])

  return (
    <View style={isUser ? styles.rowUser : styles.rowAi}>
      <Tappable
        accessibilityRole="button"
        delayLongPress={500}
        onLongPress={onLongPress}
        disabled={onLongPress === undefined}
        style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAi]}
      >
        {reasoning ? (
          <Button
            variant="ghost"
            size="mini"
            onPress={() => setReasoningOpen((v) => !v)}
            style={styles.reasoningToggle}
          >
            <Text style={styles.reasoningToggleText}>
              {reasoningOpen
                ? t('ai.chatMessageItem.collapse')
                : t('ai.chatMessageItem.thinkingProcess')}
            </Text>
          </Button>
        ) : null}
        {reasoning && reasoningOpen ? <Text style={styles.reasoningBody}>{reasoning}</Text> : null}

        {segments.map((seg, i) => {
          if (seg.kind === 'code') {
            const expanded = openCode[i] === true
            return (
              <View key={`code-${i}`} style={styles.codeWrap}>
                <View style={styles.codeHead}>
                  <Text style={styles.codeLang}>{seg.lang || 'code'}</Text>
                  {onCopyText ? (
                    <Button variant="ghost" size="mini" onPress={() => onCopyText(seg.value)}>
                      <Text style={styles.codeAction}>{t('ai.chatMessageItem.copy')}</Text>
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="mini"
                    onPress={() => setOpenCode((prev) => ({ ...prev, [i]: !expanded }))}
                  >
                    <Text style={styles.codeAction}>
                      {expanded ? t('ai.chatMessageItem.collapse') : t('ai.tishi.view')}
                    </Text>
                  </Button>
                </View>
                {expanded ? <Text style={styles.codeBody}>{seg.value}</Text> : null}
              </View>
            )
          }
          if (seg.kind === 'image') {
            return (
              <Tappable
                key={`img-${i}`}
                onPress={() => setPreviewUri(seg.uri)}
                accessibilityRole="imagebutton"
                accessibilityLabel={t('chat.imagePreviewA11y')}
              >
                <AppImage source={{ uri: seg.uri }} style={styles.image} resizeMode="cover" />
              </Tappable>
            )
          }
          return (
            <Text
              key={`txt-${i}`}
              style={[styles.bubbleText, isUser ? styles.bubbleUserText : null]}
            >
              {seg.value}
            </Text>
          )
        })}
      </Tappable>

      {previewUri !== null ? (
        <AppModal visible variant="fade" onRequestClose={() => setPreviewUri(null)}>
          <Tappable
            style={styles.fullscreen}
            feedback={false}
            onPress={() => setPreviewUri(null)}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            accessibilityViewIsModal
            onAccessibilityEscape={() => setPreviewUri(null)}
          >
            <AppImage
              source={{ uri: previewUri }}
              style={styles.fullscreenImage}
              resizeMode="contain"
            />
          </Tappable>
        </AppModal>
      ) : null}
    </View>
  )
}

export function ChatMessageList({
  t,
  colorScheme = 'light',
  data,
  isStreaming = false,
  renderItem,
  tailNodes,
  orphanTailNode,
  headerNode,
  renderFooter,
  thinkingNode,
  showThinkingPlaceholder = true,
  onLongPressMessage,
  onMessageRef,
  onListRef,
  onCopyText,
  itemSeparator,
  style,
  contentContainerStyle,
  className,
  scrollTop,
  scrollWithAnimation,
  followStream,
  onScroll,
  onEndReached,
  onScrollGeometry,
}: ChatMessageListProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const listRef = useRef<FlatList<ChatScreenMessage> | null>(null)
  // 浮层上报的跨阈值记忆('1u'/'0u' = 本端取不到距底读数,只有顶部档)
  const jumpKeyRef = useRef<string>('')
  // D3(2026-11-12,rn/miniapp 流式不跟底根治):followStream 贴底。默认关(不影响任何既有宿主),
  // 由 RN 聊天屏显式传入。
  //
  // 判据不在本文件,走 `@ihui/shared/chat` 的 stream-follow(与小程序同一条真相源):
  // 「回退即交还滚动权、触底即恢复、内容增长才贴底」。第一版只做无条件 scrollToEnd,
  // 结果是用户流式中上滑读历史时被每一帧拽回底部 —— 那正是 web 端 scroll-authority 早已修过、
  // 而移动两端当时还没有的那一格。宿主事件形状差异(原生 contentOffset / 小程序 detail)
  // 由 readScrollEventTop 一处收口,本层不写平台分支。
  //
  // 本组件"纯展示、零平台 API"的冻结语义不破:onScroll/onEndReached 都是 RN 组件 props。
  const [follow, setFollow] = useState<StreamFollowState>(initialStreamFollowState)
  // 会话身份(首条消息 id)。它一变 = 换了一屏内容,上一轮"用户上翻"的账目必须作废 ——
  // 否则新会话的第一段流式内容会长在视口下方,而理由是"用户在上一屏上翻过"。
  const firstRowId = data[0]?.id ?? ''
  const sessionIdRef = useRef(firstRowId)
  const sessionChanged = sessionIdRef.current !== firstRowId
  if (sessionChanged) {
    sessionIdRef.current = firstRowId
  }

  // 宿主自带的 onScroll / onEndReached 由本层**先记账再转交** —— 滚动权账目是本组件的能力,
  // 宿主自己的滚动副作用(渐变蒙层、懒加载)不能因为挂了这个能力就丢掉。
  const handleListScroll = (event: unknown) => {
    if (followStream === true) {
      const top = readScrollEventTop(event)
      if (top !== null) setFollow((prev) => reduceStreamFollowOnScroll(prev, top))
    }
    // 浮层读数:与 follow 账目并列的第二把尺,同样"跨阈值才上报"(滚动每帧都进这里,
    // 无脑 setState 会让整列消息跟着重渲染 —— web 侧 use-message-list-scroll 同源纪律)。
    if (onScrollGeometry !== undefined) {
      const reading = readScrollJumpGeometry(event)
      if (reading !== null) {
        const visibility = canComputeJumpVisibility(reading) ? computeJumpVisibility(reading) : null
        const key = visibility
          ? `${visibility.isFarFromTop ? 1 : 0}${visibility.isFarFromBottom ? 1 : 0}`
          : `${reading.scrollTop > JUMP_FAR_THRESHOLD ? 1 : 0}u`
        if (key !== jumpKeyRef.current) {
          jumpKeyRef.current = key
          onScrollGeometry(reading, visibility)
        }
      }
    }
    onScroll?.(event)
  }
  const handleReachBottom = () => {
    if (followStream === true) setFollow((prev) => reduceStreamFollowOnReachBottom(prev))
    onEndReached?.()
  }

  // 贴底触发:只看末条内容签名(正文长 + 思考长)。整份 data 进依赖会让 effect 每帧重跑,
  // 而那些重跑除了算出一个相同的签名之外什么也不做。
  const lastRow = data.length > 0 ? data[data.length - 1] : undefined
  const lastRowReasoning = (lastRow as { reasoning?: string } | undefined)?.reasoning
  const followSig = `${firstRowId}|${data.length}:${lastRow?.content?.length ?? 0}:${
    typeof lastRowReasoning === 'string' ? lastRowReasoning.length : 0
  }`
  const lastFollowSigRef = useRef<string | null>(null)
  useEffect(() => {
    if (followStream !== true) return
    // 切会话时**先复位再看签名**:复位在渲染期已算出(sessionChanged),这里是落地。
    // 顺序反了(先去重签名再复位)会让新会话的第一拍被当成"内容没变"整段跳过。
    if (sessionChanged) setFollow(resetStreamFollowForNewRound())
    if (lastFollowSigRef.current === followSig) return
    lastFollowSigRef.current = followSig
    const state = sessionChanged ? resetStreamFollowForNewRound() : follow
    if (!shouldStickToBottom(state, isStreaming)) return
    listRef.current?.scrollToEnd({ animated: false })
  }, [followStream, followSig, follow, isStreaming, sessionChanged])

  const last = data.length > 0 ? data[data.length - 1] : undefined
  const showThinking =
    showThinkingPlaceholder &&
    isStreaming &&
    last !== undefined &&
    last.role === 'assistant' &&
    last.content === '' &&
    // 默认气泡自身已按同一判据显示 thinking(见 ChatMessageBubble),此处在
    // 「自定义渲染器」或「显式 thinkingNode」时才追加,避免同屏两坨占位。
    (renderItem !== undefined || thinkingNode !== undefined)

  const renderRow = ({ item, index }: { item: ChatScreenMessage; index: number }) => {
    const isLastAi = item.role === 'assistant' && isStreaming && index === data.length - 1
    const setRef = (el: View | null) => {
      if (onMessageRef) onMessageRef(item.id, el)
    }
    return (
      <View ref={setRef}>
        {renderItem ? (
          <>{renderItem(item, index)}</>
        ) : (
          <ChatMessageBubble
            t={t}
            colorScheme={colorScheme}
            item={item}
            isLastAi={isLastAi}
            onLongPress={
              onLongPressMessage === undefined ? undefined : () => onLongPressMessage(item, index)
            }
            onCopyText={onCopyText}
          />
        )}
        {tailNodes?.get(item.id) ?? null}
      </View>
    )
  }

  // rn-compat 专用透传(className / scrollTop / scrollWithAnimation):RN 侧落到 ScrollView
  // 的未知属性上会被忽略,小程序侧由 rn-compat 的列表宿主承接。
  const compatProps = { className, scrollTop, scrollWithAnimation }

  return (
    <FlatList
      ref={(ref) => {
        listRef.current = ref
        onListRef?.(ref)
      }}
      style={[styles.list, style]}
      {...compatProps}
      data={data}
      keyExtractor={(item) => item.id}
      renderItem={renderRow}
      ItemSeparatorComponent={
        itemSeparator !== undefined && itemSeparator !== null
          ? () => <>{itemSeparator}</>
          : () => <View style={styles.listGap} />
      }
      contentContainerStyle={[styles.listContent, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      // D3:滚动权账目的两个入口。只在 followStream 宿主上挂,既有宿主(群聊/直播等)行为零变化;
      // 兼容层的 FlatList 已把 onScroll 透传给滚动视图、onEndReached 映射到"到低"回调。
      onScroll={followStream === true || onScroll !== undefined ? handleListScroll : undefined}
      onEndReached={
        followStream === true || onEndReached !== undefined ? handleReachBottom : undefined
      }
      onEndReachedThreshold={0.2}
      ListHeaderComponent={headerNode === undefined ? undefined : () => <>{headerNode}</>}
      ListFooterComponent={() => (
        <>
          {orphanTailNode ?? null}
          {renderFooter ? renderFooter() : null}
          {showThinking
            ? (thinkingNode ?? (
                <View style={styles.thinkingRow}>
                  <Text style={styles.thinkingText}>{t('chat.thinking')}</Text>
                </View>
              ))
            : null}
        </>
      )}
    />
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    list: { flex: 1 },
    listContent: { paddingHorizontal: rnSpacingFor.pagePadX, paddingVertical: rnSpacing.sm },
    listGap: { height: rnSpacingFor.gap },
    rowUser: { alignItems: 'flex-end' },
    rowAi: { alignItems: 'flex-start' },
    bubble: {
      maxWidth: '82%',
      borderRadius: rnRadius['2xl'],
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    bubbleUser: { backgroundColor: tk.brand.cta },
    bubbleAi: { backgroundColor: tk.surface.muted },
    bubbleText: {
      fontSize: rnType.body.size,
      color: tk.text.primary,
      lineHeight: rnType.strong.lineHeight,
    },
    bubbleUserText: { color: tk.brand.ctaForeground },
    reasoningToggle: { paddingVertical: rnSpacing['2xs'] },
    reasoningToggleText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    reasoningBody: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
      marginBottom: rnSpacing.xs,
    },
    codeWrap: {
      marginVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.card,
      borderWidth: STROKE_WIDTH.hairline,
      borderColor: tk.stroke.default,
      overflow: 'hidden',
    },
    codeHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
    },
    codeLang: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    codeAction: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.brand.DEFAULT,
    },
    codeBody: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.label.size,
      color: tk.text.primary,
    },
    image: { width: 160, height: 120, borderRadius: rnRadiusFor.popover },
    fullscreen: {
      flex: 1,
      // 全屏看图取 surface.dark(随主题的不透明深色画布),不写死 rgba 第二份真相
      backgroundColor: tk.surface.dark,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fullscreenImage: { width: '100%', height: '80%' },
    thinkingRow: { paddingVertical: rnSpacing.sm },
    thinkingText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
