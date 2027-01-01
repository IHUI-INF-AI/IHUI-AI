// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ModelList 模型列表 (mobile-rn 端)
 *
 * 对齐历史项目 ModelList.vue(模型选择浮层):
 * - SectionList 按类型分组:对话 / 图片 / 视频 / 音频 / 数字人 / 全能
 *   (对齐 Uniapp type 0=其他/全能 1=对话 2=图片 3=视频 4=音频 5=数字人;
 *    legacy vendor 分组名作为无 type 时的回退标题,保证不破坏现有调用方)
 * - 单项:icon + name + 排名第一徽章(组内 index 0,金色)+ NEW 角标(is_new==1)
 *   + 描述 + 免费/付费徽章 + 选中对勾(brand 黑底白勾)
 * - 组内按 isTop 排序(is_top==1 置顶)
 * - Agent 模式选项(showAgentMode + agentModeSelected + onAgentModeClick,可选)
 * - 逐项 slideUp 入场动画(animateEntrance,默认开启,反向 stagger)
 * - 单选 / 多选:selectionMode = 'single' | 'multiple'
 * - 加载态占位
 * - 浅色优雅风,无霓虹 / 无渐变 / 无 ttf;颜色走 theme/active-tokens 的主题 token
 * - 类型零 any,精确标注
 *
 * 2026-08-29 增补:ModelListItem 增加 category / modelTier 两个可选字段,
 * 供 ModelPickerList 做「默认列表 / 历史模型折叠区」分区。判定逻辑一律在后端
 * (ai-service model_catalog),本组件只透传字段,不重复实现分类规则。
 */
