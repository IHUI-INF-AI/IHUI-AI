// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 手机网页版总管「更多」菜单的观察与设置分组（2026-12-27 入口对账 P3 补齐）。
 *
 * 手机网页版此前只有 14 枚快捷入口 + 操作记录；值班汇报与会话历史已由对话面板顶部的
 * 会话条承载，缺的是记忆、沟通偏好、组织架构三枚。这里复用 Web 既有弹层与偏好 hook，
 * 不新建第二套面板；弹层经 portal 挂到 body，菜单收起不会把弹层一起 hidden 掉。
 */
import { useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Brain, Network, SlidersHorizontal } from 'lucide-react'
import { Button, useWorkspacePortalContainer } from '@ihui/ui-react'

import { useMasterPersona } from '@/hooks/use-master-persona'
import { MasterMemoryDialog, MasterPersonaDialog } from './master-cockpit-dialogs'
import { MASTER_FOCUS_RING } from './master-form-fields'

const ITEM_CLASS = `flex w-full items-center gap-2 rounded-md text-left text-size-caption text-master-ink-muted transition hover:bg-master-soft hover:text-master-ink focus-visible:bg-master-soft focus-visible:text-master-ink ${MASTER_FOCUS_RING}`

/** 偏好弹层自己带取数 hook；只在打开时挂载，避免进手机总管页就多打一发资料请求。 */
function PersonaDialogHost({ onClose }: { onClose: () => void }) {
  const { persona, save, guest } = useMasterPersona()
  return (
    <MasterPersonaDialog open onClose={onClose} persona={persona} onSave={save} guest={guest} />
  )
}

export function MobileMasterObserveSection({ onNavigate }: { onNavigate: () => void }) {
  const t = useTranslations('masterQuickLinks')
  const tCockpit = useTranslations('masterCockpit')
  const [memoryOpen, setMemoryOpen] = useState(false)
  const [personaOpen, setPersonaOpen] = useState(false)
  // 2026-12-28:弹层挂进工作区卡片,不再 portal body 盖住整窗;作用域外回退 body。
  const workspaceContainer = useWorkspacePortalContainer()

  return (
    <>
      <div role="group" aria-label={t('observeGroup')} className="pt-1">
        <p className="px-2 pb-1 pt-1.5 text-size-badge text-master-ink-faint">
          {t('observeGroup')}
        </p>
        <Button
          variant="ghost"
          size="auto"
          type="button"
          role="menuitem"
          data-testid="mobile-master-memory"
          onClick={() => {
            onNavigate()
            setMemoryOpen(true)
          }}
          padX="2"
          padY="1.5"
          className={ITEM_CLASS}
        >
          <Brain className="h-3.5 w-3.5" aria-hidden />
          {tCockpit('actionMemory')}
        </Button>
        <Button
          variant="ghost"
          size="auto"
          type="button"
          role="menuitem"
          data-testid="mobile-master-persona"
          onClick={() => {
            onNavigate()
            setPersonaOpen(true)
          }}
          padX="2"
          padY="1.5"
          className={ITEM_CLASS}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
          {tCockpit('personaTitle')}
        </Button>
        <Link
          href="/master"
          role="menuitem"
          data-testid="mobile-master-org"
          onClick={onNavigate}
          className={`${ITEM_CLASS} px-2 py-1.5`}
        >
          <Network className="h-3.5 w-3.5" aria-hidden />
          {t('observeOrg')}
        </Link>
      </div>
      {memoryOpen
        ? createPortal(
            <MasterMemoryDialog open onClose={() => setMemoryOpen(false)} />,
            workspaceContainer ?? document.body,
          )
        : null}
      {personaOpen
        ? createPortal(
            <PersonaDialogHost onClose={() => setPersonaOpen(false)} />,
            workspaceContainer ?? document.body,
          )
        : null}
    </>
  )
}
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
