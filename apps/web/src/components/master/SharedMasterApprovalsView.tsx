// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 侧「待你确认」宿主（2026-12-09 立，M-10 收口第一刀）。
 *
 * 为什么有这一层：审批的画已经上收到 `@ihui/rn-app` 的 `MasterApprovalsScreen`，
 * 三端同一份卡片与同一道「逐字输入名称」闸。Web 不再和注册表控制台共用一套
 * 五视图 + 多抽屉，只做宿主：取待确认、提交批准/驳回、成功后刷新。
 *
 * 历史记录仍在注册表控制台里；这一页只回答「现在有什么等你点头」。
 */
'use client'

import { useCallback, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { MasterApprovalsScreen, type MasterApprovalSummary } from '@ihui/rn-app'

import { masterApi } from './master-api'

interface RawApproval {
  id: string
  action?: string
  status: string
  definitionName?: string | null
  reason?: string | null
  expiresAt?: string | null
  requestedAt?: string | null
  impactSnapshot?: { findings?: Array<{ domain?: string; count?: number; hint?: string }> }
}

interface ApprovalListPayload {
  items?: RawApproval[]
  total?: number
}

/** 共享屏的文案键与共享语言包同源（`masterApprovals.*` 已在五语言里）；Web 用 next-intl 取。 */
const FAILED_KEY = 'masterApprovals.failed'

function toSummary(row: RawApproval): MasterApprovalSummary {
  return {
    id: row.id,
    action: row.action,
    status: row.status,
    definitionName: row.definitionName ?? '',
    reason: row.reason ?? null,
    expiresAt: row.expiresAt ?? null,
    requestedAt: row.requestedAt ?? null,
    impactFindings: row.impactSnapshot?.findings ?? [],
  }
}

function readColorScheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.classList.contains('dark') ||
    document.documentElement.dataset.theme === 'dark'
    ? 'dark'
    : 'light'
}

export function SharedMasterApprovalsView() {
  const translate = useTranslations()
  // RN 屏按完整键名回调；缺参由 next-intl 的 getMessageFallback 兜住，不走键路径。
  const t = (key: string, values?: Record<string, unknown>) =>
    translate(key as never, values as never)
  const [items, setItems] = useState<MasterApprovalSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('light')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await masterApi<ApprovalListPayload>(
        '/api/agent-registry/approvals?status=pending&limit=20',
      )
      setItems((data?.items ?? []).map(toSummary))
    } catch {
      // 存键不存文案：界面语言切换时错误提示跟着变。
      setError(FAILED_KEY)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    // 主题跟站点一致：html.dark 由主题切换器维护。
    const sync = () => setColorScheme(readColorScheme())
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  const decide = useCallback(
    async (id: string, path: 'approve' | 'reject', body: Record<string, unknown>) => {
      await masterApi(`/api/agent-registry/approvals/${encodeURIComponent(id)}/${path}`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
      await load()
    },
    [load],
  )

  return (
    <div className="h-full min-h-0 bg-master-surface" data-testid="web-master-approvals">
      <MasterApprovalsScreen
        t={t}
        colorScheme={colorScheme}
        items={items}
        loading={loading}
        error={error ? t(error) : null}
        onRefresh={() => void load()}
        onApprove={(id, typedName, reason) => decide(id, 'approve', { typedName, reason })}
        onReject={(id, reason) => decide(id, 'reject', { reason })}
        testID="master-approvals-screen"
      />
    </div>
  )
}

export default SharedMasterApprovalsView
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
