// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * AI 总管 RN 消息富内容（2026-12-23 对齐 Web 消息链）。
 *
 * 解析判据走 `@ihui/shared/chat/message-parse`（与主聊天同一份），
 * 只负责 RN 端画法：文本 / 代码块（可复制）/ 图片；语音与视频保留文字占位。
 */
import { useMemo, useState } from 'react'
import { Platform, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native'
import { Check, Copy } from 'lucide-react-native'
import { ICON_SIZES, STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { parseMessageContent, type ContentSegment } from '@ihui/shared/chat/message-parse'
import type { AppThemeTokens } from '../../theme/tokens'
import { AppImage, Button } from '@ihui/ui-native'
import { useMasterT } from './master-i18n'

function CodeBlock({
  language,
  code,
  tk,
  onCopy,
}: {
  language: string
  code: string
  tk: AppThemeTokens
  onCopy?: (text: string) => void
}) {
  const t = useMasterT()
  const [copied, setCopied] = useState(false)
  return (
    <View
      style={[
        styles.codeWrap,
        { backgroundColor: tk.surface.muted, borderColor: tk.line.container },
      ]}
    >
      <View style={styles.codeHead}>
        <Text style={[styles.codeLang, { color: tk.text.tertiary }]}>{language || 'code'}</Text>
        {onCopy ? (
          <Button
            variant="icon-muted"
            size="icon-3xs"
            onPress={() => {
              onCopy(code)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('master.messageContent.copyCode')}
          >
            {copied ? (
              <Check size={ICON_SIZES.sm} color={tk.text.secondary} />
            ) : (
              <Copy size={ICON_SIZES.sm} color={tk.text.secondary} />
            )}
          </Button>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Text style={[styles.codeText, { color: tk.text.primary }]} selectable>
          {code}
        </Text>
      </ScrollView>
    </View>
  )
}

export function MasterRichContent({
  content,
  tk,
  textStyle,
  onCopy,
  resolveImageUrl,
}: {
  content: string
  tk: AppThemeTokens
  textStyle: TextStyle | (TextStyle | null)[]
  onCopy?: (text: string) => void
  resolveImageUrl?: (url: string) => string
}) {
  const t = useMasterT()
  const segments = useMemo<ContentSegment[]>(() => parseMessageContent(content), [content])
  const onlyText = segments.length === 0 || segments.every((seg) => seg.type === 'text')
  if (onlyText) {
    return <Text style={textStyle}>{content}</Text>
  }
  return (
    <View style={styles.stack}>
      {segments.map((seg, index) => {
        if (seg.type === 'text') {
          return (
            <Text key={`t-${index}`} style={textStyle}>
              {seg.text}
            </Text>
          )
        }
        if (seg.type === 'code') {
          return (
            <CodeBlock
              key={`c-${index}`}
              language={seg.language}
              code={seg.code}
              tk={tk}
              onCopy={onCopy}
            />
          )
        }
        if (seg.type === 'image') {
          const imageUrl = resolveImageUrl ? resolveImageUrl(seg.url) : seg.url
          return (
            <AppImage
              key={`i-${index}`}
              source={{ uri: imageUrl }}
              style={[
                styles.image,
                { backgroundColor: tk.surface.muted, borderColor: tk.line.container },
              ]}
              resizeMode="cover"
            />
          )
        }
        if (seg.type === 'audio') {
          return (
            <Text key={`a-${index}`} style={[textStyle, { color: tk.text.secondary }]}>
              {seg.durationSec
                ? `${t('master.messageContent.audio')} ${t('master.messageContent.audioDuration', { seconds: seg.durationSec })}`
                : t('master.messageContent.audio')}
            </Text>
          )
        }
        return (
          <Text key={`v-${index}`} style={[textStyle, { color: tk.text.secondary }]}>
            {t('master.messageContent.video')}
          </Text>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  stack: {
    gap: rnSpacing.sm,
  },
  codeWrap: {
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
    padding: rnSpacing.sm,
    maxWidth: '100%',
  },
  codeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: rnSpacing.xs,
  },
  codeLang: {
    fontSize: rnType.caption.size,
    lineHeight: rnType.caption.lineHeight,
  },
  codeText: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
  },
  image: {
    width: 220,
    height: 140,
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
  },
})
