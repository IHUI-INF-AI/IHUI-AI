// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown } from '@/components/icons/lucide-safe'
import { useQuery } from '@tanstack/react-query'
import { Loading, Button } from '@ihui/ui-react'
import { Check, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import { NESTED_FLOATING_Z_CLASS } from '@/lib/floating-layer'
import { MENU_ITEM_CLASS, MENU_ITEM_SECTION_CLASS } from '@/lib/menu-item'
import {
  COMPOSER_MENU_ROW_CHEVRON_CLASS,
  COMPOSER_MENU_ROW_LAYOUT_CLASS,
  COMPOSER_MENU_ROW_ICON_CLASS,
  COMPOSER_MENU_ROW_VALUE_CLASS,
} from '@/lib/composer-menu-row'
import { fetchPersonaCatalog } from '@/lib/personas-api'
import { isAdmin } from '@/lib/auth-utils'
import { useAuthStore } from '@/stores/auth'
import { usePaneChatStore } from '@/stores/chat-pane-context'

/**
 * AgentPicker — 内部专家角色调试选择器(票 D01 / G-228,2026-10-25 立)
 *
 * 2026-12-23 产品口径收口:这里列的是 ai-service `PERSONAS_CONTRACTS` 的内部角色提示词,
 * 不是面向用户的「智能体 / 总管团队 / 智能体部门」组织形态。普通用户不应手动切换,
 * 页面入口只保留在「+ → 更多工具」的管理员调试区;组件自身再做一次管理员闸门,
 * 避免任何调用方误挂后把内部角色裸露给普通用户,也避免普通用户触发 personas 请求。
 * 真实智能体/部门协作应从各自入口选择,不走这里。
 *
 * 遵循统一工程规范
 * 列出 ai-service `PERSONAS_CONTRACTS` 的 persona(经 GET /api/llm/personas 拉取)
 * + 各自工具白名单摘要;选中后写 chat store `selectedAgentId`,
 * 由 send-message.ts 随请求上行(personaId → 传输槽 agentId),
 * ai-service 侧把该 persona 的契约摘要并入 system、工具白名单并集进本轮工具。
 *
 * 边界(D01 票面):
 *  - 与 D12 expert-packs 市场管理面共用同一 persona 数据面,这里**不写死名单**、
 *    **不定义第二份 persona/工具映射**,只消费 `name/description/tools` 投影。
 *  - 不新造下拉体系:复用 `@/components/ui/dropdown-menu`(与 ModelSelector/ModeSwitcher 同族)。
 *  - 胶囊形态与 ModelSelector 触发键同规格(h-8 / rounded-md / border-line-container / text-sm),
 *    保证底栏单行时两枚控件视觉同权。
 */
export function AgentPicker({ variant = 'pill' }: { variant?: 'pill' | 'row' }) {
  const t = useTranslations('chat')
  const chatStore = usePaneChatStore()
  const isAdminUser = useAuthStore((s) => isAdmin(s.user))
  const selectedAgentId = chatStore((s) => s.selectedAgentId)
  const setSelectedAgentId = chatStore((s) => s.setSelectedAgentId)

  // 目录拉取失败 → 空数组(降级为仅"系统自动"一项,输入区不因后端抖动而空掉);
  // 普通用户连请求都不发,避免为一个不可见入口浪费权限面与网络。
  const { data: personas = [], isLoading } = useQuery({
    queryKey: ['chat-persona-catalog'],
    queryFn: fetchPersonaCatalog,
    staleTime: 5 * 60_000,
    retry: 1,
    enabled: isAdminUser,
  })

  // 权限闸门必须放在所有 hooks 之后、渲染之前:非管理员不渲染触发器,也不保留任何占位。
  if (!isAdminUser) return null

  // 胶囊文案直接用 persona id(与后端注册表同名,不做前端别名映射 —— 避免第二份命名表)
  const selectedLabel = selectedAgentId ?? t('agentPicker.default')

  return (
    <DropdownMenu>
      <Tooltip content={selectedLabel}>
        <span className="inline-flex min-w-0">
          <DropdownMenuTrigger asChild>
            <Button
              padX={variant === 'row' ? '2.5' : '2'}
              variant={variant === 'row' ? 'ghost' : 'outline'}
              size="sm"
              type="button"
              disabled={isLoading}
              aria-label={
                variant === 'row'
                  ? `${t('agentPicker.label')} · ${selectedLabel}`
                  : t('agentPicker.triggerAria')
              }
              data-testid="agent-picker-trigger"
              data-selected-agent={selectedAgentId ?? ''}
              data-variant={variant}
              className={cn(
                '',
                variant === 'row'
                  ? COMPOSER_MENU_ROW_LAYOUT_CLASS
                  : cn(
                      'min-w-0 gap-1 border border-line-container bg-card text-body font-medium',
                      'hover:bg-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-60',
                      // 选中专家时主色描边,让"当前不是默认助手"在底栏一眼可见
                      selectedAgentId && 'border-line-selected text-primary',
                    ),
              )}
            >
              {variant === 'row' ? (
                <>
                  <Users className={COMPOSER_MENU_ROW_ICON_CLASS} />
                  <span className="min-w-0 flex-1 truncate">{t('agentPicker.label')}</span>
                  {isLoading ? (
                    <Loading
                      iconOnly
                      size="md"
                      className="agent-picker-loading h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    />
                  ) : (
                    <span
                      className={cn(
                        COMPOSER_MENU_ROW_VALUE_CLASS,
                        selectedAgentId && 'font-medium text-primary',
                      )}
                    >
                      {selectedLabel}
                    </span>
                  )}
                  <ChevronDown className={COMPOSER_MENU_ROW_CHEVRON_CLASS} aria-hidden />
                </>
              ) : (
                <>
                  <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  {isLoading ? (
                    <Loading
                      iconOnly
                      size="md"
                      className="agent-picker-loading h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    />
                  ) : (
                    <span className="agent-picker-label min-w-0 max-w-[6rem] truncate">
                      {selectedLabel}
                    </span>
                  )}
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </>
              )}
            </Button>
          </DropdownMenuTrigger>
        </span>
      </Tooltip>
      <DropdownMenuContent
        align="center"
        sideOffset={6}
        className={cn(
          // 触发器嵌在 + 菜单(z-[2200])第一层,默认 z-popover 会被外层盖住。
          // 层级走 floating-layer 唯一源,不再写死 2300。
          NESTED_FLOATING_Z_CLASS,
          'max-h-[60vh] w-fit max-w-[320px] overflow-y-auto rounded-lg border border-line-container bg-card p-1 text-card-foreground shadow-elevation-md',
          '[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30',
        )}
      >
        <DropdownMenuItem
          onSelect={() => setSelectedAgentId(null)}
          data-testid="agent-picker-item-default"
          className={MENU_ITEM_CLASS}
        >
          <Check
            className={cn(
              'h-4 w-4 shrink-0',
              selectedAgentId === null ? 'opacity-100' : 'opacity-0',
            )}
          />
          <span className="flex-1 truncate font-medium">{t('agentPicker.default')}</span>
          <span className="shrink-0 text-caption text-muted-foreground">
            {t('agentPicker.defaultDesc')}
          </span>
        </DropdownMenuItem>
        {personas.length > 0 && (
          <DropdownMenuLabel className={cn(MENU_ITEM_SECTION_CLASS, 'uppercase tracking-wide')}>
            {t('agentPicker.groupTitle')}
          </DropdownMenuLabel>
        )}
        {personas.map((p) => {
          const active = p.name === selectedAgentId
          return (
            <DropdownMenuItem
              key={p.name}
              onSelect={() => setSelectedAgentId(p.name)}
              data-testid={`agent-picker-item-${p.name}`}
              data-active={active ? 'true' : 'false'}
              className={cn(MENU_ITEM_CLASS, 'items-start')}
            >
              <Check
                className={cn('mt-0.5 h-4 w-4 shrink-0', active ? 'opacity-100' : 'opacity-0')}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-medium">{p.name}</span>
                {p.description && (
                  <span className="truncate text-caption font-normal text-muted-foreground">
                    {p.description}
                  </span>
                )}
                {p.tools.length > 0 && (
                  <span
                    className="truncate text-badge font-normal text-muted-foreground"
                    data-testid={`agent-picker-tools-${p.name}`}
                  >
                    {t('agentPicker.toolsSummary', { tools: p.tools.join(' · ') })}
                  </span>
                )}
              </span>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
