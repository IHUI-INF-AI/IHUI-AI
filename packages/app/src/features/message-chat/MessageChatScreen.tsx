// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useRef } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { TextField } from '../../components/TextField'
import { ChevronLeft } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnCssLight,
  rnSpacing,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { Button } from '@ihui/ui-native'
/** 私聊消息(平台注入,字段对齐 mobile-rn MessageChatScreen ChatMsg) */
export interface MessageChatMessage {
  id: string
  /** 发送者 ID(= fromUserId 别名) */
  senderId: string
  /** 是否为本机用户发送(决定左右对齐) */
  isMine: boolean
  content: string
  createdAt: string
}

/** MessageChatScreen props(注入式:wrapper 保留 API 调用) */
export interface MessageChatScreenProps {
  t: TFunction
  /** 对端昵称(header 标题) */
  title: string
  messages: MessageChatMessage[]
  loading: boolean
  error: string
  input: string
  sending: boolean
  onInputChange: (text: string) => void
  onSend: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/**
 * 私聊共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 对端昵称)+ 消息列表(本机右对齐 + 对端左对齐)
 * + 输入框 + 发送按钮 + 自动滚动到底部。平台特定(API/导航)由 wrapper 注入。
 */
export function MessageChatScreen({
  t,
  title,
  messages,
  loading,
  error,
  input,
  sending,
  onInputChange,
  onSend,
  onBack,
  colorScheme = 'light',
}: MessageChatScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const listRef = useRef<FlatList<MessageChatMessage> | null>(null)

  useEffect(() => {
    if (messages.length > 0) {
      const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [messages.length])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error && messages.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <Button
          variant="default"
          size="touch"
          accessibilityRole="button"
          style={styles.btn}
          onPress={onBack}
          accessibilityLabel={t('common.back')}
        >
          <ChevronLeft size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
        </Button>
      </View>
    )
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('messageChat.send')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="message-chat-hero"
      />
      <FlatList
        ref={(r) => {
          listRef.current = r
        }}
        data={messages}
        keyExtractor={(item) => item.id}
        style={styles.list}
        ListEmptyComponent={<EmptyState title={t('messageChat.empty')} colorScheme={colorScheme} />}
        renderItem={({ item }) => (
          <View style={[styles.msg, item.isMine ? styles.msgMine : styles.msgPeer]}>
            <Text style={styles.content}>{item.content}</Text>
            <Text style={styles.meta}>{item.createdAt}</Text>
          </View>
        )}
      />
      <View style={styles.inputRow}>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={input}
          onChangeText={onInputChange}
          placeholder={t('messageChat.placeholder')}
          placeholderTextColor={tk.text.secondary}
        />
        <Button
          variant="default"
          size="touch"
          style={styles.sendBtn}
          onPress={onSend}
          disabled={!input.trim() || sending}
        >
          <Text style={styles.sendText}>{t('messageChat.send')}</Text>
        </Button>
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.bg,
      padding: rnSpacing.lg,
    },
    error: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.error.onBg,
      marginBottom: rnSpacing.sm,
      textAlign: 'center',
    },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    list: { flex: 1 },
    msg: {
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.panel,
      marginBottom: rnSpacing.sm,
      maxWidth: '80%',
    },
    msgMine: { alignSelf: 'flex-end', backgroundColor: tk.brand.cta },
    msgPeer: { alignSelf: 'flex-start', backgroundColor: tk.surface.card },
    content: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.surface.light,
    },
    meta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: rnCssLight.white70,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
    },
    input: {
      flex: 1,
      minHeight: rnControlHeight.touch,
      paddingHorizontal: rnSpacing.lg,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    sendBtn: {
      paddingHorizontal: rnSpacing.lg,
    },
    sendText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    btn: {
      marginTop: rnSpacing.md,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
