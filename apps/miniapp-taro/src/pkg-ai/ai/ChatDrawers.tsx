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
import { Button } from '@ihui/ui-native'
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
  /** 当前来源档:personal=我的号池,ops=平台+运营池。 */
  poolScope?: ChatModelPoolScope
  onPoolScopeChange?: (scope: ChatModelPoolScope) => void
  onSelect: (m: ModelItem) => void
}) {
  const { t } = useI18n()
  // 平台名与号池来源只属于管理员：普通用户强制运营档，并整块隐藏来源切换。
  const isAdmin = (getUserInfo()?.roleId ?? 0) >= 1
  const effectiveScope: ChatModelPoolScope = isAdmin ? poolScope : 'ops'
  const personalAvailable = useMemo(() => hasPersonalPoolModels(models), [models])
  // 只显示当前档能走的通道;个人档绝不放平台/运营池行,运营档也绝不放个人号。
  const visibleModels = useMemo(
    () => groupChatModelsByScope(models, effectiveScope),
    [models, effectiveScope],
  )
  return (
    <DrawerComponent visible={visible} onClose={onClose} height="60vh">
      <View className="drawer-header">
        <Text className="drawer-title">{t('ai.chatDrawers.selectModel')}</Text>
      </View>
      <View
        className="model-scope-switch"
        role="radiogroup"
        aria-label={t('ai.chatDrawers.selectModel')}
        style={{ display: isAdmin ? 'flex' : 'none' }}
      >
        <Button
          variant="bare"
          className={cn(
            'model-scope-option',
            poolScope === 'personal' && 'model-scope-option-active',
          )}
          role="radio"
          aria-checked={poolScope === 'personal'}
          hoverClass={personalAvailable ? 'opacity-60' : 'none'}
          onClick={() => {
            if (personalAvailable) onPoolScopeChange?.('personal')
          }}
        >
          <Text
            className={cn('model-scope-text', !personalAvailable && 'model-scope-text-disabled')}
          >
            {t('ai.chatDrawers.poolScopePersonal')}
          </Text>
        </Button>
        <Button
          variant="bare"
          className={cn('model-scope-option', poolScope === 'ops' && 'model-scope-option-active')}
          role="radio"
          aria-checked={poolScope === 'ops'}
          hoverClass="opacity-60"
          onClick={() => onPoolScopeChange?.('ops')}
        >
          <Text className="model-scope-text">{t('ai.chatDrawers.poolScopePlatformOps')}</Text>
        </Button>
      </View>
      <ModelList
        models={visibleModels}
        selectedId={selectedId}
        onSelect={onSelect}
        loading={loading}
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
            <Button
              variant="bare"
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
            </Button>
          ))}
        </ScrollView>
      ) : (
        <View className="drawer-empty">
          <Text>{t('ai.history.empty')}</Text>
        </View>
      )}
      {histories.length ? (
        <Button
          variant="ghost"
          className="history-clear-btn"
          style={{
            height: 'auto',
            padding: 'var(--spacing-md)',
            borderRadius: 0,
            color: 'var(--color-destructive)',
          }}
          onClick={handleClear}
          hoverClass="opacity-60"
        >
          <Text className="font-normal">{t('ai.clear')}</Text>
        </Button>
      ) : null}
    </DrawerComponent>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
