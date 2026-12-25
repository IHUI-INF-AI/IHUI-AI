// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 朋友圈遍历停止原因 → 展示语义映射（纯函数，无 React 依赖，便于单测直连）。
 *
 * 契约：stopReason 取值 page-limit / scroll-stalled / occluded / no-more-data /
 * no-content / error / unsupported / null；limitReached 与 occludedBy 随行。
 * page-limit 与 limitReached 一律归成功态，不允许渲染成失败或部分失败。
 */
import type {
  WechatMomentFetchResult,
  WechatMomentFieldAvailability,
  WechatMomentStopReason,
  WechatMomentView,
} from '@ihui/types'

/** 与 @/components/feedback 的 Alert variant 对齐的可告警档位。 */
type MomentStatusTone = 'success' | 'warning' | 'danger'

type TFn = (key: string, values?: Record<string, string | number>) => string

interface MomentStatusMeta {
  tone: MomentStatusTone
  title: string
  description: string
}

interface MomentStatusInput {
  stopReason: WechatMomentStopReason | null
  limitReached: boolean
  occludedBy: string | null
  fetched: number
}

function pageLimitMeta(fetched: number, tail: string, t: TFn): MomentStatusMeta {
  return {
    tone: 'success',
    title: t('titlePageLimit'),
    description: t('pageLimitDesc', { fetched, tail }),
  }
}

/**
 * 把遍历结果翻译成卡片上的 Alert 文案。终止原因缺失时按「有数据 / 无数据」兜底，
 * 不再回退到 partial 这类旧字段做一刀切。
 */
export function describeMomentFetchStatus(input: MomentStatusInput, t: TFn): MomentStatusMeta {
  const { stopReason, limitReached, occludedBy, fetched } = input

  switch (stopReason) {
    case 'page-limit':
      return pageLimitMeta(fetched, t('pageLimitTailFull'), t)
    case 'occluded': {
      const windowName = occludedBy?.trim() ?? ''
      return {
        tone: 'warning',
        title: t('occludedTitle'),
        description: windowName
          ? t('occludedByName', { window: windowName })
          : t('occludedGeneric'),
      }
    }
    case 'scroll-stalled':
      return {
        tone: 'warning',
        title: t('scrollStalledTitle'),
        description: t('scrollStalledDesc'),
      }
    case 'no-more-data':
      return {
        tone: 'success',
        title: t('bottomTitle'),
        description: t('bottomDesc', { fetched }),
      }
    case 'no-content':
      return {
        tone: 'warning',
        title: t('noContentTitle'),
        description: t('noContentDesc'),
      }
    case 'error':
      return {
        tone: 'danger',
        title: t('errorTitle'),
        description: t('errorDesc'),
      }
    case 'unsupported':
      return {
        tone: 'warning',
        title: t('unsupportedTitle'),
        description: t('unsupportedDesc'),
      }
    case null:
      if (limitReached) {
        return pageLimitMeta(fetched, t('pageLimitTailShort'), t)
      }
      if (fetched > 0) {
        return {
          tone: 'success',
          title: t('fetchedTitle', { fetched }),
          description: t('fetchedDesc'),
        }
      }
      return {
        tone: 'warning',
        title: t('noDataTitle'),
        description: t('noDataDesc'),
      }
  }

  return {
    tone: 'warning',
    title: t('unknownTitle'),
    description: t('unknownDesc'),
  }
}

/**
 * 字段可得性 → 一行展示文案。桥未上报 fields（null/undefined）时返回 null，
 * 由调用方决定是否渲染；不替缺失字段补造「可得」结论。
 */
export function formatMomentFields(
  fields: WechatMomentFieldAvailability | null | undefined,
  t: TFn,
): string | null {
  if (!fields) return null
  const yesNo = (value: boolean): string => (value ? t('fieldYes') : t('fieldNo'))
  const segments = [
    `${t('fieldMedia')}${yesNo(fields.media)}`,
    `${t('fieldLikes')}${yesNo(fields.likes)}`,
    `${t('fieldComments')}${yesNo(fields.comments)}`,
    `${t('fieldAuthor')}${yesNo(fields.authorIdentity)}`,
  ]
  const tail = fields.reason ? t('fieldsReasonTail', { reason: fields.reason }) : ''
  return `${t('fieldsPrefix')}${segments.join(t('fieldsSep'))}${tail}`
}

/**
 * DB sidecar 媒体落盘统计 → 一行展示文案。
 * 未请求落盘时返回 null；缓存未命中不是下载失败，必须分开显示。
 */
export function formatMomentMediaStats(
  input:
    | Pick<
        WechatMomentFetchResult,
        | 'downloadMedia'
        | 'localCacheOnly'
        | 'downloadedMedia'
        | 'mediaCacheHits'
        | 'mediaCacheMisses'
        | 'mediaDownloadErrors'
      >
    | null
    | undefined,
  t: TFn,
): string | null {
  if (!input || input.downloadMedia !== true) return null
  const count = (value: number | undefined): number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
  const segments = [t('mediaSaved', { count: count(input.downloadedMedia) })]
  if (input.localCacheOnly === true) segments.push(t('localCacheOnly'))
  segments.push(t('cacheHits', { count: count(input.mediaCacheHits) }))
  segments.push(t('cacheMisses', { count: count(input.mediaCacheMisses) }))
  if (count(input.mediaDownloadErrors) > 0) {
    segments.push(t('downloadFailed', { count: count(input.mediaDownloadErrors) }))
  }
  return segments.join(' · ')
}

/** 仅当图片数量为正整数时保留；0、负数、小数、非数字一律不展示。 */
function positiveImageCount(moment: WechatMomentView): number | undefined {
  const value = moment.imageCount
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : undefined
}

/** 仅保留非空评论行；非字符串元素与空串过滤掉。 */
function validCommentTexts(moment: WechatMomentView): string[] {
  if (!Array.isArray(moment.commentTexts)) return []
  return moment.commentTexts.filter(
    (item): item is string => typeof item === 'string' && item.trim().length > 0,
  )
}

/** DB sidecar 点赞名单；OCR/UIA 不返回时为空。 */
function validLikeUsers(moment: WechatMomentView): string[] {
  if (!Array.isArray(moment.likeUsers)) return []
  return moment.likeUsers.filter(
    (item): item is string => typeof item === 'string' && item.trim().length > 0,
  )
}

/**
 * 单条动态的摘要行：图片数量 · 相对时间 · 点赞人数 · 评论条数，按这个顺序用「 · 」拼接。
 * 任一项缺失或为脏值都自动不显示；四项都没有时返回 null，由调用方决定是否渲染。
 */
export function formatMomentExtra(
  moment: WechatMomentView | null | undefined,
  t: TFn,
): string | null {
  if (!moment) return null
  const segments: string[] = []
  const imageCount = positiveImageCount(moment)
  if (imageCount !== undefined) segments.push(t('imageCount', { count: imageCount }))
  const timeText = typeof moment.timeText === 'string' ? moment.timeText.trim() : ''
  if (timeText) segments.push(timeText)
  const likes = validLikeUsers(moment)
  if (likes.length > 0) segments.push(t('likesCount', { count: likes.length }))
  const comments = validCommentTexts(moment)
  if (comments.length > 0) segments.push(t('commentsCount', { count: comments.length }))
  return segments.length > 0 ? segments.join(' · ') : null
}