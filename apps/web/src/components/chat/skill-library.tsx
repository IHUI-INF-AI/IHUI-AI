// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  ArrowRight,
  Code,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Newspaper,
  Pencil,
  Plus,
  Puzzle,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { Button, CloseButton, SearchInput, TapTarget } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import {
  getLabelKey,
  getPlaceholderKey,
  getMaxLen,
  isLongText,
  parseVariables,
} from '@/lib/ai-skill-variables'
import {
  type ChatSkill,
  type ChatSkillCategory,
  type ChatSkillInput,
  type ChatSkillScenario,
  createChatSkill,
  deleteChatSkill,
  listChatSkills,
  updateChatSkill,
} from '@ihui/api-client/endpoints/chat-skills'
import {
  type AiSkillMeta,
  type AiSkillInvokeResponse,
  type AiSkillsReloadResult,
  invokeAiSkill,
  listAiSkills,
  reloadAiSkills,
} from '@ihui/api-client/endpoints/ai-skills'
import { type ReloadPluginsResult, reloadPlugins } from '@ihui/api-client/endpoints/control-frames'
import { useAuthStore } from '@/stores/auth'
import { useConfirm } from '@/hooks/use-confirm'

/**
 * Skill 库弹窗 — 2026-07-21 新增
 *
 * 定位:AI 对话框输入区域的 Skill 入口弹窗,集中展示本项目所有可调用技能:
 *  - 内置模板(总结/翻译/解释/代码/润色) — template 类
 *  - 内置斜杠命令(/wechat-article /koubo-script) — slash 类
 *  - 自媒体技能(公众号文章 / 口播稿) — self-media 类
 *  - 用户自定义技能 — custom 类
 *
 * 交互:
 *  - 顶部 Tab 按 category 切换(混合两套 tab:内置分组 + 自定义分组)
 *  - 搜索框过滤技能名/描述
 *  - 点击技能 → 调用 onSelect(template) 填充到 textarea
 *  - 自定义技能支持新增/编辑/删除/启用
 */

export type BuiltinSkillSource = 'template' | 'slash' | 'self-media'

export interface BuiltinSkill {
  id: string
  name: string
  desc: string
  category: ChatSkillCategory
  icon: React.ComponentType<{ className?: string }>
  template: string
  source: BuiltinSkillSource
}

export interface SkillLibraryProps {
  onSelect: (template: string) => void
  onClose: () => void
  onSendToChat?: (content: string) => void
}

type TabKey = 'all' | 'template' | 'slash' | 'self-media' | 'ai-skills' | 'custom'

interface TabDef {
  key: TabKey
  labelKey: string
}

const TABS: TabDef[] = [
  { key: 'all', labelKey: 'tabAll' },
  { key: 'template', labelKey: 'tabTemplate' },
  { key: 'slash', labelKey: 'tabSlash' },
  { key: 'self-media', labelKey: 'tabSelfMedia' },
  { key: 'ai-skills', labelKey: 'tabAiSkills' },
  { key: 'custom', labelKey: 'tabCustom' },
]

/** 技能语义图标 —— 全端单一真相源 */
const SkillIcon = semanticIconComponent('skill')

const CATEGORY_ICON: Record<ChatSkillCategory, React.ComponentType<{ className?: string }>> = {
  template: FileText,
  slash: SkillIcon,
  'self-media': Newspaper,
  extension: Puzzle,
  mcp: Globe,
  custom: SkillIcon,
}

const SCENARIO_LABEL_KEY: Record<ChatSkillScenario, string> = {
  writing: 'scenarioWriting',
  coding: 'scenarioCoding',
  media: 'scenarioMedia',
  tool: 'scenarioTool',
  custom: 'scenarioCustom',
}

