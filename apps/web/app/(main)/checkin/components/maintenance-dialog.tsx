// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 本机维护对话框(桌面端专属):一键解决风控向导 + 设备重置 + 快照管理。
// 从 checkin/page.tsx 抽出,状态、IPC 调用与界面全部内聚,页面只保留开关。

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'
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
} from '@ihui/ui-react'
import {
  checkinAuditTraeResidual,
  checkinGetPublicIp,
  checkinOneClickResetAll,
  checkinResetDeviceIds,
  checkinSnapshotBackup,
  checkinSnapshotDelete,
  checkinSnapshotList,
  checkinSnapshotRestore,
  type CheckinResidualAuditReport,
  type CheckinSnapshotSummary,
} from '@/lib/tauri-bridge'

interface MaintenanceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function MaintenanceDialog({ open, onOpenChange }: MaintenanceDialogProps) {
  const t = useTranslations('checkinAssistant')

  const [maintBusy, setMaintBusy] = React.useState(false)
  const [maintIncludeGuid, setMaintIncludeGuid] = React.useState(false)
  const [maintIncludeBrowser, setMaintIncludeBrowser] = React.useState(false)
  const [maintDeepReset, setMaintDeepReset] = React.useState(false)
  const [maintIncludeMac, setMaintIncludeMac] = React.useState(false)

  // 一键解决风控向导(傻瓜式 3 步:重置 → 换网络 → 冷却提醒)
  const [wizardStep, setWizardStep] = React.useState<0 | 2 | 3>(0)
  const [wizardIpBefore, setWizardIpBefore] = React.useState('')
  const [wizardIpLoc, setWizardIpLoc] = React.useState('')
  const [wizardIpNow, setWizardIpNow] = React.useState('')
  const [wizardBusy, setWizardBusy] = React.useState(false)
  const [wizardMsg, setWizardMsg] = React.useState<string[]>([])
  // 残留指纹审计:重置后拿旧身份黑名单回扫 TRAE 现场,把“到底干净了没有”变成可读结论。
  const [wizardAudit, setWizardAudit] = React.useState<CheckinResidualAuditReport | null>(null)
  const [wizardAuditing, setWizardAuditing] = React.useState(false)
  const [wizardCriticalFail, setWizardCriticalFail] = React.useState(false)
  const [wizardIpFailCount, setWizardIpFailCount] = React.useState(0)
  const [lastResetAt, setLastResetAt] = React.useState<number | null>(null)
  React.useEffect(() => {
    try {
      const v = localStorage.getItem('checkin-oneclick-at')
      if (v) setLastResetAt(Number(v))
    } catch {
      /* 隐私模式降级:无提醒 */
    }
  }, [])

  const [maintReport, setMaintReport] = React.useState<string[]>([])
  const [maintError, setMaintError] = React.useState<string | null>(null)
  const [maintUserId, setMaintUserId] = React.useState('')
  const [snapshots, setSnapshots] = React.useState<CheckinSnapshotSummary[]>([])

  const refreshSnapshots = React.useCallback(async () => {
    try {
      // 防御:后端异常通道返回 undefined 时按空数组处理,不让列表渲染崩整树
      setSnapshots((await checkinSnapshotList()) ?? [])
    } catch (e) {
      setMaintError((e as Error).message)
    }
  }, [])

  // 每次打开都清空上一轮错误与报告并刷新快照,避免旧结论误导本轮判断。
  React.useEffect(() => {
    if (!open) return
    setMaintError(null)
    setMaintReport([])
    setMaintUserId('')
    void refreshSnapshots()
  }, [open, refreshSnapshots])

  // 统一 busy 闸门:动作抛错归一为 maintError,成功行进 maintReport
  const runMaintAction = async (action: () => Promise<string[]>) => {
    setMaintBusy(true)
    setMaintError(null)
    setMaintReport([])
    try {
      setMaintReport(await action())
    } catch (e) {
      setMaintError((e as Error).message)
    } finally {
      setMaintBusy(false)
    }
  }

