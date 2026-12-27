// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Sparkles, Target, Zap, Lock, FileText, Wrench } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { Loading, Button, TapTarget } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/components/feedback'
// 2026-09-15 治理:定位/portal/Escape/外点关闭统一收敛到 PortalPanel(全项目浮层一套逻辑)
import { PortalPanel } from '@/components/feedback/portal-panel'
import { isTopOverlay } from '@/lib/overlay-stack'

/** 层栈 id(见 @/lib/overlay-stack):斜杠命令面板 open 期间为一层,自有 Esc 只在栈顶消费
 *  (同一 id 传给 PortalPanel 后由其统一 push/pop,两层 Esc 共用同一 isTopOverlay 判定) */
const SLASH_COMMAND_PALETTE_OVERLAY_ID = 'slash-command-palette'

/** 技能语义图标 —— 从全端单一真相源取,勿在本文档内另选字形 */
const SkillIcon = semanticIconComponent('skill')

/** 命令分组(2026-07-29 立,按重要性排序)
 * 2026-07-29 二次深化:新增 skill 分组(AI 技能,从 /api/ai-skills 拉取)
 * 2026-09-27(D117):新增 tools 分组(工具型命令 /diff /status /model /mcp /compact) */
export type SlashCommandCategory = 'goal' | 'mode' | 'permission' | 'skill' | 'tools' | 'template'

/** 参数候选项(2026-07-29 立,用于 /goal /loop 等带参数命令的补全) */
export interface ArgSuggestion {
  /** 候选项标签(显示在主位) */
  label: string
  /** 候选项描述(显示在副位,小字) */
  description?: string
  /** 选中后插入 textarea 的完整文本(含命令前缀,如 "/goal 修复所有 TS 错误") */
  insertText: string
  /** 可选图标(覆盖默认图标) */
  icon?: React.ReactNode
}

interface Command {
  id: string
  label: string
  description?: string
  icon?: React.ReactNode
  /** 命令类型(2026-07-25 立):
   * - 'template'(默认):选命令后填充模板到 textarea
   * - 'action':选命令后执行动作(如切换模式),不填充 textarea */
  kind?: 'template' | 'action'
  /** 命令分组(2026-07-29 立,深度重构):goal=目标与循环 / mode=模式切换 / permission=权限管理 / skill=AI 技能 / template=内容模板 */
  category?: SlashCommandCategory
  /** 命令用法提示(2026-07-29 立),如 "/goal <目标条件>",显示在命令项右侧 mono 小字 */
  usage?: string
  /** 是否需要参数(2026-07-29 立):true 时点击后填充命令到 textarea 让用户继续输入,false 时直接执行 */
  hasArgs?: boolean
  /** 参数候选列表(2026-07-29 二次深化):非空时点击命令进入"参数补全模式",
   * 显示候选列表供用户选择;为空或 undefined 时点击命令直接填充 usage 模板 */
  argsSuggestions?: ArgSuggestion[]
  /** 参数补全模式标题(如"选择目标模板"),空时用 label 作标题 */
  argsTitle?: string
  /** skill 命令是否加载中(2026-07-29 立,skill 列表异步拉取时显示 spinner) */
  loading?: boolean
}

interface SlashCommandPaletteProps {
  commands: Command[]
  /** 选中命令(无参数候选时)回调 */
  onSelect: (id: string) => void
  /** 选中参数候选项回调(2026-07-29 立,参数补全模式) */
  onSelectArgs?: (commandId: string, insertText: string) => void
  open: boolean
  /** 受控开关回调:点击 trigger / ESC / 选命令 / 点外部 都通过此回调同步外部 state */
  onOpenChange: (open: boolean) => void
  /** trigger 元素(斜杠按钮),弹层锚定到该元素上方 */
  children: React.ReactElement
  /** hover 时显示的轻量文字提示(可选,由内部 Tooltip 渲染) */
  tooltip?: React.ReactNode
}

/** 分组元信息(2026-07-29 立,深度重构:命令分组提升可发现性)
 * 2026-07-29 二次深化:新增 skill 分组(AI 技能,字形走 semanticIconComponent('skill'))
 * - labelKey:分组小标题的 i18n 键(slashPalette 命名空间,渲染处取词;
 *   模块级常量拿不到 t,按"存键名 + 渲染处取词"落地,避免搬进组件引起重渲染)
 * - icon:分组图标(小标题左侧)
 * - 顺序:goal(重点)→ mode → permission → skill → template */
