// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Loading,
  LogIn,
} from '@ihui/ui-react'

import {
  closeDockedBrowser,
  doubaoWebLoginAutofill,
  doubaoWebLoginProbe,
  DOUBAO_WEB_LOGIN_URL,
} from '@/lib/tauri-bridge'
import { doubaoProbeToImportAccount } from '@/lib/relay-web-login'
import { useWorkPanelStore } from '@/stores/work-panel'

import { importRelayAccounts } from '../account-import'

type TFn = (key: string, values?: Record<string, string | number>) => string

/**
 * 豆包网页加号(2026-12-12 从 3000 行页面抽出)
 *
 * 自己持有手机号、停靠页签、轮询与导入 mutation;父页面只给 open / 桌面可用性 /
 * 导入完成回调。
 *
 * 修掉一个收尾残留:旧逻辑导入成功后不把 phase 复位,弹窗会一直停在
 * 「正在抓取会话并入池…」,关掉再开仍是该态。这里成功后复位并自动关闭,
 * 失败也复位,下一次打开一定是干净的空闲态。
 */
export function DoubaoLoginDialog({
  open,
  onOpenChange,
  available,
  onImported,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  available: boolean
  onImported?: () => void
}) {
  const t = useTranslations('admin.doubaoLoginDialog') as unknown as TFn
  const qc = useQueryClient()
  const [phase, setPhase] = React.useState<'idle' | 'waiting' | 'importing'>('idle')
  const [phone, setPhone] = React.useState('')
  const dockTabRef = React.useRef<string | null>(null)

  const endDock = React.useCallback(() => {
    const store = useWorkPanelStore.getState()
    const tabId = dockTabRef.current
    dockTabRef.current = null
    if (tabId) store.closeTab(tabId)
    if (useWorkPanelStore.getState().tabs.length === 0) store.closePanel()
    void closeDockedBrowser()
  }, [])

  const importMut = useMutation({
    mutationFn: importRelayAccounts,
    onSuccess: (d) => {
      setPhase('idle')
      toast.success(
        t('importDone', { imported: d.imported, updated: d.updated, skipped: d.skipped, failed: d.failed }),
      )
      onImported?.()
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'account-pool'] })
      onOpenChange(false)
    },
    onError: (e: Error) => {
      setPhase('idle')
      toast.error(toUserFriendlyMessage(e) || t('importFailed'))
    },
  })

  const close = () => {
    onOpenChange(false)
    if (phase !== 'importing') {
      endDock()
      setPhase('idle')
    }
  }

  const start = () => {
    if (!available) {
      toast.error(t('desktopOnlyError'))
      return
    }
    const normalized = phone.replace(/[\s-]/g, '')
    if (!/^1[3-9]\d{9}$/.test(normalized)) {
      toast.error(t('phoneInvalid'))
      return
    }
    endDock()
    setPhase('waiting')
    dockTabRef.current = useWorkPanelStore
      .getState()
      .openDockedTab(DOUBAO_WEB_LOGIN_URL, t('dockTitle'))
    // 代填尽力而为:页面渲染有先后,没填上也只是多敲一次手机号,不影响后续核验。
    void doubaoWebLoginAutofill(normalized).catch(() => {})
  }

  // 轮询探测(2.5s):ok ⇒ 收登录窗 + 走导入通道;no_window 只在「见过窗之后」判定用户关窗;
  // error ⇒ 如实报(Rust 侧掩码一致性拒绝也走这一态);6 分半超时兜底。
  React.useEffect(() => {
    if (phase !== 'waiting') return
    let stopped = false
    let seenWindow = false
    let rounds = 0
    const normalized = phone.replace(/[\s-]/g, '')
    const tick = async () => {
      if (stopped) return
      rounds += 1
      try {
        if (rounds <= 4) await doubaoWebLoginAutofill(normalized).catch(() => {})
        const probe = await doubaoWebLoginProbe(normalized)
        if (stopped) return
        if (probe.status === 'no_window') {
          if (seenWindow) {
            stopped = true
            endDock()
            setPhase('idle')
            toast.error(t('windowClosed'))
          }
          return
        }
        seenWindow = true
        if (probe.status === 'ok') {
          stopped = true
          endDock()
          setPhase('importing')
          importMut.mutate({
            providerCode: 'doubao',
            accounts: [doubaoProbeToImportAccount(normalized, probe.cookies)],
          })
          return
        }
        if (probe.status === 'error') {
          stopped = true
          endDock()
          setPhase('idle')
          toast.error(toUserFriendlyMessage(probe))
        }
      } catch {
        // 瞬态(窗口未建好/IPC 注入竞态):下一轮再试
      }
    }
    const timer = setInterval(() => void tick(), 2500)
    const deadline = setTimeout(() => {
      if (stopped) return
      stopped = true
      clearInterval(timer)
      endDock()
      setPhase('idle')
      toast.error(t('timeout'))
    }, 390_000)
    return () => {
      stopped = true
      clearInterval(timer)
      clearTimeout(deadline)
    }
    // importMut 的方法引用稳定;phone 在 waiting 期间冻结
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, phone, endDock])

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close()
        else onOpenChange(true)
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
        </DialogHeader>
        {phase === 'idle' && (
          <div className="space-y-4">
            <p className="text-body text-muted-foreground">
              {t('desc')}
            </p>
            <div className="space-y-2">
              <Label htmlFor="doubao-add-phone">{t('phoneLabel')}</Label>
              <Input
                id="doubao-add-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('phonePlaceholder')}
                inputMode="tel"
                maxLength={13}
              />
            </div>
            <DialogFooter>
              <Button variant="tertiary" onClick={close}>
                {t('cancel')}
              </Button>
              <Button onClick={start} disabled={!available}>
                <LogIn className="h-4 w-4" />
                {t('startLogin')}
              </Button>
            </DialogFooter>
            {!available && (
              <p className="text-label text-muted-foreground">
                {t('desktopOnlyHint')}
              </p>
            )}
          </div>
        )}
        {(phase === 'waiting' || phase === 'importing') && (
          <div className="flex items-center gap-2 py-4 text-body">
            <Loading iconOnly size="md" className="h-4 w-4 text-primary" />
            {phase === 'waiting'
              ? t('waiting')
              : t('importing')}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