  const resetDeviceIds = () =>
    runMaintAction(async () => {
      const report = await checkinResetDeviceIds(
        maintIncludeGuid,
        maintIncludeBrowser,
        maintDeepReset,
        maintIncludeMac,
      )
      return report.layers.map(
        (l) => `[${l.ok ? 'OK' : 'FAIL'}] L${l.layer} ${l.name}: ${l.detail}`,
      )
    })

  // 残留指纹审计:与“重置”解耦的独立动作,失败只在向导消息里落一行,不拦流程
  // (审计是**取证**不是**处置**,扫不动不代表重置没做)。
  const runResidualAudit = async () => {
    setWizardAuditing(true)
    try {
      const report = await checkinAuditTraeResidual()
      setWizardAudit(report)
      setWizardMsg((m) => [
        report.ok ? t('wizardAuditClean') : t('wizardAuditResidual', { n: report.hard_hits }),
        ...m,
      ])
    } catch {
      setWizardMsg((m) => [t('wizardAuditFail'), ...m])
    } finally {
      setWizardAuditing(false)
    }
  }

  // 一键解决风控 Step1(2026-10-16 全平台聚合):TRAE 14 层 + Qoder/WorkBuddy/MiniMax
  // 登出重置(未安装平台照实 skipped),成功即进 Step2(IP 采集失败不回退)。
  const startOneClickReset = async () => {
    setWizardBusy(true)
    setWizardMsg([])
    try {
      const all = await checkinOneClickResetAll()
      const report = all.trae
      const okCount = report.layers.filter((l) => l.ok).length
      const fails = report.layers.filter((l) => !l.ok)
      setWizardIpFailCount(0)
      // 可选层(需管理员 UAC 的 5、动浏览器的 7、动网卡的 13)失败属预期降级,不影响主体。
      const critical = fails.some((l) => ![5, 7, 13].includes(l.layer))
      setWizardCriticalFail(critical)
      const platformLines = all.platforms.map((p) => {
        const label =
          p.platform === 'qoder'
            ? 'Qoder'
            : p.platform === 'workbuddy'
              ? 'WorkBuddy'
              : p.platform === 'minimax'
                ? 'MiniMax'
                : String(p.platform) === 'doubao'
                  ? 'Doubao'
                  : 'TRAE'
        if (!p.executed) return `${label}: ${p.detail}`
        return `${label}: ${p.ok ? '✅' : '❌'} ${p.detail}`
      })
      setWizardMsg([
        t('wizardResetDone', { ok: okCount, total: report.layers.length }),
        ...platformLines,
        ...fails.map((l) => `${l.name}: ${l.detail}`),
      ])
      try {
        localStorage.setItem('checkin-oneclick-at', String(Date.now()))
        setLastResetAt(Date.now())
      } catch {
        /* 隐私模式下 localStorage 不可用,冷却提醒仅当次会话有效 */
      }
      setWizardStep(2)
      try {
        const before = await checkinGetPublicIp()
        setWizardIpBefore(before.ip)
        setWizardIpLoc(before.location)
        if (!before.location) {
          setWizardMsg((m) => [t('wizardNoLoc'), ...m])
        }
      } catch {
        setWizardMsg((m) => [t('wizardIpFetchFail'), ...m])
      }
      // 重置完就地验证:常态自动跑一次审计,用户不必另找入口确认“是否彻底”
      await runResidualAudit()
    } catch (e) {
      setMaintError((e as Error).message)
    } finally {
      setWizardBusy(false)
    }
  }

