// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 「我的智能体」的取数层：状态、加载、新建与轮询；动作层只拿它返回的对象干活。 */
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { masterAgentSlug } from './master-utils'
import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import {} from '@/hooks/use-master-pending-count'
import type { AgentChatTarget } from './MasterAgentChatDrawer'
import type { AgentCreateDraft } from './MasterAgentCreateForm'
import type { UnifiedAgentItem, UnifiedAgentPayload } from './master-types'
import type { AgentDefinitionView } from './created-agents-card-meta'
import { useAgentCatalog } from './created-agents-catalog'
import { useSmartPoll } from './master-poll'

export interface BulkActionReceiptItem {
  id: string
  name: string
  ok: boolean
  reason?: string
}

/** 批量启停/恢复的逐项回执：哪只成了、哪只没成、为什么，全部点名，不再只报总数。 */
export interface BulkActionReceipt {
  /** 稳定动作码；界面按它取词条，不把中文当逻辑键。 */
  action: 'disable' | 'enable' | 'restore'
  total: number
  succeeded: number
  failed: number
  items: BulkActionReceiptItem[]
  /** 整批成功且由直接批量动作产生时，可一键撤回；撤回本身产生的新回执不再提供撤回。 */
  undoable?: boolean
}

export function useCreatedAgentsSource() {
  const t = useTranslations('createdAgentsSource')
  // 稳定文案依赖：避免翻译函数换新导致轮询回调/事件监听反复重挂与重复请求。
  const loadFailedText = t('loadFailed')
  const loadUnifiedFailedText = t('loadUnifiedFailed')
  const createFailedText = t('createFailed')
  const [definitions, setDefinitions] = useState<AgentDefinitionView[]>([])
  /** 上一次写入状态的定义清单（2026-12-23 性能）：5 秒轮询多数拍内容一字未变，
   *  用它做同比，内容不变就不 setDefinitions，避免每 5 秒把整块面板重渲染一遍。 */
  const definitionsRef = useRef<AgentDefinitionView[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [bulkReceipt, setBulkReceipt] = useState<BulkActionReceipt | null>(null)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [busyId, setBusyId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AgentDefinitionView | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  /** 视图：日常列表 / 30 天回收站。删除是软删，恢复不该只在接口里存在。 */
  const [view, setView] = useState<'active' | 'deleted' | 'all'>('active')
  /** 批量只做停用/恢复；删除永远逐个走审批，不开放批量。 */
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkDone, setBulkDone] = useState(0)
  const [editingId, setEditingId] = useState('')
  /** 系统内置定义只读查看：与编辑共用同一抽屉，但字段全部禁用、无保存。 */
  const [viewingId, setViewingId] = useState('')
  const [copyingId, setCopyingId] = useState('')
  const [chatTarget, setChatTarget] = useState<AgentChatTarget | null>(null)
  /** O71 建完即派活：刚建好的智能体单独记一份，成功条上给「立即派活」直达按钮，
   *  不让人建完再去列表里找它点对话。点开派活或关闭成功条即清掉。 */
  const [justCreated, setJustCreated] = useState<AgentChatTarget | null>(null)
  const [unified, setUnified] = useState<UnifiedAgentPayload | null>(null)
  const [unifiedLoading, setUnifiedLoading] = useState(false)
  const [unifiedError, setUnifiedError] = useState('')
  /**
   * 统一清单刷新失败但手上还有上一份可读数据（2026-12-12）：
   * 轮询每 15 秒一次，一次网络抖动不该把整页清单换成错误页。
   * 保留旧数据 + 明说“这是上次的”，用户仍能操作，也知道不是最新。
   */
  const [unifiedStale, setUnifiedStale] = useState(false)
  const unifiedRef = useRef<UnifiedAgentPayload | null>(null)
  /** 上一次拉 /unified 的时刻：非「全部」视图也要给头部总账一份读数，15 秒内不重复打。 */
  const unifiedAtRef = useRef(0)
  /**
   * 「全部（三套）」里注册表条目的完整定义（2026-12-12）：
   * /unified 只给摘要，卡片要的 version/isBuiltin/systemPrompt 缺一不可。
   * 不把别人的定义塞进 definitions —— 那会污染「在用的」清单和批量选择；
   * 单独缓一份，按 updatedAt 判断新鲜度，只补缺失或变过的。
   */
  const [unifiedDetails, setUnifiedDetails] = useState<Record<string, AgentDefinitionView>>({})
  const unifiedDetailsRef = useRef<Record<string, AgentDefinitionView>>({})
  const unifiedDetailTriedAt = useRef<Record<string, number>>({})
  /** 子智能体角色删除：没有回收站，删掉不能恢复；确认弹层要把这句话写在明面上。 */
  const [roleDeleteTarget, setRoleDeleteTarget] = useState<UnifiedAgentItem | null>(null)
  const [roleDeleteBusy, setRoleDeleteBusy] = useState(false)
  const [roleDeleteError, setRoleDeleteError] = useState('')
  /** 子智能体角色就地编辑：点「编辑角色」弹表单，改完 PUT 回 /api/subagents/roles/custom/{id}。 */
  const [roleEditTarget, setRoleEditTarget] = useState<UnifiedAgentItem | null>(null)
  /** 工作台智能体删除：物理删 agents 行，走一次自有确认弹层（禁原生 confirm）。 */
  const [workspaceDeleteTarget, setWorkspaceDeleteTarget] = useState<UnifiedAgentItem | null>(null)
  const [workspaceDeleteBusy, setWorkspaceDeleteBusy] = useState(false)
  const [workspaceDeleteError, setWorkspaceDeleteError] = useState('')
  /** 工作台条目「编辑提示词与模型」打开的正是定义编辑器（此前误跳市场资料页）。 */
  const [workspaceEditingId, setWorkspaceEditingId] = useState('')
  /**
   * 新建入口直接长在这一页（总管主路径），不再只藏在不 embedded 的旧控制台里。
   * 2026-12-06：/master 渲染的是本面板，旧控制台的新建表单这一页根本看不到。
   */
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  /** 两种看法：清单用来操作，组织用来看编制（2026-12-06）。 */
  const [layout, setLayout] = useState<'list' | 'org'>('list')
  /**
   * 智能体库关键词（2026-12-11）：只在「在用的 / 回收站」两档生效。
   * 纯本地过滤、不打接口——列表本来就整份在手，边打边过滤比远程搜索快。
   */
  const [keyword, setKeyword] = useState('')

  const { knownTools, knownSkills } = useAgentCatalog(definitions)

  /**
   * 2026-12-12：对话里的「打开完整配置」不换页，直接把本面板的只读抽屉叫起来。
   * 事件只带定义 id，面板自己按 id 取详情；对话与智能体库因此不需要互相 import。
   */
  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail
      const id = detail?.id?.trim()
      if (id) setViewingId(id)
    }
    window.addEventListener('master:open-definition', onOpen)
    return () => window.removeEventListener('master:open-definition', onOpen)
  }, [])

  // 直达链接：/master?edit=<定义 id> 进页就打开只读配置抽屉。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const id = new URLSearchParams(window.location.search).get('edit')?.trim()
    if (id) setViewingId(id)
  }, [])

  // 直达单聊（2026-12-17）：命令面板 Ctrl+K 搜到某只智能体后落 /master?talk=<定义 id>，
  // 进页把这只智能体的单聊抽屉直接叫起来（与列表里点「对话」同一个 chatTarget）。
  // 只认 /definitions/:id，不依赖列表是否已加载；地址上的 talk 用完即摘，
  // 刷新/关掉抽屉之后不会又弹回来。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const id = url.searchParams.get('talk')?.trim()
    if (!id) return
    url.searchParams.delete('talk')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    let alive = true
    void api<AgentDefinitionView>(`/api/agent-registry/definitions/${encodeURIComponent(id)}`)
      .then((detail) => {
        if (!alive || !detail?.id) return
        setChatTarget({
          id: detail.id,
          name: detail.name,
          displayName: detail.displayName,
          description: detail.description,
          role: detail.role,
        })
      })
      .catch(() => {
        // 读不到这只的详情就不硬开空抽屉；用户仍可在智能体库里找到它。
      })
    return () => {
      alive = false
    }
  }, [])

  // 2026-12-18：对话流里的智能体名（「相关智能体」名字按钮）就地叫起单聊抽屉，
  // 与 `?talk=` 走同一个详情接口与同一个 chatTarget；不刷新整页。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onTalk = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id?.trim()
      if (!id) return
      void api<AgentDefinitionView>(`/api/agent-registry/definitions/${encodeURIComponent(id)}`)
        .then((detail) => {
          if (!detail?.id) return
          setChatTarget({
            id: detail.id,
            name: detail.name,
            displayName: detail.displayName,
            description: detail.description,
            role: detail.role,
          })
        })
        .catch(() => {
          // 读不到详情时保持原状，不弹空抽屉。
        })
    }
    window.addEventListener('master:talk-definition', onTalk)
    return () => window.removeEventListener('master:talk-definition', onTalk)
  }, [])

  const load = useCallback(
    async (silent = false) => {
      // all 视图也要一份注册表明细：卡片上的对话/编辑/停用/删除要靠它带 version 与 isBuiltin。
      if (!silent) setLoading(true)
      try {
        const suffix = view === 'deleted' ? '&status=deleted' : ''
        // 接口契约上限就是 100（zod max(100)），传 200 会整条 400：
        // 「全部（三套）」的跨体系清单来自 /unified，这里只要动作要用的明细。
        const limit = 100
        // `defs` 可能整份是 null（接口这次只回了空壳）：`defs.items` 会抛
        // 「Cannot read properties of null (reading 'items')」，那句英文会原样上屏。
        const defs = await api<{ items?: AgentDefinitionView[] } | null>(
          `/api/agent-registry/definitions?mine=1&limit=${limit}${suffix}`,
        )
        const nextItems = defs?.items ?? []
        // 2026-12-23 性能：5 秒轮询回来的绝大多数拍内容一字未变。旧写法每拍都
        // setDefinitions(新数组) + setUpdatedAt(new Date())，整块面板连同卡片重渲染
        // （实测稳定态每 5 秒一次 138ms 长任务）。现在内容不变不换引用；
        // 「最近」时间只在数据变化或跨分钟时更新，空转重渲染压到每分钟最多一次。
        const same =
          definitionsRef.current.length === nextItems.length &&
          JSON.stringify(definitionsRef.current) === JSON.stringify(nextItems)
        if (!same) {
          definitionsRef.current = nextItems
          setDefinitions(nextItems)
        }
        setError('')
        const now = new Date()
        setUpdatedAt((prev) => {
          if (!prev || !same) return now
          return Math.floor(prev.getTime() / 60_000) === Math.floor(now.getTime() / 60_000)
            ? prev
            : now
        })
      } catch (err) {
        setError(describeMasterError(err, loadFailedText))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [loadFailedText, view],
  )

  /**
   * 补齐「全部（三套）」里注册表条目的明细：一次最多并发 6 个，按 updatedAt 只补变过的；
   * 失败不抛给页面（摘要仍可读），60 秒内不重复打同一个失败项。
   */
  const hydrateUnifiedDetails = useCallback(async (items: UnifiedAgentItem[]) => {
    const now = Date.now()
    // 注册表条目按自身 id 补；工作台条目按它指向的 definitionId 补。
    // 后者保证注册表那一腿降级或分页没带上时，已接调度的工作台行仍能直接开对话。
    const targets = new Map<string, string | null>()
    for (const item of items) {
      if (item.source === 'registry') targets.set(item.id, item.updatedAt)
      else if (item.source === 'workspace' && item.definitionId) {
        // 注册表那一条若也在清单里，保留它的 updatedAt 以便定义变更后刷新；
        // 只有清单缺这一条时才用 null 兜底补详情。
        if (!targets.has(item.definitionId)) targets.set(item.definitionId, null)
      }
    }
    const stale = [...targets.entries()].filter(([id, updatedAt]) => {
      const cached = unifiedDetailsRef.current[id]
      if (cached && (updatedAt === null || cached.updatedAt === updatedAt)) return false
      return now - (unifiedDetailTriedAt.current[id] ?? 0) >= 60_000
    })
    if (stale.length === 0) return
    const next = { ...unifiedDetailsRef.current }
    let changed = false
    for (let start = 0; start < stale.length; start += 6) {
      await Promise.allSettled(
        stale.slice(start, start + 6).map(async ([id]) => {
          unifiedDetailTriedAt.current[id] = Date.now()
          try {
            const detail = await api<AgentDefinitionView>(`/api/agent-registry/definitions/${id}`)
            next[detail.id] = detail
            changed = true
          } catch {
            // 读不到就保留原缓存；行内给重试入口，下个轮询再补。
          }
        }),
      )
    }
    if (changed) {
      unifiedDetailsRef.current = next
      setUnifiedDetails(next)
    }
  }, [])

  const loadUnified = useCallback(
    async (silent = false) => {
      if (!silent) setUnifiedLoading(true)
      try {
        const payload = await api<UnifiedAgentPayload>('/api/agent-registry/unified')
        const prev = unifiedRef.current
        // 2026-12-23 性能：15 秒轮询内容没变就不 setUnified（新对象会让整块面板白重渲染）。
        const same = prev !== null && JSON.stringify(prev) === JSON.stringify(payload)
        unifiedRef.current = payload
        if (!same) setUnified(payload)
        setUnifiedError('')
        setUnifiedStale(false)
        void hydrateUnifiedDetails(payload.items)
      } catch (err) {
        // 有旧数据就留着并标明未刷新；只有第一次就没读到时才整页报错。
        if (unifiedRef.current) {
          setUnifiedError('')
          setUnifiedStale(true)
        } else {
          setUnifiedError(describeMasterError(err, loadUnifiedFailedText))
        }
      } finally {
        unifiedAtRef.current = Date.now()
        if (!silent) setUnifiedLoading(false)
      }
    },
    [hydrateUnifiedDetails, loadUnifiedFailedText],
  )

  /**
   * 新建提交（2026-12-06）：字段与编辑抽屉同一套，机器名由 masterAgentSlug 统一生成。
   * 建完立刻刷新列表与统一视图 —— 用户要的是「建完马上能被总管派活」，不是等他手动刷新。
   */
  const createAgent = useCallback(
    async (draft: AgentCreateDraft) => {
      if (creating) return
      setCreating(true)
      setCreateError('')
      setNotice('')
      try {
        const displayName = draft.displayName.trim()
        const slug = masterAgentSlug(displayName)
        const created = await api<AgentChatTarget>('/api/agent-registry/definitions', {
          method: 'POST',
          body: JSON.stringify({
            scope: draft.scope,
            name: slug,
            displayName,
            description: draft.description.trim() || undefined,
            role: draft.role || 'custom',
            model: draft.model.trim() || null,
            tools: draft.tools,
            skills: draft.skills,
            systemPrompt: draft.systemPrompt.trim() || undefined,
            teamId: draft.scope === 'team' && draft.teamId ? draft.teamId : null,
          }),
        })
        // O71 建完即派活：接口回的就是新定义，记下它给成功条直达派活用；
        // 个别字段缺省就回落草稿值，保证抽屉拿得到 id 与名字。
        setJustCreated({
          id: created.id,
          name: created.name?.trim() || slug,
          displayName: created.displayName?.trim() || displayName,
          description: created.description ?? (draft.description.trim() || undefined),
          role: created.role ?? (draft.role || 'custom'),
        })
        setCreateOpen(false)
        await load(true)
        await loadUnified(true)
      } catch (err) {
        setCreateError(describeMasterError(err, createFailedText))
      } finally {
        setCreating(false)
      }
    },
    [createFailedText, creating, load, loadUnified],
  )

  // 对话里刚把某个智能体停用/启用/删除/改完，列表要当场跟着变；
  // 不能等下一拍轮询——用户会以为操作没生效，又去点一次按钮。
  useEffect(() => {
    const onRegistryChanged = () => {
      void load(true)
      void loadUnified(true)
    }
    window.addEventListener('master:registry-changed', onRegistryChanged)
    return () => window.removeEventListener('master:registry-changed', onRegistryChanged)
  }, [load, loadUnified])

  /**
   * 自动刷新（2026-12-13 收口）：原来用 setInterval + visibility 判断，
   * 真实页面出现过「停用/启用成功了，左侧卡片仍停在旧状态」——定时器一旦
   * 被后台节流或 effect 重挂就再也不补拍。改用全站同一个 useSmartPoll：
   * 用 setTimeout 链、页面切回前台立刻补一拍，慢请求也不会叠。
   */
  const firstPollRef = useRef(true)
  const lastPollViewRef = useRef(view)
  useSmartPoll(
    async () => {
      const viewChanged = lastPollViewRef.current !== view
      lastPollViewRef.current = view
      const silent = !firstPollRef.current && !viewChanged
      firstPollRef.current = false
      if (view === 'all') {
        await Promise.all([loadUnified(silent), load(silent)])
      } else {
        // 头部总账读数（共 N 个 · 三套各多少）常驻后，非「全部」视图也要有一份 /unified：
        // 挂载首拍拉一次，之后最多每 15 秒静默补一拍，不和 5 秒的定义轮询同频。
        const stale = Date.now() - unifiedAtRef.current >= 15_000
        await Promise.all([stale ? loadUnified(true) : Promise.resolve(), load(silent)])
      }
    },
    { active: false, idleMs: view === 'all' ? 15_000 : 5_000, resetKey: view },
  )

  return {
    bulkBusy,
    bulkDone,
    bulkReceipt,
    busyId,
    chatTarget,
    copyingId,
    createAgent,
    createError,
    createOpen,
    creating,
    definitions,
    deleteBusy,
    deleteError,
    deleteTarget,
    editingId,
    error,
    justCreated,
    keyword,
    knownSkills,
    knownTools,
    layout,
    load,
    loadUnified,
    loading,
    notice,
    roleDeleteBusy,
    roleDeleteError,
    roleDeleteTarget,
    roleEditTarget,
    selected,
    setBulkBusy,
    setBulkDone,
    setBulkReceipt,
    setBusyId,
    setChatTarget,
    setCopyingId,
    setCreateError,
    setCreateOpen,
    setCreating,
    setDefinitions,
    setDeleteBusy,
    setDeleteError,
    setDeleteTarget,
    setEditingId,
    setError,
    setJustCreated,
    setKeyword,
    setLayout,
    setLoading,
    setNotice,
    setRoleDeleteBusy,
    setRoleDeleteError,
    setRoleDeleteTarget,
    setRoleEditTarget,
    setSelected,
    setUnified,
    setUnifiedError,
    setUnifiedLoading,
    setUpdatedAt,
    setView,
    setViewingId,
    setWorkspaceDeleteBusy,
    setWorkspaceDeleteError,
    setWorkspaceDeleteTarget,
    setWorkspaceEditingId,
    unified,
    unifiedDetails,
    unifiedError,
    unifiedLoading,
    unifiedStale,
    updatedAt,
    view,
    viewingId,
    workspaceDeleteBusy,
    workspaceDeleteError,
    workspaceDeleteTarget,
    workspaceEditingId,
  }
}

export type CreatedAgentsSource = ReturnType<typeof useCreatedAgentsSource>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
