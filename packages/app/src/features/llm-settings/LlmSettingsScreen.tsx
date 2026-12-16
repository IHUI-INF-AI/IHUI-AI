// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 供应商与模型配置(BYOK)共享屏 —— 三端渲染唯一真相源。
 *
 * 分工:
 *  - 本屏只画界面、只发事件;取数、鉴权、请求、弹窗表单全部在平台薄壳。
 *  - **能力探测式渲染**:每个操作只在其回调被传入时才出现。RN 薄壳只传
 *    `providers` + BYOK 四步回调即可跑简版;Web 薄壳传全量模型树与全部操作回调,
 *    同一张屏立刻呈现与 Web 基准一致的完整能力。这样不会出现"点了没反应"的死按钮,
 *    也不需要在屏内判断平台。
 *
 * 平台注入点(Web 用它们挂自己的深水区,RN 不传则不占位):
 *  - `renderHeaderActions` 顶部工具栏(批量导入导出 / 导入 CLI 配置 / 新建供应商)
 *  - `renderEmptyExtra`    空态附加内容(模板快捷开始 / AI 助手)
 *  - `renderExtraDialogs`  屏尾挂载区(供应商表单、模型表单、批量、对比、复制、新手引导)
 *
 * 响应式:用 `useWindowDimensions` 决定卡片列数(≥1024 两列),不写平台分支。
 */
import { useMemo, useState, type ReactNode } from 'react'
import type { ProviderHealthStatus } from '@ihui/types'
import { toProviderHealthStatus } from '@ihui/api-client/endpoints/llm-settings-types-v2'
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import {
  ArrowLeftRight,
  Check,
  Copy,
  Edit3,
  KeyRound,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
  Zap,
} from 'lucide-react-native'
import { semanticIconComponent } from '../../lib/generated/semantic-icons'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PasswordField } from '../../components/PasswordField'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import {
  badgeBox,
  cardSurfaceRaised,
  buttonAppearance,
  buttonForeground,
  AppModal,
  Loading,
  Switch,
  Button,
  Tappable,
} from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
import { formatPrice } from '@ihui/shared/utils/format'

/** BYOK 向导入口:与 web 基准端 settings/llm 同为 aiMagic 语义 */
const MagicIcon = semanticIconComponent('aiMagic')

/** 健康档封闭联合,直接派生自 `@ihui/types` PROVIDER_HEALTH_STATUSES(唯一真相源,不重述档位) */
export type LlmHealthStatus = ProviderHealthStatus

export interface LlmModelView {
  id: number | string
  modelId: string
  displayName?: string | null
  contextLength?: number
  enabled?: boolean
  isDefault?: boolean
}

export interface LlmProviderRowView {
  id: number | string
  name: string
  baseUrl: string
  enabled: boolean
  /** 简版薄壳只给模型数;给了 `models` 则以 `models` 为准 */
  modelCount?: number
  providerCode?: string
  apiFormat?: string
  hasApiKey?: boolean
  healthStatus?: LlmHealthStatus
  lastTestStatus?: 'success' | 'failed' | null
  lastTestResponseMs?: number | null
  lastTestError?: string | null
  usage30dTokens?: number
  usage30dCostCents?: number
  models?: LlmModelView[]
}

export interface LlmGroupView {
  group: string
  groupLabel: string
  /** 该分组下供应商数;不传则不显示计数 */
  count?: number
}

export interface LlmUpstreamModelView {
  id: string
  contextLength?: number | null
}

export interface ByokProviderOption {
  code: string
  name: string
  baseUrl: string
  defaultModelId: string
}

export type ByokVerifyState = 'idle' | 'verifying' | 'success' | 'failed' | 'unavailable'

/**
 * 操作进行中标记。键形如 `toggle:3` / `test:3` / `fetch:3` / `del-provider:3` /
 * `test-model:3:7` / `del-model:3:7`,按 provider / model 精确到条目,多卡片可并行转圈。
 */
export type LlmPendingKey = string

export interface LlmSettingsScreenProps {
  t: (key: string, params?: Record<string, string | number>) => string
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  loading: boolean
  error: string | null
  providers: LlmProviderRowView[]

  /** 分组导航;不传则整段不渲染 */
  groups?: LlmGroupView[]
  activeGroup?: string
  onSelectGroup?: (group: string) => void

  /** 分组筛选的"全部 / 未分组"两个伪分组文案(由平台按自己的词表传入,屏内不持有文案) */
  groupAllLabel?: string
  groupUngroupedLabel?: string

