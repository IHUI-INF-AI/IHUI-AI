// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ArticleDetailScreen 资讯详情页(mobile-rn 端 wrapper)
 *
 * 对齐历史项目 pagesA/news/detail.vue(新闻详情):
 * - 共享组件渲染:返回 + 标题 + 作者/时间 + 阅读/点赞统计 + 正文(SharedArticleDetailScreen)
 * - RN 端补充原页面底部操作栏(L40-54 bottom-bar):
 *   ① 点赞(icon-like + count,本地 toggle 状态,对齐 isLiked/handleLike)
 *   ② 评论(icon-comment + count → 原跳 /pagesA/news/comment?id=,该页未实现,点击提示)
 *   ③ 分享(icon-share → RN Share API,对齐 handleShare)
 */
import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import { useDialogHeightStyle } from '../lib/use-dialog-height'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { createComment, getComments, getPublicArticle, type CommentItem } from '@ihui/api-client'
import { apiFailureToText, toUserFriendlyMessage } from '@ihui/shared/utils'
import { tokens } from '../theme/active-tokens'
import {
  TextField,
  ArticleDetailScreen as SharedArticleDetailScreen,
  type ArticleDetailItem,
} from '@ihui/rn-app'
import { useI18n, t as tStatic } from '../i18n'
import { useRefreshOnFocus } from '../hooks'
import { useUiTextField } from '../lib/use-ui-text-field'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { rpx } from '../utils/rpx'
import { Heart, MessageCircle, Share2 } from 'lucide-react-native'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

