// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体 · 编辑抽屉（T-EDIT-01，2026-12-04）。
 *
 * 之前：定义建完只能停用/删除，改名或调工具只能再跟总管说一遍。
 * 这次把后端已有的 update / versions / rollback 三个动作接到界面上：
 * - 保存走 `ifVersion` 乐观锁，别人先改过就明确报冲突，不覆盖；
 * - 版本历史只读，回滚是「新建一版等于旧内容」，不删任何版本；
 * - 工具候选来自当前账号已有定义的真实并集，不写死一份会漂移的清单。
 *
 * 2026-12-10 O76 第十三刀：取数/动作/接口/表单/版本/回滚六件分出去，本文件只做装配。
 */
'use client'

import { History, Save, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { createPortal } from 'react-dom'

import { createAgentEditorActions } from './master-agent-editor-actions'
import { AgentEditorEditForm } from './master-agent-editor-edit-form'
import { useAgentEditorModel } from './master-agent-editor-model'
import { AgentEditorRollbackDialog } from './master-agent-editor-rollback-dialog'
import { AgentEditorVersions } from './master-agent-editor-versions'
import { unifiedRowLabel } from './created-agents-unified-label'
import { Loading, Button, useWorkspacePortalContainer } from '@ihui/ui-react'
import { useMasterOverlayTrap } from './use-master-overlay-trap'
import { MasterButton } from '@/components/master/master-button'
import { MasterInlineNotice } from './master-inline-notice'

interface MasterAgentEditorProps {
  definitionId: string
  knownTools: string[]
  knownSkills: string[]
  /** 系统内置定义只读查看：字段禁用、版本可看但不可回滚、不显示保存。 */
  readOnly?: boolean
  onClose: () => void
  onSaved: (notice: string) => void
}

export function MasterAgentEditor({
  definitionId,
  knownTools,
  knownSkills,
  readOnly = false,
  onClose,
  onSaved,
}: MasterAgentEditorProps) {
  const t = useTranslations('agentEditor')
  // 2026-12-28:工作区作用域内(从工作区页面打开)抽屉进工作区卡片,遮罩/位移只在卡内,不再盖住整窗;
  // 作用域外(如全局壳/AI 面板)仍回退 body 保持整窗模态。
  const workspaceContainer = useWorkspacePortalContainer()
  const src = useAgentEditorModel(definitionId, knownTools, knownSkills)
  const { rollback, save } = createAgentEditorActions(src, { onClose, onSaved }, t)
  const { detail, error, loading, reloadDetail, saving, setTab, tab } = src
  // 2026-12-13 真实页面：抽屉开着按 Esc 没反应，只能去点右上角。
  // 有嵌套的版本回滚确认时先让内层处理，避免一次按键关掉两层。
  // 2026-12-14：接入浮层层栈 —— 编辑器常叠在驾驶舱工作区之上，两个监听器
  // 各自收 Esc 会把编辑器和底下的工作区一起关掉；只有栈顶这层才配消费。
  const stackId = `agent-editor:${useId()}`
  const panelRef = useRef<HTMLElement>(null)
  // 2026-12-20：改走共享焦点陷阱 —— Tab 圈在抽屉里、打开即聚焦关闭按钮、
  // 关闭后焦点归还触发元素；嵌套的回滚确认自己进栈并优先消费 Esc（保存中不打断）。
  useMasterOverlayTrap(stackId, panelRef, () => {
    if (!saving) onClose()
  })
  // 内置定义常把「名字:技术栈」整段塞在 name/displayName 里；抽屉头只留前半段，
  // 否则 560px 宽会被截成“……React/Next.js/Tailwi…”，看不清到底在看哪个智能体。
  const titleLabel = detail
    ? unifiedRowLabel({ displayName: detail.displayName, name: detail.name }).title
    : readOnly
      ? t('viewAgent')
      : t('editAgent')
  // 编辑器常被挂在带 transform 的右侧面板里：fixed 会相对面板定位，
  // 遮罩只盖住右栏，左边页面看起来还能点。挂到 body 才是真正的全屏模态。
  const drawer = (
    <div className="fixed inset-0 z-modal flex justify-end">
      <Button
        variant="bare"
        size="auto"
        type="button"
        aria-label={readOnly ? t('closeViewing') : t('closeEditing')}
        className="absolute inset-0 rounded-none bg-black/35"
        onClick={() => {
          if (!saving) onClose()
        }}
      />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="agent-editor-title"
        className="relative flex h-full w-full max-w-[560px] flex-col bg-master-surface shadow-elevation-xl"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <h3
              id="agent-editor-title"
              className="truncate text-size-title font-semibold text-master-ink"
            >
              {detail
                ? readOnly
                  ? t('headerView', { name: titleLabel })
                  : t('headerEdit', { name: titleLabel })
                : titleLabel}
            </h3>
            <p className="mt-0.5 text-size-caption text-master-ink-subtle">
              {detail
                ? readOnly
                  ? t('builtinHint')
                  : t('versionHint', { version: detail.version })
                : loading
                  ? t('loading')
                  : t('loadFailedHint')}
            </p>
          </div>
          <Button
            variant="bare"
            size="icon-xs"
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label={t('closeAria')}
            className="text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="flex shrink-0 gap-1 px-4 pt-2">
          {(['edit', 'versions'] as const).map((key) => (
            <Button size="auto"
              variant="bare"
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1 rounded-t-md px-3 py-2 text-size-label transition ${
                tab === key
                  ? 'bg-master-canvas font-medium text-master-ink'
                  : 'text-master-ink-muted hover:bg-master-soft-2'
              }`}
            >
              {key === 'edit' ? (
                <Save className="h-3.5 w-3.5" />
              ) : (
                <History className="h-3.5 w-3.5" />
              )}
              {key === 'edit' ? t('tabBasic') : t('tabVersions')}
            </Button>
          ))}
        </div>

        {error && (
          <div className="mx-5 mt-3">
            <MasterInlineNotice
              tone="error"
              action={
                !loading && !detail ? (
                  <MasterButton size="label" onClick={reloadDetail}>
                    {t('reload')}
                  </MasterButton>
                ) : undefined
              }
            >
              {error}
            </MasterInlineNotice>
          </div>
        )}

        <fieldset
          disabled={readOnly || saving}
          className="m-0 min-h-0 flex-1 overflow-y-auto border-0 px-5 py-4"
        >
          {loading ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">
              {t('loading')}
            </p>
          ) : tab === 'edit' && detail ? (
            // 2026-12-13：只读查看只做展示 —— TokenListField 在 disabled 态不再画叉、不再给输入框。
            <AgentEditorEditForm src={src} readOnly={readOnly} />
          ) : tab === 'versions' ? (
            <AgentEditorVersions src={src} readOnly={readOnly} />
          ) : !loading && !detail ? (
            <p className="py-16 text-center text-size-label text-master-ink-faint">
              {t('emptyFailed')}
            </p>
          ) : null}
        </fieldset>

        {tab === 'edit' && detail && !readOnly && (
          <footer className="flex shrink-0 justify-end gap-2 px-5 py-3">
            <Button size="auto"
              variant="bare"
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-md border border-line-container px-3.5 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2 disabled:opacity-50"
            >
              {t('cancel')}
            </Button>
            <MasterButton
              tone="inkSolid"
              size="label"
              onClick={() => void save()}
              disabled={saving}
            >
              {saving ? (
                <Loading iconOnly size="md" className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {t('save')}
            </MasterButton>
          </footer>
        )}
        {tab === 'edit' && detail && readOnly && (
          <footer className="flex shrink-0 justify-end px-5 py-3">
            <Button size="auto"
              variant="bare"
              type="button"
              onClick={onClose}
              className="rounded-md border border-line-container px-3.5 py-2 text-size-label text-master-ink-muted transition hover:bg-master-soft-2"
            >
              {t('closeBtn')}
            </Button>
          </footer>
        )}
        <AgentEditorRollbackDialog src={src} rollback={rollback} saving={saving} />
      </section>
    </div>
  )
  return typeof document === 'undefined'
    ? drawer
    : createPortal(drawer, workspaceContainer ?? document.body)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