import { useEffect, useRef, useState } from 'react'
import { currentRnTheme, tokens } from '../theme/active-tokens'
import { useI18n } from '../i18n'
import { Bot, ChevronDown, ChevronUp, Lock, type LucideIcon } from 'lucide-react-native'
import { BrandIcon } from './brand-icon'
import type { ModelCapabilities, ModelTier, ModelUsageCategory } from '@ihui/types'
import type { ModelPickerPromotion } from '@ihui/shared/chat/model-picker'
import { formatMediaUnitPrice, formatPointsMultiplier } from '@ihui/shared/chat/model-price-display'
import { resolveVendorLabel } from '@ihui/shared/model-vendor'
import { formatContextWindow } from '@ihui/shared/utils/format'
import { getModelContextCapacity, normalizeContextLength } from '@ihui/api-client'
import {
  Animated,
  SectionList,
  StyleSheet,
  Text,
  View,
  type SectionListData,
  type SectionListRenderItem,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

import {
  rnMotion,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  TYPE_TRACKING,
} from '@ihui/design-tokens'
import { Button, badgeTextStyle, badgeBox, Checkbox, Tappable } from '@ihui/ui-native'
import { EmptyState, FieldError } from '@ihui/rn-app'
import { ModelListSkeleton } from '@ihui/rn-app/features/model-list/ModelListSkeleton'
import {
  MODEL_LIST_AGENT_GLYPH_PX,
  MODEL_LIST_BADGE_MARGIN_LEFT_PX,
  MODEL_LIST_BADGE_PADDING_X_PX,
  MODEL_LIST_BADGE_PADDING_Y_PX,
  MODEL_LIST_CHECK_BOX_PX,
  MODEL_LIST_CONTENT_BOTTOM_PADDING_PX,
  MODEL_LIST_EMPTY_PADDING_Y_PX,
  MODEL_LIST_NAME_FONT_PX,
  MODEL_LIST_POPUP_PAD_TOP_PX,
  MODEL_LIST_PRICE_BADGE_PADDING_X_PX,
  MODEL_LIST_PRICE_BADGE_PADDING_Y_PX,
  MODEL_LIST_SECTION_HEADER_FONT_PX,
  modelListCardRadiusStyle,
  modelListRowRadiusStyle,
} from '@ihui/shared/ui/model-list-spec'

/** 排名第一徽章金色(design-tokens 无同值金色,复刻 rankone 用;文字用品牌对比白) */
// color-literal-exempt: 榜单头名金是第三方榜单的既有观感,design-tokens 没有同值金色;收为命名常量,只此一处
const RANK_GOLD_BG = '#F5B301'
const RANK_GOLD_TEXT = tokens.surface.light

/** 模型类型分组标题(对齐 Uniapp ModelList.vue type 0-5) */
const MODEL_TYPE_TITLES: Readonly<Record<number, string>> = {
  0: 'model.type0',
  1: 'model.type1',
  2: 'model.type2',
  3: 'model.type3',
  4: 'model.type4',
  5: 'model.type5',
}

/** 单个模型条目 */
export interface ModelListItem {
  id: string
  name: string
  description: string
  /** emoji 字符 或 lucide 图标组件引用(统一图标) */
  icon: LucideIcon | string
  isFree: boolean
  /** NEW 角标(对齐 Uniapp is_new == 1) */
  isNew?: boolean
  /** 置顶标记(对齐 Uniapp is_top,组内排序置顶) */
  isTop?: boolean
  /** 不画 TOP1(虚拟行如「自动」用;它不是一个可比较的模型档) */
  hideRank?: boolean
  /** 不画价格角标(虚拟行如「自动」用;自动路由可能落到付费档,标免费/付费都不真) */
  hidePrice?: boolean
  /** 模型类型(0 其他/1 对话/2 图片/3 视频/4 音频/5 数字人) */
  type?: number
  /** 用途分类(后端 model_catalog 产出,可选;缺失按 chat 处理) */
  category?: ModelUsageCategory
  /** 代次档位(后端 model_catalog 产出,可选;缺失按 latest 处理) */
  modelTier?: ModelTier
  /** 厂商代码(如 'openai';有值时图标位渲染 BrandIcon 厂商真实矢量,web 同源) */
  vendor?: string
  /** 扣费倍率(智汇值):0=免费,其余直接显示 Nx(Web ModelTierTags 同口径) */
  pointsMultiplier?: number
  /** 日常基准倍率(活动生效时下发,用于划线日常价) */
  basePointsMultiplier?: number
  /** 当前生效的限时活动(顶部活动条 + 行内划线日常价/活动价) */
  promotion?: ModelPickerPromotion
  /** 媒体模型计费方式与单位价(与 Web ModelTierTags 同源:按张/秒/次) */
  billingMode?: 'token' | 'per_image' | 'per_video' | 'per_call'
  perUnitPrice?: number
  basePerUnitPrice?: number
  videoUnit?: 'call' | 'second' | null
  /** 实测能力位(详情面板与 Web ModelCapsBadges 同源) */
  capsVerified?: ModelCapabilities
  /** 聚合行全部可命中句柄(选中态按别名匹配,避免当前徽章丢失) */
  matchIds?: string[]
  /** 通道归属:platform=平台目录,pool=个人/运营号池 */
  channel?: 'platform' | 'pool'
  poolScope?: 'personal' | 'ops'
  /** 官方/补贴/锁定徽章(Web 行同口径) */
  isOfficial?: boolean
  subsidy?: boolean
  locked?: boolean
  /** 接入通道数(管理端详情用) */
  routeCount?: number
  accountCount?: number
  /** 平台接入 code（管理员平台小标题/详情 ID 用，区别于用于图标的 vendor 资产码） */
  provider?: string
  capabilities?: ModelCapabilities
  contextLength?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  verifiedAt?: number
  healthReason?: string
  healthError?: string
  /** 管理员平台小标题（挂在平台组第一行上，由 ModelPickerList 克隆注入） */
  platformHeader?: {
    vendor: string
    label: string
    count: number
    collapsed?: boolean
    onToggle?: () => void
  }
  /** 平台组收起时的占位行:只渲染可点击的平台标题,不渲染模型行 */
  platformCollapsedOnly?: boolean
}

/** 模型分组(legacy 按 vendor,现支持按 type 分组标题) */
export interface ModelListGroup {
  /** 旧字段:vendor 分组名(无 type/title 时作为分组标题回退) */
  vendor?: string
  /** 类型分组标题(0-5,优先于 vendor 显示) */
  type?: number
  /** 自定义分组标题(最高优先级) */
  title?: string
  /** 分组标识(折叠态按它记忆;缺省用 title) */
  key?: string
  /** 点击分组头折叠/展开(Web 模型选择器同交互) */
  onToggle?: () => void
  collapsed?: boolean
  /** 折叠态下仍显示真实条数(缺省用 models.length) */
  count?: number
  models: ModelListItem[]
}

/** 选中模式 */
export type ModelListSelectionMode = 'single' | 'multiple'

export interface ModelListProps {
  groups?: ModelListGroup[]
  /** 扁平模型目录(与小程序端同名同义):未给 groups 时由本端归档为单组渲染 */
  models?: ModelListItem[]
  /** 当前类型(与小程序端同名同义):数字按 type 过滤,字符串按 category 过滤 */
  currentType?: string | number
  /** 外观变体(与小程序端同名同义):'list' 普通 / 'popup' 弹出分类(card 底色) / 'picker' 选择器行样式 */
  variant?: 'list' | 'popup' | 'picker'
  selectionMode?: ModelListSelectionMode
  selectedIds?: string[]
  /** 单选便利入参(与小程序端同名同义):未给 selectedIds 时作为唯一选中项 */
  selectedId?: string
  onSelectChange?: (ids: string[]) => void
  /** 单项选中回调(与小程序端同名同义):回传被点的模型条目 */
  onSelect?: (item: ModelListItem) => void
  /** 加载态(与小程序端同名同义):true 时只渲染加载占位,不铺列表 */
  loading?: boolean
  /** 空态标题(缺省用 common.empty) */
  emptyTitle?: string
  /** 空态操作按钮文案(点击 onRetry) */
  retryLabel?: string
  /** 空态重试回调 */
  onRetry?: () => void
  /** Agent 模式选项(对齐 Uniapp showAgentMode,可选) */
  showAgentMode?: boolean
  /** Agent 模式选中态(对齐 Uniapp pitch === -1) */
  agentModeSelected?: boolean
  /** 点击 Agent 模式(对齐 Uniapp agent-mode-click,可选) */
  onAgentModeClick?: () => void
  /** 逐项 slideUp 入场动画(对齐 Uniapp slideUp,默认开启) */
  animateEntrance?: boolean
  /**
   * 外层容器样式(可选)。调用方需要把列表塞进定高/弹性容器时用,
   * 典型如 `style={{ flex: 1 }}`(RN 0.86 Fabric:ScrollView 需要父容器有确定高度才会滚动)。
   */
  style?: StyleProp<ViewStyle>
  /**
   * 列表内容尺寸变化(可选)。弹层要「按内容自适应高度」时由调用方消费:
   * 列表必须先有确定高度才会渲染并上报内容尺寸,调用方据此把 height 收回到内容高。
   */
  onContentSizeChange?: (width: number, height: number) => void
}

function resolveTitle(group: ModelListGroup, t: (k: string) => string): string {
  if (group.title) return group.title
  if (group.type !== undefined && group.type !== null) {
    const key = MODEL_TYPE_TITLES[group.type]
    if (key) {
      const typed = t(key)
      if (typed) return typed
    }
  }
  return group.vendor ?? 'model.catOther'
}

function Row({
  item,
  index,
  total,
  selected,
  animate,
  onPress,
}: {
  item: ModelListItem
  index: number
  total: number
  selected: boolean
  animate: boolean
  onPress: () => void
}): React.ReactElement {
  const { t } = useI18n()
  const translateY = useRef(new Animated.Value(animate ? 12 : 0)).current
  const opacity = useRef(new Animated.Value(animate ? 0 : 1)).current

  useEffect(() => {
    if (!animate) return
    // 反向 stagger(对齐 Uniapp animationDelay: (list.length - 1 - index) * 0.1s),封顶 8 步
    const delay = Math.max(0, Math.min(total - 1 - index, 8)) * 60
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: rnMotion.slow,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: rnMotion.slow,
        delay,
        useNativeDriver: true,
      }),
    ]).start()
  }, [animate, index, total, translateY, opacity])

  const rankOne = index === 0 && item.hideRank !== true
  const priceText =
    item.hidePrice === true
      ? null
      : typeof item.pointsMultiplier === 'number'
        ? item.pointsMultiplier === 0
          ? t('common.free')
          : `${Number.isInteger(item.pointsMultiplier) ? String(item.pointsMultiplier) : item.pointsMultiplier.toFixed(2)}x`
        : null
  const isFree =
    typeof item.pointsMultiplier === 'number' ? item.pointsMultiplier === 0 : item.isFree

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      <Tappable
        style={[styles.row, selected ? styles.rowSelected : null]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={item.name}
      >
        <View style={[styles.iconWrap, selected ? styles.iconWrapSelected : null]}>
          {item.vendor ? (
            <BrandIcon vendor={item.vendor} size={ICON_SIZES.xl} color={tokens.text.secondary} />
          ) : typeof item.icon === 'string' ? (
            <Text style={styles.iconEmoji}>{item.icon}</Text>
          ) : (
            <item.icon size={ICON_SIZES.xl} color={tokens.text.secondary} />
          )}
        </View>
        <View style={styles.body}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            {rankOne ? (
              <View style={styles.rankBadge}>
                <Text style={styles.rankBadgeText}>TOP1</Text>
              </View>
            ) : null}
            {item.isNew ? (
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>NEW</Text>
              </View>
            ) : null}
          </View>
          {item.description ? (
            <Text style={styles.description} numberOfLines={1}>
              {item.description}
            </Text>
          ) : null}
        </View>
        {priceText === null ? (
          item.hidePrice === true ? null : isFree ? (
            <View style={styles.freeBadge}>
              <Text style={styles.freeBadgeText}>{t('common.free')}</Text>
            </View>
          ) : (
            <View style={styles.paidBadge}>
              <Text style={styles.paidBadgeText}>{t('agentMarket.paid')}</Text>
            </View>
          )
        ) : isFree ? (
          <View style={styles.freeBadge}>
            <Text style={styles.freeBadgeText}>{priceText}</Text>
          </View>
        ) : (
          <View style={styles.paidBadge}>
            <Text style={styles.paidBadgeText}>{priceText}</Text>
          </View>
        )}
        {selected ? <Checkbox checked boxSize={MODEL_LIST_CHECK_BOX_PX} /> : null}
      </Tappable>
    </Animated.View>
  )
}

