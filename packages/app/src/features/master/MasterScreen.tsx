// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { History, Plus, Send, Trash2, X } from 'lucide-react-native'
import { buildPageAssistPrompt } from '@ihui/shared/chat/page-assist'
import { BackChevron } from '../../components/BackChevron'
import { getTokens } from '../../theme/tokens'
import { createMasterStyles } from './master-styles'
import { GlassHeader } from '../../components/GlassHeader'

/** 总管对话里的一条气泡。网络与持久化在宿主,屏内只管画。 */
export interface MasterChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  /** 失败回执不是正文:渲染成弱化斜体,不冒充总管说的话 */
  error?: boolean
}

/** 会话抽屉里的一行。字段与后端 /chat/sessions 的投影一一对应,不二次改名。 */
export interface MasterSessionSummary {
  sessionId: string
  title: string
  lastMessage: string
  updatedAt?: string
}

/**
 * 「AI 总管」跨端共享屏(2026-12-04 立)。
 *
 * 为什么下沉到这里:web 端已有完整总管(`components/master/*` + ai-service
 * `master_chat.py`),RN 与小程序此前完全没有入口 —— 三端一致是项目硬约束,
 * 而各写一份必然漂移。本屏只做渲染,数据/鉴权/会话 ID 由各宿主注入:
 * 两条端只是同一个屏的两个接线口,状态层见同目录 use-master-chat.ts。
 *
 * 刻意不做流式:RN/小程序的 SSE 能力参差,先用一次性回复把"能问、能答、
 * 能翻历史、能删会话"这条主链跑通;流式是增强不是前提。
 */
export interface SharedMasterScreenProps {
  colorScheme?: 'light' | 'dark'
  /** 总管显示名;缺省「总管」(web 端默认同一个词,用户改过名则由宿主取回) */
  masterName?: string
  messages: MasterChatMessage[]
  sending: boolean
  errorText?: string
  onSend: (text: string) => void
  onNewSession: () => void
  onBack?: () => void
  /** 空态引导:宿主可按本端取词覆盖,缺省为与 web 同源的三句中文 */
  welcomeLines?: string[]
  placeholder?: string
  sendLabel?: string
  newSessionLabel?: string
  /** 列表底部留白(宿主底部 Tab 会遮住最后一条时由宿主补) */
  listBottomInset?: number
  // ── 会话历史(2026-12-04)──
  sessions?: MasterSessionSummary[]
  sessionsLoading?: boolean
  currentSessionId?: string | null
  onOpenSession?: (sessionId: string) => void
  onDeleteSession?: (sessionId: string) => void
  onRefreshSessions?: () => void
  /** 挂载即回放上次会话时为 true:此时给"正在读回上次对话",不冒充空态 */
  restoring?: boolean
  historyLabel?: string
  emptySessionsLabel?: string
  // ── 来源页感知(2026-12-05)──
  // 移动端没有 Web 那种常驻侧栏,用户的真实路径是"从某一页跳进来问";
  // 宿主从导航栈把上一页解析后传进来,这里只负责显示与回填提示词。
  /** 来源页中文名(如「订单」),由宿主解析;为空则不显示感知条 */
  originPageName?: string | null
  /** 来源页记录号(如订单号);有它时显示「订单 #12345」 */
  originEntityId?: string | null
  /** 来源页路由(写进提示词给 AI 定位,如 /orders/12345) */
  originPathname?: string | null
}

const DEFAULT_WELCOME = [
  '你专心做你的,有进展或需要你拿主意的事,我会回来找你。',
  '可以这样开口:看看我现在有哪些智能体。',
  '也可以说:建一个专写小红书文案的智能体。',
]

/**
 * 会话时间:当天只给时:分,跨天给月/日。Intl 在小程序 iOS 上可能被裁,
 * 取不到就返回空串 —— 少一个时间戳不该让整行渲染失败。
 */
