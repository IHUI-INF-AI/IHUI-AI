// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Textarea,
  NativeSelect,
} from '@ihui/ui-react'
import { createCheckinAccount } from '@ihui/api-client'
import {
  checkinCaptureJwts,
  checkinCaptureMinimax,
  checkinCaptureQoder,
  type CapturedMinimaxSession,
  type CapturedQoderSession,
  type CapturedTraeAccount,
} from '@/lib/tauri-bridge'
import { minimaxDeviceMap, qoderDeviceMap, traeDeviceMap } from '../checkin-capture-maps'

interface AddAccountDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  desktop: boolean
  groupFilter: string
  onCreated: () => void | Promise<void>
  onImported: (count: number) => void
}

export function AddAccountDialog({
  open,
  onOpenChange,
  desktop,
  groupFilter,
  onCreated,
  onImported,
}: AddAccountDialogProps) {
  const t = useTranslations('checkinAssistant')
  const [name, setName] = React.useState('')
  const [jwt, setJwt] = React.useState('')
  const [deviceMapText, setDeviceMapText] = React.useState('')
  const [groupText, setGroupText] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [addPlatform, setAddPlatform] = React.useState<'trae' | 'workbuddy' | 'qoder' | 'minimax'>(
    'trae',
  )
  const [scanScanning, setScanScanning] = React.useState(false)
  const [scanTrae, setScanTrae] = React.useState<CapturedTraeAccount[]>([])
  const [scanQoder, setScanQoder] = React.useState<CapturedQoderSession[]>([])
  const [scanTraeSel, setScanTraeSel] = React.useState<Set<string>>(new Set())
  const [scanQoderSel, setScanQoderSel] = React.useState<Set<string>>(new Set())
  const [scanMinimax, setScanMinimax] = React.useState<CapturedMinimaxSession[]>([])
  const [scanMinimaxSel, setScanMinimaxSel] = React.useState<Set<string>>(new Set())
  const [scanImporting, setScanImporting] = React.useState(false)
  const [scanMsg, setScanMsg] = React.useState('')

  const runSmartScan = React.useCallback(async () => {
    setScanScanning(true)
    setScanMsg('')
    const [traeRes, qoderRes, minimaxRes] = await Promise.allSettled([
      checkinCaptureJwts(),
      checkinCaptureQoder(),
      checkinCaptureMinimax(),
    ])
    const trae = traeRes.status === 'fulfilled' ? traeRes.value : []
    const qoder = qoderRes.status === 'fulfilled' ? qoderRes.value : []
    const minimax = minimaxRes.status === 'fulfilled' ? minimaxRes.value : []
    const reason = (e: unknown) => (e instanceof Error && e.message ? e.message : '未知错误')
    const failures: string[] = []
    if (traeRes.status === 'rejected') failures.push(`Trae 扫描失败：${reason(traeRes.reason)}`)
    if (qoderRes.status === 'rejected') failures.push(`Qoder 扫描失败：${reason(qoderRes.reason)}`)
    if (minimaxRes.status === 'rejected') {
      failures.push(`MiniMax 扫描失败：${reason(minimaxRes.reason)}`)
    }
    setScanTrae(trae)
    setScanQoder(qoder)
    setScanMinimax(minimax)
    setScanTraeSel(new Set(trae.filter((a) => a.jwt).map((a) => a.user_id)))
    setScanQoderSel(new Set(qoder.map((s) => s.uid || s.app_dir)))
    setScanMinimaxSel(new Set(minimax.map((m) => m.uid || m.auth_file)))
    setScanMsg(failures.join('；'))
    setScanScanning(false)
  }, [])

  React.useEffect(() => {
    if (!open || !desktop) return
    void runSmartScan()
  }, [open, desktop, runSmartScan])

  const toggleSmartSel = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    key: string,
    checked: boolean,
  ) => {
    setter((prev) => {
      const next = new Set(prev)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })
  }

  const importSmart = async () => {
    const jobs: Array<{
      name: string
      jwt: string
      device_map: Record<string, unknown>
      platform?: 'qoder' | 'minimax'
    }> = []
    for (const item of scanTrae) {
      if (!scanTraeSel.has(item.user_id)) continue
      if (!item.jwt) continue
      jobs.push({
        name: item.nickname || item.user_id,
        jwt: item.jwt,
        device_map: traeDeviceMap(item),
      })
    }
    for (const item of scanQoder) {
      const key = item.uid || item.app_dir
      if (!scanQoderSel.has(key)) continue
      jobs.push({
        name: item.nickname || item.uid || item.app_dir,
        jwt: item.access_token,
        device_map: qoderDeviceMap(item),
        platform: 'qoder',
      })
    }
    for (const item of scanMinimax) {
      const key = item.uid || item.auth_file
      if (!scanMinimaxSel.has(key)) continue
      if (!item.access_token) continue
      jobs.push({
        name: item.nickname || item.uid || item.auth_file,
        jwt: item.access_token,
        device_map: minimaxDeviceMap(item),
        platform: 'minimax',
      })
    }
    if (jobs.length === 0) return
    setScanImporting(true)
    setScanMsg('')
    let okCount = 0
    const failures: string[] = []
    for (const job of jobs) {
      try {
        await createCheckinAccount({
          name: job.name,
          jwt: job.jwt,
          device_map: job.device_map,
          group: groupFilter !== 'all' ? groupFilter : '',
          ...(job.platform ? { platform: job.platform } : {}),
        })
        okCount += 1
      } catch (e) {
        failures.push(`${job.name}: ${(e as Error).message}`)
      }
    }
    setScanImporting(false)
    if (failures.length > 0) {
      setScanMsg(failures.join('；'))
    } else {
      onOpenChange(false)
      onImported(okCount)
      await onCreated()
    }
  }

  const submitAdd = async () => {
    const trimmedName = name.trim()
    const trimmedJwt = jwt.trim()
    if (!trimmedName || !trimmedJwt) return
    let deviceMap: Record<string, unknown> = {}
    if (deviceMapText.trim()) {
      try {
        const parsed: unknown = JSON.parse(deviceMapText)
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          setFormError(t('deviceMapInvalid'))
          return
        }
        deviceMap = parsed as Record<string, unknown>
      } catch {
        setFormError(t('deviceMapInvalid'))
        return
      }
    }
    setSubmitting(true)
    setFormError(null)
    try {
      await createCheckinAccount({
        name: trimmedName,
        jwt: trimmedJwt,
        device_map: deviceMap,
        group: groupText.trim(),
        platform: addPlatform,
      })
      onOpenChange(false)
      setName('')
      setJwt('')
      setDeviceMapText('')
      setGroupText('')
      await onCreated()
    } catch (e) {
      setFormError((e as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  const renderPlatformBadge = (platform: string | undefined) => (
    <span
      className={`inline-flex items-center rounded-xl border border-stroke-default px-2 py-0.5 text-size-badge font-medium ${
        platform === 'qoder'
          ? 'border-stroke-brand-ai-soft bg-purple-500/10 text-purple-600'
          : platform === 'workbuddy'
            ? 'border-stroke-success-soft bg-emerald-500/10 text-emerald-600'
            : platform === 'minimax'
              ? 'border-stroke-success-soft bg-teal-500/10 text-teal-600'
              : platform === 'doubao'
                ? 'border-stroke-info-soft bg-sky-500/10 text-sky-600'
                : 'border-stroke-warning-soft bg-orange-500/10 text-orange-600'
      }`}
    >
      {platform === 'qoder'
        ? 'Qoder'
        : platform === 'workbuddy'
          ? 'WorkBuddy'
          : platform === 'minimax'
            ? 'MiniMax'
            : platform === 'doubao'
              ? 'Doubao'
              : 'TRAE'}
    </span>
  )

  return (
    <>
      {/* 录入对话框 */}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('addAccountTitle')}</DialogTitle>
            <DialogDescription>{t('addAccountDescription')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* 智能导入(2026-10-13):打开即自动检测本机全部平台登录态,勾选一键导入,零 token 零平台选择 */}
            {desktop ? (
              <div data-testid="smart-scan-block" className="space-y-2 rounded-md bg-muted/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-body font-medium">{t('addSmartTitle')}</p>
                  <Button
                    variant="ghost"
                    size="xs"
                    disabled={scanScanning}
                    onClick={() => void runSmartScan()}
                  >
                    {t('addSmartRescan')}
                  </Button>
                </div>
                {scanScanning ? (
                  <p className="flex items-center gap-1.5 text-label text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {t('addSmartScanning')}
                  </p>
                ) : scanTrae.length === 0 && scanQoder.length === 0 && scanMinimax.length === 0 ? (
                  <p data-testid="smart-scan-none" className="text-label text-amber-600">
                    {t('addSmartNone')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-label text-muted-foreground">{t('deviceMapProxyHint')}</p>

                    {scanTrae.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-label font-medium">
                          {t('addSmartTraeFound', { count: scanTrae.length })}
                        </p>
                        {scanTrae.map((item) => (
                          <label key={item.user_id} className="flex items-center gap-2 text-body">
                            <input
                              type="checkbox"
                              aria-label={`smartScanTrae:${item.user_id}`}
                              checked={scanTraeSel.has(item.user_id)}
                              disabled={!item.jwt}
                              onChange={(e) =>
                                toggleSmartSel(setScanTraeSel, item.user_id, e.target.checked)
                              }
                            />
                            {renderPlatformBadge('trae')}
                            <span className="font-mono">{item.nickname || item.user_id}</span>
                            {!item.jwt && (
                              <span className="text-label text-muted-foreground">
                                {item.source}
                              </span>
                            )}
                          </label>
                        ))}
                        {scanTrae.every((a) => !a.jwt) && (
                          <p className="text-label text-amber-600">{t('captureOpaqueOnly')}</p>
                        )}
                      </div>
                    )}
                    {scanQoder.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-label font-medium">
                          {t('addSmartQoderFound', { count: scanQoder.length })}
                        </p>
                        {scanQoder.map((item) => {
                          const key = item.uid || item.app_dir
                          return (
                            <label key={key} className="flex items-center gap-2 text-body">
                              <input
                                type="checkbox"
                                aria-label={`smartScanQoder:${key}`}
                                checked={scanQoderSel.has(key)}
                                onChange={(e) =>
                                  toggleSmartSel(setScanQoderSel, key, e.target.checked)
                                }
                              />
                              {renderPlatformBadge('qoder')}
                              <span className="font-mono">
                                {item.nickname || item.uid || '本机'}
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    )}
                    {scanMinimax.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-label font-medium">
                          {t('addSmartMinimaxFound', { count: scanMinimax.length })}
                        </p>
                        {scanMinimax.map((item) => {
                          const key = item.uid || item.auth_file
                          return (
                            <label key={key} className="flex items-center gap-2 text-body">
                              <input
                                type="checkbox"
                                aria-label={`smartScanMinimax:${key}`}
                                checked={scanMinimaxSel.has(key)}
                                disabled={!item.access_token}
                                onChange={(e) =>
                                  toggleSmartSel(setScanMinimaxSel, key, e.target.checked)
                                }
                              />
                              {renderPlatformBadge('minimax')}
                              <span className="font-mono">
                                {item.nickname || item.uid || '本机'}
                              </span>
                              {!item.access_token && (
                                <span className="text-label text-muted-foreground">
                                  {t('captureMinimaxNoToken')}
                                </span>
                              )}
                            </label>
                          )
                        })}
                      </div>
                    )}
                    <Button size="sm" disabled={scanImporting} onClick={() => void importSmart()}>
                      {scanImporting && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                      {scanImporting ? t('addSmartImporting') : t('addSmartImport')}
                    </Button>
                  </div>
                )}
                {scanMsg && (
                  <p data-testid="smart-scan-msg" className="text-label text-amber-600">
                    {scanMsg}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-label text-muted-foreground">{t('addSmartDesktopOnly')}</p>
            )}
            {/* 手动填写(高级):平台/名称/JWT/设备头/分组全部收进折叠区,平时不占版面 */}
            <details className="group">
              <summary className="cursor-pointer text-label text-muted-foreground">
                {t('addManualAdvanced')}
              </summary>
              <div className="mt-3 space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="checkin-platform">{t('platformLabel')}</Label>
                  <NativeSelect
                    id="checkin-platform"
                    data-testid="platform-select"
                    value={addPlatform}
                    onChange={(e) =>
                      setAddPlatform(e.target.value as 'trae' | 'workbuddy' | 'qoder' | 'minimax')
                    }
                    className="h-9 w-full rounded-md border border-stroke-default bg-background px-2 text-body"
                  >
                    <option value="trae">{t('platformTrae')}</option>
                    <option value="workbuddy">{t('platformWorkbuddy')}</option>
                    <option value="qoder">{t('platformQoder')}</option>
                    <option value="minimax">{t('platformMinimax')}</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkin-name">{t('name')}</Label>
                  <Input
                    id="checkin-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('namePlaceholder')}
                    maxLength={100}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkin-jwt">{t('jwt')}</Label>
                  <Textarea
                    id="checkin-jwt"
                    value={jwt}
                    onChange={(e) => setJwt(e.target.value)}
                    rows={4}
                    placeholder={t('jwtPlaceholder')}
                    className="w-full resize-y rounded-md border border-stroke-default bg-background p-2 text-label outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkin-device-map">{t('deviceMap')}</Label>
                  <Textarea
                    id="checkin-device-map"
                    value={deviceMapText}
                    onChange={(e) => setDeviceMapText(e.target.value)}
                    rows={3}
                    placeholder={t('deviceMapPlaceholder')}
                    className="w-full resize-y rounded-md border border-stroke-default bg-background p-2 text-label outline-none focus:outline focus:outline-2 focus:outline-offset-0 focus:outline-stroke-focus"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="checkin-group">{t('groupLabel')}</Label>
                  <Input
                    id="checkin-group"
                    value={groupText}
                    onChange={(e) => setGroupText(e.target.value)}
                    placeholder={t('groupPlaceholder')}
                    maxLength={50}
                  />
                </div>
              </div>
            </details>
            {formError && (
              <p role="alert" className="text-body text-destructive">
                {formError}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              {t('cancel')}
            </Button>
            <Button
              onClick={() => void submitAdd()}
              disabled={submitting || !name.trim() || !jwt.trim()}
            >
              {submitting && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
              {submitting ? t('submitting') : t('submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
