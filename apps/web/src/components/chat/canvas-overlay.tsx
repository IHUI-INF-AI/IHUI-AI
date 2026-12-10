// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations, useLocale } from 'next-intl'
import { Check, Code2, Eye, History } from 'lucide-react'
import { Button, CloseButton, TapTarget } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { isTopOverlay, popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { Tooltip } from '@/components/feedback'
import { PortalPanel } from '@/components/feedback/portal-panel'
import { useCanvasStore, type CanvasVersion } from '@/stores/canvas-store'
import { usePaneChatStore } from '@/stores/chat-pane-context'
import { ArtifactTurnNav, useArtifactTurnNav } from '@/components/media/artifact-turn-badge'

/** 层栈 id(见 @/lib/overlay-stack):canvas overlay 是全屏 z-modal,Esc 只在栈顶时被消费 */
const CANVAS_OVERLAY_ID = 'canvas-overlay'

/** 相对时间格式化(Intl.RelativeTimeFormat,遵守 locale) */
function formatRelativeTime(ts: number, locale: string): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const diffMs = Date.now() - ts
  const minutes = Math.round(diffMs / 60000)
  if (Math.abs(minutes) < 60) return rtf.format(-minutes, 'minute')
  const hours = Math.round(diffMs / 3600000)
  if (Math.abs(hours) < 24) return rtf.format(-hours, 'hour')
  const days = Math.round(diffMs / 86400000)
  return rtf.format(-days, 'day')
}

interface CanvasVersionMenuProps {
  versions: CanvasVersion[]
  onRevert: (index: number) => void
}

/** 版本历史下拉:History 图标触发,列出最近版本(相对时间),点选回退 */
export function CanvasVersionMenu({ versions, onRevert }: CanvasVersionMenuProps) {
  const t = useTranslations('chat')
  const locale = useLocale()
  const [open, setOpen] = React.useState(false)
  const rootRef = React.useRef<HTMLDivElement>(null)

  // 2026-09-15 治理:Escape/外点关闭与定位统一收敛到 PortalPanel
  // (原手写 document mousedown 外点关闭 + absolute z-modal 就地渲染已删除)。

  if (versions.length === 0) return null

  return (
    <div ref={rootRef} className="relative">
      <Tooltip content={t('canvasVersions')}>
        <TapTarget
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={t('canvasVersions')}
          aria-expanded={open}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        >
          <History className="h-3.5 w-3.5" />
        </TapTarget>
      </Tooltip>
      <PortalPanel
        open={open}
        anchorRef={rootRef}
        onClose={() => setOpen(false)}
        side="bottom"
        align="end"
        gap={4}
        className="max-h-48 w-64 overflow-y-auto rounded-xl border border-stroke-strong bg-popover p-1 shadow-elevation-lg"
      >
        <p className="px-2 py-1 text-size-badge font-medium text-muted-foreground">
          {t('canvasVersions')}
        </p>
        {versions.map((v, i) => (
          <TapTarget
            key={`${v.savedAt}-${i}`}
            type="button"
            onClick={() => {
              onRevert(i)
              setOpen(false)
            }}
            aria-label={t('canvasRevert')}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-muted/60"
          >
            <span className="w-20 shrink-0 text-size-badge text-muted-foreground">
              {i === 0 ? t('canvasEdited') : formatRelativeTime(v.savedAt, locale)}
            </span>
            <span className="min-w-0 flex-1 truncate font-mono text-size-badge text-muted-foreground/70">
              {v.content.slice(0, 60) || '—'}
            </span>
            <Check className="h-3 w-3 shrink-0 text-transparent" aria-hidden />
          </TapTarget>
        ))}
      </PortalPanel>
    </div>
  )
}

type CanvasTab = 'preview' | 'code'