function formatSessionTime(iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    const now = new Date()
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    return new Intl.DateTimeFormat('zh-CN', sameDay
      ? { hour: '2-digit', minute: '2-digit', hour12: false }
      : { month: '2-digit', day: '2-digit' }).format(date)
  } catch {
    return ''
  }
}

export function MasterScreen({
  colorScheme,
  masterName = '总管',
  messages,
  sending,
  errorText,
  onSend,
  onNewSession,
  onBack,
  welcomeLines = DEFAULT_WELCOME,
  placeholder = '跟总管说点什么…',
  sendLabel = '发送',
  newSessionLabel = '新对话',
  listBottomInset = 0,
  sessions,
  sessionsLoading = false,
  currentSessionId = null,
  onOpenSession,
  onDeleteSession,
  onRefreshSessions,
  restoring = false,
  historyLabel = '历史',
  emptySessionsLabel = '还没有可翻的对话。聊过一轮之后,这里会按时间排好。',
  originPageName = null,
  originEntityId = null,
  originPathname = null,
}: SharedMasterScreenProps) {
  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(() => createMasterStyles(tk), [tk])
  const [draft, setDraft] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [inputFocused, setInputFocused] = useState(false)
  const canSend = draft.trim().length > 0 && !sending

  const submit = () => {
    const text = draft.trim()
    if (!text || sending) return
    setDraft('')
    onSend(text)
  }

  const toggleHistory = () => {
    const next = !historyOpen
    setHistoryOpen(next)
    // 每次打开都重取:会话可能在另一台设备上刚新建过
    if (next) onRefreshSessions?.()
  }

  /** 「订单 #12345」——有记录号才带,不带空 # 号 */
  const originLabel = originPageName
    ? originEntityId
      ? `${originPageName} #${originEntityId}`
      : originPageName
    : null

  /**
   * 把来源页写进输入框(不自动发送)。
   * 提示词与 Web / 插件同一份模板(@ihui/shared/chat 的 buildPageAssistPrompt),
   * 三端说同一套"我知道你在哪一页"的话术。
   */
  const useOrigin = () => {
    if (!originPageName) return
    setDraft(
      buildPageAssistPrompt({
        pageName: originPageName,
        pathname: originPathname ?? undefined,
        entityId: originEntityId,
      }),
    )
  }

  const renderItem = ({ item }: { item: MasterChatMessage }) => {
    const isUser = item.role === 'user'
    return (
      <View style={isUser ? styles.bubbleRowUser : styles.bubbleRowAssistant}>
        <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAssistant]}>
          <Text
            style={
              isUser
                ? styles.bubbleUserText
                : [styles.bubbleAssistantText, item.error ? styles.bubbleErrorText : null]
            }
          >
            {item.content}
          </Text>
        </View>
      </View>
    )
  }

  const renderSession = ({ item }: { item: MasterSessionSummary }) => {
    const active = item.sessionId === currentSessionId
    const stamp = formatSessionTime(item.updatedAt)
    return (
      <TouchableOpacity
        style={[styles.sessionRow, active ? styles.sessionRowActive : null]}
        onPress={() => {
          onOpenSession?.(item.sessionId)
          setHistoryOpen(false)
        }}
        accessibilityRole="button"
        accessibilityLabel={`打开对话:${item.title}`}
      >
        <View style={styles.sessionBody}>
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {item.title}
          </Text>
          {item.lastMessage ? (
            <Text style={styles.sessionPreview} numberOfLines={1}>
              {item.lastMessage}
            </Text>
          ) : null}
          {stamp ? <Text style={styles.sessionTime}>{stamp}</Text> : null}
        </View>
        {onDeleteSession ? (
          <TouchableOpacity
            style={styles.sessionDelete}
            onPress={() => onDeleteSession(item.sessionId)}
            accessibilityRole="button"
            accessibilityLabel={`删除对话:${item.title}`}
          >
            <Trash2 size={14} color={tk.text.secondary} />
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
    )
  }

  const empty = (
    <View style={styles.welcome}>
      {restoring ? (
        <Text style={styles.welcomeLine}>正在读回上次的对话…</Text>
      ) : (
        welcomeLines.map((line) => (
          <Text key={line} style={styles.welcomeLine}>
            {line}
          </Text>
        ))
      )}
      {originLabel ? (
        <Text style={styles.welcomeHint}>
          我看见你在「{originLabel}」页,点下方「接着这页聊」我就能直接看这一页。
        </Text>
      ) : null}
    </View>
  )

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <GlassHeader style={styles.header}>
        {onBack ? <BackChevron colorScheme={mode} onPress={onBack} /> : null}
        <Text style={styles.headerTitle} numberOfLines={1}>
          {masterName}
        </Text>
        {onRefreshSessions ? (
          <TouchableOpacity
            style={styles.headerAction}
            onPress={toggleHistory}
            accessibilityRole="button"
            accessibilityLabel={historyLabel}
          >
            <History size={14} color={tk.text.secondary} />
            <Text style={styles.headerActionText}>{historyLabel}</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          style={styles.headerAction}
          onPress={onNewSession}
          accessibilityRole="button"
          accessibilityLabel={newSessionLabel}
        >
          <Plus size={14} color={tk.text.secondary} />
          <Text style={styles.headerActionText}>{newSessionLabel}</Text>
        </TouchableOpacity>
      </GlassHeader>

      {messages.length === 0 ? (
        empty
      ) : (
        <FlatList
          style={styles.list}
          contentContainerStyle={[styles.listContent, { paddingBottom: listBottomInset + 12 }]}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
        />
      )}

      {errorText ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorBarText}>{errorText}</Text>
        </View>
      ) : null}

      {originLabel ? (
        <TouchableOpacity
          style={styles.originBar}
          onPress={useOrigin}
          accessibilityRole="button"
          accessibilityLabel={`接着${originLabel}聊`}
        >
          <Text style={styles.originBarText} numberOfLines={1}>
            接着「{originLabel}」聊
          </Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.composer}>
        <TextInput
          style={[styles.input, inputFocused ? styles.inputFocused : null]}
          value={draft}
          onChangeText={setDraft}
          onFocus={() => setInputFocused(true)}
          onBlur={() => setInputFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={tk.text.secondary}
          multiline
          editable={!sending}
          accessibilityLabel={placeholder}
        />
        <TouchableOpacity
          style={[styles.sendButton, canSend ? null : styles.sendButtonDisabled]}
          onPress={submit}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel={sendLabel}
        >
          <Send size={16} color={tk.brand.ctaForeground} />
        </TouchableOpacity>
      </View>

      {historyOpen ? (
        <>
          <TouchableOpacity
            style={styles.sheetBackdrop}
            onPress={() => setHistoryOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="关闭历史对话"
          />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>历史对话</Text>
              <TouchableOpacity
                style={styles.headerAction}
                onPress={() => setHistoryOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="关闭"
              >
                <X size={16} color={tk.text.secondary} />
              </TouchableOpacity>
            </View>
            {sessionsLoading && (sessions?.length ?? 0) === 0 ? (
              <Text style={styles.sheetHint}>正在取会话…</Text>
            ) : null}
            {!sessionsLoading && (sessions?.length ?? 0) === 0 ? (
              <View style={styles.sheetEmpty}>
                <Text style={styles.sheetEmptyText}>{emptySessionsLabel}</Text>
              </View>
            ) : (
              <FlatList
                style={styles.sheetList}
                contentContainerStyle={styles.sheetListContent}
                data={sessions ?? []}
                keyExtractor={(s) => s.sessionId}
                renderItem={renderSession}
                keyboardShouldPersistTaps="handled"
              />
            )}
          </View>
        </>
      ) : null}
    </KeyboardAvoidingView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
