// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管 · AI 面板形态(2026-11-28 用户定档)。
 *
 * 用户明确不要独立的总管整页:总管是现有 AI 面板里的一种内容形态,
 * 工作台 / 智能体 / 待你确认则是它右侧工作展示区里的面板。
 * 这一层只做三件事:
 *  1. 顶部身份卡(复用 MasterIdentityHeader,名字可改);
 *  2. 一组去工作区的快捷入口（见 MasterAssistantQuickLinks：常驻 4 项 + 「更多」分组）；
 *  3. 对话主体复用 MasterChatPanel,按 400–720px 窄面板留白。
 *  角标读全站同一份共享轮询源（useMasterPendingCount / useMasterRunPulse），不在这里另开轮询。
 *  2026-12-19 拆分：快捷入口区与资料读写 API 各自独立成文件，本文件只留装配。
 */
'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'

import { MasterChatPanel } from './MasterChatPanel'
import { MasterIdentityHeader } from './MasterIdentityHeader'
import { MasterPersonaSettings, type MasterPersonaValue } from './MasterPersonaSettings'
import { MasterAssistantQuickLinks } from './MasterAssistantQuickLinks'
import { MasterOperationLogDialog } from './MasterOperationLogDialog'
import { masterPanelApi, type MasterProfileView } from './master-assistant-panel-model'
import { MASTER_PERSONA_CHANGED_EVENT, useMasterPersona } from '@/hooks/use-master-persona'
import { useMasterHealth } from '@/hooks/use-master-health'
import { useMasterPageContext } from '@/hooks/use-master-page-context'
import { useMasterPendingCount } from '@/hooks/use-master-pending-count'
import { useMasterRunPulse } from '@/hooks/use-master-run-pulse'
import { useAiPanelStore } from '@/stores/ai-panel'

export function MasterAssistantPanel() {
  const t = useTranslations('masterQuickLinks')
  const defaultMasterNameText = t('defaultMasterName')
  const pathname = usePathname()
  // 2027-01-01 Y1-Q1-02：/master 首屏已收成右侧三块，左侧面板同步做减法——
  // 快捷入口与重复的 9 条示例不再和右侧抢首屏；其他页面仍保留原快捷入口组。
  const masterFirstScreen = pathname === '/master'
  const masterSessionId = useAiPanelStore((state) => state.masterSessionId)
  const setMasterSessionId = useAiPanelStore((state) => state.setMasterSessionId)
  // 停靠面板也把「当前这一页」带给总管（2026-12-16）：此前只有桌面悬浮窗
  // 从跨窗口广播里取页面，侧栏里问「这页怎么办」总管还得反问。
  const pageContext = useMasterPageContext()
  const [masterName, setMasterName] = useState(() => t('defaultMasterName'))
  const [auditOpen, setAuditOpen] = useState(false)
  const [maxLength, setMaxLength] = useState(24)
  // 2026-12-18：两个角标改读全站共享轮询源（侧栏/悬浮窗/托盘/驾驶舱同一份）：
  // 待确认走 useMasterPendingCount（压着事 2.5s 一拍、审批落地立刻刷新，超 20 条也不截断），
  // 在跑走 useMasterRunPulse。此前这里自己 30s 轮询 approvals（limit=20 取 items.length）
  // 与 runs，同一屏各算各的：一边清零另一边还要等半分钟。
  const pendingCount = useMasterPendingCount()
  const pending = pendingCount !== null && pendingCount > 0 ? pendingCount : null
  const runPulse = useMasterRunPulse()
  const running = runPulse.active !== null && runPulse.active > 0 ? runPulse.active : null
  // 2026-12-16：偏好改走全站同一个 hook（GET/PUT /api/master/profile + 跨组件广播），
  // 对话工具条的档位选择器与这里读同一份 modelTier，不再各存一份 state。
  const { persona, save: savePersona, guest: personaGuest } = useMasterPersona()
  // 2026-12-18：体检红灯直接进快捷入口的角标；读不到不画 0（与动态栏同一份读数）。
  const health = useMasterHealth()
  const sickCount = health.unavailable ? null : health.counts.critical

  useEffect(() => {
    let alive = true
    void (async () => {
      try {
        const profile = await masterPanelApi<MasterProfileView>('/api/master/profile')
        if (!alive) return
        setMasterName(profile.displayName || defaultMasterNameText)
        if (profile.maxLength) setMaxLength(profile.maxLength)
      } catch {
        // 未登录/接口暂不可用时保持默认名,不阻断对话。
      }
    })()
    return () => {
      alive = false
    }
  }, [defaultMasterNameText])

  async function renameMaster(next: string) {
    const profile = await masterPanelApi<MasterProfileView>('/api/master/profile', {
      method: 'PUT',
      body: JSON.stringify({ displayName: next }),
    })
    setMasterName(profile.displayName || next)
    if (profile.maxLength) setMaxLength(profile.maxLength)
  }

  async function resetMaster() {
    const profile = await masterPanelApi<MasterProfileView>('/api/master/profile', {
      method: 'DELETE',
    })
    setMasterName(profile.displayName || t('defaultMasterName'))
    if (profile.maxLength) setMaxLength(profile.maxLength)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<MasterPersonaValue>(MASTER_PERSONA_CHANGED_EVENT, {
          detail: {
            style: null,
            proactivity: null,
            preferredName: null,
            modelTier: null,
            modelTierModels: { auto: null, fast: null, strong: null },
          },
        }),
      )
    }
  }

  return (
    <section
      className="master-scope flex h-full min-h-0 flex-1 flex-col bg-master-surface"
      data-testid="master-assistant-panel"
    >
      <MasterIdentityHeader
        name={masterName}
        maxLength={maxLength}
        onRename={renameMaster}
        onReset={resetMaster}
      />
      <MasterPersonaSettings value={persona} onSave={savePersona} />

      {!masterFirstScreen ? (
        <MasterAssistantQuickLinks
          modelTier={persona.modelTier}
          running={running}
          pending={pending}
          sickCount={sickCount}
          onOpenAudit={() => setAuditOpen(true)}
        />
      ) : null}
      <MasterOperationLogDialog
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        guest={personaGuest}
      />

      <div className="min-h-0 flex-1">
        <MasterChatPanel
          masterName={masterName}
          pageContext={pageContext}
          minimalWelcome={masterFirstScreen}
          initialSessionId={masterSessionId ?? undefined}
          onSessionIdChange={setMasterSessionId}
        />
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
