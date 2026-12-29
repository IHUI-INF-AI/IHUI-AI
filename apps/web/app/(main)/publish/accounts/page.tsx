// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { AlertCircle, ChevronDown } from '@/components/icons/lucide-safe'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  Plus,
  Pencil,
  CheckCircle2,
  QrCode,
  Upload,
  ShieldCheck,
  Wrench,
  FolderKanban,
  KeyRound,
  CloudUpload,
} from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  Input,
  Label,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { getAccountsHealthSummary, type CookieHealthInfo } from '@ihui/api-client'
import { PLATFORM_KEY } from '../helpers'
import { usePublishAccounts, type PublishAccount } from '@/hooks/use-publish-accounts'
import { PlatformIcon } from '@/components/publish/platform-icon'
import {
  PLATFORM_SCHEMAS,
  PLATFORM_TIER_LABELS,
  PLATFORM_TIERS,
  SCAN_LOGIN_BLOCKED_HINT,
  getPlatformSchema,
  isFormLoginPlatform,
  isScanLoginBlocked,
  normalizeCredentials,
  platformTierOf,
  sortByPlatformTier,
} from '@/lib/publish/platform-schemas'
import { isSamePlatformName, splitDisplayNameParts } from '@/lib/publish/display-name'
import { Dropdown, type DropdownItem } from '@/components/feedback'
import { RiskBadge, type RiskLevel } from '@/components/publish/RiskBadge'
import { CookieHealthIndicator } from '@/components/publish/CookieHealthIndicator'
import { CookieAutoRefreshChip } from '@/components/publish/CookieAutoRefreshChip'
// 2026-10-26:账号保活中心(三条保活线的统一健康度面板,替代"只有 Cookie 一行小字")
import { PageShell } from '@/components/common'

/** 账号保活中心与分组管理按需分包,账号列表首屏不再打包两块重面板。 */
const KeepaliveCenterPanel = dynamic(
  () => import('@/components/publish/KeepaliveCenterPanel').then((m) => m.KeepaliveCenterPanel),
  { loading: () => null },
)
const AccountGroupManager = dynamic(
  () => import('@/components/publish/AccountGroupManager').then((m) => m.AccountGroupManager),
  { loading: () => null },
)

/** 扫码登录/批量扫码/批量导入弹窗仅在打开时渲染:按需分包,账号列表首屏不再下载三套重弹窗。 */
const ScanLoginDialog = dynamic(() => import('./ScanLoginDialog').then((m) => m.ScanLoginDialog), {
  loading: () => null,
})
const BatchScanLoginDialog = dynamic(
  () => import('./BatchScanLoginDialog').then((m) => m.BatchScanLoginDialog),
  { loading: () => null },
)
const BatchImportDialog = dynamic(
  () => import('@/components/publish/BatchImportDialog').then((m) => m.BatchImportDialog),
  { loading: () => null },
)
/** 凭据填写向导跟随新增/编辑弹窗按需加载,不在账号列表首屏打包平台表单。 */
const CredentialGuide = dynamic(
  () => import('@/components/publish/CredentialGuide').then((m) => m.CredentialGuide),
  { loading: () => null },
)

/** 扩展 PublishAccount 加入风控字段(API 暂未返回时 riskLevel 为 undefined → 显示"未评估") */
interface AccountWithRisk extends PublishAccount {
  readonly riskScore?: number
  readonly riskLevel?: RiskLevel
  readonly cooldownRemaining?: number
}

/** 风控展示字段(与 AccountWithRisk 对齐,拉取失败时保持"未评估") */
interface RiskView {
  readonly score: number
  readonly level: RiskLevel
  readonly cooldownRemaining?: number
}

// 账号卡片操作按钮统一样式:淡底色 + 细描边、无投影,悬停时显现浅投影
const CARD_ACTION_CLS = 'border border-line-container bg-muted/40 shadow-none hover:bg-muted/60'