  /**
   * 是否显示"共 N 个 · 已启用 M"统计行。
   * 词条在 `llmSettings.v2.listCount`,只存在于 Web 词表;RN 简版不传即不显示,
   * 避免移动端把裸键名渲染出来。
   */
  showCountLine?: boolean

  /** 操作进行中标记集合 */
  pending?: Record<LlmPendingKey, boolean>

  // —— provider 级操作(不传则对应按钮不渲染) ——
  onToggleProvider?: (provider: LlmProviderRowView, enabled: boolean) => void
  onTestProvider?: (provider: LlmProviderRowView) => void
  onFetchUpstream?: (provider: LlmProviderRowView) => void
  onDeleteProvider?: (provider: LlmProviderRowView) => void
  onEditProvider?: (provider: LlmProviderRowView) => void
  onAddModel?: (provider: LlmProviderRowView) => void

  /** 已拉取的上游模型表,键为 provider id(字符串化);有值才展开面板 */
  upstreamByProvider?: Record<string, LlmUpstreamModelView[]>

  // —— model 级操作(不传则对应图标不渲染) ——
  onTestModel?: (provider: LlmProviderRowView, model: LlmModelView) => void
  onCompareModel?: (provider: LlmProviderRowView, model: LlmModelView) => void
  onCopyModel?: (provider: LlmProviderRowView, model: LlmModelView) => void
  onEditModel?: (provider: LlmProviderRowView, model: LlmModelView) => void
  onDeleteModel?: (provider: LlmProviderRowView, model: LlmModelView) => void

  /** 平台注入点 */
  renderHeaderActions?: () => ReactNode
  renderEmptyExtra?: () => ReactNode
  renderExtraDialogs?: () => ReactNode

  /** 屏尾安全提示;不传则不占位 */
  securityNote?: string

  // —— BYOK 四步向导 ——
  wizardProviders: ByokProviderOption[]
  wizardOpen: boolean
  wizardStep: 0 | 1 | 2 | 3
  selectedCode: string | null
  apiKey: string
  verifyState: ByokVerifyState
  verifyMsg: string
  actionPending: boolean
  onRetry: () => void
  onNext: () => void
  onWizardOpen: () => void
  onWizardClose: () => void
  onSelectProvider: (code: string) => void
  onApiKeyChange: (v: string) => void
  onVerify: () => void
  onActivate: () => void
}