export function SkillLibrary({ onSelect, onClose, onSendToChat }: SkillLibraryProps) {
  const t = useTranslations('chat.skillLibrary')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  const [activeTab, setActiveTab] = React.useState<TabKey>('all')
  const [keyword, setKeyword] = React.useState('')
  const [customSkills, setCustomSkills] = React.useState<ChatSkill[]>([])
  const [loading, setLoading] = React.useState(false)
  const [editing, setEditing] = React.useState<ChatSkill | null>(null)
  const [creating, setCreating] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  // 2026-07-23 新增:AI Skills TOP 19 个 skill 状态
  const [aiSkills, setAiSkills] = React.useState<AiSkillMeta[]>([])
  const [aiSkillsLoading, setAiSkillsLoading] = React.useState(false)
  const [invokingSkill, setInvokingSkill] = React.useState<AiSkillMeta | null>(null)
  const [invokeResult, setInvokeResult] = React.useState<AiSkillInvokeResponse | null>(null)
  const [invokeError, setInvokeError] = React.useState<string | null>(null)
  // 2026-10-28 新增:控制帧 `reload_skills` 的前端侧状态(运行时热重载 SKILL.md)
  const [reloading, setReloading] = React.useState(false)
  const [reloadResult, setReloadResult] = React.useState<AiSkillsReloadResult | null>(null)
  const [reloadError, setReloadError] = React.useState<string | null>(null)
  // 2026-10-28 新增:控制帧 `reload_plugins` 的前端侧状态(重扫插件面 + 回灌最新命令列表)
  const [pluginsReloading, setPluginsReloading] = React.useState(false)
  const [pluginsReloadResult, setPluginsReloadResult] = React.useState<ReloadPluginsResult | null>(
    null,
  )
  const [pluginsReloadError, setPluginsReloadError] = React.useState<string | null>(null)

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  /** 把后端 category 映射为 i18n 标签(next-intl 不支持动态 key,这里手写映射) */
  const categoryLabel = React.useCallback(
    (category: ChatSkillCategory): string => {
      switch (category) {
        case 'template':
          return t('tabTemplate')
        case 'slash':
          return t('tabSlash')
        case 'self-media':
          return t('tabSelfMedia')
        case 'extension':
          return t('tabExtension')
        case 'mcp':
          return t('tabMcp')
        case 'custom':
        default:
          return t('tabCustom')
      }
    },
    [t],
  )

  // 拉取用户自定义技能(只在登录态 + custom tab 激活或 all tab 激活时拉取)
  const loadCustom = React.useCallback(async () => {
    if (!isAuthenticated) {
      setCustomSkills([])
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await listChatSkills()
      if (res.success && res.data) {
        setCustomSkills(res.data.skills)
      } else {
        setError(t('errorLoad'))
      }
    } catch {
      setError(t('errorLoad'))
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated, t])

  React.useEffect(() => {
    if (activeTab === 'custom' || activeTab === 'all') {
      void loadCustom()
    }
  }, [activeTab, loadCustom])

  // 2026-07-23 新增:AI Skills TOP 19 个 skill 列表拉取(切到 ai-skills tab 或 all tab 时触发)
  const loadAiSkills = React.useCallback(async () => {
    setAiSkillsLoading(true)
    setError(null)
    try {
      const res = await listAiSkills({ category: 'all' })
      // 后端 ai-skills.py 直接返回 list(SkillMeta),fetchApi 包装成 ApiResult
      if (res.success && res.data) {
        setAiSkills(res.data)
      } else {
        setError(t('errorLoad'))
      }
    } catch {
      setError(t('errorLoad'))
    } finally {
      setAiSkillsLoading(false)
    }
  }, [t])

  /**
   * 控制帧 `reload_skills` —— 运行时热重载磁盘上的 SKILL.md。
   *
   * 与"刷新列表"(loadAiSkills)不是一回事:刷新只重取元数据;本帧让服务端**重读
   * SKILL.md 文件**并回报差额。用户手改 SKILL.md 后不重启服务就生效,靠的就是这里。
   *
   * 三条纪律(与竞品 `reload_skills` 帧的"宿主显式调用 + 回报结果"语义对齐):
   * ① 差额必须可见 —— 只弹"已重载"而不给新增/移除/更新名单,等于把一次静默失败
   *    包装成成功态,用户无从判断改动到底生效没有。
   * ② 失败必须给原因 —— 不吞异常,错误文案要能区分"没权限/没登录"与"服务不可用"。
   * ③ 重载后刷新列表 —— 否则新技能在场但列表仍是旧的。
   */
  const handleReloadSkills = React.useCallback(async () => {
    if (reloading) return
    setReloading(true)
    setReloadError(null)
    setReloadResult(null)
    try {
      const res = await reloadAiSkills({ force: true })
      if (res.success && res.data) {
        setReloadResult(res.data)
        // 重载后重取列表:新技能/移除的技能要立刻反映到 UI 上
        void loadAiSkills()
      } else {
        // 失败必须给**原因**(ApiResult 失败分支带 error 载荷),不能只说"失败了"
        setReloadError(res.error || t('reloadSkillsFailed'))
      }
    } catch (e) {
      setReloadError(e instanceof Error && e.message ? e.message : t('reloadSkillsFailed'))
    } finally {
      setReloading(false)
    }
  }, [reloading, t, loadAiSkills])

  /**
   * 控制帧 `reload_plugins` —— 重扫插件面,并把**最新命令列表**回灌给宿主。
   *
   * 与同屏的 `reload_skills` 不是一回事,分工必须分清,否则两个按钮看起来一样、
   * 用户点哪个都一样,那一格等于没落地:
   *  · `reload_skills` 管的是**技能注册表**:重读 SKILL.md,回报技能名单差额;
   *  · `reload_plugins` 管的是**插件面**:重扫之后把**宿主可见的命令列表**回灌
   *    (竞品原帧那句 `replaceLatestCommands(e.commands)` 就是这个回灌动作),
   *    顺带带上技能差额。
   *
   * 三条纪律(与竞品 `reload_plugins` 帧的"宿主显式调用 + 回报结果"语义对齐):
   * ① 回灌物必须可见 —— 命令清单是这一帧的产出,只报"已重载"等于把产出藏起来;
   * ② 差额必须可见 —— 插件变了什么(新增/移除/更新)要列出来;
   * ③ 失败必须给原因 —— 不吞异常,错误文案要能区分"没权限/没登录"与"服务不可用"。
   */
  const handleReloadPlugins = React.useCallback(async () => {
    if (pluginsReloading) return
    setPluginsReloading(true)
    setPluginsReloadError(null)
    setPluginsReloadResult(null)
    try {
      const res = await reloadPlugins({ force: true })
      if (res.success && res.data) {
        setPluginsReloadResult(res.data)
        // 插件面变了,技能清单也可能变了 —— 重取一次,列表与命令面保持同一快照
        void loadAiSkills()
      } else {
        setPluginsReloadError(res.error || t('reloadPluginsFailed'))
      }
    } catch (e) {
      setPluginsReloadError(e instanceof Error && e.message ? e.message : t('reloadPluginsFailed'))
    } finally {
      setPluginsReloading(false)
    }
  }, [pluginsReloading, t, loadAiSkills])

  React.useEffect(() => {
    if (activeTab === 'ai-skills' || activeTab === 'all') {
      if (aiSkills.length === 0) {
        void loadAiSkills()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅 activeTab 变化时加载,loadAiSkills 通过 store 引用避免重跑
  }, [activeTab])

  const builtinSkills = React.useMemo<BuiltinSkill[]>(() => {
    return [
      {
        id: 'tpl-summary',
        name: t('builtin.tplSummary'),
        desc: t('builtin.tplSummaryDesc'),
        category: 'template',
        icon: FileText,
        template: t('builtin.tplSummaryTemplate'),
        source: 'template',
      },
      {
        id: 'tpl-translate',
        name: t('builtin.tplTranslate'),
        desc: t('builtin.tplTranslateDesc'),
        category: 'template',
        icon: FileText,
        template: t('builtin.tplTranslateTemplate'),
        source: 'template',
      },
      {
        id: 'tpl-explain',
        name: t('builtin.tplExplain'),
        desc: t('builtin.tplExplainDesc'),
        category: 'template',
        icon: FileText,
        template: t('builtin.tplExplainTemplate'),
        source: 'template',
      },
      {
        id: 'tpl-code',
        name: t('builtin.tplCode'),
        desc: t('builtin.tplCodeDesc'),
        category: 'template',
        icon: Code,
        template: t('builtin.tplCodeTemplate'),
        source: 'template',
      },
      {
        id: 'tpl-polish',
        name: t('builtin.tplPolish'),
        desc: t('builtin.tplPolishDesc'),
        category: 'template',
        icon: FileText,
        template: t('builtin.tplPolishTemplate'),
        source: 'template',
      },
      {
        id: 'slash-wechat-article',
        name: t('builtin.wechatArticle'),
        desc: t('builtin.wechatArticleDesc'),
        category: 'slash',
        icon: SkillIcon,
        template: t('builtin.wechatArticleTemplate'),
        source: 'slash',
      },
      {
        id: 'slash-koubo-script',
        name: t('builtin.kouboScript'),
        desc: t('builtin.kouboScriptDesc'),
        category: 'slash',
        icon: SkillIcon,
        template: t('builtin.kouboScriptTemplate'),
        source: 'slash',
      },
      {
        id: 'self-media-wechat-article',
        name: t('builtin.wechatArticle'),
        desc: t('builtin.wechatArticleDesc'),
        category: 'self-media',
        icon: Newspaper,
        template: t('builtin.wechatArticleTemplate'),
        source: 'self-media',
      },
      {
        id: 'self-media-koubo-script',
        name: t('builtin.kouboScript'),
        desc: t('builtin.kouboScriptDesc'),
        category: 'self-media',
        icon: Newspaper,
        template: t('builtin.kouboScriptTemplate'),
        source: 'self-media',
      },
    ]
  }, [t])

  const filteredBuiltin = React.useMemo(() => {
    const k = keyword.trim().toLowerCase()
    return builtinSkills.filter((s) => {
      const tabOk = activeTab === 'all' || s.category === activeTab
      if (!tabOk) return false
      if (!k) return true
      return s.name.toLowerCase().includes(k) || s.desc.toLowerCase().includes(k)
    })
  }, [builtinSkills, activeTab, keyword])

  const filteredCustom = React.useMemo(() => {
    const k = keyword.trim().toLowerCase()
    return customSkills
      .filter(() => activeTab === 'custom' || activeTab === 'all')
      .filter((s) => {
        if (!k) return true
        return s.name.toLowerCase().includes(k) || (s.prompt?.toLowerCase().includes(k) ?? false)
      })
  }, [customSkills, activeTab, keyword])

  const handlePickBuiltin = (skill: BuiltinSkill) => {
    onSelect(skill.template)
    onClose()
  }

  const handlePickCustom = (skill: ChatSkill) => {
    if (!skill.enabled) return
    onSelect(skill.prompt)
    onClose()
  }

  const handleCreate = async (input: ChatSkillInput) => {
    const res = await createChatSkill(input)
    if (res.success && res.data) {
      setCustomSkills((prev) => [res.data.skill, ...prev])
      setCreating(false)
    } else {
      setError(t('errorSave'))
    }
  }

  const handleUpdate = async (id: string, patch: Partial<ChatSkillInput>) => {
    const res = await updateChatSkill(id, patch)
    if (res.success && res.data) {
      setCustomSkills((prev) => prev.map((s) => (s.id === id ? res.data.skill : s)))
      setEditing(null)
    } else {
      setError(t('errorSave'))
    }
  }

  const handleDelete = async (id: string) => {
    if (!(await confirm({ title: t('confirmDelete'), variant: 'destructive' }))) return
    const res = await deleteChatSkill(id)
    if (res.success) {
      setCustomSkills((prev) => prev.filter((s) => s.id !== id))
    } else {
      setError(t('errorDelete'))
    }
  }

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <SkillIcon className="h-3.5 w-3.5 text-primary" />
          <span className="text-label font-semibold text-foreground">{t('title')}</span>
          <Link
            href="/ai-skills"
            className="ml-0.5 inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-size-badge text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {t('viewAll')}
            <ArrowRight className="h-3 w-3" aria-hidden />
          </Link>
        </div>
        <div className="flex items-center gap-0.5">
          {/* 控制帧 `reload_skills`:运行时热重载磁盘上的 SKILL.md(用户改完不必重启服务) */}
          <TapTarget
            type="button"
            onClick={() => void handleReloadSkills()}
            disabled={reloading}
            title={t('reloadSkillsHint')}
            aria-label={t('reloadSkills')}
            data-testid="skill-library-reload"
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-size-caption text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            {reloading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            <span>{reloading ? t('reloadSkillsRunning') : t('reloadSkills')}</span>
          </TapTarget>
          {/* 控制帧 `reload_plugins`:重扫插件面 + 回灌最新命令列表(与上面「重载技能」分工不同) */}
          <TapTarget
            type="button"
            onClick={() => void handleReloadPlugins()}
            disabled={pluginsReloading}
            title={t('reloadPluginsHint')}
            aria-label={t('reloadPlugins')}
            data-testid="skill-library-reload-plugins"
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-size-caption text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pluginsReloading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
            <span>{pluginsReloading ? t('reloadPluginsRunning') : t('reloadPlugins')}</span>
          </TapTarget>
          {isAuthenticated && (
            <TapTarget
              type="button"
              onClick={() => {
                setEditing(null)
                setCreating(true)
              }}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-size-caption text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
            >
              <Plus className="h-3 w-3" />
              <span>{t('create')}</span>
            </TapTarget>
          )}
        </div>
      </div>

      {/* 重载结果:差额必须可见(新增/移除/更新各名单),只报"已重载"等于把静默失败包装成成功 */}
      {reloadError && (
        <div
          role="alert"
          data-testid="skill-library-reload-error"
          className="rounded-md bg-destructive/10 px-2 py-1 text-size-caption text-destructive"
        >
          {t('reloadSkillsFailed')}: {reloadError}
        </div>
      )}
      {reloadResult && (
        <div
          data-testid="skill-library-reload-result"
          className="rounded-md bg-muted/50 px-2 py-1.5 text-size-caption text-muted-foreground"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium text-foreground">{t('reloadSkillsSuccess')}</span>
            <span>{t('reloadSkillsTotal', { count: reloadResult.total })}</span>
            <span>{t('reloadSkillsAuto', { count: reloadResult.auto })}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span>
              {t('reloadSkillsAdded')}: {reloadResult.added.length}
            </span>
            <span>
              {t('reloadSkillsRemoved')}: {reloadResult.removed.length}
            </span>
            <span>
              {t('reloadSkillsChanged')}: {reloadResult.changed.length}
            </span>
            <span>{t('reloadSkillsUnchanged', { count: reloadResult.unchanged })}</span>
          </div>
          {reloadResult.added.length === 0 &&
            reloadResult.removed.length === 0 &&
            reloadResult.changed.length === 0 && (
              <div className="mt-0.5">{t('reloadSkillsNoChange')}</div>
            )}
          {reloadResult.added.length > 0 && (
            <div className="mt-0.5 break-all">+ {reloadResult.added.join(', ')}</div>
          )}
          {reloadResult.changed.length > 0 && (
            <div className="mt-0.5 break-all">~ {reloadResult.changed.join(', ')}</div>
          )}
          {reloadResult.removed.length > 0 && (
            <div className="mt-0.5 break-all">− {reloadResult.removed.join(', ')}</div>
          )}
        </div>
      )}

      {/* 控制帧 `reload_plugins` 的结果:回灌物(最新命令清单) + 插件差额,两者都必须可见。
          命令清单这一块是这一帧的产出本体 —— 竞品那句 replaceLatestCommands(e.commands)
          就是把它交回宿主;端内不展示它,等于帧落地了但用户看不到产出。 */}
      {pluginsReloadError && (
        <div
          role="alert"
          data-testid="skill-library-reload-plugins-error"
          className="rounded-md bg-destructive/10 px-2 py-1 text-size-caption text-destructive"
        >
          {t('reloadPluginsFailed')}: {pluginsReloadError}
        </div>
      )}
      {pluginsReloadResult && (
        <div
          data-testid="skill-library-reload-plugins-result"
          className="rounded-md bg-muted/50 px-2 py-1.5 text-size-caption text-muted-foreground"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium text-foreground">{t('reloadPluginsSuccess')}</span>
            <span>
              {t('reloadPluginsCommandCount', { count: pluginsReloadResult.commandCount })}
            </span>
            <span>{t('reloadPluginsSkillCount', { count: pluginsReloadResult.skills })}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span>
              {t('reloadSkillsAdded')}: {pluginsReloadResult.added.length}
            </span>
            <span>
              {t('reloadSkillsRemoved')}: {pluginsReloadResult.removed.length}
            </span>
            <span>
              {t('reloadSkillsChanged')}: {pluginsReloadResult.changed.length}
            </span>
          </div>
          {pluginsReloadResult.added.length === 0 &&
            pluginsReloadResult.removed.length === 0 &&
            pluginsReloadResult.changed.length === 0 && (
              <div className="mt-0.5">{t('reloadSkillsNoChange')}</div>
            )}
          {pluginsReloadResult.added.length > 0 && (
            <div className="mt-0.5 break-all">+ {pluginsReloadResult.added.join(', ')}</div>
          )}
          {pluginsReloadResult.changed.length > 0 && (
            <div className="mt-0.5 break-all">~ {pluginsReloadResult.changed.join(', ')}</div>
          )}
          {pluginsReloadResult.removed.length > 0 && (
            <div className="mt-0.5 break-all">− {pluginsReloadResult.removed.join(', ')}</div>
          )}
          {/* 回灌物:重载后的命令清单(容器内完整显示,不出现滚动条) */}
          <div className="mt-1.5">
            <div className="font-medium text-foreground">{t('reloadPluginsCommandList')}</div>
            {pluginsReloadResult.commands.length === 0 ? (
              <div className="mt-0.5">{t('reloadPluginsNoCommand')}</div>
            ) : (
              <ul className="mt-0.5 space-y-0.5">
                {pluginsReloadResult.commands.map((cmd) => (
                  <li key={cmd.name} className="break-all">
                    <span className="font-mono text-foreground">/{cmd.name}</span>
                    {cmd.description ? <span> — {cmd.description}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Tab 栏 */}
      <div className="flex items-center gap-0.5 overflow-x-auto rounded-md bg-muted/50 p-0.5">
        {TABS.map((tab) => (
          <TapTarget
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'shrink-0 rounded-md px-2 py-1 text-size-caption transition-colors',
              activeTab === tab.key
                ? 'bg-background text-foreground shadow-elevation-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t(tab.labelKey)}
          </TapTarget>
        ))}
      </div>

      {/* 搜索框(统一共享 SearchInput) */}
      <SearchInput
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder={t('searchPlaceholder')}
        aria-label={t('searchPlaceholder')}
        size="sm"
        wrapperClassName="w-full"
      />

      {error && (
        <div className="rounded-md bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
          {error}
        </div>
      )}

      {/* 列表区 */}
      <div className="thin-scroll max-h-[320px] space-y-0.5 overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center gap-1.5 py-6 text-label text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{t('loading')}</span>
          </div>
        )}

        {/* 自定义技能区(activeTab = custom 或 all) */}
        {(activeTab === 'custom' || activeTab === 'all') && !loading && (
          <>
            {activeTab === 'all' && filteredCustom.length > 0 && (
              <div className="px-1.5 pt-1.5 pb-0.5 text-size-badge font-medium uppercase tracking-wide text-muted-foreground/70">
                {t('sectionCustom')}
              </div>
            )}
            {!isAuthenticated && activeTab === 'custom' && (
              <div className="px-2 py-6 text-center text-label text-muted-foreground">
                {t('loginRequired')}
              </div>
            )}
            {isAuthenticated && filteredCustom.length === 0 && activeTab === 'custom' && (
              <div className="px-2 py-6 text-center text-label text-muted-foreground">
                {t('emptyCustom')}
              </div>
            )}
            {filteredCustom.map((skill) => (
              <CustomSkillItem
                key={skill.id}
                skill={skill}
                onPick={() => handlePickCustom(skill)}
                onEdit={() => {
                  setCreating(false)
                  setEditing(skill)
                }}
                onDelete={() => handleDelete(skill.id)}
                onToggleEnabled={(enabled) => handleUpdate(skill.id, { enabled })}
                scenarioLabel={t(SCENARIO_LABEL_KEY[skill.scenario] as 'scenarioWriting')}
              />
            ))}
          </>
        )}

        {/* 内置技能区 */}
        {activeTab !== 'custom' && activeTab !== 'ai-skills' && !loading && (
          <>
            {activeTab === 'all' && filteredBuiltin.length > 0 && (
              <div className="px-1.5 pt-1.5 pb-0.5 text-size-badge font-medium uppercase tracking-wide text-muted-foreground/70">
                {t('sectionBuiltin')}
              </div>
            )}
            {filteredBuiltin.length === 0 && (
              <div className="px-2 py-6 text-center text-label text-muted-foreground">
                {t('empty')}
              </div>
            )}
            {filteredBuiltin.map((skill) => {
              const Icon = skill.icon
              return (
                <TapTarget
                  key={skill.id}
                  type="button"
                  onClick={() => handlePickBuiltin(skill)}
                  className={cn(
                    'flex w-full items-start gap-2 rounded-md px-2 py-2 text-left transition-colors',
                    'hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="min-w-0 truncate text-label font-medium">{skill.name}</span>
                      <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
                        {categoryLabel(skill.category)}
                      </span>
                    </div>
                    <div className="line-clamp-2 text-size-caption text-muted-foreground">
                      {skill.desc}
                    </div>
                  </div>
                </TapTarget>
              )
            })}
          </>
        )}

        {/* 2026-07-23 新增:AI Skills TOP 19 项列表区(ai-skills tab 或 all tab) */}
        {(activeTab === 'ai-skills' || activeTab === 'all') && (
          <>
            {activeTab === 'all' && aiSkills.length > 0 && (
              <div className="px-1.5 pt-1.5 pb-0.5 text-size-badge font-medium uppercase tracking-wide text-muted-foreground/70">
                {t('sectionAiSkills')}
              </div>
            )}
            {aiSkillsLoading && (
              <div className="flex items-center justify-center gap-1.5 py-6 text-label text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{t('loading')}</span>
              </div>
            )}
            {!aiSkillsLoading && aiSkills.length === 0 && (
              <div className="px-2 py-6 text-center text-label text-muted-foreground">
                {t('empty')}
              </div>
            )}
            {aiSkills
              .filter((s) => {
                const k = keyword.trim().toLowerCase()
                if (!k) return true
                return (
                  s.name.toLowerCase().includes(k) ||
                  s.description.toLowerCase().includes(k) ||
                  s.tags.some((tag) => tag.toLowerCase().includes(k))
                )
              })
              .map((skill) => (
                <AiSkillItem key={skill.id} skill={skill} onPick={() => setInvokingSkill(skill)} />
              ))}
          </>
        )}
      </div>

      {/* 编辑/创建面板 */}
      {(editing || creating) && (
        <SkillEditDialog
          skill={editing}
          onCancel={() => {
            setEditing(null)
            setCreating(false)
          }}
          onSave={async (input) => {
            if (editing) {
              await handleUpdate(editing.id, input)
            } else {
              await handleCreate(input)
            }
          }}
        />
      )}

      {/* 2026-07-23 新增:AI Skill 调用面板(已上线 skill 输入参数,占位 skill 显示引导) */}
      {invokingSkill && (
        <AiSkillInvokeDialog
          skill={invokingSkill}
          error={invokeError}
          onCancel={() => {
            setInvokingSkill(null)
            setInvokeResult(null)
            setInvokeError(null)
          }}
          onSuccess={(result) => {
            setInvokeResult(result)
            setInvokeError(null)
          }}
          onError={(err) => {
            setInvokeError(err)
            setInvokeResult(null)
          }}
        />
      )}

      {/* 2026-07-23 新增:AI Skill 调用结果显示 */}
      {invokeResult && (
        <AiSkillResultDialog
          result={invokeResult}
          onClose={() => {
            setInvokeResult(null)
            setInvokingSkill(null)
          }}
          onFillInput={(text) => {
            onSelect(text)
            onClose()
          }}
          onSendToChat={onSendToChat}
        />
      )}
      <ConfirmDialogRenderer />
    </div>
  )
}

interface CustomSkillItemProps {
  skill: ChatSkill
  onPick: () => void
  onEdit: () => void
  onDelete: () => void
  onToggleEnabled: (enabled: boolean) => void
  scenarioLabel: string
}

function CustomSkillItem({
  skill,
  onPick,
  onEdit,
  onDelete,
  onToggleEnabled,
  scenarioLabel,
}: CustomSkillItemProps) {
  const t = useTranslations('chat.skillLibrary')
  const Icon = CATEGORY_ICON[skill.category] ?? SkillIcon
  return (
    <div
      className={cn(
        'group flex w-full items-start gap-2 ui-control rounded-md px-2 py-2 transition-colors',
        skill.enabled ? 'hover:bg-accent' : 'opacity-60',
      )}
    >
      <TapTarget
        type="button"
        onClick={onPick}
        disabled={!skill.enabled}
        className="flex flex-1 items-start gap-2 text-left disabled:cursor-not-allowed"
      >
        <Icon className="mt-px h-4 w-4 shrink-0 text-primary" />
        <div className="flex-1 min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5">
            <span className="min-w-0 truncate text-label font-medium">{skill.name}</span>
            <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
              {scenarioLabel}
            </span>
            {!skill.enabled && (
              <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
                {t('disabled')}
              </span>
            )}
          </div>
          <div className="line-clamp-2 text-size-caption text-muted-foreground">
            {skill.prompt || t('noContent')}
          </div>
        </div>
      </TapTarget>
      <div className="flex shrink-0 items-center gap-0.5">
        <TapTarget
          type="button"
          onClick={() => onToggleEnabled(!skill.enabled)}
          aria-label={skill.enabled ? t('disable') : t('enable')}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {skill.enabled ? <X className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
        </TapTarget>
        <TapTarget
          type="button"
          onClick={onEdit}
          aria-label={t('edit')}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Pencil className="h-3 w-3" />
        </TapTarget>
        <TapTarget
          type="button"
          onClick={onDelete}
          aria-label={t('delete')}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-3 w-3" />
        </TapTarget>
      </div>
    </div>
  )
}

interface SkillEditDialogProps {
  skill: ChatSkill | null
  onCancel: () => void
  onSave: (input: ChatSkillInput) => Promise<void>
}

function SkillEditDialog({ skill, onCancel, onSave }: SkillEditDialogProps) {
  const t = useTranslations('chat.skillLibrary')
  const [name, setName] = React.useState(skill?.name ?? '')
  const [category, setCategory] = React.useState<ChatSkillCategory>(skill?.category ?? 'custom')
  const [scenario, setScenario] = React.useState<ChatSkillScenario>(skill?.scenario ?? 'custom')
  const [prompt, setPrompt] = React.useState(skill?.prompt ?? '')
  const [saving, setSaving] = React.useState(false)

  const handleSave = async () => {
    if (!name.trim() || !prompt.trim()) return
    setSaving(true)
    try {
      await onSave({
        name: name.trim(),
        category,
        scenario,
        prompt: prompt.trim(),
        enabled: skill?.enabled ?? true,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-2">
      <div className="flex items-center justify-between">
        <span className="text-size-caption font-medium text-foreground">
          {skill ? t('editTitle') : t('createTitle')}
        </span>
        <TapTarget
          type="button"
          onClick={onCancel}
          aria-label={t('cancel')}
          className="flex h-5 w-5 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </TapTarget>
      </div>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value.slice(0, 128))}
        placeholder={t('namePlaceholder')}
        aria-label={t('namePlaceholder')}
        maxLength={128}
        className="w-full rounded-md border border-border bg-background px-2 py-1 text-label outline-none focus:border-foreground/20"
      />
      <div className="flex gap-1">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ChatSkillCategory)}
          aria-label={t('category')}
          className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-label outline-none"
        >
          <option value="custom">{t('tabCustom')}</option>
          <option value="template">{t('tabTemplate')}</option>
          <option value="slash">{t('tabSlash')}</option>
          <option value="self-media">{t('tabSelfMedia')}</option>
          <option value="extension">{t('tabExtension')}</option>
          <option value="mcp">MCP</option>
        </select>
        <select
          value={scenario}
          onChange={(e) => setScenario(e.target.value as ChatSkillScenario)}
          aria-label={t('scenario')}
          className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-label outline-none"
        >
          <option value="custom">{t('scenarioCustom')}</option>
          <option value="writing">{t('scenarioWriting')}</option>
          <option value="coding">{t('scenarioCoding')}</option>
          <option value="media">{t('scenarioMedia')}</option>
          <option value="tool">{t('scenarioTool')}</option>
        </select>
      </div>
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value.slice(0, 10000))}
        placeholder={t('promptPlaceholder')}
        aria-label={t('promptPlaceholder')}
        maxLength={10000}
        rows={4}
        className="thin-scroll w-full resize-none rounded-md border border-border bg-background px-2 py-1 text-label leading-snug outline-none focus:border-foreground/20"
      />
      <div className="flex items-center justify-end gap-1">
        <TapTarget
          type="button"
          onClick={onCancel}
          className="rounded-md px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {t('cancel')}
        </TapTarget>
        <Button
          type="button"
          onClick={handleSave}
          disabled={saving || !name.trim() || !prompt.trim()}
          className={cn(
            'rounded-md px-2 py-1 text-size-caption transition-colors',
            saving || !name.trim() || !prompt.trim()
              ? 'cursor-not-allowed bg-muted text-muted-foreground/50'
              : 'bg-cta text-cta-foreground hover:bg-cta/90',
          )}
        >
          {saving ? t('saving') : t('save')}
        </Button>
      </div>
    </div>
  )
}

// ===== 2026-07-23 新增:AI Skills TOP 19 个列表项 + 调用流程 =====

interface AiSkillItemProps {
  skill: AiSkillMeta
  onPick: () => void
}

function AiSkillItem({ skill, onPick }: AiSkillItemProps) {
  const t = useTranslations('chat.skillLibrary')
  const tp = useTranslations('aiSkillsPage')
  const categoryLabel =
    skill.category === 'ai-top'
      ? tp('categoryAiTop')
      : skill.category === 'code'
        ? tp('categoryCode')
        : tp('categoryMedia')
  return (
    <TapTarget
      type="button"
      onClick={onPick}
      className={cn(
        'flex w-full items-start gap-2 rounded-md px-2 py-2 text-left transition-colors',
        'hover:bg-accent hover:text-accent-foreground',
      )}
    >
      <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-cta/10 text-size-badge font-bold text-primary">
        AI
      </div>
      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span className="min-w-0 truncate text-label font-medium">{skill.name}</span>
          <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
            {categoryLabel}
          </span>
          <span
            className={cn(
              'rounded-md px-1 text-size-badge',
              skill.available
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {skill.available ? t('statusAvailable') : t('statusComingSoon')}
          </span>
        </div>
        <div className="line-clamp-2 text-size-caption text-muted-foreground">
          {skill.description}
        </div>
        {skill.tags.length > 0 && (
          <div className="line-clamp-1 text-size-badge text-muted-foreground/70">
            {skill.tags.slice(0, 3).join(' · ')}
          </div>
        )}
      </div>
    </TapTarget>
  )
}

interface AiSkillInvokeDialogProps {
  skill: AiSkillMeta
  error: string | null
  onCancel: () => void
  onSuccess: (result: AiSkillInvokeResponse) => void
  onError: (err: string) => void
}

/** AI Skill 输入参数对话框。
 *  - 真集成 skill: 根据 skill.promptTemplate 解析 {key} 变量,动态渲染对应输入框(支持全部 19 个 skill 的 15 个变量)
 *  - 占位 skill: 显示 skill 介绍 + GitHub 链接 + 关闭按钮
 */
export function AiSkillInvokeDialog({
  skill,
  error,
  onCancel,
  onSuccess,
  onError,
}: AiSkillInvokeDialogProps) {
  const t = useTranslations('chat.skillLibrary')
  const td = useTranslations('aiSkillDetail')
  const [running, setRunning] = React.useState(false)
  // 动态变量态(键为变量名,值为用户输入)
  const [variables, setVariables] = React.useState<Record<string, string>>({})
  // 字段级验证:记录缺失的字段名(2026-08-08 深化)
  const [missingFields, setMissingFields] = React.useState<Set<string>>(new Set())

  // 切换 skill 时重置变量态
  React.useEffect(() => {
    setVariables({})
    setMissingFields(new Set())
  }, [skill.id])

  // 占位 skill:显示引导 + GitHub 链接
  if (!skill.available) {
    return (
      <div className="space-y-2 rounded-xl border border-border bg-card p-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-size-caption font-medium text-foreground">{skill.name}</span>
            <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
              {t('statusComingSoon')}
            </span>
          </div>
          <CloseButton aria-label={t('invokeClose')} onClick={onCancel} />
        </div>
        <div className="text-size-caption text-muted-foreground">{skill.description}</div>
        <div className="rounded-md bg-muted/50 px-2 py-1.5 text-size-caption text-muted-foreground">
          {t('comingSoonHint')}
        </div>
        {skill.sourceUrl && (
          <a
            href={skill.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md bg-cta px-2 py-1 text-size-caption text-cta-foreground transition-colors hover:bg-cta/90"
          >
            <ExternalLink className="h-3 w-3" />
            {t('openGitHub')}
          </a>
        )}
      </div>
    )
  }

  // 解析 promptTemplate 得到需要渲染的变量列表
  const renderVars = parseVariables(skill.promptTemplate)
  const fallbackVars = renderVars.length > 0 ? renderVars : ['content']

  // 真集成 skill:动态渲染参数输入
  const handleSubmit = async () => {
    if (running) return
    // 字段级校验:标记所有缺失字段(2026-08-08 深化)
    const newMissing = new Set<string>()
    for (const k of fallbackVars) {
      if (!variables[k]?.trim()) {
        newMissing.add(k)
      }
    }
    if (newMissing.size > 0) {
      setMissingFields(newMissing)
      onError(t('invokeMissingVariable'))
      return
    }
    setMissingFields(new Set())
    setRunning(true)
    try {
      const res = await invokeAiSkill(skill.id, { variables })
      if (res.success && res.data) {
        if (res.data.ok) {
          onSuccess(res.data)
        } else {
          onError(res.data.error || res.data.guidance || t('invokeError'))
        }
      } else {
        onError(t('invokeError'))
      }
    } catch {
      onError(t('invokeError'))
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-size-caption font-medium text-foreground">{skill.name}</span>
          <span className="rounded-md bg-emerald-500/10 px-1 text-size-badge text-emerald-600 dark:text-emerald-400">
            {t('statusAvailable')}
          </span>
        </div>
        <CloseButton aria-label={t('invokeClose')} onClick={onCancel} />
      </div>
      <div className="text-size-caption text-muted-foreground">{skill.description}</div>
      {/* 动态渲染变量输入字段(基于 promptTemplate 解析的 {key}) */}
      {fallbackVars.map((key) => {
        const long = isLongText(key)
        const maxLen = getMaxLen(key)
        const labelKey = getLabelKey(key) as 'inputContent'
        const placeholderKey = getPlaceholderKey(key) as 'placeholderContent'
        const isMissing = missingFields.has(key)
        const val = variables[key] ?? ''
        return (
          <div key={key} className="space-y-1">
            <label
              htmlFor={`inv-var-${key}`}
              className={cn(
                'text-size-badge font-medium',
                isMissing ? 'text-destructive' : 'text-foreground',
              )}
            >
              {td(labelKey)}
              {isMissing && (
                <span className="ml-1 text-size-badge text-destructive">
                  *{t('invokeRequired')}
                </span>
              )}
            </label>
            {long ? (
              <textarea
                id={`inv-var-${key}`}
                value={val}
                onChange={(e) => {
                  setVariables((prev) => ({
                    ...prev,
                    [key]: e.target.value.slice(0, maxLen),
                  }))
                  if (isMissing && e.target.value.trim()) {
                    setMissingFields((prev) => {
                      const next = new Set(prev)
                      next.delete(key)
                      return next
                    })
                  }
                }}
                placeholder={td(placeholderKey)}
                aria-label={td(labelKey)}
                maxLength={maxLen}
                rows={key === 'content' || key === 'text' ? 3 : 2}
                className={cn(
                  'thin-scroll w-full resize-none rounded-md border bg-background px-2 py-1 text-label leading-snug outline-none placeholder:text-muted-foreground/60 focus:border-foreground/20',
                  isMissing ? 'border-destructive/60' : 'border-border',
                )}
              />
            ) : (
              <input
                id={`inv-var-${key}`}
                type="text"
                value={val}
                onChange={(e) => {
                  setVariables((prev) => ({
                    ...prev,
                    [key]: e.target.value,
                  }))
                  if (isMissing && e.target.value.trim()) {
                    setMissingFields((prev) => {
                      const next = new Set(prev)
                      next.delete(key)
                      return next
                    })
                  }
                }}
                placeholder={td(placeholderKey)}
                aria-label={td(labelKey)}
                className={cn(
                  'w-full rounded-md border bg-background px-2 py-1 text-label outline-none placeholder:text-muted-foreground/60 focus:border-foreground/20',
                  isMissing ? 'border-destructive/60' : 'border-border',
                )}
              />
            )}
          </div>
        )
      })}
      {error && (
        <div className="rounded-md bg-destructive/10 px-2 py-1 text-size-caption text-destructive">
          {error}
        </div>
      )}
      <div className="flex items-center justify-end gap-1">
        <TapTarget
          type="button"
          onClick={onCancel}
          className="rounded-md px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {t('invokeBackToList')}
        </TapTarget>
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={running}
          className={cn(
            'rounded-md px-2 py-1 text-size-caption transition-colors',
            running
              ? 'cursor-not-allowed bg-muted text-muted-foreground/50'
              : 'bg-cta text-cta-foreground hover:bg-cta/90',
          )}
        >
          {running ? t('invokeRunning') : t('invokeButton')}
        </Button>
      </div>
    </div>
  )
}

interface AiSkillResultDialogProps {
  result: AiSkillInvokeResponse
  onClose: () => void
  onFillInput: (text: string) => void
  onSendToChat?: (content: string) => void
}

/** AI Skill 调用结果展示(支持 text/html/json 三种 contentType) */
export function AiSkillResultDialog({
  result,
  onClose,
  onFillInput,
  onSendToChat,
}: AiSkillResultDialogProps) {
  const t = useTranslations('chat.skillLibrary')
  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-size-caption font-medium text-foreground">
            {t('invokeResult')} · {result.skillId}
          </span>
          {result.model && (
            <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
              {result.model}
            </span>
          )}
          <span className="rounded-md bg-muted px-1 text-size-badge text-muted-foreground">
            {result.duration_ms}ms
          </span>
        </div>
        <CloseButton aria-label={t('invokeClose')} onClick={onClose} />
      </div>
      {result.contentType === 'html' ? (
        <iframe
          srcDoc={result.content}
          title={result.skillId}
          sandbox=""
          className="thin-scroll h-[180px] w-full rounded-md border border-border bg-background"
        />
      ) : result.contentType === 'json' ? (
        <pre className="thin-scroll max-h-[180px] overflow-auto rounded-md bg-muted/50 p-2 text-size-badge leading-snug">
          {(() => {
            try {
              return JSON.stringify(JSON.parse(result.content), null, 2)
            } catch {
              return result.content
            }
          })()}
        </pre>
      ) : (
        <div className="thin-scroll max-h-[180px] overflow-auto whitespace-pre-wrap rounded-md bg-muted/50 p-2 text-size-caption leading-snug">
          {result.content}
        </div>
      )}
      <div className="flex items-center justify-end gap-1">
        <TapTarget
          type="button"
          onClick={onClose}
          className="rounded-md px-2 py-1 text-size-caption text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {t('invokeBackToList')}
        </TapTarget>
        {result.ok && onSendToChat && (
          <Button
            type="button"
            onClick={() => {
              onSendToChat(result.content)
              onClose()
            }}
            className="rounded-md bg-cta px-2 py-1 text-size-caption text-cta-foreground transition-colors hover:bg-cta/90"
          >
            {t('invokeSendToChat')}
          </Button>
        )}
        <Button
          type="button"
          onClick={() => onFillInput(result.content)}
          className="rounded-md bg-cta px-2 py-1 text-size-caption text-cta-foreground transition-colors hover:bg-cta/90"
        >
          {t('invokeFillInput')}
        </Button>
      </div>
    </div>
  )
}

export default SkillLibrary
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
