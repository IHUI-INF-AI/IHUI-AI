// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { Ticket, Sparkles, ArrowRight } from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'
import type { TFunction } from '../../types'
import { getTokens } from '../../theme/tokens'
import { TextField } from '../../components/TextField'
import {
  createSupportStyles,
  TICKET_PRIORITY_PALETTE,
  TICKET_STATUS_PALETTE,
} from './support-styles'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { RatingStars } from '../../components/RatingStars'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'

import { Button, Tappable, Refreshable } from '@ihui/ui-native'
import { formatDateTimeYmdHmRaw } from '@ihui/shared/utils/date-utils'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import {
  CUSTOMER_SERVICE_PRIORITIES,
  type CustomerServicePriority,
  type CustomerServiceStatus,
} from '@ihui/types'
/** 工单状态/优先级(与后端 /api/customer-service 同域;取值统一来自 @ihui/types)。 */
export type SupportTicketStatus = CustomerServiceStatus
export type SupportTicketPriority = CustomerServicePriority

export interface SupportCategoryRow {
  id: string
  name: string
  slug: string
}

/** 工单行(形状对齐 @ihui/api-client SupportTicket)。 */
export interface SupportTicketRow {
  id: string
  ticketNo: string
  categoryId: string | null
  title: string
  description: string
  status: SupportTicketStatus
  priority: SupportTicketPriority
  source: string
  resolvedAt: string | null
  closedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface SupportTicketCommentRow {
  id: string
  ticketId: string
  userId: string
  content: string
  isAdmin: boolean
  attachments: unknown[]
  createdAt: string
}

export interface SupportTicketRatingRow {
  id: string
  rating: number
  comment: string | null
}

/** 工单详情(对齐 GET /customer-service/tickets/:id 信封 data)。 */
export interface SupportTicketDetailData {
  ticket: SupportTicketRow
  comments: SupportTicketCommentRow[]
  rating: SupportTicketRatingRow | null
}

/** 新建工单提交载荷(屏内已完成长度校验)。 */
export interface SupportTicketCreateInput {
  title: string
  description: string
  categoryId: string | null
  priority: SupportTicketPriority
}

export interface SupportScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading: boolean
  error: string | null
  tickets: SupportTicketRow[]
  categories: SupportCategoryRow[]
  onRefresh: () => void
  /** 创建工单:成功 true(平台薄壳负责随后刷新列表)。 */
  onCreate: (input: SupportTicketCreateInput) => Promise<boolean>
  /** 拉取详情:失败返回 null。 */
  onOpenDetail: (id: string) => Promise<SupportTicketDetailData | null>
  /** 补充回复。 */
  onAddComment: (id: string, content: string) => Promise<boolean>
  /** 提交服务评价。 */
  onRate: (id: string, rating: number, comment: string | null) => Promise<boolean>
  /** Web 承载器自带页头时置真,屏不画返回键与标题(2026-12-07 收编)。 */
  hideHeader?: boolean
  /** Web 承载器自带页面底色时置真:屏不铺 surface.bg,让宿主白底透出来(2026-12-07 逐像素收尾)。 */
  hideBackground?: boolean
  /**
   * 空态「交给 AI 排查」入口(2026-12-07 收编):
   * Web 有 AiAssistButton 这一层能力,移动端没有 → 只在传了回调时多画一个按钮,
   * 不传即与原样完全一致。
   */
  emptyAssistLabel?: string
  onEmptyAssist?: () => void
}

const STATUS_KEYS: Record<
  SupportTicketStatus,
  | 'supportPage.statusPending'
  | 'supportPage.statusOpen'
  | 'supportPage.statusResolved'
  | 'supportPage.statusClosed'
  | 'supportPage.statusRejected'
> = {
  pending: 'supportPage.statusPending',
  open: 'supportPage.statusOpen',
  resolved: 'supportPage.statusResolved',
  closed: 'supportPage.statusClosed',
  rejected: 'supportPage.statusRejected',
}

const PRIORITY_KEYS: Record<
  SupportTicketPriority,
  | 'supportPage.priorityLow'
  | 'supportPage.priorityMedium'
  | 'supportPage.priorityHigh'
  | 'supportPage.priorityUrgent'
> = {
  low: 'supportPage.priorityLow',
  medium: 'supportPage.priorityMedium',
  high: 'supportPage.priorityHigh',
  urgent: 'supportPage.priorityUrgent',
}

const PRIORITY_OPTIONS: SupportTicketPriority[] = [...CUSTOMER_SERVICE_PRIORITIES]

/**
 * 客服中心共享屏(Wave1 support 域,对齐 web /support 页三件套语义):
 * 头部返回 + 标题;「我的工单 / 提交工单」双页签;列表行(标题 + 工单号·日期 + 状态徽章),
 * 点行进详情(描述/沟通记录/补充回复/星级评价);内联新建表单(标题/分类/优先级/描述);
 * loading/error/empty/refresh 四态。取数与写操作全部经 props 回调由平台薄壳承担。
 */