type Route = RouteProp<RootStackParamList, 'ArticleDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function ArticleDetailScreen() {
  const dialogHeightStyle = useDialogHeightStyle(DIALOG_HEIGHT_RATIOS.articleComment)
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const id = typeof route.params?.id === 'string' && route.params.id ? route.params.id : ''
  const [article, setArticle] = useState<ArticleDetailItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // 底部操作栏状态(对齐 Uniapp news/detail.vue isLiked/handleLike)
  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(0)
  // 评论弹窗(getComments/createComment,对齐原 /pagesA/news/comment 评论页)
  const [commentVisible, setCommentVisible] = useState(false)
  const [comments, setComments] = useState<CommentItem[]>([])
  const [commentLoading, setCommentLoading] = useState(false)
  const [commentText, setCommentText] = useState('')
  useUiTextField({
    label: t('article.commentPh'),
    value: commentText,
    setValue: setCommentText,
    multiline: true,
  })
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [commentError, setCommentError] = useState('')
  // 评论列表加载的代次令牌:每次打开面板自增,旧请求返回时代次不匹配即丢弃(防卸载/重开后旧响应串台)
  const commentLoadSeq = useRef(0)

  const [reloadKey, setReloadKey] = useState(0)
  const reload = () => setReloadKey((k) => k + 1)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      if (!id) {
        setLoading(false)
        setError(t('articleDetail.loadFailed'))
        return
      }
      setLoading(true)
      setError('')
      const res = await getPublicArticle<ArticleDetailItem>(id)
      if (cancelled) return
      if (res.success) {
        setArticle(res.data)
        setLikeCount(res.data.likes ?? 0)
      } else {
        setError(apiFailureToText(res, t('articleDetail.loadFailed')))
      }
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [id, t, reloadKey])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新):bump reloadKey 让上面的 effect 重跑
  useRefreshOnFocus(() => setReloadKey((k) => k + 1))

  /** 点赞切换(对齐 handleLike:本地 toggle,UI 即时反馈) */
  const handleLike = useCallback((): void => {
    setLiked((prev) => {
      const next = !prev
      setLikeCount((c) => (next ? c + 1 : Math.max(0, c - 1)))
      return next
    })
  }, [])

  /** 评论入口(对齐原 /pagesA/news/comment?id=:打开评论列表,加载 getComments) */
  const handleComment = useCallback((): void => {
    setCommentVisible(true)
    setCommentLoading(true)
    setCommentError('')
    // 卸载守卫:每次打开评论面板取一枚新 token,旧请求返回时 token 不匹配即丢弃,
    // 防面板已关闭/组件已卸载后仍 setState(主数据 effect :84-102 用 cancelled 惯用法,这里是事件回调故用 token)。
    const reqToken = ++commentLoadSeq.current
    void getComments({ resourceType: 'post', resourceId: id, page: 1, pageSize: 20 })
      .then((res) => {
        if (reqToken !== commentLoadSeq.current) return
        if (res.success) {
          setComments(res.data.list)
        } else {
          setComments([])
          setCommentError(apiFailureToText(res, t('article.loadCommentsFail')))
        }
      })
      .catch(() => {
        if (reqToken !== commentLoadSeq.current) return
        setComments([])
        setCommentError(t('article.loadCommentsFail'))
      })
      .finally(() => {
        if (reqToken === commentLoadSeq.current) setCommentLoading(false)
      })
  }, [id, t])

  /** 发表评论(对齐 news/comment 提交) */
  const handleCommentSubmit = useCallback(async (): Promise<void> => {
    const content = commentText.trim()
    if (!content) return
    setCommentSubmitting(true)
    setCommentError('')
    try {
      const res = await createComment({ resourceType: 'post', resourceId: id, content })
      if (res.success) {
        setComments((prev) => [res.data, ...prev])
        setCommentText('')
      } else {
        setCommentError(apiFailureToText(res, t('article.commentFail')))
      }
    } catch (e: unknown) {
      const detail = e instanceof Error ? e.message : typeof e === 'string' ? e : ''
      setCommentError(detail.trim() ? toUserFriendlyMessage(e) : t('article.commentFailRetry'))
    } finally {
      setCommentSubmitting(false)
    }
  }, [commentText, id, t])

  /** 分享(对齐 handleShare:uni.share → RN Share API) */
  const handleShare = useCallback((): void => {
    if (!article) return
    void Share.share({
      title: article.title,
      message: `${article.title}\n${article.content.slice(0, 100)}${article.content.length > 100 ? '…' : ''}`,
    })
  }, [article])

  return (
    <View style={styles.shell}>
      <View style={styles.body}>
        <SharedArticleDetailScreen
          t={t}
          item={article}
          loading={loading}
          error={error}
          onRetry={reload}
          onBack={() => navigation.goBack()}
          colorScheme={resolvedTheme}
        />
      </View>
      {/* 底部操作栏(对齐 Uniapp news/detail.vue bottom-bar:点赞/评论/分享) */}
      {article ? (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={styles.actionItem}
            onPress={handleLike}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={tStatic('articleDetail.likes')}
            accessibilityState={{ selected: liked }}
          >
            <Heart
              size={18}
              color={liked ? tokens.danger.deepText : tokens.text.secondary}
              fill={liked ? tokens.danger.bright : 'transparent'}
            />
            <Text style={styles.actionCount}>{likeCount}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionItem}
            onPress={handleComment}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={tStatic('tagsPage.groupComment')}
          >
            <MessageCircle size={18} color={tokens.text.secondary} />
            {/* 评论数:原 article.comments 字段未在后端 ArticleDetailItem 契约中,暂展示 0 */}
            <Text style={styles.actionCount}>0</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionItem}
            onPress={handleShare}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={tStatic('chat.msg.share2')}
          >
            <Share2 size={18} color={tokens.text.secondary} />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* 评论弹窗(对齐原 /pagesA/news/comment?id= 评论列表 + 发表) */}
      <Modal
        visible={commentVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCommentVisible(false)}
      >
        <View style={styles.commentOverlay}>
          <Tappable style={styles.commentMask} onPress={() => setCommentVisible(false)} />
          <View style={[styles.commentSheet, dialogHeightStyle]}>
            <View style={styles.commentHeader}>
              <Text style={styles.commentTitle}>{tStatic('tagsPage.groupComment')}</Text>
              <Tappable
                hitSlop={8}
                onPress={() => setCommentVisible(false)}
                accessibilityRole="button"
                accessibilityLabel={t('comment.close')}
              >
                <Text style={styles.commentClose}>×</Text>
              </Tappable>
            </View>
            {commentLoading ? (
              <ActivityIndicator style={styles.commentLoading} color={tokens.text.secondary} />
            ) : (
              <FlatList
                data={comments}
                keyExtractor={(item) => item.id}
                style={styles.commentList}
                contentContainerStyle={comments.length === 0 ? styles.commentListEmpty : undefined}
                ListEmptyComponent={
                  <Text style={styles.commentEmptyText}>{commentError || t('comment.empty')}</Text>
                }
                renderItem={({ item }) => (
                  <View style={styles.commentItem}>
                    <View style={styles.commentAvatar}>
                      <Text style={styles.commentAvatarText}>
                        {(item.author.nickname || t('common.user'))[0] ??
                          t('common.user').slice(0, 1)}
                      </Text>
                    </View>
                    <View style={styles.commentBody}>
                      <Text style={styles.commentNickname} numberOfLines={1}>
                        {item.author.nickname || t('ranking.anonymous')}
                      </Text>
                      <Text style={styles.commentContent}>{item.content}</Text>
                      <Text style={styles.commentTime}>
                        {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}
                      </Text>
                    </View>
                  </View>
                )}
              />
            )}
            <View style={styles.commentInputRow}>
              <TextField
                colorScheme={resolvedTheme}
                value={commentText}
                onChangeText={setCommentText}
                placeholder={t('article.commentPh')}
                placeholderTextColor={tokens.text.secondary}
                style={styles.commentInput}
                multiline
              />
              <TouchableOpacity
                style={[
                  styles.commentSendBtn,
                  (!commentText.trim() || commentSubmitting) && styles.commentSendBtnDisabled,
                ]}
                onPress={() => void handleCommentSubmit()}
                disabled={!commentText.trim() || commentSubmitting}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t('comment.send')}
              >
                <Text style={styles.commentSendText}>
                  {commentSubmitting ? '…' : t('article.send')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: tokens.surface.bg,
  } as ViewStyle,
  body: {
    flex: 1,
  } as ViewStyle,
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: tokens.surface.card,
    paddingVertical: rpx(16),
    paddingBottom: rpx(20),
  } as ViewStyle,
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rpx(8),
    minHeight: 40,
  } as ViewStyle,
  actionIcon: {
    fontSize: rnType.subtitle.size,
    color: tokens.text.secondary,
  } as TextStyle,
  actionIconActive: {
    color: tokens.danger.deepText,
  } as TextStyle,
  actionCount: {
    fontSize: rnType.bodySm.size,
    color: tokens.text.secondary,
  } as TextStyle,
  // ── 评论弹窗 ──
  commentOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  } as ViewStyle,
  commentMask: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: tokens.overlay.modal,
  } as ViewStyle,
  commentSheet: {
    backgroundColor: tokens.surface.card,
    borderTopLeftRadius: rnRadius.xl,
    borderTopRightRadius: rnRadius.xl,
    paddingTop: rnSpacing['md-loose'],
    minHeight: 360,
    maxHeight: undefined,
  } as ViewStyle,
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // 固定 chrome 不被压缩:弹窗唯一弹性块 = 评论 FlatList(sheet-flex 契约,
    // 详见 scripts/check-sheet-flex-contract.mjs)
    flexShrink: 0,
    paddingHorizontal: rnSpacing.lg,
    paddingBottom: rnSpacing['sm-loose'],
  } as ViewStyle,
  commentTitle: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  commentClose: {
    fontSize: rnType.display.size,
    lineHeight: rnType.subtitle.lineHeight,
    color: tokens.text.medium,
    fontWeight: FONT_WEIGHTS.light,
  } as TextStyle,
  commentLoading: {
    marginVertical: rnSpacing['4xl'],
  },
  commentList: {
    // 唯一弹性块:bounded 弹窗(maxHeight 72%)内列表 flex:1 内部滚动,
    // 不以自然高度参与压缩分摊(sheet-flex 契约)
    flex: 1,
    paddingHorizontal: rnSpacing.lg,
  } as ViewStyle,
  commentListEmpty: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: rnSpacing['4xl'],
  } as ViewStyle,
  commentEmptyText: {
    fontSize: rnType.bodySm.size,
    color: tokens.text.medium,
  } as TextStyle,
  commentItem: {
    flexDirection: 'row',
    paddingVertical: rnSpacing['sm-loose'],
  } as ViewStyle,
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: rnRadius['2xl'],
    backgroundColor: tokens.brand.cta,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: rnSpacing['sm-loose'],
  } as ViewStyle,
  commentAvatarText: {
    fontSize: rnType.bodySm.size,
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  commentBody: {
    flex: 1,
  } as ViewStyle,
  commentNickname: {
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  commentContent: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
    marginTop: rnSpacing['2xs'],
  } as TextStyle,
  commentTime: {
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
    marginTop: rnSpacing.xs,
  } as TextStyle,
  commentInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: rnSpacing['sm-loose'],
    padding: rnSpacing.md,
  } as ViewStyle,
  commentInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 80,
    borderRadius: rnRadius.md, // 输入框是控件 ⇒ control 档 sm(项目不允许胶囊)
    borderWidth: 1,
    borderColor: tokens.border.light,
    backgroundColor: tokens.surface.inputBg,
    paddingHorizontal: rnSpacing['md-loose'],
    paddingVertical: rnSpacing.sm,
    fontSize: rnType.body.size,
    color: tokens.text.primary,
  } as TextStyle,
  commentSendBtn: {
    height: rnControlHeight.regular,
    paddingHorizontal: rnSpacing.lg,
    borderRadius: rnRadius.md, // 发送按钮是控件 ⇒ control 档 sm(项目不允许胶囊)
    backgroundColor: tokens.brand.cta,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  commentSendBtnDisabled: {
    opacity: 0.5,
  } as ViewStyle,
  commentSendText: {
    fontSize: rnType.body.size,
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