const CATEGORY_META: Record<SlashCommandCategory, { labelKey: string; icon: React.ReactNode }> = {
  goal: {
    labelKey: 'categoryGoal',
    icon: <Target className="h-3 w-3" />,
  },
  mode: {
    labelKey: 'categoryMode',
    icon: <Zap className="h-3 w-3" />,
  },
  permission: {
    labelKey: 'categoryPermission',
    icon: <Lock className="h-3 w-3" />,
  },
  skill: {
    labelKey: 'categorySkill',
    icon: <SkillIcon className="h-3 w-3" />,
  },
  tools: {
    labelKey: 'categoryTools',
    icon: <Wrench className="h-3 w-3" />,
  },
  template: {
    labelKey: 'categoryTemplate',
    icon: <FileText className="h-3 w-3" />,
  },
}

const CATEGORY_ORDER: SlashCommandCategory[] = [
  'goal',
  'mode',
  'permission',
  'skill',
  'tools',
  'template',
]

/** 分组图标颜色(左侧 icon 着色,提升视觉层次) */
const CATEGORY_ICON_COLOR: Record<SlashCommandCategory, string> = {
  goal: 'text-primary',
  mode: 'text-blue-500 dark:text-blue-400',
  permission: 'text-amber-500 dark:text-amber-400',
  skill: 'text-violet-500 dark:text-violet-400',
  tools: 'text-teal-600 dark:text-teal-400',
  template: 'text-muted-foreground',
}

/**
 * 斜杠命令面板(2026-07-29 深度重构:三段式布局 + 分组 + 图标 + 视觉层次 + 参数补全 + skill 接入)。
 *
 * 设计目标(遵循统一工程规范):
 * - 三段式布局:顶部搜索框(带 Search 图标 + clear)→ 中部分组命令列表 → 底部快捷键提示
 * - 命令分组:goal(目标与循环,置顶重点)→ mode(模式切换)→ permission(权限管理)→ skill(AI 技能)→ template(内容模板)
 * - 每命令配 lucide 图标,按分组着色,提升视觉辨识度
 * - 视觉层次:label 粗体 + description 浅色小字 + usage mono 提示
 * - active 项:左侧 2px primary 高亮条 + bg-accent,键盘导航清晰可见
 * - 参数补全模式(2026-07-29 二次深化):点带 argsSuggestions 的命令后,弹窗切换为候选列表,
 *   顶部显示"返回 + 标题",用户选候选项后填充 insertText 到 textarea
 * - skill 接入(2026-07-29 二次深化):skill 分组通过 props.commands 传入,message-input 拉取
 *   /api/ai-skills 后组装成 Command 项,点击后填充 /skill <name> 到 textarea
 * - footer 快捷键提示:↑↓ 选择 · Enter 确认 · ESC 关闭,带 kbd 样式
 *
 * 弹层用 PortalPanel side="top" align="start",锚定 trigger 按钮上方,
 * 无遮罩轻弹出,符合"按钮上方轻弹出"的视觉预期。
 */
