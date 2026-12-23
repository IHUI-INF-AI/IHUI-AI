// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 评论弹层(mobile-rn) —— 文章详情 / 帖子详情共用。
 *
 * 此前文章详情内联了一套评论列表 + 输入行;帖子详情只有只读评论数。抽成单一实现后,
 * 两处共享同一套加载防串台、发表、计数同步与 BottomPops 键盘避让。
 */

import { useEffect, useRef, useState } from 'react'
import { FlatList, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { createComment, getComments, type CommentItem } from '@ihui/api-client'
import { apiFailureToText, toFriendlyOr, toUserFriendlyMessage } from '@ihui/shared/utils'
import { Avatar, Button, Loading } from '@ihui/ui-native'
import { EmptyState, ErrorState, ErrorToast, TextField } from '@ihui/rn-app'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { useUiTextField } from '../lib/use-ui-text-field'
import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import { BottomPops } from './BottomPops'

export interface CommentPanelProps {
  visible: boolean
  onClose: () => void
  resourceId: string
  /** 评论总数变化时回传(加载、翻页与发表成功后),由宿主同步详情页计数 */
  onTotalChange?: (total: number) => void
}

export function CommentPanel({ visible, onClose, resourceId, onTotalChange }: CommentPanelProps) {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const [comments, setComments] = useState<CommentItem[]>([])
  const [loading, setLoading] = useState(false)
  const [text, setText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [reloadSeq, setReloadSeq] = useState(0)
  const totalRef = useRef(0)
  const loadSeq = useRef(0)

  useUiTextField({
    label: t('article.commentPh'),
    value: text,
    setValue: setText,
    multiline: true,
  })

  useEffect(() => {
    if (!visible || !resourceId) return
    const token = ++loadSeq.current
    setLoading(true)
    setError('')
    void getComments({ resourceType: 'post', resourceId, page: 1, pageSize: 20 })
      .then((res) => {
        if (token !== loadSeq.current) return
        if (res.success) {
          setComments(res.data.list)
          totalRef.current = res.data.total ?? res.data.list.length
          onTotalChange?.(totalRef.current)
        } else {
          setComments([])
          setError(apiFailureToText(res, t('article.loadCommentsFail')))
        }
      })
      .catch(() => {
        if (token !== loadSeq.current) return
        setComments([])
        setError(t('article.loadCommentsFail'))
      })
      .finally(() => {
        if (token === loadSeq.current) setLoading(false)
      })
    return () => {
      loadSeq.current += 1
    }
  }, [visible, resourceId, reloadSeq, onTotalChange, t])

  const handleSubmit = async (): Promise<void> => {
    const content = text.trim()
    if (!content || submitting || !resourceId) return
    setSubmitting(true)
    setError('')
    try {
      const res = await createComment({ resourceType: 'post', resourceId, content })
      if (res.success) {
        setComments((prev) => [res.data, ...prev])
        totalRef.current += 1
        onTotalChange?.(totalRef.current)
        setText('')
      } else {
        setError(apiFailureToText(res, t('article.commentFail')))
      }
    } catch (e: unknown) {
      const detail = toFriendlyOr(e, typeof e === 'string' ? e : '')
      setError(detail.trim() ? toUserFriendlyMessage(e) : t('article.commentFailRetry'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <BottomPops
      visible={visible}
      onClose={onClose}
      title={t('tagsPage.groupComment')}
      heightRatio={DIALOG_HEIGHT_RATIOS.articleComment}
      scroll={false}
    >
      {loading ? (
        <Loading size={ICON_SIZES.xl} style={styles.loading} color={tokens.text.secondary} />
      ) : (
        <FlatList
          data={comments}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={comments.length === 0 ? styles.listFill : undefined}
          ListEmptyComponent={
            error ? (
              <ErrorState
                dense
                message={error}
                onRetry={() => setReloadSeq((n) => n + 1)}
                colorScheme={resolvedTheme}
              />
            ) : (
              <EmptyState
                bare
                barePadding="4xl"
                title={t('comment.empty')}
                colorScheme={resolvedTheme}
              />
            )
          }
          renderItem={({ item }) => (
            <View style={styles.item}>
              <Avatar
                size="sm"
                name={item.author.nickname || t('common.user')}
                backgroundColor={tokens.brand.cta}
                textColor={tokens.brand.ctaForeground}
                style={{ marginRight: rnSpacing['sm-loose'] }}
              />
              <View style={styles.body}>
                <Text style={styles.nickname} numberOfLines={1}>
                  {item.author.nickname || t('ranking.anonymous')}
                </Text>
                <Text style={styles.content}>{item.content}</Text>
                <Text style={styles.time}>
                  {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                </Text>
              </View>
            </View>
          )}
        />
      )}
      <ErrorToast message={!loading && error && comments.length > 0 ? error : null} />
      <View style={styles.inputRow}>
        <TextField
          colorScheme={resolvedTheme}
          value={text}
          onChangeText={setText}
          placeholder={t('article.commentPh')}
          placeholderTextColor={tokens.text.secondary}
          style={styles.input}
          multiline
        />
        <Button
          variant="default"
          size="regular"
          onPress={() => void handleSubmit()}
          disabled={!text.trim() || submitting}
          accessibilityLabel={t('comment.send')}
        >
          <Text style={styles.sendText}>{submitting ? '…' : t('article.send')}</Text>
        </Button>
      </View>
    </BottomPops>
  )
}

const styles = StyleSheet.create({
  loading: { marginVertical: rnSpacing['4xl'] },
  list: { flex: 1, paddingHorizontal: rnSpacing.lg } as ViewStyle,
  listFill: {
    flexGrow: 1,
    justifyContent: 'center',
  } as ViewStyle,
  item: { flexDirection: 'row', paddingVertical: rnSpacing['sm-loose'] } as ViewStyle,
  body: { flex: 1 } as ViewStyle,
  nickname: {
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  content: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
    marginTop: rnSpacing['2xs'],
  } as TextStyle,
  time: {
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
    marginTop: rnSpacing.xs,
  } as TextStyle,
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: rnSpacing['sm-loose'],
    padding: rnSpacing.md,
  } as ViewStyle,
  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 80,
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  } as TextStyle,
  sendText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
})
