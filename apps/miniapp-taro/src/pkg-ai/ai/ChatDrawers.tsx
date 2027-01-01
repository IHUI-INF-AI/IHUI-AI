// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { useI18n } from '@/i18n'
import { getUserInfo } from '@/utils/auth'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import {
  groupChatModelsByScope,
  hasPersonalPoolModels,
  type Agent,
  type ChatModelPoolScope,
} from '@ihui/api-client'
import { cn } from '@ihui/design-tokens'
import { DrawerComponent, ModelList, type ModelItem } from '@/components'
import { Tappable, Button } from '@ihui/ui-native'
import type { ChatMessage } from '@/api'
// 2026-11-23:历史脏标题兜底 —— 与 web 侧栏、RN 抽屉同一份净化规则(住共享层)。
import { DEFAULT_CONVERSATION_TITLE, plainTitleText } from '@ihui/shared'
import { onToast } from '@/host/on-toast'

/**
 * 本地视图模型(非 api-client Agent 直投):
 * - id 由 @/api 的 getAgentDetail 把后端主键 agentId 映射而来(对齐 mobile-rn AgentShopItem.id)
 * - systemPrompt 取后端 agentPrompt(@/api 映射为 prompt);契约 Agent 从未含此字段
 */
type AgentInfo = Pick<Agent, 'name' | 'description'> & {
  id: string
  systemPrompt: string
  avatar?: string
}

/** 历史对话条目(对齐原 ai_assistant.vue 历史抽屉) */
export interface ChatHistoryEntry {
  id: string
  title: string
  preview: string
  timestamp: number
  messages: ChatMessage[]
}

/** 历史时间格式化(对齐原 ai_assistant.vue 历史列表时间显示) */
function formatHistoryTime(timestamp: number): string {
  try {
    const d = new Date(timestamp)
    const pad = (n: number) => (n < 10 ? '0' + n : '' + n)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  } catch {
    return ''
  }
}

export function ModelDrawer({
  visible,
  onClose,
  models,
  selectedId,
  loading,
  refreshing = false,
  onRefresh,
  poolScope = 'ops',
  onPoolScopeChange,
  onSelect,
}: {
  visible: boolean
  onClose: () => void
  /** 服务端统一目录原始行(含 routes);本抽屉按来源档过滤后再交给 ModelList。 */
  models: ModelItem[]
  selectedId: string
  loading: boolean
  /** 空态/头部“刷新重测”是否进行中 */
  refreshing?: boolean
  /** 强制重拉统一目录并重测模型健康 */
  onRefresh?: () => void
  /** 当前来源档:personal=我的号池,ops=平台+运营池。 */
  poolScope?: ChatModelPoolScope
  onPoolScopeChange?: (scope: ChatModelPoolScope) => void
  onSelect: (m: ModelItem) => void
}) {
  const { t } = useI18n()
  // 平台名与号池来源只属于管理员：普通用户强制运营档，并整块隐藏来源切换。
  const isAdmin = (getUserInfo()?.roleId ?? 0) >= 1
  const effectiveScope: ChatModelPoolScope = isAdmin ? poolScope : 'ops'
  const personalAvailable = isAdmin || hasPersonalPoolModels(models)
  // 管理员:所有模型都归本人调度,个人/平台运维两档均展示全量目录（含 SwiftAPI 等平台通道）。
  const visibleModels = useMemo(
    () => groupChatModelsByScope(models, effectiveScope, isAdmin),
    [models, effectiveScope, isAdmin],
  )
  return (
    <DrawerComponent visible={visible} onClose={onClose} height="60vh">
      <View className="drawer-header">
        <Text className="drawer-title">{t('ai.chatDrawers.selectModel')}</Text>
        {onRefresh ? (
          <Button
            size="xs"
            variant="ghost"
            disabled={refreshing}
            hoverClass="opacity-60"
            onClick={onRefresh}
          >
            {t('chat.refreshModels')}
          </Button>
        ) : null}
      </View>
      <View
        className="model-scope-switch"
        role="radiogroup"
        aria-label={t('ai.chatDrawers.selectModel')}
        style={{ display: isAdmin ? 'flex' : 'none' }}
      >
                <Button
          size="sm"
          variant={poolScope === 'personal' ? 'default' : 'secondary'}
          className="flex-1"
          role="radio"
          aria-checked={poolScope === 'personal'}
          hoverClass={personalAvailable ? 'opacity-60' : 'none'}
          disabled={!personalAvailable}
          onClick={() => {
            if (personalAvailable) onPoolScopeChange?.('personal')
          }}
        >        {t('ai.chatDrawers.poolScopePersonal')}</Button>
                <Button
          size="sm"
          variant={poolScope === 'ops' ? 'default' : 'secondary'}
          className="flex-1"
          role="radio"
          aria-checked={poolScope === 'ops'}
          hoverClass="opacity-60"
          onClick={() => onPoolScopeChange?.('ops')}
        >        {t('ai.chatDrawers.poolScopePlatformOps')}</Button>
      </View>
      <ModelList
        models={visibleModels}
        selectedId={selectedId}
        onSelect={onSelect}
        loading={loading}
        emptyTitle={t('chat.modelCatalogEmpty')}
        retryLabel={t('chat.refreshModels')}
        onRetry={onRefresh}
      />
    </DrawerComponent>
  )
}