/** 全屏画布 overlay(P0-4):store.open 驱动,Esc / X 关闭,预览与源码编辑闭环 */
export function CanvasOverlay() {
  const t = useTranslations('chat')
  const open = useCanvasStore((s) => s.open)
  const content = useCanvasStore((s) => s.content)
  const title = useCanvasStore((s) => s.title)
  const versions = useCanvasStore((s) => s.versions)
  const closeCanvas = useCanvasStore((s) => s.closeCanvas)
  const setContent = useCanvasStore((s) => s.setContent)
  const pushVersion = useCanvasStore((s) => s.pushVersion)
  const revertToVersion = useCanvasStore((s) => s.revertToVersion)
  const [tab, setTab] = React.useState<CanvasTab>('preview')
  const [draft, setDraft] = React.useState(content)

  // D76 挂载:面板头部产物 turn 导航(从 chat store 消息流派生,零新契约);
  // open 时重置到首个产物 turn,onChange 联动双向跳转(滚消息 + 定位产物卡)
  // 票60 长尾(2026-10-21):本覆盖层随 MessageList 进非根窗格 ⇒ 产物 turn 导航读的是本窗格那份消息
  const chatStore = usePaneChatStore()
  const messages = chatStore((s) => s.messages)
  const turnNav = useArtifactTurnNav(messages)
  React.useEffect(() => {
    if (open) turnNav.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // 外部内容更新(AI 修改 / 版本回退)→ 同步编辑草稿
  React.useEffect(() => {
    setDraft(content)
  }, [content])

  // 层栈注册:open → 入栈(成为栈顶);close/unmount → 出栈。
  React.useEffect(() => {
    if (!open) return
    pushOverlay(CANVAS_OVERLAY_ID)
    return () => popOverlay(CANVAS_OVERLAY_ID)
  }, [open])

  // Esc 关闭
  React.useEffect(() => {
    if (!open) return
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // 只让栈顶那一层消费 Esc:多层同时打开时,一次 Esc 关最上层
        if (!isTopOverlay(CANVAS_OVERLAY_ID)) return
        closeCanvas()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [open, closeCanvas])

  if (!open) return null

  const dirty = draft !== content

  const applyEdit = () => {
    setContent(draft)
    pushVersion(draft, t('canvasEdited'))
  }

  return (
    <div className="fixed inset-0 z-modal flex flex-col bg-background">
      <div className="flex shrink-0 items-center justify-between gap-2 bg-muted/30 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="max-w-[200px] truncate text-label font-medium">
            {title || t('artifactPreview')}
          </span>
          {turnNav.count > 0 && (
            <ArtifactTurnNav
              count={turnNav.count}
              activeIndex={turnNav.activeIndex}
              onChangeIndex={turnNav.onChangeIndex}
            />
          )}
        </div>
        <div className="flex items-center gap-1">
          <TapTarget
            type="button"
            onClick={() => setTab('preview')}
            aria-pressed={tab === 'preview'}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-1 text-size-caption',
              tab === 'preview'
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:bg-muted/60',
            )}
          >
            <Eye className="h-3.5 w-3.5" />
            {t('artifactPreview')}
          </TapTarget>
          <TapTarget
            type="button"
            onClick={() => setTab('code')}
            aria-pressed={tab === 'code'}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-1 text-size-caption',
              tab === 'code'
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:bg-muted/60',
            )}
          >
            <Code2 className="h-3.5 w-3.5" />
            {t('artifactCode')}
          </TapTarget>
          <CanvasVersionMenu versions={versions} onRevert={(i) => revertToVersion(i)} />
          {tab === 'code' && (
            <Button
              type="button"
              onClick={applyEdit}
              disabled={!dirty}
              className="rounded-md bg-cta px-2 py-1 text-size-caption text-cta-foreground disabled:opacity-40"
            >
              {t('canvasApplyRefresh')}
            </Button>
          )}
          <Tooltip content={t('canvasExitFullscreen')}>
            <CloseButton aria-label={t('canvasExitFullscreen')} onClick={closeCanvas} />
          </Tooltip>
        </div>
      </div>

      {tab === 'preview' ? (
        <iframe
          title={title || 'canvas-preview'}
          /* iframe-sandbox-relax: srcDoc 是画布里的模型产出正文(用户可切到 code 页自行编辑),
             不给 allow-scripts 预览就是一片空白。档值 = MODEL_CONTENT_SANDBOX
             (packages/ui-react/src/components/webview-frame.tsx 的唯一实现),
             刻意**不含** allow-same-origin ⇒ 帧内 opaque origin,读不到本站 Cookie/存储。 */
          sandbox="allow-scripts"
          srcDoc={content}
          className="min-h-0 w-full flex-1 bg-white"
        />
      ) : (
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          className="min-h-0 w-full flex-1 resize-none bg-muted/40 p-3 font-mono text-label leading-5 outline-none"
        />
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