export function SupportScreen({
  t,
  colorScheme = 'light',
  onBack,
  loading,
  error,
  tickets,
  categories,
  onRefresh,
  onCreate,
  onOpenDetail,
  onAddComment,
  onRate,
  hideHeader = false,
  hideBackground = false,
  emptyAssistLabel,
  onEmptyAssist,
}: SupportScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createSupportStyles(tk), [tk])

  const [tab, setTab] = useState<'list' | 'new'>('list')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<SupportTicketDetailData | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailErr, setDetailErr] = useState<string | null>(null)
  const [actionToast, setActionToast] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [priority, setPriority] = useState<SupportTicketPriority>('medium')
  const [formErr, setFormErr] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [reply, setReply] = useState('')
  const [replying, setReplying] = useState(false)
  const [stars, setStars] = useState(5)
  const [ratingComment, setRatingComment] = useState('')
  const [ratingBusy, setRatingBusy] = useState(false)

  const openDetail = async (id: string) => {
    setSelectedId(id)
    setDetail(null)
    setDetailErr(null)
    setActionToast(null)
    setReply('')
    setStars(5)
    setRatingComment('')
    setDetailLoading(true)
    const d = await onOpenDetail(id)
    setDetailLoading(false)
    if (d) {
      setDetail(d)
    } else {
      setDetailErr(t('supportPage.detailFetchFailed'))
    }
  }

  const closeDetail = () => {
    setSelectedId(null)
    setDetail(null)
    setDetailErr(null)
  }

  const handleSubmit = async () => {
    if (submitting) return
    setFormErr(null)
    setActionToast(null)
    if (title.trim().length < 2) {
      setFormErr(t('supportPage.errTitleMin'))
      return
    }
    if (desc.trim().length < 10) {
      setFormErr(t('supportPage.errDescMin'))
      return
    }
    setSubmitting(true)
    const ok = await onCreate({
      title: title.trim(),
      description: desc.trim(),
      categoryId: categoryId || null,
      priority,
    })
    setSubmitting(false)
    if (ok) {
      setTitle('')
      setDesc('')
      setCategoryId('')
      setPriority('medium')
      setFormErr(null)
      setTab('list')
    } else {
      setActionToast(t('supportPage.createFailed'))
    }
  }

  const handleSendReply = async () => {
    if (!selectedId || replying || !reply.trim()) return
    setReplying(true)
    const ok = await onAddComment(selectedId, reply.trim())
    setReplying(false)
    if (ok) {
      setReply('')
      const d = await onOpenDetail(selectedId)
      if (d) setDetail(d)
    } else {
      setActionToast(t('supportPage.replyFailed'))
    }
  }

  const handleSubmitRating = async () => {
    if (!selectedId || ratingBusy) return
    setRatingBusy(true)
    const ok = await onRate(selectedId, stars, ratingComment.trim() || null)
    setRatingBusy(false)
    if (ok) {
      setRatingComment('')
      const d = await onOpenDetail(selectedId)
      if (d) setDetail(d)
    } else {
      setActionToast(t('supportPage.ratingFailed'))
    }
  }

  const statusBadge = (status: SupportTicketStatus) => {
    const palette = TICKET_STATUS_PALETTE[status]
    return (
      <View style={[styles.badge, { backgroundColor: palette.bg }]}>
        <Text style={[styles.badgeText, { color: palette.fg }]}>{t(STATUS_KEYS[status])}</Text>
      </View>
    )
  }

  const priorityBadge = (p: SupportTicketPriority) => {
    const palette = TICKET_PRIORITY_PALETTE[p]
    return (
      <View style={[styles.badge, { backgroundColor: palette.bg }]}>
        <Text style={[styles.badgeText, { color: palette.fg }]}>{t(PRIORITY_KEYS[p])}</Text>
      </View>
    )
  }

  /* ===== 详情视图(选中工单时整屏替换页签内容,对齐 web TicketDetailDialog) ===== */
  if (selectedId) {
    const selectedTicket = tickets.find((x) => x.id === selectedId)
    const view = detail?.ticket ?? selectedTicket
    const canRate =
      Boolean(detail) &&
      (detail!.ticket.status === 'resolved' || detail!.ticket.status === 'closed') &&
      !detail!.rating
    return (
      <PageShell
        style={[styles.container, hideBackground && styles.bgTransparent]}
        onBack={selectedId ? closeDetail : onBack}
        backLabel={t('common.back')}
        title={t('supportPage.title')}
        colorScheme={colorScheme}
        hideHeader={hideHeader}
      >
        <ScrollView
          contentContainerStyle={hideBackground ? styles.scrollFlush : styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <ErrorToast message={actionToast} />
          <Button style={styles.secondaryBtn} onPress={closeDetail}>
            <Text style={styles.secondaryBtnText}>{t('supportPage.backToList')}</Text>
          </Button>

          {view ? (
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.detailTitle}>{view.title}</Text>
              </View>
              <Text style={styles.detailNo}>{view.ticketNo}</Text>
              <View style={styles.metaLine}>
                <Text style={styles.metaLabel}>{t('supportPage.statusPrefix')}</Text>
                {statusBadge(view.status)}
                <Text style={styles.metaLabel}>{t('supportPage.priorityPrefix')}</Text>
                {priorityBadge(view.priority)}
              </View>
            </View>
          ) : null}

          {detailErr && !detailLoading ? (
            <ErrorState
              dense
              message={detailErr}
              onRetry={() => void openDetail(selectedId)}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
            />
          ) : null}

          {detailLoading ? (
            <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} />
          ) : detail ? (
            <>
              <View style={styles.card}>
                <View style={styles.descBox}>
                  <Text style={styles.descLabel}>{t('supportPage.descriptionLabel')}</Text>
                  <Text style={styles.descText}>{detail.ticket.description}</Text>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t('supportPage.commentsLabel')}</Text>
                {detail.comments.length === 0 ? (
                  <Text style={styles.rowSub}>{t('supportPage.noComments')}</Text>
                ) : (
                  <View style={styles.commentsBox}>
                    {detail.comments.map((c) => (
                      <View
                        key={c.id}
                        style={[
                          styles.commentRow,
                          c.isAdmin ? styles.commentAdmin : styles.commentUser,
                        ]}
                      >
                        <View style={styles.metaLine}>
                          <Text style={styles.commentRole}>
                            {c.isAdmin ? t('supportPage.adminRole') : t('supportPage.userRole')}
                          </Text>
                          <Text style={styles.commentMeta}>
                            {formatDateTimeYmdHmRaw(c.createdAt)}
                          </Text>
                        </View>
                        <Text style={styles.commentText}>{c.content}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <Text style={styles.fieldLabel}>{t('supportPage.replyLabel')}</Text>
                <TextField
                  colorScheme={colorScheme}
                  style={[styles.input, styles.replyInput]}
                  value={reply}
                  onChangeText={setReply}
                  multiline
                  placeholder={t('supportPage.replyPlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                />
                <View style={styles.formActions}>
                  <Button
                    variant="default"
                    style={!reply.trim() || replying ? styles.btnDisabled : undefined}
                    disabled={replying || !reply.trim()}
                    onPress={() => void handleSendReply()}
                  >
                    <Text style={styles.primaryBtnText}>{t('supportPage.send')}</Text>
                  </Button>
                </View>
              </View>

              {detail.rating ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t('supportPage.myRating')}</Text>
                  <RatingStars value={detail.rating.rating} colorScheme={colorScheme} size="2xl" />
                  {detail.rating.comment ? (
                    <Text style={styles.descText}>{detail.rating.comment}</Text>
                  ) : null}
                </View>
              ) : canRate ? (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>{t('supportPage.serviceRating')}</Text>
                  <RatingStars
                    value={stars}
                    colorScheme={colorScheme}
                    size="2xl"
                    onChange={setStars}
                    rateLabel={(n) => `评分 ${n} 星`}
                  />
                  <TextField
                    colorScheme={colorScheme}
                    style={[styles.input, styles.replyInput]}
                    value={ratingComment}
                    onChangeText={setRatingComment}
                    multiline
                    placeholder={t('supportPage.ratingCommentPlaceholder')}
                    placeholderTextColor={tk.text.secondary}
                  />
                  <View style={styles.formActions}>
                    <Button
                      variant="default"
                      style={ratingBusy ? styles.btnDisabled : undefined}
                      disabled={ratingBusy}
                      onPress={() => void handleSubmitRating()}
                    >
                      <Text style={styles.primaryBtnText}>{t('supportPage.submitRating')}</Text>
                    </Button>
                  </View>
                </View>
              ) : null}
            </>
          ) : null}
        </ScrollView>
      </PageShell>
    )
  }

  /* ===== 列表 / 新建 双页签视图(对齐 web SupportPage) ===== */
  return (
    <PageShell
      style={[styles.container, hideBackground && styles.bgTransparent]}
      onBack={selectedId ? closeDetail : onBack}
      backLabel={t('common.back')}
      title={t('supportPage.title')}
      colorScheme={colorScheme}
      hideHeader={hideHeader}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={hideBackground ? styles.scrollFlush : styles.scroll}
        refreshControl={<Refreshable refreshing={loading && !error} onRefresh={onRefresh} />}
      >
        <ErrorToast message={actionToast} />
        {hideHeader ? null : (
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI AI"
            title={t('supportPage.title')}
            subtitle={t('supportPage.subtitle')}
            style={{ marginBottom: rnSpacing.sm }}
            testID="support-hero"
          />
        )}

        <SegmentedTabs
          items={[
            { id: 'list', label: t('supportPage.tabList') },
            { id: 'new', label: t('supportPage.tabNew') },
          ]}
          value={tab}
          onChange={(id) => setTab(id as 'list' | 'new')}
          colorScheme={colorScheme}
          style={styles.tabRowSpacing}
          testID="support-tab-switch"
        />

        {tab === 'new' ? (
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>{t('supportPage.titleLabel')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              maxLength={200}
              placeholder={t('supportPage.titlePlaceholder')}
              placeholderTextColor={tk.text.secondary}
            />

            <Text style={styles.fieldLabel}>{t('supportPage.categoryLabel')}</Text>
            {/* 分类/优先级选择统一走 CategoryMenu(换行平铺) */}
            <CategoryMenu
              items={[
                { id: '', label: t('supportPage.categoryNone') },
                ...categories.map((c) => ({ id: c.id, label: c.name })),
              ]}
              selectedId={categoryId}
              onSelect={setCategoryId}
              colorScheme={colorScheme}

              testID="support-category-bar"
            />

            <Text style={styles.fieldLabel}>{t('supportPage.priorityLabel')}</Text>
            <CategoryMenu
              items={PRIORITY_OPTIONS.map((p) => ({ id: p, label: t(PRIORITY_KEYS[p]) }))}
              selectedId={priority}
              onSelect={(id) => setPriority(id as SupportTicketPriority)}
              colorScheme={colorScheme}

              testID="support-priority-bar"
            />

            <Text style={styles.fieldLabel}>{t('supportPage.descLabel')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.inputMultiline]}
              value={desc}
              onChangeText={setDesc}
              multiline
              maxLength={5000}
              placeholder={t('supportPage.descPlaceholder')}
              placeholderTextColor={tk.text.secondary}
            />

            {formErr ? <FieldError message={formErr} colorScheme={colorScheme} /> : null}

            <View style={styles.formActions}>
              <Button
                style={styles.secondaryBtn}
                disabled={submitting}
                onPress={() => setTab('list')}
              >
                <Text style={styles.secondaryBtnText}>{t('supportPage.cancel')}</Text>
              </Button>
              <Button
                variant="default"
                style={submitting ? styles.btnDisabled : undefined}
                disabled={submitting}
                onPress={() => void handleSubmit()}
              >
                <Text style={styles.primaryBtnText}>{t('supportPage.submit')}</Text>
              </Button>
            </View>
          </View>
        ) : error && !loading ? (
          <ErrorState
            dense
            message={error}
            onRetry={onRefresh}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : loading && tickets.length === 0 ? (
          <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} />
        ) : tickets.length === 0 ? (
          <View style={styles.emptyBox}>
            {/* 2026-12-17 美化细化:手绘 Ticket 淡灰图标+灰字收编共享 EmptyState 紧凑档(暖纸底金线图标砖) */}
            <EmptyState
              bare
              icon={Ticket}
              title={t('supportPage.empty')}
              colorScheme={colorScheme}
              barePadding="none"
              askAiLabel={false}
            />
            {emptyAssistLabel && onEmptyAssist ? (
              <Button
                style={[styles.secondaryBtn, styles.emptyBtn, styles.assistBtn]}
                onPress={onEmptyAssist}
              >
                <Sparkles size={ICON_SIZES.md} color={tk.text.medium} strokeWidth={2} />
                <Text style={styles.secondaryBtnText}>{emptyAssistLabel}</Text>
                <ArrowRight size={ICON_SIZES.md} color={tk.text.medium} strokeWidth={2} />
              </Button>
            ) : null}
            <Button
              style={[styles.secondaryBtn, styles.emptyBtn, styles.submitBtnGap]}
              onPress={() => setTab('new')}
            >
              <Text style={styles.secondaryBtnText}>{t('supportPage.createFirst')}</Text>
            </Button>
          </View>
        ) : (
          tickets.map((ticket) => (
            <Tappable
              key={ticket.id}
              style={styles.card}
              accessibilityRole="button"
              onPress={() => void openDetail(ticket.id)}
            >
              <View style={styles.cardHead}>
                <View style={styles.iconBox}>
                  <Ticket size={ICON_SIZES.lg} color={tk.brandAccent.deep} strokeWidth={2} />
                </View>
                <View style={styles.rowMain}>
                  <Text style={styles.rowTitle}>{ticket.title}</Text>
                  <Text style={styles.rowSub}>
                    {ticket.ticketNo} · {formatDateTimeYmdHmRaw(ticket.createdAt)}
                  </Text>
                </View>
                {statusBadge(ticket.status)}
              </View>
            </Tappable>
          ))
        )}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