  // 一键解决风控 Step2:验证用户已换网络出口(IP 必须真的变了)
  const verifyIpChanged = async () => {
    setWizardBusy(true)
    try {
      if (!wizardIpBefore) {
        const base = await checkinGetPublicIp()
        setWizardIpBefore(base.ip)
        setWizardIpLoc(base.location)
        setWizardMsg((m) => [t('wizardRefetch', { ip: base.ip }), ...m])
        return
      }
      const now = await checkinGetPublicIp()
      setWizardIpNow(now.ip)
      if (now.ip !== wizardIpBefore) {
        setWizardIpFailCount(0)
        setWizardStep(3)
      } else {
        // IP 没变 ⇒ 计一次失败;连续 ≥3 次在界面自动高亮引导走“直接完成”旁路
        setWizardIpFailCount((c) => c + 1)
        setWizardMsg((m) => [t('wizardIpUnchanged'), ...m])
      }
    } catch (e) {
      setWizardIpFailCount((c) => c + 1)
      setWizardMsg((m) => [t('wizardIpFetchFail'), ...m])
      setMaintError((e as Error).message)
    } finally {
      setWizardBusy(false)
    }
  }

  // P0-1 旁路:用户确实无法更换网络时,允许直接跳到 Step3(进入 24h 冷却),避免单向死路
  const skipIpVerify = () => {
    setWizardIpFailCount(0)
    setWizardStep(3)
  }

  // 向导状态归零(Step3 完成后的重新开始入口)
  const restartWizard = () => {
    setWizardStep(0)
    setWizardIpBefore('')
    setWizardIpLoc('')
    setWizardIpNow('')
    setWizardMsg([])
    // P2-7:必须把上一轮审计结论也清掉,否则旧“残留/干净”结论会误导新一轮判断
    setWizardAudit(null)
    setWizardCriticalFail(false)
    setWizardIpFailCount(0)
  }

  const backupSnapshot = () =>
    runMaintAction(async () => {
      const uid = maintUserId.trim()
      if (!uid) throw new Error(t('maintUserIdRequired'))
      const report = await checkinSnapshotBackup(uid)
      await refreshSnapshots()
      return [
        t('maintBackupDone', { count: report.copied.length, missing: report.missing.length }),
        ...report.copied,
      ]
    })

  const restoreSnapshot = (uid: string) =>
    runMaintAction(async () => {
      const report = await checkinSnapshotRestore(uid)
      return [
        t('maintRestoreDone', {
          count: report.restored.length,
          missing: report.missing_in_backup.length,
        }),
        ...report.restored,
      ]
    })