function formatPickerPrice(value: number): string {
  return formatPointsMultiplier(value) ?? '0'
}

function PickerRow({
  item,
  selected,
  onPress,
}: {
  item: ModelListItem
  selected: boolean
  onPress: () => void
}): React.ReactElement {
  const { t } = useI18n()
  const [detailsOpen, setDetailsOpen] = useState(false)
  const mediaPriceText = formatMediaUnitPrice(item.perUnitPrice, item.billingMode, item.videoUnit)
  const mediaBasePriceText = formatMediaUnitPrice(
    item.basePerUnitPrice,
    item.billingMode,
    item.videoUnit,
  )
  const hasMediaPromo =
    Boolean(item.promotion) &&
    Boolean(mediaBasePriceText) &&
    item.perUnitPrice !== undefined &&
    item.basePerUnitPrice !== undefined &&
    item.basePerUnitPrice !== item.perUnitPrice
  const priceText =
    !mediaPriceText && typeof item.pointsMultiplier === 'number'
      ? item.pointsMultiplier === 0
        ? t('chat.modelFree')
        : `${formatPickerPrice(item.pointsMultiplier)}x`
      : null
  const basePriceText =
    item.promotion &&
    typeof item.basePointsMultiplier === 'number' &&
    typeof item.pointsMultiplier === 'number' &&
    item.basePointsMultiplier !== item.pointsMultiplier
      ? `${formatPickerPrice(item.basePointsMultiplier)}x`
      : null
  const caps: string[] = []
  const verified = item.capsVerified as (ModelCapabilities & { stream?: boolean }) | undefined
  if (verified?.stream === true) caps.push(t('chat.capStream'))
  if (verified?.tools === true) caps.push(t('chat.capTools'))
  const contextLength =
    normalizeContextLength(item.contextLength) ?? getModelContextCapacity(item.id)
  if (contextLength && contextLength > 0) {
    caps.push(`${t('chat.capContext')} ${formatContextWindow(contextLength)}`)
  }
  let priceMeta: string | null = null
  if (
    typeof item.inputPricePerMillion === 'number' &&
    typeof item.outputPricePerMillion === 'number'
  ) {
    const fmt = (v: number) => `¥${Number.isInteger(v) ? v : v.toFixed(2)}`
    priceMeta =
      item.inputPricePerMillion === item.outputPricePerMillion
        ? `${fmt(item.inputPricePerMillion)}/M`
        : `${fmt(item.inputPricePerMillion)}–${fmt(item.outputPricePerMillion)}/M`
  }
  const scopeLabel =
    item.channel === 'pool'
      ? item.poolScope === 'personal'
        ? t('chat.modelPoolPersonal')
        : t('chat.modelPoolOps')
      : null
  const headerLabel = (() => {
    const vendor = item.platformHeader?.vendor ?? ''
    const { key, fallback } = resolveVendorLabel(vendor)
    if (!key) return fallback
    if (key.startsWith('vendor.')) {
      const translated = t(key)
      return translated && translated !== key ? translated : fallback
    }
    return key
  })()
  const platformHeaderContent = item.platformHeader ? (
    <>
      <BrandIcon
        vendor={item.platformHeader.vendor}
        size={ICON_SIZES.lg}
        color={tokens.text.secondary}
      />
      <Text style={styles.platformHeaderText} numberOfLines={1}>
        {headerLabel}
      </Text>
      <Text style={styles.platformHeaderCount}>· {item.platformHeader.count}</Text>
      {item.platformHeader.onToggle ? (
        item.platformHeader.collapsed ? (
          <ChevronDown size={ICON_SIZES.md} color={tokens.text.secondary} />
        ) : (
          <ChevronUp size={ICON_SIZES.md} color={tokens.text.secondary} />
        )
      ) : null}
    </>
  ) : null
  return (
    <>
      {item.platformHeader ? (
        item.platformHeader.onToggle ? (
          <Tappable
            style={styles.platformHeader}
            onPress={item.platformHeader.onToggle}
            accessibilityRole="button"
            accessibilityState={{ expanded: !item.platformHeader.collapsed }}
            accessibilityLabel={`${headerLabel} (${item.platformHeader.count})`}
          >
            {platformHeaderContent}
          </Tappable>
        ) : (
          <View style={styles.platformHeader}>{platformHeaderContent}</View>
        )
      ) : null}
      {item.platformCollapsedOnly ? null : (
        <View style={[styles.pickerRowWrap, selected ? styles.pickerRowSelected : null]}>
          <View style={styles.pickerRow}>
            <Tappable
              style={styles.pickerMain}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={item.name}
            >
              {item.vendor ? (
                <BrandIcon
                  vendor={item.vendor}
                  size={ICON_SIZES['2xl']}
                  color={tokens.text.secondary}
                />
              ) : typeof item.icon === 'string' ? (
                <Text style={styles.iconEmoji}>{item.icon}</Text>
              ) : (
                <item.icon size={ICON_SIZES['2xl']} color={tokens.text.secondary} />
              )}
              <View style={styles.pickerNameWrap}>
                <Text style={styles.pickerName} numberOfLines={2}>
                  {item.name}
                </Text>
                {selected ? (
                  <View style={styles.currentBadge}>
                    <Text style={styles.currentBadgeText}>{t('chat.modelSelected')}</Text>
                  </View>
                ) : null}
              </View>
              {item.isOfficial && !item.subsidy ? (
                <View style={[styles.tagBadge, selected ? styles.tagBadgeSelected : null]}>
                  <Text style={styles.tagBadgeText}>{t('chat.modelTagOfficial')}</Text>
                </View>
              ) : null}
              {item.subsidy ? (
                <View style={styles.subsidyBadge}>
                  <Text style={styles.subsidyBadgeText}>{t('chat.modelTagSubsidy')}</Text>
                </View>
              ) : null}
              {item.locked ? (
                <Lock
                  size={ICON_SIZES.md}
                  color={tokens.text.secondary}
                  accessibilityLabel={t('chat.modelLockedHint')}
                />
              ) : null}
              {mediaPriceText ? (
                <View style={styles.pickerPriceGroup}>
                  {hasMediaPromo && mediaBasePriceText ? (
                    <Text style={styles.pickerPriceBase}>{mediaBasePriceText}</Text>
                  ) : null}
                  <Text
                    style={[styles.pickerPrice, hasMediaPromo ? styles.pickerPricePromo : null]}
                  >
                    {mediaPriceText}
                  </Text>
                </View>
              ) : priceText !== null ? (
                <View style={styles.pickerPriceGroup}>
                  {basePriceText !== null ? (
                    <Text style={styles.pickerPriceBase}>{basePriceText}</Text>
                  ) : null}
                  <Text
                    style={[
                      styles.pickerPrice,
                      item.pointsMultiplier === 0
                        ? styles.pickerPriceFree
                        : basePriceText !== null
                          ? styles.pickerPricePromo
                          : null,
                    ]}
                  >
                    {priceText}
                  </Text>
                </View>
              ) : null}
            </Tappable>
            <Button
              variant={detailsOpen ? 'secondary' : 'icon-muted'}
              size="icon"
              style={styles.detailBtn}
              onPress={() => setDetailsOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={
                detailsOpen ? t('chat.modelDetailHide') : t('chat.modelDetailShow')
              }
              accessibilityState={{ expanded: detailsOpen }}
            >
              {detailsOpen ? (
                <ChevronUp size={ICON_SIZES.md} color={tokens.text.secondary} />
              ) : (
                <ChevronDown size={ICON_SIZES.md} color={tokens.text.secondary} />
              )}
            </Button>
          </View>
          {detailsOpen ? (
            <View style={styles.detailPanel}>
              {caps.length === 0 && !priceMeta ? (
                <EmptyState
                  bare
                  title={t('chat.modelDetailEmpty')}
                  colorScheme={currentRnTheme()}
                  barePadding="sm"
                />
              ) : (
                <View style={styles.detailCapsRow}>
                  {caps.map((cap) => (
                    <View key={cap} style={styles.detailCapBadge}>
                      <Text style={styles.detailCapText}>{cap}</Text>
                    </View>
                  ))}
                  {priceMeta ? (
                    <View style={styles.detailPriceBadge}>
                      <Text style={styles.detailPriceText}>{priceMeta}</Text>
                    </View>
                  ) : null}
                </View>
              )}
              <View style={styles.detailMetaRow}>
                {scopeLabel ? <Text style={styles.detailMuted}>{scopeLabel}</Text> : null}
                {typeof item.routeCount === 'number' && item.routeCount > 1 ? (
                  <Text style={styles.detailMuted}>
                    {t('chat.modelRouteCount', { count: item.routeCount })}
                  </Text>
                ) : null}
                <Text style={styles.detailMuted} numberOfLines={1}>
                  ID: {item.id}
                </Text>
              </View>
              {item.healthError ? (
                <FieldError colorScheme={currentRnTheme()} message={item.healthError} />
              ) : null}
            </View>
          ) : null}
        </View>
      )}
    </>
  )
}

function AgentModeRow({
  selected,
  onPress,
}: {
  selected: boolean
  onPress?: () => void
}): React.ReactElement {
  const { t } = useI18n()
  return (
    <Tappable
      style={[styles.row, selected ? styles.rowSelected : null]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={t('model.agentMode')}
    >
      <View style={[styles.iconWrap, selected ? styles.iconWrapSelected : null]}>
        {/* Agent 行 logo 位的字形墨迹档:两端共用同一档(小程序端 LineIcon bot 同取该档 ×
            TARO_RPX_PER_PX)—— 端内不再留第二份 20,改锚即两端跟随。
            注意:普通模型行的 `<item.icon size={20}>` 与 `iconEmoji` 的 20 **不**并入本档,
            它与该行的 40×44 logo 块同属 spec 头注登记的"行盒/logo 块"设计裁决项。 */}
        <Bot size={MODEL_LIST_AGENT_GLYPH_PX} color={tokens.text.secondary} />
      </View>
      <View style={styles.body}>
        <Text style={styles.name}>{t('model.agentMode')}</Text>
      </View>
      {selected ? <Checkbox checked boxSize={MODEL_LIST_CHECK_BOX_PX} /> : null}
    </Tappable>
  )
}

export default function ModelList({
  groups,
  models,
  currentType,
  variant = 'list',
  selectionMode = 'single',
  selectedIds,
  selectedId,
  onSelect,
  onSelectChange,
  loading = false,
  emptyTitle,
  retryLabel,
  onRetry,
  showAgentMode = false,
  agentModeSelected = false,
  onAgentModeClick,
  animateEntrance = true,
  style,
  onContentSizeChange,
}: ModelListProps): React.ReactElement {
  const { t } = useI18n()
  /** 选择态:selectedIds(复数)优先,退化到单值 selectedId */
  const effectiveSelectedIds = selectedIds ?? (selectedId === undefined ? [] : [selectedId])
  const selectedSet = new Set(effectiveSelectedIds)

  if (loading) {
    return (
      <ModelListSkeleton
        colors={{
          row: tokens.surface.muted,
          block: tokens.line.container,
        }}
        style={style}
      />
    )
  }

  /** 扁平目录归档(currentType 数字→按 type、字符串→按 category 过滤;无 models 时两者都不参与) */
  const flatModels: ModelListItem[] =
    models === undefined
      ? []
      : currentType === undefined || currentType === ''
        ? models
        : models.filter((m) =>
            typeof currentType === 'number' ? m.type === currentType : m.category === currentType,
          )
  const effectiveGroups: ModelListGroup[] =
    groups && groups.length > 0 ? groups : flatModels.length > 0 ? [{ models: flatModels }] : []

  interface ListSectionMeta {
    title: string
    group: ModelListGroup
  }
  /** 列表分组 section 数据(组内按 isTop 排序,RN SectionList 要求 data 字段为 ItemT[]) */
  const sections: SectionListData<ModelListItem, ListSectionMeta>[] = effectiveGroups
    .filter((g) => g.models.length > 0 || g.onToggle)
    .map((g) => {
      const models = [...g.models].sort((a, b) => (b.isTop ? 1 : 0) - (a.isTop ? 1 : 0))
      return { title: resolveTitle(g, t), group: g, data: models }
    })

  const handlePress = (item: ModelListItem): void => {
    onSelect?.(item)
    if (!onSelectChange) return
    if (selectionMode === 'single') {
      onSelectChange([item.id])
      return
    }
    const next = new Set(selectedSet)
    if (next.has(item.id)) {
      next.delete(item.id)
    } else {
      next.add(item.id)
    }
    onSelectChange(Array.from(next))
  }

  const renderItem: SectionListRenderItem<ModelListItem, ListSectionMeta> = ({
    item,
    index,
    section,
  }) =>
    variant === 'picker' ? (
      <PickerRow
        item={item}
        selected={selectedSet.has(item.id)}
        onPress={() => handlePress(item)}
      />
    ) : (
      <Row
        item={item}
        index={index}
        total={section.data.length}
        selected={selectedSet.has(item.id)}
        animate={animateEntrance}
        onPress={() => handlePress(item)}
      />
    )

  const renderSectionHeader = ({
    section,
  }: {
    section: SectionListData<ModelListItem, ListSectionMeta>
  }): React.ReactElement => {
    const toggle = section.group.onToggle
    const groupCount = section.group.count ?? section.group.models.length
    const content = (
      <>
        <Text style={styles.sectionHeaderTitle} numberOfLines={1}>
          {section.title}
        </Text>
        <View style={styles.sectionCount}>
          <Text style={styles.sectionCountText}>{groupCount}</Text>
        </View>
        {toggle ? (
          section.group.collapsed ? (
            <ChevronDown size={ICON_SIZES.md} color={tokens.text.secondary} />
          ) : (
            <ChevronUp size={ICON_SIZES.md} color={tokens.text.secondary} />
          )
        ) : null}
      </>
    )
    return toggle ? (
      <Tappable
        style={styles.sectionHeader}
        onPress={toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: !section.group.collapsed }}
        accessibilityLabel={`${section.title} (${groupCount})`}
      >
        {content}
      </Tappable>
    ) : (
      <View style={styles.sectionHeader}>{content}</View>
    )
  }

  const renderAgentHeader = showAgentMode
    ? (): React.ReactElement => (
        <AgentModeRow selected={agentModeSelected} onPress={onAgentModeClick} />
      )
    : undefined

  return (
    <SectionList<ModelListItem, ListSectionMeta>
      style={style}
      sections={sections}
      onContentSizeChange={onContentSizeChange}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      renderSectionHeader={renderSectionHeader}
      // 2026-09-27 合规复查:原 ItemSeparatorComponent 是 height:1 实色线、画在列表项之间,
      // 命中 AGENTS §4「禁止分割线」禁止清单(允许出路只有完整描边收口/语义强调左边框/编辑器
      // chrome,列表项间线不在其中)。分隔改由行自带 paddingVertical 的间距 + 选中态背景对比
      // (rowSelected surface.card vs listBody surface.bg)承担 —— §4 允许的两条,不新增数值档。
      ListHeaderComponent={renderAgentHeader}
      stickySectionHeadersEnabled
      ListEmptyComponent={
        <View style={styles.listEmpty}>
          <EmptyState
            bare
            bareSize="label"
            barePadding="none"
            colorScheme={currentRnTheme()}
            title={emptyTitle ?? t('common.empty')}
            actionLabel={onRetry ? retryLabel : undefined}
            onAction={onRetry}
          />
        </View>
      }
      contentContainerStyle={
        variant === 'popup' ? [styles.listBody, styles.popupBody] : styles.listBody
      }
    />
  )
}

const styles = StyleSheet.create({
  /** popup 变体:弹层卡片底色(与小程序端 .model-list-popup 同义) */
  popupBody: {
    backgroundColor: tokens.surface.card,
    paddingTop: MODEL_LIST_POPUP_PAD_TOP_PX,
  },
  listBody: {
    // 列表区不铺底(L1 契约):它落在页面里、由 page 底透出;刷 surface.bg 只会在
    // 卡片/弹层变体里打出一块与页底同色的"洞",两个变体各透一层底,看着就是两套灰。
    // 底部留白唯一源在 spec(小程序端同档补在 popup 容器上,规则 3)
    paddingBottom: MODEL_LIST_CONTENT_BOTTOM_PADDING_PX,
  },
  listEmpty: {
    // 空态上下留白与小程序端同用 MODEL_LIST_EMPTY_PADDING_Y_PX；EmptyState 本体不再叠档
    paddingVertical: MODEL_LIST_EMPTY_PADDING_Y_PX,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing.sm,
  },
  sectionHeaderText: {
    // 分组头字号唯一源在 spec(与小程序折叠区/分组标题同档,规则 4:非档值就近吸附到 12)
    fontSize: MODEL_LIST_SECTION_HEADER_FONT_PX,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.secondary,
    textTransform: 'uppercase',
    // 西文全大写字距统一走 TYPE_TRACKING.label(typography tracking),不是布局档。
    letterSpacing: TYPE_TRACKING.label,
  },
  sectionHeaderTitle: {
    flex: 1,
    fontSize: MODEL_LIST_NAME_FONT_PX,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  sectionCount: {
    minWidth: rnSpacing.xl,
    paddingHorizontal: MODEL_LIST_BADGE_PADDING_X_PX,
    paddingVertical: MODEL_LIST_BADGE_PADDING_Y_PX,
    ...modelListCardRadiusStyle((px) => px),
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCountText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.secondary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: rnSpacing.lg,
    paddingVertical: rnSpacing.md,
    gap: rnSpacing.md,
    // 行是可点控件，圆角与小程序同槽 Button 的 rounded-md 同取 control 档(6)：
    // 选中态整行铺 muted 底时四角不再方角，两端列表行同形。
    ...modelListRowRadiusStyle((px) => px),
    // 行容器不铺底(L1 契约):它落在列表/弹层里,底色由父卡透出。
    // 2026-12-14:原刷 surface.bg,在弹层卡里每行都是一条与页底同色的灰洞。
    backgroundColor: 'transparent',
  },
  rowSelected: {
    // 选中态用「小块灰底」而不是卡面白:透明行→卡面白之后在卡里几乎看不出来;
    // muted 在亮档比卡暗、暗档比卡亮,两主题都能读出选中。
    backgroundColor: tokens.surface.muted,
  },
  iconWrap: {
    width: rnSpacing['4xl'],
    // 44 = 块高(与宽不等方形):小程序同一位是 20×20(80rpx 行高内),两端行结构整体分叉
    // (RN 由 SectionList 自增高、小程序行盒在 pages/index/index.css 的 .ai-chu-row)——
    // 收同一档必然改一端整行高度,属设计裁决项而非取值分叉,登记在 spec 头注,不经 spec。
    height: rnSpacing['2xs'] * 22,
    // 圆角与小程序同一枚 logo 块同档:小程序默认列表位是 `w-10 h-10 rounded-lg bg-muted`
    // (40 见方 +  muted 底 + 首字母),此前本端写 xl 属跨端不同档,现收 card 档(用户定档:
    // 卡片一律 lg=8;40 见方的字块不是 panel,panel 档归弹窗/面板容器)。
    ...modelListCardRadiusStyle((px) => px),
    backgroundColor: tokens.surface.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 选中行已是 muted 底:logo 块切到 card 反衬,避免块底与选中行同色融成一片。
  iconWrapSelected: {
    backgroundColor: tokens.surface.card,
  },
  iconEmoji: {
    // 块内字形走 ICON_SIZES.xl(20),与 lucide 分支 ICON_SIZES.xl 同档
    fontSize: ICON_SIZES.xl,
    lineHeight: rnType.heading.lineHeight,
    // 首字母颜色与 lucide 分支(item.icon 组件)同 token:主题自适应,
    // 否则暗色模式下继承默认黑字落在 muted 深底上不可读(2026-10-15 用户报)
    color: tokens.text.secondary,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  body: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  name: {
    // 模型名称字号唯一源在 spec(规则 2 取紧凑档:此前本端 16 vs 小程序 14)
    fontSize: MODEL_LIST_NAME_FONT_PX,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
    flexShrink: 1,
  },
  description: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
    // 2 = 描述行距:该行本端独有(小程序该行装的是"用途分类"标签,不同元素),不经 spec
    marginTop: rnSpacing['2xs'],
  },
  rankBadge: {
    ...badgeBox,
    marginLeft: MODEL_LIST_BADGE_MARGIN_LEFT_PX,
    backgroundColor: RANK_GOLD_BG,
  },
  rankBadgeText: {
    ...badgeTextStyle,
    // 徽章字号/内衬/左距自 2026-09-27 起经 @ihui/shared/ui/model-list-spec 两端同吃:
    // 小程序同一位原为 rankone.png / mian_label.png 位图,已按"择优=矢量优先 + 徽章禁位图"
    // (AGENTS §4)换成与本端同形的文字徽章 —— 这不再是单侧媒介差,而是同一元素的同一组档。
    color: RANK_GOLD_TEXT,
    lineHeight: rnType.badge.lineHeight,
  },
  newBadge: {
    ...badgeBox,
    marginLeft: MODEL_LIST_BADGE_MARGIN_LEFT_PX,
    backgroundColor: tokens.danger.DEFAULT,
  },
  newBadgeText: {
    ...badgeTextStyle,
    color: tokens.surface.light,
    lineHeight: rnType.badge.lineHeight,
  },
  freeBadge: {
    ...badgeBox,
    paddingHorizontal: MODEL_LIST_PRICE_BADGE_PADDING_X_PX,
    paddingVertical: MODEL_LIST_PRICE_BADGE_PADDING_Y_PX,
    backgroundColor: tokens.success.lighter,
  },
  freeBadgeText: {
    ...badgeTextStyle,
    color: tokens.success.deepText,
  },
  paidBadge: {
    ...badgeBox,
    paddingHorizontal: MODEL_LIST_PRICE_BADGE_PADDING_X_PX,
    paddingVertical: MODEL_LIST_PRICE_BADGE_PADDING_Y_PX,
    backgroundColor: tokens.warning.amberLight,
  },
  paidBadgeText: {
    ...badgeTextStyle,
    color: tokens.warning.amberText,
  },
  // 选择器行（对齐 Web ModelSelector 行：24 图标 + 18 名称 + 当前徽章 + 纯文本倍率 + 详情折叠）
  pickerRowWrap: {
    marginHorizontal: rnSpacing.sm,
    ...modelListCardRadiusStyle((px) => px),
    backgroundColor: 'transparent',
  },
  pickerRowSelected: {
    backgroundColor: tokens.surface.muted,
  },
  platformHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
    paddingHorizontal: rnSpacing.sm,
    paddingTop: rnSpacing.sm,
    paddingBottom: rnSpacing['xs-loose'],
  },
  platformHeaderText: {
    fontSize: MODEL_LIST_NAME_FONT_PX,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  platformHeaderCount: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.secondary,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: rnSpacing['4xl'],
  },
  pickerMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['sm-loose'],
    paddingHorizontal: rnSpacing['sm-loose'],
    paddingVertical: rnSpacing['xs-loose'],
  },
  pickerNameWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.sm,
    minWidth: rnSpacing.none,
  },
  pickerName: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
    flexShrink: 1,
  },
  currentBadge: {
    ...badgeBox,
    backgroundColor: tokens.surface.card,
    alignSelf: 'center',
  },
  currentBadgeText: {
    ...badgeTextStyle,
    color: tokens.text.primary,
  },
  tagBadge: {
    ...badgeBox,
    backgroundColor: tokens.surface.muted,
  },
  tagBadgeSelected: {
    backgroundColor: tokens.surface.card,
  },
  tagBadgeText: {
    ...badgeTextStyle,
    color: tokens.text.secondary,
  },
  subsidyBadge: {
    ...badgeBox,
    backgroundColor: tokens.success.lighter,
  },
  subsidyBadgeText: {
    ...badgeTextStyle,
    color: tokens.success.deepText,
  },
  pickerPrice: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.regular,
    color: tokens.text.secondary,
  },
  pickerPriceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: rnSpacing['xs-loose'],
  },
  pickerPriceBase: {
    fontSize: MODEL_LIST_NAME_FONT_PX,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.regular,
    color: tokens.text.secondary,
    textDecorationLine: 'line-through',
  },
  pickerPriceFree: {
    color: tokens.success.deepText,
  },
  pickerPricePromo: {
    color: tokens.text.primary,
    fontWeight: FONT_WEIGHTS.medium,
  },
  detailBtn: {
    marginRight: rnSpacing['sm-loose'],
  },
  detailPanel: {
    marginHorizontal: rnSpacing.sm,
    marginBottom: rnSpacingFor.cardGap,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['xs-loose'],
    ...modelListCardRadiusStyle((px) => px),
    backgroundColor: tokens.surface.card,
    gap: rnSpacing['xs-loose'],
  },
  detailCapsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rnSpacing['2xs'],
  },
  detailCapBadge: {
    ...badgeBox,
    backgroundColor: tokens.surface.muted,
  },
  detailCapText: {
    ...badgeTextStyle,
    color: tokens.text.secondary,
  },
  detailPriceBadge: {
    ...badgeBox,
    backgroundColor: tokens.warning.amberLight,
  },
  detailPriceText: {
    ...badgeTextStyle,
    color: tokens.warning.amberText,
  },
  detailMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: rnSpacing.sm,
  },
  detailMuted: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.text.secondary,
  },
  // 加载态骨架屏已收编共享 ModelListSkeleton(几何在 model-list-spec,配色由本端注入)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
