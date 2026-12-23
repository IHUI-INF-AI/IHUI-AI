// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ArticleDetailScreen 资讯详情页(mobile-rn 端 wrapper)
 *
 * 对齐历史项目 pagesA/news/detail.vue(新闻详情):
 * - 共享组件渲染:返回 + 标题 + 作者/时间 + 阅读/点赞统计 + 正文(SharedArticleDetailScreen)
 * - RN 端补充原页面底部操作栏(L40-54 bottom-bar):
 *   ① 点赞(真实写入行为点赞接口并回显持久化计数)
 *   ② 评论(打开评论列表、展示真实评论数、发表评论)
 *   ③ 分享(icon-share → RN Share API,对齐 handleShare)
 */

import { DIALOG_HEIGHT_RATIOS } from '../lib/dialog-geometry'
import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { FlatList, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { appAlert, BottomPops } from '../components/BottomPops'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { createComment, fetchApi, getComments, getPublicArticle, type CommentItem } from '@ihui/api-client'
import { apiFailureToText, toUserFriendlyMessage, toFriendlyOr } from '@ihui/shared/utils'
import { buildSiteShareUrl } from '@ihui/shared/share'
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
import { Heart, MessageCircle } from 'lucide-react-native'

import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { Avatar, Button, Loading, ShareButton } from '@ihui/ui-native'
import { useShare } from '../share/share-service'
import { selectIsAuthenticated, useAuthStore } from '../stores/auth-store'

type Route = RouteProp<RootStackParamList, 'ArticleDetail'>
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

export function ArticleDetailScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const share = useShare()
  const route = useRoute<Route>()
  const navigation = useNavigation<NavigationProp>()
  const id = typeof route.params?.id === 'string' && route.params.id ? route.params.id : ''
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  const [article, setArticle] = useState<ArticleDetailItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // 底部操作栏状态(真实行为点赞 + 评论数)
  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(0)
  const [likePending, setLikePending] = useState(false)
  const [commentCount, setCommentCount] = useState(0)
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

  const { reloadKey, reload } = useReloadKey()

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
  useRefreshOnFocus(reload)

  /**
   * 点赞状态与计数、评论总数从真实接口回填;未登录不请求鉴权接口,也不伪造数据。
   * 评论总数拉取失败或无评论均保持 0,不阻断正文。
   */
  useEffect(() => {
    if (!id) return
    let cancelled = false
    void getComments({ resourceType: 'post', resourceId: id, page: 1, pageSize: 1 })
      .then((res) => {
        if (!cancelled && res.success) setCommentCount(res.data.total ?? 0)
      })
      .catch(() => undefined)
    if (!isAuthenticated) {
      setLiked(false)
      return () => {
        cancelled = true
      }
    }
    const q = `topicId=${encodeURIComponent(id)}&topicType=article`
    void Promise.allSettled([
      fetchApi<{ liked: boolean }>(`/api/behavior/like/check?${q}`),
      fetchApi<{ count: number }>(`/api/behavior/like/count?${q}`),
    ]).then(([checkRes, countRes]) => {
      if (cancelled) return
      if (checkRes.status === 'fulfilled' && checkRes.value.success) {
        setLiked(checkRes.value.data.liked === true)
      }
      if (countRes.status === 'fulfilled' && countRes.value.success) {
        setLikeCount(countRes.value.data.count ?? 0)
      }
    })
    return () => {
      cancelled = true
    }
  }, [id, isAuthenticated])

  // 回屏即重取(对齐小程序 useDidShow 的每次显示刷新):bump reloadKey 让上面的 effect 重跑
  useRefreshOnFocus(reload)

  /** 点赞/取消点赞:写入行为点赞接口,成功后再更新本地状态,失败明确提示 */
  const handleLike = useCallback(async (): Promise<void> => {
    if (!id || likePending) return
    if (!isAuthenticated) {
      appAlert(t('articleDetail.likes'), '请先登录后再点赞', [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.login'), onPress: () => navigation.navigate('Login') },
      ])
      return
    }
    const next = !liked
    setLikePending(true)
    try {
      const q = `topicId=${encodeURIComponent(id)}&topicType=article`
      const res = next
        ? await fetchApi<{ liked: boolean }>('/api/behavior/like', {
            method: 'POST',
            body: JSON.stringify({ topicId: id, topicType: 'article' }),
          })
        : await fetchApi<{ liked: boolean }>(`/api/behavior/like?${q}`, { method: 'DELETE' })
      if (!res.success) throw new Error()
      setLiked(next)
      setLikeCount((c) => Math.max(0, c + (next ? 1 : -1)))
    } catch {
      appAlert(t('articleDetail.likes'), t('common.failed'))
    } finally {
      setLikePending(false)
    }
  }, [id, isAuthenticated, liked, likePending, navigation, t])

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
          setCommentCount(res.data.total ?? res.data.list.length)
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
        setCommentCount((c) => c + 1)
        setCommentText('')
      } else {
        setCommentError(apiFailureToText(res, t('article.commentFail')))
      }
    } catch (e: unknown) {
      const detail = toFriendlyOr(e, typeof e === 'string' ? e : '')
      setCommentError(detail.trim() ? toUserFriendlyMessage(e) : t('article.commentFailRetry'))
    } finally {
      setCommentSubmitting(false)
    }
  }, [commentText, id, t])

  /** 分享:统一走全局分享服务(有链接时弹微信/复制/系统分享统一面板) */
  const handleShare = useCallback((): void => {
    if (!article) return
    void share({
      title: article.title,
      text: article.content.slice(0, 100) + (article.content.length > 100 ? '…' : ''),
      url: buildSiteShareUrl(`/news/${id}`),
    })
  }, [article, id, share])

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
          <Button
            variant="ghost"
            size="md"
            style={styles.actionItem}
            onPress={() => void handleLike()}
            disabled={likePending}
            accessibilityLabel={tStatic('articleDetail.likes')}
            accessibilityState={{ selected: liked }}
          >
            <Heart
              size={ICON_SIZES.md}
              color={liked ? tokens.danger.deepText : tokens.text.secondary}
              fill={liked ? tokens.danger.bright : 'transparent'}
            />
            <Text style={styles.actionCount}>{likeCount}</Text>
          </Button>
          <Button
            variant="ghost"
            size="md"
            style={styles.actionItem}
            onPress={handleComment}
            accessibilityLabel={tStatic('tagsPage.groupComment')}
          >
            <MessageCircle size={ICON_SIZES.md} color={tokens.text.secondary} />
            {/* 评论数:随文章加载与提交评论同步真实总数 */}
            <Text style={styles.actionCount}>{commentCount}</Text>
          </Button>
          <ShareButton
            variant="icon-muted"
            size="icon-3xs"
            iconSize={ICON_SIZES.sm}
            style={styles.actionItem}
            onPress={handleShare}
            accessibilityLabel={tStatic('chat.msg.share2')}
          />
        </View>
      ) : null}

      {/* 评论弹窗:2026-12-12 收编 BottomPops —— 遮罩/顶部圆角/标题栏/关闭钮交底座,
          顺带补上原来缺的键盘避让(底部输入框在旧实现里会被键盘顶住)。 */}
      <BottomPops
        visible={commentVisible}
        onClose={() => setCommentVisible(false)}
        title={tStatic('tagsPage.groupComment')}
        heightRatio={DIALOG_HEIGHT_RATIOS.articleComment}
        scroll={false}
      >
        {commentLoading ? (
          <Loading
            size={ICON_SIZES.xl}
            style={styles.commentLoading}
            color={tokens.text.secondary}
          />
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
                <Avatar
                  size={'sm'}
                  name={item.author.nickname || t('common.user')}
                  backgroundColor={tokens.brand.cta}
                  textColor={tokens.brand.ctaForeground}
                  style={{ marginRight: rnSpacing['sm-loose'] }}
                />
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
          <Button
            variant="default"
            size="regular"
            onPress={() => void handleCommentSubmit()}
            disabled={!commentText.trim() || commentSubmitting}
            accessibilityLabel={t('comment.send')}
          >
            <Text style={styles.commentSendText}>
              {commentSubmitting ? '…' : t('article.send')}
            </Text>
          </Button>
        </View>
      </BottomPops>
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
    // region-bg-exempt: 停靠在页面底部的操作栏(chrome 条,非正文区域容器)
    backgroundColor: tokens.surface.card,
    paddingVertical: rnSpacing.sm,
    paddingBottom: rnSpacing['sm-loose'],
  } as ViewStyle,
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    minHeight: 40,
  } as ViewStyle,
  actionCount: {
    fontSize: rnType.bodySm.size,
    color: tokens.text.secondary,
  } as TextStyle,
  // ── 评论弹窗:容器/遮罩/标题栏已交 BottomPops,这里只留列表与输入行 ──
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
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.medium,
  } as TextStyle,
  commentItem: {
    flexDirection: 'row',
    paddingVertical: rnSpacing['sm-loose'],
  } as ViewStyle,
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
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.primary,
  } as TextStyle,
  commentSendText: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
