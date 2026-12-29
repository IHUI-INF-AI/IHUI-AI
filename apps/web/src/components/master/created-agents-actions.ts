// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/** 「我的智能体」的启停/复制/批量动作：只依赖取数层 ctx，不自己持有状态。 */
'use client'

import { toggleSetValue } from '@ihui/shared/utils/toggle-set'
import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import { logMasterOperation } from './master-audit-log'
import type { AgentChatTarget } from './MasterAgentChatDrawer'
import type { AgentDefinitionView } from './created-agents-card'
import type {
  BulkActionReceipt,
  BulkActionReceiptItem,
  CreatedAgentsSource,
} from './created-agents-source'
import type { UnifiedAgentItem } from './master-types'

type ActionsT = (key: string, values?: Record<string, string | number>) => string

export function createLifecycleActions(
  src: CreatedAgentsSource,
  selectableDefinitions: AgentDefinitionView[],
  /**
   * 「全部（三套）」视图里的批量操作用它把 id 还原成定义（2026-12-14）：
   * 那份清单里混着系统/团队定义，不属于 selectableDefinitions，只认 id。
   */
  defById: Map<string, AgentDefinitionView> | undefined,
  /** 词条取值：来源是 'createdAgentsActions' 命名空间（由调用方 hook 传入）。 */
  t: ActionsT,
) {
  const {
    busyId,
    setBusyId,
    setError,
    setNotice,
    load,
    loadUnified,
    copyingId,
    setCopyingId,
    view,
    setJustCreated,
    setSelected,
    bulkBusy,
    setBulkBusy,
    setBulkDone,
    bulkReceipt,
    setBulkReceipt,
    selected,
  } = src

  const labelOf = (item: AgentDefinitionView) =>
    item.displayName?.trim() || item.name?.trim() || t('untitled')
  const receiptOf = (
    action: BulkActionReceipt['action'],
    items: BulkActionReceiptItem[],
  ): BulkActionReceipt => ({
    action,
    total: items.length,
    succeeded: items.filter((item) => item.ok).length,
    failed: items.filter((item) => !item.ok).length,
    items,
  })

  async function toggleDefinition(
    item: AgentDefinitionView,
  ): Promise<{ ok: boolean; message: string }> {
    if (busyId) return { ok: false, message: t('busyPrevious') }
    setBusyId(item.id)
    setError('')
    setNotice('')
    try {
      const action = item.status === 'active' ? 'disable' : 'enable'
      await api(`/api/agent-registry/definitions/${item.id}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ ifVersion: item.version }),
      })
      const message = t(action === 'disable' ? 'disabledNotice' : 'enabledNotice', {
        name: labelOf(item),
      })
      setNotice(message)
      logMasterOperation({
        action: t(action === 'disable' ? 'auditDisable' : 'auditEnable'),
        detail: labelOf(item),
      })
      await load(true)
      // 「全部（三套）」里的系统/团队定义不在自己的清单里，统一视图要单独刷新一次，
      // 否则按钮文字和状态角标要等 15 秒轮询才变。
      await loadUnified(true)
      return { ok: true, message }
    } catch (err) {
      const message = describeMasterError(err, t('actionFailed'))
      setError(message)
      return { ok: false, message }
    } finally {
      setBusyId('')
    }
  }

  function toggleSelect(id: string) {
    setSelected((prev) => toggleSetValue(prev, id))
  }

  /** 一次勾选或取消当前清单里的多只（页头「全选当前」用；只动传入的 id，不误伤已选的其他项）。 */
  function selectMany(ids: string[], checked: boolean) {
    if (ids.length === 0) return
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  /**
   * 批量动作的唯一执行体（2026-12-18）：逐条调端点、逐条收集结果，任何一条失败都不中断整批。
   * 半路停下会让用户不知道哪些成了，所以整批跑完再一次性落回执。
   */
  async function runBulkItems(
    action: 'disable' | 'enable' | 'restore',
    targets: AgentDefinitionView[],
    options: { undoable?: boolean } = {},
  ): Promise<BulkActionReceipt | null> {
    if (bulkBusy || targets.length === 0) return null
    setBulkBusy(true)
    setBulkDone(0)
    setBulkReceipt(null)
    setError('')
    setNotice('')
    const label =
      action === 'disable'
        ? t('actionDisable')
        : action === 'enable'
          ? t('actionEnable')
          : t('actionRestore')
    const records: BulkActionReceiptItem[] = []
    for (const item of targets) {
      try {
        if (action === 'restore') {
          await api(`/api/agent-registry/definitions/${item.id}/restore`, {
            method: 'POST',
            body: JSON.stringify({}),
          })
        } else {
          await api(`/api/agent-registry/definitions/${item.id}/${action}`, {
            method: 'POST',
            body: JSON.stringify({ ifVersion: item.version }),
          })
        }
        records.push({ id: item.id, name: labelOf(item), ok: true })
      } catch (err) {
        records.push({
          id: item.id,
          name: labelOf(item),
          ok: false,
          reason: describeMasterError(err, t('failAction', { action: label })),
        })
      }
      setBulkDone(records.length)
    }
    const receipt: BulkActionReceipt = {
      ...receiptOf(action, records),
      undoable: action !== 'restore' && options.undoable !== false,
    }
    setBulkBusy(false)
    setBulkReceipt(receipt)
    if (receipt.succeeded > 0) {
      const auditBulkKey =
        action === 'disable'
          ? 'auditBulkDisable'
          : action === 'enable'
            ? 'auditBulkEnable'
            : 'auditBulkRestore'
      logMasterOperation({
        action: t(auditBulkKey),
        detail: t(receipt.failed > 0 ? 'auditBulkDetailFail' : 'auditBulkDetail', {
          ok: receipt.succeeded,
          total: receipt.total,
          failed: receipt.failed,
        }),
      })
    }
    setNotice(
      receipt.failed
        ? t('bulkNoticePartial', {
            action: label,
            count: receipt.succeeded,
            failed: receipt.failed,
          })
        : t('bulkNoticeOk', { action: label, count: receipt.succeeded }),
    )
    await load(true)
    if (action !== 'restore') await loadUnified(true)
    return receipt
  }

  async function bulkAction(action: 'disable' | 'enable' | 'restore') {
    // 按动作挑出真正要改的条目（2026-12-18）：在用的页签混着已停用与可用的智能体，
    // 过去批量条只有「停用所选」，把已停用的一起送上去只会白跑一趟再报版本冲突；
    // 启停各自只认需要改状态的那一拨，混合勾选时两组按钮可以各管各的。
    const targets = selectableDefinitions.filter((item) => {
      if (!selected.has(item.id)) return false
      if (action === 'disable') return item.status === 'active'
      if (action === 'enable') return item.status !== 'active'
      return true
    })
    if (targets.length === 0) return
    const receipt = await runBulkItems(action, targets)
    // 失败项继续保持勾选，方便用户直接重试；成功的清掉。
    if (receipt)
      setSelected(new Set(receipt.items.filter((item) => !item.ok).map((item) => item.id)))
  }

  /**
   * 按 id 批量启停（2026-12-14）：「全部（三套）」视图里选中的可能不是自己的定义，
   * 所以目标从 defById 还原，而不是只看 selectableDefinitions。
   */
  async function bulkApplyByIds(ids: string[], action: 'disable' | 'enable') {
    const resolved = ids
      .map((id) => defById?.get(id))
      .filter((item): item is AgentDefinitionView => Boolean(item))
    if (resolved.length === 0) {
      setError(t('unresolvedInline'))
      return
    }
    // 与「在用的」页签同一口径（2026-12-18）：批量启停只改需要改状态的那一拨，
    // 已停用的不再送去停用、已启用的不再送去启用，免得白跑一趟再报冲突。
    const targets = resolved.filter((item) =>
      action === 'disable' ? item.status === 'active' : item.status !== 'active',
    )
    if (targets.length === 0) {
      setError(action === 'disable' ? t('allAlreadyDisabled') : t('allAlreadyEnabled'))
      return
    }
    await runBulkItems(action, targets)
  }

  /**
   * 只重试回执里的失败项（2026-12-18）：按 id 精确恢复目标，不再依赖当前勾选，
   * 用户中途改了勾选也不会把别的智能体带进来；新回执会顶掉旧回执。
   */
  async function retryFailedBulk() {
    if (bulkBusy || !bulkReceipt) return
    const failedIds = new Set(bulkReceipt.items.filter((item) => !item.ok).map((item) => item.id))
    if (failedIds.size === 0) return
    const action: 'disable' | 'enable' | 'restore' = bulkReceipt.action
    const pool =
      action === 'restore'
        ? selectableDefinitions
        : defById
          ? [...defById.values()]
          : selectableDefinitions
    const targets = pool.filter((item) => failedIds.has(item.id))
    if (targets.length === 0) {
      setError(t('failedMissing'))
      return
    }
    const missing = failedIds.size - targets.length
    const receipt = await runBulkItems(action, targets)
    if (!receipt) return
    if (missing > 0) {
      setError(t('skippedFailed', { count: missing }))
    }
    if (action === 'restore' || view !== 'all') {
      setSelected(new Set(receipt.items.filter((item) => !item.ok).map((item) => item.id)))
    }
  }

  /**
   * 整批停用/启用全部完成后的一键撤回（2026-12-18）：按刚才成功的 id 取最新定义，
   * 反向调用一次启停接口；撤回产生的新回执标 undoable:false，避免来回反复撤回。
   */
  async function undoLastBulk() {
    if (bulkBusy || !bulkReceipt) return
    if (bulkReceipt.action === 'restore' || bulkReceipt.undoable === false) return
    if (bulkReceipt.failed > 0) return
    const succeededIds = new Set(bulkReceipt.items.filter((item) => item.ok).map((item) => item.id))
    if (succeededIds.size === 0) return
    const undoAction: 'disable' | 'enable' = bulkReceipt.action === 'disable' ? 'enable' : 'disable'
    const pool = defById ? [...defById.values()] : selectableDefinitions
    const targets = pool.filter((item) => succeededIds.has(item.id))
    if (targets.length === 0) {
      setError(t('undoMissing'))
      return
    }
    const missing = succeededIds.size - targets.length
    const previousAction = bulkReceipt.action
    const receipt = await runBulkItems(undoAction, targets, { undoable: false })
    if (!receipt) return
    setNotice(
      receipt.failed === 0
        ? t('undoDone', {
            prev: previousAction === 'disable' ? t('actionDisable') : t('actionEnable'),
            next: undoAction === 'enable' ? t('redoEnable') : t('redoDisable'),
            count: receipt.succeeded,
          })
        : t('undoPartial', { count: receipt.succeeded, failed: receipt.failed }),
    )
    if (missing > 0) {
      setError(t('skippedTargets', { count: missing }))
    }
    if (receipt.failed > 0 && view !== 'all') {
      setSelected(new Set(receipt.items.filter((item) => !item.ok).map((item) => item.id)))
    }
  }

  async function restoreDefinition(item: AgentDefinitionView) {
    if (busyId) return
    setBusyId(item.id)
    setError('')
    setNotice('')
    try {
      await api(`/api/agent-registry/definitions/${item.id}/restore`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
      setNotice(t('restored', { name: item.displayName?.trim() || t('untitled') }))
      logMasterOperation({
        action: t('auditRestore'),
        detail: labelOf(item),
        tone: 'success',
      })
      await load(true)
    } catch (err) {
      setError(describeMasterError(err, t('restoreFailed')))
    } finally {
      setBusyId('')
    }
  }

  /**
   * 工作台智能体 → 总管派单面（2026-12-12）。
   *
   * 以前只能靠对话让总管代劳，网页上没有按钮；服务端早已有幂等 link（同一智能体
   * 只建一条 personal 定义），这里只负责给一次明确结果：新接上 / 早就接上了。
   */
  async function linkWorkspace(item: UnifiedAgentItem) {
    if (busyId) return
    setBusyId(item.id)
    setError('')
    setNotice('')
    try {
      const linked = await api<{
        created: boolean
        reactivated?: boolean
        definitionId: string
        definitionName: string
      }>(`/api/agent-registry/workspace-agents/${item.id}/link`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
      const name = item.displayName?.trim() || item.name
      setNotice(
        linked.created
          ? t('linkedCreated', { name })
          : linked.reactivated
            ? t('linkedReactivated', { name })
            : t('linkedAlready', { name }),
      )
      await loadUnified(true)
    } catch (err) {
      setError(describeMasterError(err, t('linkFailed')))
    } finally {
      setBusyId('')
    }
  }

  async function copyDefinition(
    item: AgentDefinitionView,
  ): Promise<{ ok: boolean; message: string }> {
    if (copyingId) return { ok: false, message: t('copyBusy') }
    setCopyingId(item.id)
    setError('')
    setNotice('')
    try {
      const source = (item.displayName?.trim() || item.name).slice(0, 56)
      // 不自己拼死展示名：交给后端按归属生成并自动去重（「X 副本」「X 副本（2）」…），
      // 否则每次克隆都发同一个「X 副本」，后端一尊重用户值就不再避重、列表里会冒出多个同名副本。
      const cloned = await api<AgentChatTarget>(
        `/api/agent-registry/definitions/${item.id}/clone`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: t('cloneReason') }),
        },
      )
      const target: AgentChatTarget = {
        id: cloned.id,
        name: cloned.name?.trim() || item.name,
        displayName: cloned.displayName?.trim() || t('copySuffix', { source }),
        description: cloned.description ?? (item.description || undefined),
        role: cloned.role ?? (item.role || 'custom'),
      }
      // 与新建同一条 O71 体验：复制出来的也是一份「新智能体」，别只丢一句提示就完事。
      // 在「我创建的」视图给带直达按钮的成功条；在「全部」视图只留一句提示（成功条只在该视图渲染）。
      const fallbackNotice = t('copiedFallback', { source })
      if (view === 'active') {
        setJustCreated(target)
      } else {
        setNotice(fallbackNotice)
      }
      await load(true)
      await loadUnified(true)
      return { ok: true, message: fallbackNotice }
    } catch (err) {
      const message = describeMasterError(err, t('copyFailed'))
      setError(message)
      return { ok: false, message }
    } finally {
      setCopyingId('')
    }
  }

  return {
    toggleDefinition,
    restoreDefinition,
    copyDefinition,
    linkWorkspace,
    toggleSelect,
    selectMany,
    bulkAction,
    bulkApplyByIds,
    retryFailedBulk,
    undoLastBulk,
  }
}