export function AgentDrawer({
  visible,
  onClose,
  agent,
}: {
  visible: boolean
  onClose: () => void
  agent: AgentInfo | null
}) {
  const { t } = useI18n()
  return (
    <DrawerComponent visible={visible} onClose={onClose} height="60vh">
      <View className="drawer-header">
        <Text className="drawer-title">{t('ai.chatDrawers.skillDetail')}</Text>
      </View>
      {agent ? (
        <View className="agent-info">
          <View className="agent-header">
            {agent.avatar ? (
              <Image className="agent-avatar" src={agent.avatar} mode="aspectFill" />
            ) : (
              <View className="agent-avatar agent-avatar-default">
                <Text>{agent.name.charAt(0)}</Text>
              </View>
            )}
            <View className="agent-meta">
              <Text className="agent-name">{agent.name}</Text>
              <Text className="agent-desc">{agent.description}</Text>
            </View>
          </View>
          {agent.systemPrompt ? (
            <View className="agent-prompt-wrap">
              <Text className="agent-prompt-title">{t('ai.chatDrawers.promptLabel')}</Text>
              <Text className="agent-prompt">{agent.systemPrompt}</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View className="drawer-empty">
          <Text>{t('common.loading')}</Text>
        </View>
      )}
    </DrawerComponent>
  )
}

/** 历史对话抽屉(对齐原 ai_assistant.vue 历史抽屉,导航栏点击历史图标滑出) */
export function HistoryDrawer({
  visible,
  onClose,
  histories,
  onSelect,
  onClear,
}: {
  visible: boolean
  onClose: () => void
  histories: ChatHistoryEntry[]
  onSelect: (h: ChatHistoryEntry) => void
  onClear: () => void
}) {
  const { t } = useI18n()
  /** 清空历史(对齐原 ai_assistant.vue clearHistory,带二次确认) */
  function handleClear() {
    Taro.showModal({
      title: t('common.hint'),
      content: t('ai.history.clearConfirm'),
      success: (res) => {
        if (res.confirm) {
          onClear()
          onToast(t('ai.history.cleared'), { kind: 'info' })
        }
      },
    })
  }
  return (
    <DrawerComponent visible={visible} onClose={onClose} height="60vh">
      <View className="drawer-header">
        <Text className="drawer-title">{t('ai.history.title')}</Text>
      </View>
      {histories.length ? (
        <ScrollView scrollY className="history-list">
          {histories.map((h) => (
            <Tappable
              key={h.id}
              className="history-item flex-col items-stretch justify-start"
              onClick={() => onSelect(h)}
              hoverClass="opacity-60"
            >
              <Text className="history-item-title">
                {plainTitleText(h.title) ?? DEFAULT_CONVERSATION_TITLE}
              </Text>
              <Text className="history-item-preview">{h.preview}</Text>
              <Text className="history-item-time">{formatHistoryTime(h.timestamp)}</Text>
            </Tappable>
          ))}
        </ScrollView>
      ) : (
        <View className="drawer-empty">
          <Text>{t('ai.history.empty')}</Text>
        </View>
      )}
      {histories.length ? (
        <Button
          size="lg"
          variant="ghost"
          className="w-full"
          onClick={handleClear}
          hoverClass="opacity-60"
        >
          <Text className="text-destructive">{t('ai.clear')}</Text>
        </Button>
      ) : null}
    </DrawerComponent>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