const STATUS_STYLE: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  disabled: 'bg-muted text-muted-foreground',
  expired: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  // 凭证已清除待重扫:琥珀色提示,与"人工禁用"的灰底区分开
  cleared: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
}
const ACCOUNTS_STATUS_KEY: Record<PublishAccount['status'], string> = {
  active: 'accounts.statusActive',
  disabled: 'accounts.statusDisabled',
  expired: 'accounts.statusExpired',
}

export default function AccountsPage() {
  const t = useTranslations('publish')
  const tc = useTranslations('common')
  const {
    accounts,
    loading,
    saving,
    verifyingId,
    batchVerifying,
    create,
    update,
    verify,
    remove,
    batchVerify,
    reload,
  } = usePublishAccounts()
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<PublishAccount | null>(null)
  const [form, setForm] = React.useState({ platform: 'zhihu', nickname: '' })
  const [credentials, setCredentials] = React.useState<Record<string, string>>({})
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deleteTarget, setDeleteTarget] = React.useState<PublishAccount | null>(null)
  const [scanOpen, setScanOpen] = React.useState(false)
  const [scanDefaultPlatform, setScanDefaultPlatform] = React.useState<string | undefined>(
    undefined,
  )
  /** 账号池定点重登:从某张账号卡进入时带上账号 id,成功后只回写这一行。 */
  const [scanAccountId, setScanAccountId] = React.useState<number | undefined>(undefined)
  const [batchOpen, setBatchOpen] = React.useState(false)
  const [riskMap, setRiskMap] = React.useState<Record<number, RiskView>>({})
  const [healthMap, setHealthMap] = React.useState<Record<number, CookieHealthInfo>>({})
  // 2026-12-05:被点了"但扫码发布不通"的平台,用来就地显示原因(不弹原生窗口、不隐藏平台)
  const [scanBlockedPlatform, setScanBlockedPlatform] = React.useState<string | null>(null)

  const pendingPlatforms = React.useMemo(() => {
    const configured = new Set(accounts.map((a) => a.platform))
    // 2026-12-05:按权重档位排序(只排不藏)——一键扫码队列因此先走高权重平台,
    // 未配置的平台一个不少地留在清单里,用户不会以为我们没接。
    return sortByPlatformTier(PLATFORM_SCHEMAS.filter((s) => !configured.has(s.platformId)))
  }, [accounts])

  // 一键扫码登录队列:未配置平台按 schema 顺序串行扫码
  const [quickScanOpen, setQuickScanOpen] = React.useState(false)
  // 2026-12-05:扫码发不出去的平台(目前只有 youtube)不进一键队列,
  // 否则整条队列会卡在一个扫完也发不出去的平台上。
  const quickScanQueue = React.useMemo(
    () =>
      pendingPlatforms
        .map((s) => s.platformId)
        .filter((id) => !isScanLoginBlocked(id) && !isFormLoginPlatform(id)),
    [pendingPlatforms],
  )

  // 风控评分 + Cookie 健康度:一次批量拉取(失败静默,保持"未评估")。
  // 原先按账号数并行扇出 —— 生产实测 19 个账号即 38 次/屏、叠加轮询 ~163 次/分钟,
  // 单独这一页就能越过服务端 200 次/分钟的 IP 封禁阈值(2026-09-23 事故)。
  React.useEffect(() => {
    if (accounts.length === 0) {
      setRiskMap({})
      setHealthMap({})
      return
    }
    let cancelled = false
    void getAccountsHealthSummary().then((r) => {
      if (cancelled || !r.success || !r.data) return
      const nextRisk: Record<number, RiskView> = {}
      const nextHealth: Record<number, CookieHealthInfo> = {}
      for (const item of r.data.items) {
        nextRisk[item.accountId] = {
          score: item.risk.score,
          level: item.risk.level,
          cooldownRemaining: item.risk.cooldownRemaining,
        }
        nextHealth[item.accountId] = item.cookieHealth
      }
      setRiskMap(nextRisk)
      setHealthMap(nextHealth)
    })
    return () => {
      cancelled = true
    }
  }, [accounts])

  function openAdd(platformId?: string) {
    setEditing(null)
    setForm({ platform: platformId ?? 'zhihu', nickname: '' })
    setCredentials({})
    setDialogOpen(true)
  }
  function openEdit(a: PublishAccount) {
    setEditing(a)
    setForm({ platform: a.platform, nickname: a.displayName })
    setCredentials(normalizeCredentials(a.credentials))
    setDialogOpen(true)
  }
  function openScanLogin(platform?: string, accountId?: number) {
    // 2026-12-05:扫码完成不了发布的平台,不打开扫码窗,就地说明原因
    if (platform && isScanLoginBlocked(platform)) {
      setScanBlockedPlatform(platform)
      return
    }
    setScanBlockedPlatform(null)
    setScanDefaultPlatform(platform)
    setScanAccountId(accountId)
    setScanOpen(true)
  }

  // 2026-12-05:从发布页"未接入平台"跳过来时带 ?platform=xxx——落地即打开该平台的扫码窗，
  // 并把参数抹掉，防止刷新或返回时又弹一次。等 loading 结束再触发，避免账号列表还没就绪。
  React.useEffect(() => {
    if (loading) return
    const wanted = new URLSearchParams(window.location.search).get('platform')?.trim()
    if (!wanted || !getPlatformSchema(wanted)) return
    window.history.replaceState(null, '', window.location.pathname)
    if (isScanLoginBlocked(wanted)) {
      setScanBlockedPlatform(wanted)
      return
    }
    setScanDefaultPlatform(wanted)
    setScanAccountId(undefined)
    setScanOpen(true)
  }, [loading])
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const input = { platform: form.platform, displayName: form.nickname, credentials }
    const ok = editing ? await update(editing.id, input) : await create(input)
    if (ok) setDialogOpen(false)
  }
  async function confirmDelete() {
    if (!deleteTarget) return
    const ok = await remove(deleteTarget.id)
    if (ok) {
      setDeleteOpen(false)
      setDeleteTarget(null)
    }
  }

  return (
    <PageShell className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{t('accounts.title')}</h2>
          <p className="text-label text-muted-foreground">{t('accounts.subtitle')}</p>
          {/* 2026-09-29:Cookie 自动保活状态一行(守护跑在 ai-service,这里只读 stats) */}
          <CookieAutoRefreshChip />
        </div>
        <div className="flex gap-2">
          {/* 2026-11-25:账号池入口(统一管理/永久保活/自动取号) */}
          <Link href="/publish/account-pool">
            <Button size="sm" variant="outline">
              <FolderKanban className="h-4 w-4" />
              账号池
            </Button>
          </Link>
          {/* 2026-09-07:次要功能收纳进"开发者"下拉,头部只保留高频操作 */}
          <Dropdown
            trigger={
              <Button size="sm" variant="outline">
                <Wrench className="h-4 w-4" />
                {t('accounts.developer')}
                <ChevronDown className="h-4 w-4" />
              </Button>
            }
            items={
              [
                {
                  key: 'scanLogin',
                  label: t('accounts.scanLogin'),
                  icon: QrCode,
                  onSelect: () => openScanLogin(),
                },
                {
                  // 2026-09-07:扫码登录为主要添加方式,"添加账号"按钮直达扫码,
                  // 专业凭证配置作为高级入口收纳在此
                  key: 'manualAdd',
                  label: t('accounts.manualAdd'),
                  icon: KeyRound,
                  onSelect: () => openAdd(),
                },
                {
                  key: 'batchImport',
                  label: t('accounts.batchImport'),
                  icon: Upload,
                  onSelect: () => setBatchOpen(true),
                },
                {
                  key: 'batchVerify',
                  label: t('accounts.batchVerify'),
                  icon: ShieldCheck,
                  disabled: batchVerifying || accounts.length === 0,
                  onSelect: () => void batchVerify(),
                },
                {
                  key: 'manageGroups',
                  label: t('accounts.manageGroups'),
                  icon: FolderKanban,
                  disabled: loading || accounts.length === 0,
                  onSelect: () =>
                    document.getElementById('account-groups')?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    }),
                },
              ] satisfies DropdownItem[]
            }
          />
          {/* 2026-09-07:添加账号以扫码登录为主,避免普通用户面对专业凭证配置 */}
          <Button size="sm" onClick={() => openScanLogin()}>
            <Plus className="h-4 w-4" />
            {t('accounts.add')}
          </Button>
        </div>
      </div>

      {/* 2026-10-26:账号保活中心 —— Cookie 探活 / 密钥到期 / 签到凭证统一健康度。
          未启用时显式说明缺哪个配置键(不假装开启);全绿时只留一行"全部正常"。 */}
      <KeepaliveCenterPanel />

      {!loading && pendingPlatforms.length > 0 && (
        <div className="rounded-md bg-orange-500/5 p-3">
          <div className="mb-1.5 flex items-center gap-2">
            <Button
              variant="warning"
              type="button"
              onClick={() => setQuickScanOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-label font-semibold shadow-elevation-sm transition-colors"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{t('accounts.batchScanBtn')}</span>
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-md bg-white/20 px-1 text-size-badge font-semibold leading-none tabular-nums">
                {quickScanQueue.length}
              </span>
            </Button>
            <span className="text-label font-medium text-orange-600 dark:text-orange-400">
              待配置平台 — 也可点击下方平台逐个配置
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {pendingPlatforms.map((s) => {
              // 2026-12-05:扫码发布不通的平台仍然完整展示(只排不藏),只把入口措辞改成"需官方授权"
              const blocked = isScanLoginBlocked(s.platformId)
              return (
                <Button
                  variant="bare"
                  key={s.platformId}
                  type="button"
                  onClick={() => openScanLogin(s.platformId)}
                  className="h-auto inline-flex items-center gap-1 rounded-md border border-line-container bg-background px-2 py-1 text-label hover:bg-accent"
                >
                  <span className="font-medium">{s.platformName}</span>
                  <span
                    className="rounded-md bg-muted px-1 text-size-badge font-semibold leading-4 text-muted-foreground tabular-nums"
                    aria-label={`${platformTierOf(s.platformId)} 档 ${PLATFORM_TIER_LABELS[platformTierOf(s.platformId) as 1 | 2 | 3 | 4] ?? ''}`}
                  >
                    {platformTierOf(s.platformId)}档
                  </span>
                  <span className="text-muted-foreground">{blocked ? '需官方授权' : '+ 配置'}</span>
                </Button>
              )
            })}
          </div>
          {scanBlockedPlatform && (
            <div className="mt-2 flex flex-wrap items-start gap-x-2 gap-y-1 rounded-md bg-amber-500/10 px-2 py-1.5 text-label text-amber-700 dark:text-amber-300">
              <span className="font-semibold">
                {getPlatformSchema(scanBlockedPlatform)?.platformName ?? scanBlockedPlatform}{' '}
                暂不支持扫码发布
              </span>
              <span className="min-w-0 flex-1">{SCAN_LOGIN_BLOCKED_HINT}</span>
              <Button
                variant="bare"
                size="auto"
                type="button"
                onClick={() => setScanBlockedPlatform(null)}
                className="shrink-0 rounded-md px-1 font-medium hover:underline"
              >
                知道了
              </Button>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
        </div>
      ) : accounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8">
          <AlertCircle className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('accounts.noAccounts')}</p>
          <Button size="sm" variant="outline" onClick={() => openScanLogin()}>
            <Plus className="h-4 w-4" />
            {t('accounts.add')}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3 xl:grid-cols-3">
          {/* 2026-12-05:账号卡片按平台权重档位排序,高权重在最前;账号一个不少全展示 */}
          {[...accounts]
            .sort((a, b) => {
              const ta = PLATFORM_TIERS[a.platform] ?? 9
              const tb = PLATFORM_TIERS[b.platform] ?? 9
              return ta - tb
            })
            .map((a) => {
              const schema = getPlatformSchema(a.platform)
              const isVerifying = verifyingId === a.id
              const nameParts = splitDisplayNameParts(a.displayName)
              const risk = riskMap[a.id]
              const acc: AccountWithRisk = {
                ...a,
                ...(risk
                  ? {
                      riskScore: risk.score,
                      riskLevel: risk.level,
                      cooldownRemaining: risk.cooldownRemaining,
                    }
                  : {}),
              }
              const inCooldown = (acc.cooldownRemaining ?? 0) > 0
              return (
                <Card key={a.id} className={cn(inCooldown && 'opacity-60')}>
                  <CardContent className="min-[640px]:p-3 space-y-3 p-3">
                    {(() => {
                      // 头部:图标在左,右侧两行(第一行主名+补充信息,第二行徽章);
                      // 主名与平台名指向同一平台(如 "B站" vs "哔哩哔哩")时不重复显示平台名
                      const platformLabel =
                        schema?.platformName ?? t(PLATFORM_KEY[a.platform] ?? 'platforms.unknown')
                      const dup = isSamePlatformName(nameParts.name, platformLabel)
                      const subtitle = [dup ? '' : platformLabel, nameParts.suffix]
                        .filter(Boolean)
                        .join(' · ')
                      return (
                        <div className="flex min-w-0 items-start gap-2">
                          <PlatformIcon
                            platform={a.platform}
                            platformName={schema?.platformName ?? a.platform}
                            size={44}
                          />
                          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-body font-medium">
                                {nameParts.name || a.displayName}
                              </span>
                              {subtitle ? (
                                <span className="truncate text-label text-muted-foreground">
                                  {subtitle}
                                </span>
                              ) : null}
                              {/* 刷新 Cookie 按钮:紧跟补充信息右侧 */}
                              <CookieHealthIndicator
                                accountId={a.id}
                                variant="button"
                                onRefreshed={() => void reload()}
                              />
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(() => {
                                // status='disabled' 且凭证已清空 ⇒ "凭证已清除待重扫",
                                // 不是平台禁用,避免用户误解(2026-09-27 混包凭证处置的用户反馈)
                                const cleared =
                                  a.status === 'disabled' && a.hasCredentials === false
                                const statusStyle = cleared
                                  ? STATUS_STYLE.cleared
                                  : (STATUS_STYLE[a.status] ?? STATUS_STYLE.disabled)
                                const statusLabel = cleared
                                  ? t('accounts.statusCleared')
                                  : t(ACCOUNTS_STATUS_KEY[a.status] ?? 'accounts.statusUnknown')
                                return (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span
                                        className={cn(
                                          'shrink-0 rounded-md px-1.5 py-0.5 text-size-badge font-medium',
                                          statusStyle,
                                        )}
                                      >
                                        {statusLabel}
                                      </span>
                                    </TooltipTrigger>
                                    {cleared ? (
                                      <TooltipContent className="max-w-56">
                                        {t('accounts.statusClearedTip')}
                                      </TooltipContent>
                                    ) : null}
                                  </Tooltip>
                                )
                              })()}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="inline-flex shrink-0 cursor-default items-center gap-1 rounded-md bg-sky-500/10 px-1.5 py-0.5 text-size-badge font-medium text-sky-600 dark:text-sky-400">
                                    <CloudUpload className="h-2.5 w-2.5" aria-hidden="true" />
                                    {t('accounts.cloudCred')}
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-56">
                                  {t('accounts.cloudCredTip')}
                                </TooltipContent>
                              </Tooltip>
                              {acc.riskLevel ? (
                                <RiskBadge
                                  riskScore={acc.riskScore ?? 0}
                                  riskLevel={acc.riskLevel}
                                  cooldownRemaining={acc.cooldownRemaining}
                                  size="sm"
                                />
                              ) : (
                                <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-size-badge font-medium text-muted-foreground">
                                  {t('riskNotEvaluated')}
                                </span>
                              )}
                              <CookieHealthIndicator
                                accountId={a.id}
                                compact={false}
                                variant="badge"
                                managed
                                health={healthMap[a.id]}
                              />
                            </div>
                          </div>
                        </div>
                      )
                    })()}
                    <div className="grid grid-cols-2 gap-1.5">
                      <Button
                        size="xs"
                        variant="ghost"
                        className={CARD_ACTION_CLS}
                        onClick={() => verify(a.id)}
                        disabled={isVerifying}
                      >
                        {isVerifying ? (
                          <Loading iconOnly size="md" className="h-3 w-3" />
                        ) : (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {t('accounts.verify')}
                      </Button>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="xs"
                            variant="ghost"
                            className={CARD_ACTION_CLS}
                            onClick={() => openScanLogin(a.platform, a.id)}
                          >
                            <QrCode className="h-3 w-3" />
                            {isFormLoginPlatform(a.platform) ? '登录' : t('accounts.scan')}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          {isFormLoginPlatform(a.platform)
                            ? '网易号仅支持邮箱密码或手机验证码登录'
                            : t('accounts.scanLoginHint')}
                        </TooltipContent>
                      </Tooltip>
                      <Button
                        size="xs"
                        variant="ghost"
                        className={CARD_ACTION_CLS}
                        onClick={() => openEdit(a)}
                      >
                        <Pencil className="h-3 w-3" />
                        {t('accounts.edit')}
                      </Button>
                      <RowDeleteButton
                        size="xs"
                        variant="ghost"
                        className={cn(CARD_ACTION_CLS, 'text-destructive hover:text-destructive')}
                        onClick={() => {
                          setDeleteTarget(a)
                          setDeleteOpen(true)
                        }}
                        tone="default"
                        iconClassName="h-3 w-3"
                      >
                        {t('accounts.delete')}
                      </RowDeleteButton>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
        </div>
      )}

      {!loading && accounts.length > 0 && (
        <div id="account-groups">
          <AccountGroupManager accounts={accounts} />
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(o) => !saving && setDialogOpen(o)}>
        <DialogContent className="min-[640px]:max-w-lg">
          <form onSubmit={submit} className="space-y-3">
            <DialogHeader>
              <DialogTitle>{editing ? t('accounts.edit') : t('accounts.add')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-1">
              <Label className="text-label">{t('accounts.platform')}</Label>
              <Select
                value={form.platform}
                onValueChange={(v) => {
                  setForm({ ...form, platform: v })
                  setCredentials({})
                }}
                disabled={!!editing}
              >
                <SelectTrigger className="h-8 text-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {/* 2026-12-05:按权重档位排序,全部可见可配;标签让用户一眼看出优先级 */}
                  {sortByPlatformTier(PLATFORM_SCHEMAS).map((s) => (
                    <SelectItem key={s.platformId} value={s.platformId}>
                      <span className="flex items-center gap-2">
                        {s.platformName}
                        <span className="text-caption text-muted-foreground">
                          {PLATFORM_TIER_LABELS[PLATFORM_TIERS[s.platformId] ?? 4]}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-label">{t('accounts.nickname')}</Label>
              <Input
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                required
                className="h-8 text-label"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-label">{t('accounts.credentials')}</Label>
              {dialogOpen ? (
                <CredentialGuide
                  platformId={form.platform}
                  value={credentials}
                  onChange={setCredentials}
                  disabled={saving}
                />
              ) : null}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="tertiary"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                {tc('cancel')}
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loading iconOnly size="md" className="h-4 w-4" />}
                {editing ? tc('save') : tc('create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('accounts.delete')}</DialogTitle>
          </DialogHeader>
          <p className="text-body text-muted-foreground">{t('accounts.deleteConfirm')}</p>
          <DialogFooter>
            <Button variant="tertiary" onClick={() => setDeleteOpen(false)}>
              {tc('cancel')}
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              {tc('confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {scanOpen ? (
        <ScanLoginDialog
          open={scanOpen}
          onOpenChange={setScanOpen}
          onSuccess={() => void reload()}
          defaultPlatform={scanDefaultPlatform}
          accountId={scanAccountId}
        />
      ) : null}

      {quickScanOpen ? (
        <BatchScanLoginDialog
          open={quickScanOpen}
          onOpenChange={setQuickScanOpen}
          onSuccess={() => void reload()}
          queuePlatforms={quickScanQueue}
        />
      ) : null}

      {batchOpen ? (
        <BatchImportDialog
          open={batchOpen}
          onOpenChange={setBatchOpen}
          onSuccess={() => void reload()}
        />
      ) : null}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