export function SlashCommandPalette({
  commands,
  onSelect,
  onSelectArgs,
  open,
  onOpenChange,
  children,
  tooltip,
}: SlashCommandPaletteProps) {
  const t = useTranslations('slashPalette')
  const [query, setQuery] = React.useState('')
  const [activeIndex, setActiveIndex] = React.useState(0)
  /** 参数补全模式(2026-07-29 二次深化):非空时显示候选列表,空时显示命令列表 */
  const [argMode, setArgMode] = React.useState<{
    commandId: string
    title: string
    suggestions: ArgSuggestion[]
  } | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) || (c.description?.toLowerCase().includes(q) ?? false),
    )
  }, [commands, query])

  // 按 category 分组(保持 CATEGORY_ORDER 顺序)
  const grouped = React.useMemo(() => {
    const map = new Map<SlashCommandCategory, Command[]>()
    for (const cmd of filtered) {
      const cat = cmd.category ?? 'template'
      if (!map.has(cat)) map.set(cat, [])
      map.get(cat)!.push(cmd)
    }
    return CATEGORY_ORDER.filter((c) => map.has(c)).map((c) => ({
      category: c,
      items: map.get(c)!,
    }))
  }, [filtered])

  // 扁平化索引(用于键盘导航 activeIndex)
  const flatItems = React.useMemo(() => grouped.flatMap((g) => g.items), [grouped])

  // 参数补全模式的候选列表(过滤后)
  const argSuggestions = React.useMemo(() => {
    if (!argMode) return []
    const q = query.trim().toLowerCase()
    if (!q) return argMode.suggestions
    return argMode.suggestions.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        (s.description?.toLowerCase().includes(q) ?? false) ||
        s.insertText.toLowerCase().includes(q),
    )
  }, [argMode, query])

  React.useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      setArgMode(null)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  React.useEffect(() => {
    setActiveIndex(0)
  }, [filtered.length, argMode, argSuggestions.length])

  // active 项滚动到可视区(键盘导航时不被遮挡)
  React.useEffect(() => {
    if (!open) return
    const el = listRef.current?.querySelector<HTMLElement>(`[data-cmd-idx="${activeIndex}"]`)
    el?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const total = argMode ? argSuggestions.length : flatItems.length
      setActiveIndex((i) => (i + 1) % Math.max(total, 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const total = argMode ? argSuggestions.length : flatItems.length
      setActiveIndex((i) => (i - 1 + total) % Math.max(total, 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (argMode) {
        const item = argSuggestions[activeIndex]
        if (item) {
          onSelectArgs?.(argMode.commandId, item.insertText)
          onOpenChange(false)
        }
      } else {
        const cmd = flatItems[activeIndex]
        if (cmd) {
          // 有参数候选 → 进入参数补全模式(不关闭弹窗,不清空搜索)
          if (cmd.argsSuggestions && cmd.argsSuggestions.length > 0 && onSelectArgs) {
            setArgMode({
              commandId: cmd.id,
              title: cmd.argsTitle ?? cmd.label,
              suggestions: cmd.argsSuggestions,
            })
            setQuery('')
            setActiveIndex(0)
          } else {
            onSelect(cmd.id)
            onOpenChange(false)
          }
        }
      }
    } else if (e.key === 'Escape') {
      if (!isTopOverlay(SLASH_COMMAND_PALETTE_OVERLAY_ID)) return
      e.preventDefault()
      if (argMode) {
        // 参数补全模式 ESC 返回命令列表(不关闭弹窗)
        setArgMode(null)
        setQuery('')
      } else {
        onOpenChange(false)
      }
    } else if (e.key === 'Backspace' && query === '' && argMode) {
      // 参数补全模式下退格键返回命令列表
      e.preventDefault()
      setArgMode(null)
    }
  }

  let runningIdx = -1 // 扁平索引累加器(跨分组连续编号)

  // role="dialog" 与 aria-modal 需在同一元素(e2e keyboard-navigation.spec 以
  // [role="dialog"][aria-modal="true"] 统计),PortalPanel 不透传 aria-modal → 保留在此
  const content = (
    <div className="flex flex-col" role="dialog" aria-modal="true">
      {/* 顶部搜索框(2026-07-29 二次深化:参数补全模式前置返回按钮 + 标题)
       *  - 普通模式:Search 图标 + 搜索框 + clear
       *  - 参数补全模式:返回按钮 + 标题 + 搜索框 + clear(键盘导航仍可用) */}
      <div className="relative flex items-center gap-2 bg-muted/30 px-3 py-2">
        {argMode && (
          <Button
            size="icon"
            onClick={() => {
              setArgMode(null)
              setQuery('')
              requestAnimationFrame(() => inputRef.current?.focus())
            }}
            aria-label={t('backAriaLabel')}
            className="rounded-md"
            variant="icon-muted"
          >
            <ArrowLeft />
          </Button>
        )}
        {argMode && (
          <span className="shrink-0 text-label font-medium text-muted-foreground">
            {argMode.title}
          </span>
        )}
        <SearchInput
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={argMode ? t('searchArgsPlaceholder') : t('searchPlaceholder')}
          size="sm"
          variant="bare"
          clearable
          clearAriaLabel={t('clearAriaLabel')}
          wrapperClassName="min-w-0 flex-1"
        />
      </div>
      {/* 中部:参数补全模式显示候选列表;普通模式显示分组命令列表 */}
      <div ref={listRef} className="thin-scroll max-h-80 overflow-y-auto p-1.5">
        {argMode ? (
          // 参数补全模式:候选列表(无分组)
          argSuggestions.length === 0 ? (
            <div className="flex flex-col items-center gap-1 py-8 text-center">
              <p className="text-body text-muted-foreground">{t('noMatchArgs')}</p>
              <p className="text-size-badge text-muted-foreground/60">{t('noMatchArgsHint')}</p>
            </div>
          ) : (
            argSuggestions.map((suggestion, idx) => {
              const isActive = idx === activeIndex
              return (
                <TapTarget
                  key={suggestion.insertText}
                  type="button"
                  data-cmd-idx={idx}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelectArgs?.(argMode.commandId, suggestion.insertText)
                    onOpenChange(false)
                  }}
                  className={cn(
                    'relative flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors',
                    isActive
                      ? 'bg-accent text-accent-foreground'
                      : 'text-foreground hover:bg-accent/50',
                  )}
                >
                  {isActive && (
                    <span
                      className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-md bg-primary"
                      aria-hidden="true"
                    />
                  )}
                  <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-violet-500 dark:text-violet-400">
                    {suggestion.icon ?? <Sparkles className="h-3.5 w-3.5" />}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="break-words text-body font-medium leading-tight">
                      {suggestion.label}
                    </span>
                    {suggestion.description && (
                      <span className="whitespace-pre-line break-words text-label leading-snug text-muted-foreground">
                        {suggestion.description}
                      </span>
                    )}
                  </div>
                </TapTarget>
              )
            })
          )
        ) : // 普通模式:分组命令列表
        flatItems.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-8 text-center">
            <p className="text-body text-muted-foreground">{t('noMatchCommands')}</p>
            <p className="text-size-badge text-muted-foreground/60">{t('noMatchCommandsHint')}</p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.category} className="mb-1 last:mb-0">
              {/* 分组小标题 */}
              <div className="flex items-center gap-1.5 px-2.5 pt-2 pb-1">
                {CATEGORY_META[group.category].icon}
                <span className="text-size-badge font-medium uppercase tracking-wider text-muted-foreground/70">
                  {t(CATEGORY_META[group.category].labelKey)}
                </span>
                {/* skill 分组 loading 状态(2026-07-29 立) */}
                {group.items.some((c) => c.loading) && (
                  <Loading iconOnly size="md" className="ml-auto h-3 w-3 text-muted-foreground/60" />
                )}
              </div>
              {/* 分组命令项 */}
              {group.items.map((cmd) => {
                runningIdx += 1
                const idx = runningIdx
                const isActive = idx === activeIndex
                const iconColor = CATEGORY_ICON_COLOR[cmd.category ?? 'template']
                return (
                  <TapTarget
                    key={cmd.id}
                    type="button"
                    data-cmd-idx={idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      // 有参数候选 → 进入参数补全模式(不关闭弹窗)
                      if (cmd.argsSuggestions && cmd.argsSuggestions.length > 0 && onSelectArgs) {
                        setArgMode({
                          commandId: cmd.id,
                          title: cmd.argsTitle ?? cmd.label,
                          suggestions: cmd.argsSuggestions,
                        })
                        setQuery('')
                        setActiveIndex(0)
                      } else {
                        onSelect(cmd.id)
                        onOpenChange(false)
                      }
                    }}
                    className={cn(
                      'relative flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors',
                      isActive
                        ? 'bg-accent text-accent-foreground'
                        : 'text-foreground hover:bg-accent/50',
                    )}
                  >
                    {/* active 项左侧高亮条(2026-07-29 立,2px primary 色条) */}
                    {isActive && (
                      <span
                        className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-md bg-primary"
                        aria-hidden="true"
                      />
                    )}
                    {/* 命令图标(按分组着色) */}
                    {cmd.icon && (
                      <span
                        className={cn(
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center',
                          iconColor,
                        )}
                      >
                        {cmd.icon}
                      </span>
                    )}
                    {/* 命令文本(label + description + usage 三层) */}
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <span className="break-words text-body font-medium leading-tight">
                          {cmd.label}
                        </span>
                        {cmd.hasArgs && cmd.usage && (
                          <span className="ml-auto shrink-0 font-mono text-size-badge text-muted-foreground/60">
                            {cmd.usage}
                          </span>
                        )}
                      </div>
                      {cmd.description && (
                        <span className="whitespace-pre-line break-words text-label leading-snug text-muted-foreground">
                          {cmd.description}
                        </span>
                      )}
                    </div>
                  </TapTarget>
                )
              })}
            </div>
          ))
        )}
      </div>
      {/* 底部快捷键提示(2026-07-29 立,带 kbd 样式)
       * 参数补全模式下提示 ESC 返回;普通模式提示 ESC 关闭 */}
      <div className="flex items-center gap-2 bg-muted/20 px-3 py-1.5 text-size-badge text-muted-foreground">
        <span className="flex items-center gap-1">
          <kbd className="rounded-md border border-line-container bg-background px-1 py-[calc(var(--spacing-2xs)_-_1px)] font-mono text-size-badge leading-none">
            ↑↓
          </kbd>
          {t('hintSelect')}
        </span>
        <span className="text-muted-foreground/40">·</span>
        <span className="flex items-center gap-1">
          <kbd className="rounded-md border border-line-container bg-background px-1 py-[calc(var(--spacing-2xs)_-_1px)] font-mono text-size-badge leading-none">
            Enter
          </kbd>
          {t('hintConfirm')}
        </span>
        <span className="text-muted-foreground/40">·</span>
        <span className="flex items-center gap-1">
          <kbd className="rounded-md border border-line-container bg-background px-1 py-[calc(var(--spacing-2xs)_-_1px)] font-mono text-size-badge leading-none">
            ESC
          </kbd>
          {argMode ? t('hintBack') : t('hintClose')}
        </span>
        {argMode && (
          <>
            <span className="text-muted-foreground/40">·</span>
            <span className="flex items-center gap-1">
              <kbd className="rounded-md border border-line-container bg-background px-1 py-[calc(var(--spacing-2xs)_-_1px)] font-mono text-size-badge leading-none">
                ⌫
              </kbd>
              {t('hintBack')}
            </span>
          </>
        )}
        <span className="ml-auto text-muted-foreground/60">
          {argMode
            ? t('hintArgsCount', { n: argSuggestions.length })
            : t('hintCommandsCount', { n: flatItems.length })}
        </span>
      </div>
    </div>
  )

  const child = children as React.ReactElement<React.ButtonHTMLAttributes<HTMLButtonElement>>
  const existingDataState = (child.props as Record<string, unknown>)['data-state']
  const trigger = React.cloneElement(child, {
    ref: triggerRef,
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      child.props.onClick?.(e)
      onOpenChange(!open)
    },
    'aria-haspopup': 'dialog',
    'aria-expanded': open,
    // 2026-09-02 治理:自写 popover trigger 自动注入 data-state,让 globals.css:1090
    // `button[data-state='closed']:focus-visible { box-shadow: none }` 抑制关闭后焦点环常驻。
    // 保留 children 已有的 data-state(允许调用方显式覆盖)。
    'data-state': existingDataState ?? (open ? 'open' : 'closed'),
  } as React.HTMLAttributes<HTMLButtonElement> & { ref?: React.Ref<HTMLButtonElement> })

  return (
    <div>
      {tooltip ? <Tooltip content={tooltip}>{trigger}</Tooltip> : trigger}
      {/* 2026-09-15 治理:定位/portal/Escape/外点关闭统一收敛到 PortalPanel
          (z-popover 已内置)。side="top" 面板在输入区上方、align="end" 右缘对齐
          (与原手写 left = r.right - panelW 一致)、gap=8,均保持原视觉意图。 */}
      <PortalPanel
        open={open}
        anchorRef={triggerRef}
        onClose={() => onOpenChange(false)}
        side="top"
        align="end"
        gap={8}
        overlayId={SLASH_COMMAND_PALETTE_OVERLAY_ID}
        testId="slash-command-palette"
        className="w-96 overflow-hidden rounded-xl border border-line-container-strong bg-popover p-0 shadow-elevation-md"
      >
        {content}
      </PortalPanel>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