export function LlmSettingsScreen({
  t,
  colorScheme = 'light',
  onBack,
  loading,
  error,
  providers,
  groups,
  activeGroup,
  onSelectGroup,
  groupAllLabel,
  groupUngroupedLabel,
  showCountLine,
  pending,
  onToggleProvider,
  onTestProvider,
  onFetchUpstream,
  onDeleteProvider,
  onEditProvider,
  onAddModel,
  upstreamByProvider,
  onTestModel,
  onCompareModel,
  onCopyModel,
  onEditModel,
  onDeleteModel,
  renderHeaderActions,
  renderEmptyExtra,
  renderExtraDialogs,
  securityNote,
  wizardProviders,
  wizardOpen,
  wizardStep,
  selectedCode,
  apiKey,
  verifyState,
  verifyMsg,
  actionPending,
  onRetry,
  onNext,
  onWizardOpen,
  onWizardClose,
  onSelectProvider,
  onApiKeyChange,
  onVerify,
  onActivate,
}: LlmSettingsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  /**
   * 四档封闭(2026-12-09 从旧 ProviderCardV2 收编):
   * 文案一律全路径字面量键 —— 动态拼 `health.${status}` 会让静态取词扫描看不见这四档;
   * 配色按封闭联合建 Record —— 三档三元猜色在漏档时会静默落进最后一档。
   */
  const HEALTH_LABEL_KEYS: Record<LlmHealthStatus, string> = {
    healthy: 'llmSettings.v2.health.healthy',
    degraded: 'llmSettings.v2.health.degraded',
    down: 'llmSettings.v2.health.down',
    unknown: 'llmSettings.v2.health.unknown',
  }
  const HEALTH_BADGE_CLASS: Record<LlmHealthStatus, object> = {
    healthy: styles.badgeHealthOk,
    degraded: styles.badgeHealthWarn,
    down: styles.badgeHealthDown,
    unknown: styles.badgeHealthUnknown,
  }
  const [keyVisible, setKeyVisible] = useState(false)
  const selected = wizardProviders.find((p) => p.code === selectedCode) ?? null
  const { width } = useWindowDimensions()
  const twoColumns = width >= 1024

  const enabledCount = providers.filter((p) => p.enabled).length
  const isPend = (key: LlmPendingKey) => Boolean(pending?.[key])

  /** 有任一 provider 级操作能力才显示卡片底部操作栏 */
  const hasProviderActions = Boolean(
    onTestProvider || onFetchUpstream || onEditProvider || onDeleteProvider,
  )
  /** 有任一 model 级操作能力才显示模型行图标组 */
  const hasModelActions = Boolean(
    onTestModel || onCompareModel || onCopyModel || onEditModel || onDeleteModel,
  )

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('llmSettings.title')}</Text>
          {/* BYOK 向导入口按厂商清单存在与否决定:Web 端不用四步向导(用表单弹窗),
              传空清单 ⇒ 此处不渲染,避免出现点了没反应的入口 */}
          {wizardProviders.length > 0 ? (
            <Button
              variant="default"
              onPress={onWizardOpen}
              style={styles.fab}
              pressedStyle={styles.btnPressed}
            >
              <MagicIcon size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
              <Text style={styles.fabText}>{t('byok.fab')}</Text>
            </Button>
          ) : null}
        </PageShell.Header>
      }
    >
      <ScrollView contentContainerStyle={styles.body}>
        {renderHeaderActions ? <View style={styles.toolbar}>{renderHeaderActions()}</View> : null}

        {groups && groups.length > 0 && onSelectGroup ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <Tappable
              onPress={() => onSelectGroup('__all__')}
              style={[styles.chip, (activeGroup ?? '__all__') === '__all__' && styles.chipOn]}
              pressedStyle={styles.btnPressed}
              accessibilityRole="button"
            >
              <Text
                style={
                  (activeGroup ?? '__all__') === '__all__' ? styles.chipOnText : styles.chipText
                }
              >
                {groupAllLabel ?? t('llmSettings.v2.groupSidebar.all')}
              </Text>
            </Tappable>
            <Tappable
              onPress={() => onSelectGroup('__ungrouped__')}
              style={[styles.chip, activeGroup === '__ungrouped__' && styles.chipOn]}
              pressedStyle={styles.btnPressed}
              accessibilityRole="button"
            >
              <Text style={activeGroup === '__ungrouped__' ? styles.chipOnText : styles.chipText}>
                {groupUngroupedLabel ?? t('llmSettings.v2.groupSidebar.ungrouped')}
              </Text>
            </Tappable>
            {groups.map((g) => (
              <Tappable
                key={g.group}
                onPress={() => onSelectGroup(g.group)}
                style={[styles.chip, activeGroup === g.group && styles.chipOn]}
                pressedStyle={styles.btnPressed}
                accessibilityRole="button"
              >
                <Text style={activeGroup === g.group ? styles.chipOnText : styles.chipText}>
                  {g.groupLabel}
                  {typeof g.count === 'number' ? ` ${g.count}` : ''}
                </Text>
              </Tappable>
            ))}
          </ScrollView>
        ) : null}

        {loading ? (
          <View style={styles.center}>
            <Loading size={ICON_SIZES.xl} color={tk.brand.cta} />
          </View>
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : providers.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              icon={<KeyRound size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
              title={t('llmSettings.empty')}
              desc={t('llmSettings.emptyDesc')}
              colorScheme={colorScheme}
            />
            {renderEmptyExtra ? <View style={styles.emptyExtra}>{renderEmptyExtra()}</View> : null}
          </View>
        ) : (
          <View style={styles.list}>
            {showCountLine && providers.length > 0 ? (
              <Text style={styles.countLine}>
                {t('llmSettings.v2.listCount', {
                  total: providers.length,
                  enabledCount: enabledCount,
                })}
              </Text>
            ) : null}

            <View style={styles.grid}>
              {providers.map((p) => {
                const models = p.models ?? []
                const modelCount = p.models ? models.length : (p.modelCount ?? 0)
                const upstream = upstreamByProvider?.[String(p.id)]
                const healthStatus = toProviderHealthStatus(p.healthStatus)

                return (
                  <View
                    key={String(p.id)}
                    style={[
                      styles.card,
                      twoColumns && styles.cardHalf,
                      !p.enabled && styles.cardOff,
                    ]}
                  >
                    {/* 卡片头:名称 + 状态徽章 + 开关 */}
                    <View style={styles.cardHead}>
                      <View style={styles.cardHeadMain}>
                        <Text style={styles.cardName} numberOfLines={1}>
                          {p.name}
                        </Text>
                        <View style={styles.badgeRow}>
                          <Text style={p.enabled ? styles.badgeOn : styles.badgeOff}>
                            {p.enabled ? t('llmSettings.enabled') : t('llmSettings.disabled')}
                          </Text>
                          {p.hasApiKey === false ? (
                            <Text style={styles.badgeWarn}>{t('llmSettings.v2.noKey')}</Text>
                          ) : null}
                          {p.healthStatus ? (
                            <Text style={[styles.badgeHealth, HEALTH_BADGE_CLASS[healthStatus]]}>
                              {t(HEALTH_LABEL_KEYS[healthStatus])}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      {onToggleProvider ? (
                        <Switch
                          checked={p.enabled}
                          onCheckedChange={(v) => onToggleProvider(p, v)}
                          disabled={isPend(`toggle:${p.id}`)}
                        />
                      ) : null}
                    </View>

                    {/* 副行:模板 · 协议 · baseUrl */}
                    <Text style={styles.cardSub} numberOfLines={1}>
                      {p.providerCode ? `${p.providerCode} · ` : ''}
                      {p.apiFormat ?? 'openai_chat'}
                    </Text>
                    <Text style={styles.cardUrl} numberOfLines={1}>
                      {p.baseUrl}
                    </Text>

                    {/* 测试状态 / 用量 */}
                    {p.lastTestStatus !== undefined || p.lastTestError ? (
                      <Text
                        style={[
                          styles.cardMeta,
                          p.lastTestStatus === 'success'
                            ? styles.metaOk
                            : p.lastTestStatus === 'failed'
                              ? styles.metaBad
                              : undefined,
                        ]}
                        numberOfLines={2}
                      >
                        {p.lastTestStatus === 'success'
                          ? t('llmSettings.v2.testSuccessWithTime', {
                              ms: p.lastTestResponseMs ?? 0,
                              date: '—',
                            })
                          : p.lastTestStatus === 'failed'
                            ? t('llmSettings.v2.testFailed')
                            : t('llmSettings.v2.untested')}
                        {typeof p.usage30dTokens === 'number' && p.usage30dTokens > 0
                          ? `  ·  ${(p.usage30dTokens / 1000).toFixed(1)}K tokens`
                          : ''}
                        {typeof p.usage30dCostCents === 'number' && p.usage30dCostCents > 0
                          ? `  ·  $${formatPrice(p.usage30dCostCents)}`
                          : ''}
                      </Text>
                    ) : null}

                    {p.lastTestStatus === 'failed' && p.lastTestError ? (
                      <Text style={styles.errLine} numberOfLines={3}>
                        {p.lastTestError}
                      </Text>
                    ) : null}

                    {/* 模型区 */}
                    <View style={styles.modelsHead}>
                      <Text style={styles.modelsTitle}>
                        {t('llmSettings.v2.modelsCount', { count: modelCount })}
                      </Text>
                      {onAddModel ? (
                        <Tappable
                          onPress={() => onAddModel(p)}
                          style={styles.linkBtn}
                          pressedStyle={styles.btnPressed}
                          accessibilityRole="button"
                        >
                          <Plus size={ICON_SIZES.xs} color={tk.brand.cta} />
                          <Text style={styles.linkText}>{t('llmSettings.v2.addModel')}</Text>
                        </Tappable>
                      ) : null}
                    </View>

                    {p.models ? (
                      models.length === 0 ? (
                        <View style={styles.modelEmpty}>
                          <Text style={styles.modelEmptyText}>{t('llmSettings.v2.noModels')}</Text>
                          {onAddModel ? (
                            <Tappable
                              onPress={() => onAddModel(p)}
                              style={styles.linkBtn}
                              pressedStyle={styles.btnPressed}
                              accessibilityRole="button"
                            >
                              <Text style={styles.linkText}>
                                {t('llmSettings.v2.addFirstModel')}
                              </Text>
                            </Tappable>
                          ) : null}
                        </View>
                      ) : (
                        <View style={styles.modelList}>
                          {models.map((m) => (
                            <View
                              key={String(m.id)}
                              style={[styles.modelRow, m.enabled === false && styles.modelRowOff]}
                            >
                              <View style={styles.modelMain}>
                                {m.isDefault ? (
                                  <Star
                                    size={ICON_SIZES.xs}
                                    color={tk.vip.goldText}
                                    fill={tk.vip.goldText}
                                  />
                                ) : null}
                                <Text style={styles.modelName} numberOfLines={1}>
                                  {m.displayName || m.modelId}
                                </Text>
                                {typeof m.contextLength === 'number' && m.contextLength > 0 ? (
                                  <Text style={styles.modelCtx}>
                                    {Math.round(m.contextLength / 1000)}K
                                  </Text>
                                ) : null}
                              </View>

                              {hasModelActions ? (
                                <View style={styles.modelOps}>
                                  {onTestModel ? (
                                    <Tappable
                                      onPress={() => onTestModel(p, m)}
                                      hitSlop={4}
                                      style={styles.iconBtn}
                                      pressedStyle={styles.btnPressed}
                                      disabled={
                                        isPend(`test-model:${p.id}:${m.id}`) ||
                                        p.hasApiKey === false
                                      }
                                      accessibilityRole="button"
                                      accessibilityLabel={t('llmSettings.v2.test')}
                                    >
                                      {isPend(`test-model:${p.id}:${m.id}`) ? (
                                        <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
                                      ) : (
                                        <Zap size={ICON_SIZES.sm} color={tk.text.medium} />
                                      )}
                                    </Tappable>
                                  ) : null}
                                  {onCompareModel ? (
                                    <Tappable
                                      onPress={() => onCompareModel(p, m)}
                                      hitSlop={4}
                                      style={styles.iconBtn}
                                      pressedStyle={styles.btnPressed}
                                      accessibilityRole="button"
                                      accessibilityLabel={t('llmSettings.v2.compare')}
                                    >
                                      <ArrowLeftRight size={ICON_SIZES.sm} color={tk.text.medium} />
                                    </Tappable>
                                  ) : null}
                                  {onCopyModel ? (
                                    <Tappable
                                      onPress={() => onCopyModel(p, m)}
                                      hitSlop={4}
                                      style={styles.iconBtn}
                                      pressedStyle={styles.btnPressed}
                                      accessibilityRole="button"
                                      accessibilityLabel={t('llmSettings.v2.copyToProvider')}
                                    >
                                      <Copy size={ICON_SIZES.sm} color={tk.text.medium} />
                                    </Tappable>
                                  ) : null}
                                  {onEditModel ? (
                                    <Tappable
                                      onPress={() => onEditModel(p, m)}
                                      hitSlop={4}
                                      style={styles.iconBtn}
                                      pressedStyle={styles.btnPressed}
                                      accessibilityRole="button"
                                      accessibilityLabel={t('llmSettings.v2.edit')}
                                    >
                                      <Edit3 size={ICON_SIZES.sm} color={tk.text.medium} />
                                    </Tappable>
                                  ) : null}
                                  {onDeleteModel ? (
                                    <Tappable
                                      onPress={() => onDeleteModel(p, m)}
                                      hitSlop={4}
                                      style={styles.iconBtn}
                                      pressedStyle={styles.btnPressed}
                                      disabled={isPend(`del-model:${p.id}:${m.id}`)}
                                      accessibilityRole="button"
                                      accessibilityLabel={t('llmSettings.v2.delete')}
                                    >
                                      {isPend(`del-model:${p.id}:${m.id}`) ? (
                                        <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
                                      ) : (
                                        <Trash2 size={ICON_SIZES.sm} color={tk.text.secondary} />
                                      )}
                                    </Tappable>
                                  ) : null}
                                </View>
                              ) : null}
                            </View>
                          ))}
                        </View>
                      )
                    ) : null}

                    {/* 上游模型面板 */}
                    {upstream ? (
                      <View style={styles.upstreamBox}>
                        {upstream.length === 0 ? (
                          <Text style={styles.upstreamEmpty}>
                            {t('llmSettings.v2.noModelsReturned')}
                          </Text>
                        ) : (
                          <View style={styles.upstreamList}>
                            {upstream.slice(0, 30).map((u) => (
                              <View key={u.id} style={styles.upstreamRow}>
                                <Text style={styles.upstreamName} numberOfLines={1}>
                                  {u.id}
                                </Text>
                                {typeof u.contextLength === 'number' && u.contextLength > 0 ? (
                                  <Text style={styles.upstreamCtx}>
                                    {Math.round(u.contextLength / 1000)}K
                                  </Text>
                                ) : null}
                              </View>
                            ))}
                            {upstream.length > 30 ? (
                              <Text style={styles.upstreamEmpty}>
                                {t('llmSettings.v2.more', { total: upstream.length })}
                              </Text>
                            ) : null}
                          </View>
                        )}
                      </View>
                    ) : null}

                    {/* 卡片底部操作 */}
                    {hasProviderActions ? (
                      <View style={styles.cardActions}>
                        <View style={styles.cardActionsLeft}>
                          {onTestProvider ? (
                            <Button
                              variant="ghost"
                              onPress={() => onTestProvider(p)}
                              style={styles.minorBtn}
                              pressedStyle={styles.btnPressed}
                              disabled={isPend(`test:${p.id}`) || p.hasApiKey === false}
                            >
                              {isPend(`test:${p.id}`) ? (
                                <Loading size={ICON_SIZES.xl} color={tk.text.medium} />
                              ) : (
                                <ShieldCheck size={ICON_SIZES.xs} color={tk.text.medium} />
                              )}
                              <Text style={styles.minorBtnText}>{t('llmSettings.v2.test')}</Text>
                            </Button>
                          ) : null}
                          {onFetchUpstream ? (
                            <Button
                              variant="ghost"
                              onPress={() => onFetchUpstream(p)}
                              style={styles.minorBtn}
                              pressedStyle={styles.btnPressed}
                              disabled={isPend(`fetch:${p.id}`)}
                            >
                              {isPend(`fetch:${p.id}`) ? (
                                <Loading size={ICON_SIZES.xl} color={tk.text.medium} />
                              ) : (
                                <Sparkles size={ICON_SIZES.xs} color={tk.text.medium} />
                              )}
                              <Text style={styles.minorBtnText}>
                                {t('llmSettings.v2.fetchModels')}
                              </Text>
                            </Button>
                          ) : null}
                          {onEditProvider ? (
                            <Button
                              variant="ghost"
                              onPress={() => onEditProvider(p)}
                              style={styles.minorBtn}
                              pressedStyle={styles.btnPressed}
                            >
                              <Edit3 size={ICON_SIZES.xs} color={tk.text.medium} />
                              <Text style={styles.minorBtnText}>{t('llmSettings.v2.edit')}</Text>
                            </Button>
                          ) : null}
                        </View>
                        {onDeleteProvider ? (
                          <Tappable
                            onPress={() => onDeleteProvider(p)}
                            hitSlop={4}
                            style={styles.iconBtn}
                            pressedStyle={styles.btnPressed}
                            disabled={isPend(`del-provider:${p.id}`)}
                            accessibilityRole="button"
                            accessibilityLabel={t('llmSettings.v2.delete')}
                          >
                            {isPend(`del-provider:${p.id}`) ? (
                              <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
                            ) : (
                              <Trash2 size={ICON_SIZES.sm} color={tk.text.secondary} />
                            )}
                          </Tappable>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                )
              })}
            </View>
          </View>
        )}

        {securityNote ? <Text style={styles.securityNote}>{securityNote}</Text> : null}
      </ScrollView>

      {renderExtraDialogs ? renderExtraDialogs() : null}

      <AppModal visible={wizardOpen} variant="full" onRequestClose={onWizardClose}>
        <View
          style={styles.wizardContainer}
          accessibilityViewIsModal
          onAccessibilityEscape={onWizardClose}
        >
          <View style={styles.header}>
            <Text style={styles.title}>{t('byok.title')}</Text>
            <Tappable
              onPress={onWizardClose}
              style={styles.minorBtn}
              pressedStyle={styles.btnPressed}
              accessibilityRole="button"
            >
              <X size={ICON_SIZES.md} color={tk.text.primary} />
            </Tappable>
          </View>
          <View style={styles.stepRow}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.stepDot, i <= wizardStep && styles.stepDotOn]} />
            ))}
          </View>
          <ScrollView contentContainerStyle={styles.wizardBody} keyboardShouldPersistTaps="handled">
            <Text style={styles.stepTitle}>{t(`byok.step${wizardStep + 1}Title`)}</Text>

            {wizardStep === 0 ? (
              <View style={styles.chipWrap}>
                {wizardProviders.map((p) => (
                  <Tappable
                    key={p.code}
                    onPress={() => onSelectProvider(p.code)}
                    style={[styles.wchip, selectedCode === p.code && styles.chipOn]}
                    pressedStyle={styles.btnPressed}
                    accessibilityRole="button"
                  >
                    <Text style={selectedCode === p.code ? styles.chipOnText : styles.chipText}>
                      {p.name}
                    </Text>
                  </Tappable>
                ))}
              </View>
            ) : null}

            {wizardStep === 1 ? (
              <View style={styles.formCard}>
                {selected ? (
                  <Text style={styles.label}>
                    {selected.name} · {selected.baseUrl}
                  </Text>
                ) : null}
                {/* G-978007:裸 TextInput → 共享 TextField(聚焦墨档描边);style 自带常态描边
                    原样生效,聚焦只换色不改宽(变粗会压缩内容区令文字挪位) */}
                <PasswordField
                  colorScheme={colorScheme}
                  value={apiKey}
                  onChangeText={onApiKeyChange}
                  placeholder={t('byok.keyPlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                  style={styles.input}
                  accessibilityLabel={t('byok.keyPlaceholder')}
                  showLabel={t('a11y.showPassword')}
                  hideLabel={t('a11y.hidePassword')}
                  visible={keyVisible}
                  onVisibleChange={setKeyVisible}
                />
              </View>
            ) : null}

            {wizardStep === 2 ? (
              <View style={styles.formCard}>
                {verifyState === 'idle' ? (
                  <Text style={styles.label}>{t('byok.verifyIdle')}</Text>
                ) : null}
                {verifyState === 'verifying' ? (
                  <View style={styles.centerRow}>
                    <Loading size={ICON_SIZES.xl} color={tk.brand.cta} />
                    <Text style={styles.label}>{t('byok.verifying')}</Text>
                  </View>
                ) : null}
                {verifyState === 'success' ? (
                  <View style={styles.centerRow}>
                    <Check size={ICON_SIZES.md} color={tk.success.deepText} />
                    <Text style={[styles.label, { color: tk.success.deepText }]}>
                      {t('byok.verifySuccess')}
                    </Text>
                  </View>
                ) : null}
                {verifyState === 'failed' || verifyState === 'unavailable' ? (
                  <View style={styles.centerRow}>
                    <X size={ICON_SIZES.md} color={tk.danger.deepText} />
                    <Text style={[styles.label, { color: tk.danger.deepText }]}>
                      {verifyMsg || t('byok.verifyFailed')}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {wizardStep === 3 ? (
              <View style={styles.formCard}>
                <Check size={ICON_SIZES['2xl']} color={tk.success.deepText} />
                <Text style={styles.cardName}>{t('byok.doneTitle')}</Text>
                <Text style={styles.label}>{t('byok.doneDesc')}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.wizardFooter}>
            <Button
              variant="default"
              onPress={
                wizardStep === 3
                  ? onWizardClose
                  : wizardStep === 2
                    ? onActivate
                    : wizardStep === 1
                      ? onVerify
                      : onNext
              }
              disabled={
                actionPending ||
                (wizardStep === 0 && !selectedCode) ||
                (wizardStep === 1 && !apiKey.trim()) ||
                (wizardStep === 2 && !(verifyState === 'success' || verifyState === 'unavailable'))
              }
              style={[styles.primaryBtn, actionPending && styles.btnDisabled]}
              pressedStyle={styles.btnPressed}
            >
              {actionPending ? (
                <Loading size={ICON_SIZES.xl} color={tk.brand.ctaForeground} />
              ) : (
                <Text style={styles.primaryBtnText}>
                  {t(
                    wizardStep === 3
                      ? 'common.close'
                      : wizardStep === 2
                        ? 'byok.activate'
                        : wizardStep === 1
                          ? 'byok.verify'
                          : 'byok.next',
                  )}
                </Text>
              )}
            </Button>
          </View>
        </View>
      </AppModal>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: { ...rnType.heading, color: tk.text.primary, flex: 1 },
    fab: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      height: 32,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    fabText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },
    toolbar: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    center: { alignItems: 'center', justifyContent: 'center', paddingVertical: rnSpacing['3xl'] },
    emptyWrap: { gap: rnSpacing.md },
    emptyExtra: { gap: rnSpacing.sm },

    chipRow: { flexDirection: 'row', gap: rnSpacing.sm, paddingVertical: rnSpacing.xs },
    chip: {
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    chipOn: { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
    chipText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    chipOnText: {
      fontSize: rnType.label.size,
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    wchip: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },

    list: { gap: rnSpacing.sm },
    countLine: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    card: {
      ...cardSurfaceRaised(tk),
      width: '100%',
      padding: rnSpacing.lg,
      gap: rnSpacing.xs,
    },
    cardHalf: { width: '48%' },
    cardOff: { opacity: 0.6 },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    cardHeadMain: { flex: 1, minWidth: 0, gap: rnSpacing['2xs'] },
    cardName: { ...rnType.title, color: tk.text.primary },
    badgeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rnSpacing.xs },
    badgeOn: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.success.deepText,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    badgeOff: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    badgeWarn: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.warning.amberText,
    },
    badgeHealth: {
      ...badgeBox,
      fontSize: rnType.label.size,
      overflow: 'hidden',
    },
    badgeHealthOk: { color: tk.success.deepText, backgroundColor: tk.success.lightest },
    badgeHealthWarn: { color: tk.warning.amberText, backgroundColor: tk.warning.amberLight },
    badgeHealthDown: { color: tk.danger.deepText, backgroundColor: tk.danger.light },
    badgeHealthUnknown: { color: tk.text.secondary, backgroundColor: tk.surface.muted },
    cardSub: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    cardUrl: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    cardMeta: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.label.lineHeight,
    },
    metaOk: { color: tk.success.deepText },
    metaBad: { color: tk.danger.deepText },
    errLine: {
      fontSize: rnType.label.size,
      color: tk.danger.deepText,
      backgroundColor: tk.danger.light,
      borderRadius: rnRadiusFor.tiny,
      padding: rnSpacing.xs,
    },

    modelsHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.xs,
    },
    modelsTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
      fontWeight: FONT_WEIGHTS.medium,
    },
    modelList: { gap: rnSpacing.xs },
    modelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.muted,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
    },
    modelRowOff: { opacity: 0.5 },
    modelMain: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      flex: 1,
      minWidth: 0,
    },
    modelName: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
      fontFamily: RN_FONT_FAMILIES.mono,
      flexShrink: 1,
    },
    modelCtx: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    modelOps: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    modelEmpty: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: tk.stroke.default,
      paddingVertical: rnSpacing.md,
    },
    modelEmptyText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },

    upstreamBox: {
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      padding: rnSpacing.sm,
    },
    upstreamList: { gap: rnSpacing['2xs'] },
    upstreamRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    upstreamName: {
      fontSize: rnType.label.size,
      color: tk.text.primary,
      fontFamily: RN_FONT_FAMILIES.mono,
      flex: 1,
      minWidth: 0,
    },
    upstreamCtx: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    upstreamEmpty: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      textAlign: 'center',
      paddingVertical: rnSpacing.xs,
    },

    cardActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
      paddingTop: rnSpacing.sm,
      borderTopWidth: 1,
      borderTopColor: tk.stroke.default,
    },
    cardActionsLeft: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs, flex: 1 },
    minorBtn: {
      ...buttonAppearance(tk, 'tertiary', 'compact'),
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
    },
    minorBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    iconBtn: {
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.md,
    },
    linkBtn: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    linkText: {
      fontSize: rnType.label.size,
      color: tk.brand.cta,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    securityNote: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
      paddingVertical: rnSpacing.md,
    },

    wizardContainer: { flex: 1, backgroundColor: tk.surface.bg, paddingTop: rnSpacing.xl },
    stepRow: { flexDirection: 'row', gap: rnSpacing.sm, paddingHorizontal: rnSpacing.lg },
    stepDot: {
      flex: 1,
      height: 4,
      borderRadius: rnRadiusFor.tiny,
      backgroundColor: tk.surface.muted,
    },
    stepDotOn: { backgroundColor: tk.brandAccent.deep },
    wizardBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    stepTitle: { ...rnType.title, color: tk.text.primary, marginBottom: rnSpacing.md },
    formCard: { gap: rnSpacing.md },
    label: { ...rnType.body, color: tk.text.secondary },
    input: {
      borderWidth: 1,
      borderColor: tk.stroke.default,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.touch,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    centerRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    primaryBtn: {
      ...buttonAppearance(tk, 'primary', 'touch'),
      gap: rnSpacing.xs,
    },
    primaryBtnText: {
      ...rnType.body,
      color: buttonForeground(tk, 'primary'),
      fontWeight: FONT_WEIGHTS.semibold,
    },
    wizardFooter: { padding: rnSpacing.lg },
    btnDisabled: { opacity: 0.6 },
    btnPressed: { opacity: 0.6 },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