  const deleteSnapshot = async (uid: string) => {
    setMaintBusy(true)
    setMaintError(null)
    try {
      await checkinSnapshotDelete(uid)
      await refreshSnapshots()
    } catch (e) {
      setMaintError((e as Error).message)
    } finally {
      setMaintBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && (maintBusy || wizardBusy)) return
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('maintTitle')}</DialogTitle>
          <DialogDescription>{t('maintDescription')}</DialogDescription>
        </DialogHeader>
        {maintError && (
          <p role="alert" className="text-body text-destructive">
            {maintError}
          </p>
        )}
        <div className="space-y-3">
          {/* 一键解决风控向导(傻瓜式主入口,2026-10-10) */}
          <div className="space-y-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
            <p className="text-body font-medium">{t('wizardTitle')}</p>
            {/* 24h 冷却常驻条:只要处于冷却期(无论哪个 Step)都显示,反复提醒“别登录” */}
            {lastResetAt && Date.now() - lastResetAt < 24 * 3600_000 && (
              <p className="text-label text-amber-700 dark:text-amber-400">
                {t('wizardCooldownActive', {
                  hours: Math.max(
                    1,
                    Math.ceil((24 * 3600_000 - (Date.now() - lastResetAt)) / 3600_000),
                  ),
                })}
              </p>
            )}
            {wizardStep === 0 && (
              <>
                <p className="text-label text-muted-foreground">{t('wizardIntro')}</p>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={wizardBusy || maintBusy}
                  onClick={() => void startOneClickReset()}
                >
                  {wizardBusy && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                  {t('wizardStart')}
                </Button>
              </>
            )}
            {wizardStep === 2 && (
              <>
                {wizardIpBefore ? (
                  <p className="text-label text-muted-foreground">
                    {wizardIpLoc
                      ? t('wizardIpBefore', { ip: wizardIpBefore, location: wizardIpLoc })
                      : t('wizardIpBeforeNoLoc', { ip: wizardIpBefore })}
                  </p>
                ) : (
                  <p className="text-label text-muted-foreground">{t('wizardRefetchHint')}</p>
                )}
                <p className="text-label text-muted-foreground">{t('wizardGuide')}</p>
                {wizardIpFailCount >= 3 && (
                  <p className="text-label font-medium text-amber-700 dark:text-amber-400">
                    {t('wizardIpFailMany')}
                  </p>
                )}
                <Button
                  size="sm"
                  disabled={wizardBusy || maintBusy}
                  onClick={() => void verifyIpChanged()}
                >
                  {wizardBusy && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                  {t('wizardVerify')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={wizardBusy || maintBusy}
                  onClick={skipIpVerify}
                >
                  {t('wizardSkipIp')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={wizardBusy || wizardAuditing || maintBusy}
                  onClick={() => void runResidualAudit()}
                >
                  {wizardAuditing && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                  {t('wizardAuditRerun')}
                </Button>
              </>
            )}
            {wizardStep === 3 && (
              <>
                <p className="text-label text-green-600 dark:text-green-400">
                  {t('wizardIpChanged', { ip: wizardIpNow })}
                </p>
                <p className="text-label text-muted-foreground">{t('wizardCooldown')}</p>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={wizardBusy || wizardAuditing || maintBusy}
                  onClick={restartWizard}
                >
                  {t('wizardRestart')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={wizardBusy || wizardAuditing || maintBusy}
                  onClick={() => void runResidualAudit()}
                >
                  {wizardAuditing && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                  {t('wizardAuditRerun')}
                </Button>
              </>
            )}
            {wizardMsg.length > 0 && (
              <pre className="max-h-24 overflow-y-auto rounded bg-muted p-2 text-label">
                {wizardMsg.join('\n')}
              </pre>
            )}
            {/* 残留指纹审计面板:只在真的扫过之后出现(未扫过时 wizardAudit 为 null) */}
            {wizardAudit && (
              <div className="space-y-1 rounded border border-stroke-subtle bg-background p-2">
                <p className="text-label font-medium">{t('wizardAuditTitle')}</p>
                {wizardAuditing && (
                  <p className="text-label text-muted-foreground">{t('wizardAuditScanning')}</p>
                )}
                <p className="text-label text-muted-foreground">
                  {t('wizardAuditScope', {
                    files: wizardAudit.scanned_files,
                    mb: Math.round(wizardAudit.scanned_mb * 10) / 10,
                    sites: wizardAudit.sites_present,
                  })}
                </p>
                {wizardAudit.blacklist_size === 0 ? (
                  <p className="text-label text-muted-foreground">
                    {t('wizardAuditNoHistory')}
                  </p>
                ) : wizardAudit.ok ? (
                  <p className="text-label text-green-600 dark:text-green-400">
                    {t('wizardAuditClean')}
                  </p>
                ) : (
                  <p className="text-label text-amber-600 dark:text-amber-400">
                    {t('wizardAuditResidual', { n: wizardAudit.hard_hits })}
                  </p>
                )}
                {!wizardAudit.ok && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={wizardBusy || wizardAuditing || maintBusy}
                    onClick={() => void startOneClickReset()}
                  >
                    {wizardBusy && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                    {t('wizardResidualReclean')}
                  </Button>
                )}
                {wizardAudit.hard_hit_files.length > 0 && (
                  <ul className="space-y-0.5 text-label">
                    {wizardAudit.hard_hit_files.slice(0, 8).map((hit) => (
                      <li key={hit.file} className="truncate font-mono">
                        {hit.file} ×{hit.count} {hit.sample}
                      </li>
                    ))}
                  </ul>
                )}
                {wizardAudit.suspect_hits > 0 && (
                  <p className="text-label text-amber-600 dark:text-amber-400">
                    {t('wizardAuditSuspect', { n: wizardAudit.suspect_hits })}
                  </p>
                )}
                {wizardAudit.registry.length > 0 && (
                  <details className="text-label">
                    <summary className="cursor-pointer text-muted-foreground">
                      {t('wizardAuditRegistry')}
                    </summary>
                    <pre className="max-h-24 overflow-y-auto rounded bg-muted p-2">
                      {wizardAudit.registry.join('\n')}
                    </pre>
                  </details>
                )}
                {wizardAudit.hardware.length > 0 && (
                  <details className="text-label">
                    <summary className="cursor-pointer text-muted-foreground">
                      {t('wizardAuditHardware')}
                    </summary>
                    <pre className="max-h-24 overflow-y-auto rounded bg-muted p-2">
                      {wizardAudit.hardware.join('\n')}
                    </pre>
                  </details>
                )}
              </div>
            )}
            {wizardStep === 2 &&
              (wizardCriticalFail ? (
                <p className="text-label font-medium text-destructive">
                  {t('wizardCriticalFailNote')}
                </p>
              ) : (
                <p className="text-label text-muted-foreground">{t('wizardOptionalNote')}</p>
              ))}
          </div>
          <div>
            <Label htmlFor="checkin-maint-user-id">{t('maintUserIdLabel')}</Label>
            <Input
              id="checkin-maint-user-id"
              value={maintUserId}
              onChange={(e) => setMaintUserId(e.target.value)}
              placeholder="user_id"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="destructive"
              size="sm"
              disabled={maintBusy || wizardBusy}
              onClick={() => void resetDeviceIds()}
            >
              {t('maintReset')}
            </Button>
            <label className="flex items-center gap-1 text-label text-muted-foreground">
              <input
                type="checkbox"
                disabled={maintBusy || wizardBusy}
                checked={maintIncludeGuid}
                onChange={(e) => setMaintIncludeGuid(e.target.checked)}
              />
              {t('maintIncludeGuid')}
            </label>
            <label className="flex items-center gap-1 text-label text-muted-foreground">
              <input
                type="checkbox"
                disabled={maintBusy || wizardBusy}
                checked={maintIncludeBrowser}
                onChange={(e) => setMaintIncludeBrowser(e.target.checked)}
              />
              {t('maintIncludeBrowser')}
            </label>
            <label className="flex items-center gap-1 text-label text-muted-foreground">
              <input
                type="checkbox"
                disabled={maintBusy || wizardBusy}
                checked={maintDeepReset}
                onChange={(e) => setMaintDeepReset(e.target.checked)}
              />
              {t('maintDeepReset')}
            </label>
            <label className="flex items-center gap-1 text-label text-muted-foreground">
              <input
                type="checkbox"
                disabled={maintBusy || wizardBusy}
                checked={maintIncludeMac}
                onChange={(e) => setMaintIncludeMac(e.target.checked)}
              />
              {t('maintIncludeMac')}
            </label>
            <Button
              variant="outline"
              size="sm"
              disabled={maintBusy}
              onClick={() => void backupSnapshot()}
            >
              {t('maintBackup')}
            </Button>
          </div>
          {maintReport.length > 0 && (
            <pre className="max-h-40 overflow-y-auto rounded bg-muted p-2 text-label">
              {maintReport.join('\n')}
            </pre>
          )}
          <div>
            <p className="mb-1 text-body font-medium">{t('snapshotsTitle')}</p>
            {snapshots.length === 0 ? (
              <p className="text-label text-muted-foreground">{t('snapshotsEmpty')}</p>
            ) : (
              <ul className="space-y-1">
                {snapshots.map((s) => (
                  <li
                    key={s.user_id}
                    className="flex items-center justify-between gap-2 text-body"
                  >
                    <span className="truncate font-mono text-label">{s.user_id}</span>
                    <span className="text-label text-muted-foreground">{s.kinds.length}</span>
                    <span className="flex shrink-0 gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={maintBusy}
                        onClick={() => void restoreSnapshot(s.user_id)}
                      >
                        {t('maintRestore')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={maintBusy}
                        onClick={() => void deleteSnapshot(s.user_id)}
                      >
                        {t('maintDelete')}
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t('maintClose')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
