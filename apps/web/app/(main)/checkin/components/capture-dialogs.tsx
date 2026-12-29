// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 本机捕获对话框:Trae / Qoder / WorkBuddy 三个平台。扫描与入库状态仍由页面持有,
// 这里只收拢展示与勾选交互,避免三个对话框把页面撑开。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { RefreshCw } from 'lucide-react'
import {
  Loading,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  StatusPill,
} from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import type {
  CapturedQoderSession,
  CapturedTraeAccount,
  CapturedWorkbuddySession,
} from '@/lib/tauri-bridge'
import { qoderKey, wbKey } from '../checkin-capture-maps'

interface TraeCaptureDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  traeDir: string | null
  error: string | null
  captured: CapturedTraeAccount[]
  selected: Set<string>
  onSelectedChange: React.Dispatch<React.SetStateAction<Set<string>>>
  capturing: boolean
  importing: boolean
  onScan: () => void
  onImport: () => void
}

export function TraeCaptureDialog({
  open,
  onOpenChange,
  traeDir,
  error,
  captured,
  selected,
  onSelectedChange,
  capturing,
  importing,
  onScan,
  onImport,
}: TraeCaptureDialogProps) {
  const t = useTranslations('checkinAssistant')
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('captureTitle')}</DialogTitle>
          <DialogDescription>
            {traeDir ? t('captureDirFound', { dir: traeDir }) : t('captureDirMissing')}
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-body text-destructive">
            {error}
          </p>
        )}
        {captured.length > 0 && (
          <div className="max-h-60 space-y-2 overflow-y-auto">
            {captured.map((item) => (
              <label key={item.user_id} className="flex items-center gap-2 text-body">
                <input
                  type="checkbox"
                  aria-label={`captureAccount:${item.user_id}`}
                  checked={selected.has(item.user_id)}
                  disabled={!item.jwt}
                  onChange={(e) => {
                    onSelectedChange((prev) => {
                      const next = new Set(prev)
                      if (e.target.checked) next.add(item.user_id)
                      else next.delete(item.user_id)
                      return next
                    })
                  }}
                />
                <span className="font-mono">{item.nickname || item.user_id}</span>
                <span className="truncate text-label text-muted-foreground">{item.source}</span>
              </label>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button variant="tertiary" size="sm" disabled={capturing} onClick={onScan}>
            {capturing ? (
              <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
            ) : (
              <RefreshCw className="mr-1 h-4 w-4" />
            )}
            {t('captureScan')}
          </Button>
          <Button
            size="sm"
            disabled={capturing || importing || selected.size === 0}
            onClick={onImport}
          >
            {importing && <Loading iconOnly size="md" className="mr-1 h-3 w-3" />}
            {t('captureImport', { count: selected.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface QoderCaptureDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  error: string | null
  captured: CapturedQoderSession[]
  selected: Set<string>
  onSelectedChange: React.Dispatch<React.SetStateAction<Set<string>>>
  capturing: boolean
  importing: boolean
  onScan: () => void
  onImport: () => void
}

export function QoderCaptureDialog({
  open,
  onOpenChange,
  error,
  captured,
  selected,
  onSelectedChange,
  capturing,
  importing,
  onScan,
  onImport,
}: QoderCaptureDialogProps) {
  const t = useTranslations('checkinAssistant')
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('captureQoderTitle')}</DialogTitle>
          <DialogDescription>{t('captureQoderDescription')}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-body text-destructive">
            {error}
          </p>
        )}
        {captured.length > 0 && (
          <div className="max-h-60 space-y-2 overflow-y-auto">
            {captured.map((item) => {
              const key = qoderKey(item)
              return (
                <label key={key} className="flex items-center gap-2 text-body">
                  <input
                    type="checkbox"
                    aria-label={`captureQoderAccount:${key}`}
                    checked={selected.has(key)}
                    onChange={(e) => {
                      onSelectedChange((prev) => {
                        const next = new Set(prev)
                        if (e.target.checked) next.add(key)
                        else next.delete(key)
                        return next
                      })
                    }}
                  />
                  <span className="font-mono">{item.nickname || item.uid || t('localSession')}</span>
                  <span className="truncate text-label text-muted-foreground">
                    {item.edition}
                    {item.version ? ` · v${item.version}` : ''}
                    {item.machine_id ? ` · ${item.machine_id}` : ''}
                  </span>
                </label>
              )
            })}
          </div>
        )}
        <DialogFooter>
          <Button variant="tertiary" size="sm" disabled={capturing} onClick={onScan}>
            {capturing ? (
              <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
            ) : (
              <RefreshCw className="mr-1 h-4 w-4" />
            )}
            {t('captureQoderScan')}
          </Button>
          <Button
            size="sm"
            disabled={capturing || importing || selected.size === 0}
            onClick={onImport}
          >
            {importing && <Loading iconOnly size="md" className="mr-1 h-3 w-3" />}
            {t('captureImport', { count: selected.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface WorkbuddyCaptureDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  error: string | null
  webLoginState: 'idle' | 'waiting' | 'importing' | 'done' | 'closed'
  webLoginMsg: string
  pasteDraft: string
  onPasteDraftChange: (value: string) => void
  onCancelWebLogin: () => void
  onStartWebLogin: () => void
  onStartWebLoginSystemBrowser: () => void
  onImportPastedCookie: () => void
  captured: CapturedWorkbuddySession[]
  selected: Set<string>
  onSelectedChange: React.Dispatch<React.SetStateAction<Set<string>>>
  tokenDrafts: Record<string, string>
  onTokenDraftsChange: React.Dispatch<React.SetStateAction<Record<string, string>>>
  capturing: boolean
  importing: boolean
  onScan: () => void
  onImport: () => void
}

export function WorkbuddyCaptureDialog({
  open,
  onOpenChange,
  error,
  webLoginState,
  webLoginMsg,
  pasteDraft,
  onPasteDraftChange,
  onCancelWebLogin,
  onStartWebLogin,
  onStartWebLoginSystemBrowser,
  onImportPastedCookie,
  captured,
  selected,
  onSelectedChange,
  tokenDrafts,
  onTokenDraftsChange,
  capturing,
  importing,
  onScan,
  onImport,
}: WorkbuddyCaptureDialogProps) {
  const t = useTranslations('checkinAssistant')
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('captureWbTitle')}</DialogTitle>
          <DialogDescription>{t('captureWbDescription')}</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-body text-destructive">
            {error}
          </p>
        )}
        {/* 网页登录:主入口 = 项目内嵌浏览器打开登录页 → 登录成功后自动获取授权与
            账号信息并自动回到本页入库;下级入口 = 系统默认浏览器打开,需手动粘贴导入 */}
        <div className="space-y-2 rounded-md bg-muted/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-body font-medium">{t('captureWbWebTitle')}</p>
              <p className="text-label text-muted-foreground">{t('captureWbWebDescription')}</p>
            </div>
            {webLoginState === 'waiting' ? (
              // 等待态仍保留「系统浏览器打开」:内嵌窗里登录嫌麻烦(扫码/风控)时
              // 不必先取消再换入口,一键切默认浏览器 + 粘贴导入。
              <div className="flex shrink-0 items-center gap-2">
                <Button size="sm" variant="tertiary" onClick={onCancelWebLogin}>
                  {t('captureWbWebCancel')}
                </Button>
                <Button size="sm" variant="ghost" onClick={onStartWebLoginSystemBrowser}>
                  {t('captureWbWebOpen')}
                </Button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-2">
                <Button
                  size="sm"
                  disabled={webLoginState === 'importing'}
                  onClick={onStartWebLogin}
                >
                  {webLoginState === 'importing' && (
                    <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
                  )}
                  {t('captureWbWebEmbed')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={webLoginState === 'importing'}
                  onClick={onStartWebLoginSystemBrowser}
                >
                  {t('captureWbWebOpen')}
                </Button>
              </div>
            )}
          </div>
          {webLoginState === 'waiting' && (
            // 系统浏览器路径的收尾一步:把浏览器里的登录 Cookie 粘进来导入
            <div className="flex items-center gap-2">
              <Input
                data-testid="wb-paste-input"
                value={pasteDraft}
                onChange={(e) => onPasteDraftChange(e.target.value)}
                placeholder={t('captureWbWebPastePlaceholder')}
                className="h-8 min-w-0 flex-1 text-label"
              />
              <Button size="sm" onClick={onImportPastedCookie}>
                {t('captureWbWebPasteImport')}
              </Button>
            </div>
          )}
          {webLoginMsg && (
            <p
              data-testid="wb-web-login-msg"
              className={`text-label ${
                webLoginState === 'done' ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              {webLoginMsg}
            </p>
          )}
        </div>
        <div className="flex items-center justify-center gap-2 pt-1 text-label text-muted-foreground">
          <span>{t('captureWbManualDivider')}</span>
        </div>
        {captured.length > 0 && (
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {captured.map((item) => {
              const key = wbKey(item)
              return (
                <div key={key} className="space-y-1">
                  <label className="flex items-center gap-2 text-body">
                    <input
                      type="checkbox"
                      aria-label={`captureWbAccount:${key}`}
                      checked={selected.has(key)}
                      onChange={(e) => {
                        onSelectedChange((prev) => {
                          const next = new Set(prev)
                          if (e.target.checked) next.add(key)
                          else next.delete(key)
                          return next
                        })
                      }}
                    />
                    <span className="font-mono">{item.nickname || item.uid || t('localSession')}</span>
                    <span className="truncate text-label text-muted-foreground">
                      {item.domain}
                      {item.expires_at > 0
                        ? ` · ${new Date(item.expires_at * 1000).toLocaleString()}`
                        : ''}
                    </span>
                    {item.encrypted && (
                      <StatusPill toneClassName="bg-amber-500/10 text-size-badge text-amber-600 whitespace-normal">
                        {t('captureWbEncrypted')}
                      </StatusPill>
                    )}
                  </label>
                  {item.encrypted && selected.has(key) && (
                    <div className="ml-6 w-[calc(100%-1.5rem)]">
                      <PasswordInput
                        data-testid={`wb-token-input:${key}`}
                        autoComplete="off"
                        value={tokenDrafts[key] ?? ''}
                        onChange={(e) =>
                          onTokenDraftsChange((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        placeholder={t('captureWbTokenPlaceholder')}
                        className="h-8 font-mono text-label"
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <DialogFooter>
          <Button variant="tertiary" size="sm" disabled={capturing} onClick={onScan}>
            {capturing ? (
              <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
            ) : (
              <RefreshCw className="mr-1 h-4 w-4" />
            )}
            {t('captureWbScan')}
          </Button>
          <Button
            size="sm"
            disabled={capturing || importing || selected.size === 0}
            onClick={onImport}
          >
            {importing && <Loading iconOnly size="md" className="mr-1 h-3 w-3" />}
            {t('captureImport', { count: selected.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
