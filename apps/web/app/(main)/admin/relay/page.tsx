// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { toast } from 'sonner'
import {
  Server,
  Package,
  KeyRound,
  Activity,
  Coins,
  ArrowRight,
  Pencil,
  Percent,
} from 'lucide-react'

import { fetchApi } from '@/lib/api'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Button,
  Input,
  Label,
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@ihui/ui-react'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { DataTable, type Column } from '@/components/data/DataTable'
import { createNumberFormatter } from '@/lib/format'

interface ProviderDist {
  providerCode: string
  count: number
}

interface RelayStats {
  totalModels: number
  publicModels: number
  privateModels: number
  providerDistribution: ProviderDist[]
  last30dCalls: number
  last30dTokens: number
}

interface CommissionProvider {
  providerCode: string
  byokCommissionRate: number
  isEnabled: boolean
}

const STATS = [
  { key: 'totalModels' as const, label: '模型总数', icon: Package, color: 'text-primary' },
  {
    key: 'publicModels' as const,
    label: '已上架',
    icon: Server,
    color: 'text-emerald-600 dark:text-emerald-400',
  },
  { key: 'privateModels' as const, label: '未上架', icon: Server, color: 'text-muted-foreground' },
  {
    key: 'last30dCalls' as const,
    label: '近 30 天调用',
    icon: Activity,
    color: 'text-amber-600 dark:text-amber-400',
  },
]

/** 网关全部分区:此前枢纽页只链了 4 个子页,其余 15 个只能手输地址。 */
const RELAY_SUB_PAGES = [
  { href: '/admin/relay/channels', label: '渠道' },
  { href: '/admin/relay/models', label: '模型' },
  { href: '/admin/relay/key-pool', label: '密钥池' },
  { href: '/admin/relay/key-scheduling', label: '密钥调度' },
  { href: '/admin/relay/account-pool', label: '账号池' },
  { href: '/admin/relay/auth-sessions', label: '授权会话' },
  { href: '/admin/relay/discovery', label: '模型发现' },
  { href: '/admin/relay/capacity', label: '容量' },
  { href: '/admin/relay/peak-pricing', label: '峰谷定价' },
  { href: '/admin/relay/alert-rules', label: '告警规则' },
  { href: '/admin/relay/error-rules', label: '错误规则' },
  { href: '/admin/relay/data-management', label: '数据管理' },
  { href: '/admin/relay/plugins', label: '插件' },
  { href: '/admin/relay/prompt-audit', label: '提示词审计' },
  { href: '/admin/relay/tasks', label: '任务' },
  { href: '/admin/relay/user-attributes', label: '用户属性' },
  { href: '/admin/relay/enterprise', label: '企业版' },
  { href: '/admin/relay/insights', label: '洞察' },
  { href: '/admin/relay/logs', label: '日志' },
]

export default function AdminRelayOverviewPage() {
  const locale = useLocale()
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'relay', 'stats'],
    queryFn: async () => {
      const r = await fetchApi<RelayStats>('/api/admin/relay/models/stats')
      return unwrapApiResult(r)
    },
  })

  // ===== BYOK 抽成配置 =====
  const [editTarget, setEditTarget] = React.useState<CommissionProvider | null>(null)
  const [rateInput, setRateInput] = React.useState<string>('10')
  const commissionQ = useQuery({
    queryKey: ['admin', 'relay', 'commission'],
    queryFn: async () => {
      const r = await fetchApi<{ providers: CommissionProvider[] }>('/api/admin/relay/commission')
      if (!r.success) throw new Error(r.error)
      return r.data.providers
    },
  })
  const updateCommission = useMutation({
    mutationFn: async (vars: {
      providerCode: string
      rate: number
    }): Promise<{
      data: { providerCode: string; byokCommissionRate: number }
      status: number
    }> => {
      // 2026-09-09 0-5 直接 fetch 清单化迁移:改走共享 fetchApi。
      // 原豁免理由「ApiResult success 分支不携带 HTTP status」已消除——
      // 0-5 迁移为 success 分支补齐可选 status,200(更新)/201(新建)可区分。
      // 鉴权/CSRF/设备指纹/credentials(transport 默认 include)由共享层统一承担。
      // 2026-09-04 桌面端 SaaS 化:与 lib/api.ts detectApiBaseUrl 同语义——
      // Tauri 下 NEXT_PUBLIC_API_BASE_URL(桌面构建注入的线上地址)优先,
      // 未注入(本地三端联调)回退 127.0.0.1:8802;浏览器端空串即同源路径,
      // 绝对 URL 由共享层 normalizeUrl 直通,同源路径走 rewrite。
      const baseUrl =
        typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
          ? process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8802'
          : process.env.NEXT_PUBLIC_API_BASE_URL || ''
      const res = await fetchApi<{
        providerCode: string
        byokCommissionRate: number
      }>(`${baseUrl}/api/admin/relay/commission/${encodeURIComponent(vars.providerCode)}`, {
        method: 'PATCH',
        body: JSON.stringify({ byokCommissionRate: vars.rate }),
      })
      if (
        !res.success ||
        !res.data ||
        typeof res.data.providerCode !== 'string' ||
        typeof res.data.byokCommissionRate !== 'number'
      ) {
        throw new Error(res.error ?? '响应数据格式错误')
      }
      return {
        data: {
          providerCode: res.data.providerCode,
          byokCommissionRate: res.data.byokCommissionRate,
        },
        status: res.status ?? 200,
      }
    },
    onSuccess: (result) => {
      if (result.status === 201) {
        toast.success(`已为新 provider 创建默认抽成配置 (${result.data.providerCode})`)
      } else {
        toast.success(`抽成率已更新 (${result.data.providerCode})`)
      }
      setEditTarget(null)
      qc.invalidateQueries({ queryKey: ['admin', 'relay', 'commission'] })
    },
    onError: (e: Error) => toast.error(e.message || '更新失败'),
  })

  const openCommissionEdit = (p: CommissionProvider) => {
    setEditTarget(p)
    setRateInput(String(Math.round(p.byokCommissionRate * 1000) / 10))
  }
  const submitCommissionEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editTarget) return
    const pct = Number(rateInput)
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      toast.error('抽成率必须在 0~100 之间')
      return
    }
    updateCommission.mutate({ providerCode: editTarget.providerCode, rate: pct / 100 })
  }

  const numFmt = createNumberFormatter(locale)
  const stats = data ?? {
    totalModels: 0,
    publicModels: 0,
    privateModels: 0,
    providerDistribution: [],
    last30dCalls: 0,
    last30dTokens: 0,
  }
  const maxProviderCount = Math.max(1, ...stats.providerDistribution.map((p) => p.count))
  const commissionList = commissionQ.data ?? []

  const commissionColumns: Column<CommissionProvider>[] = [
    {
      key: 'providerCode',
      title: 'Provider',
      render: (p) => <span className="font-mono text-label">{p.providerCode}</span>,
    },
    {
      key: 'rate',
      title: '抽成率',
      align: 'right',
      render: (p) => (
        <span className="tabular-nums">{(p.byokCommissionRate * 100).toFixed(1)}%</span>
      ),
    },
    {
      key: 'enabled',
      title: '状态',
      render: (p) =>
        p.isEnabled ? (
          <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
            启用
          </Badge>
        ) : (
          <Badge variant="secondary">禁用</Badge>
        ),
    },
    {
      key: 'action',
      title: '操作',
      align: 'right',
      render: (p) => (
        <Button
          type="button"
          variant="outline"
          size="xs"
          className="px-2 text-label"
          onClick={() => openCommissionEdit(p)}
        >
          <Pencil className="mr-1 h-3 w-3" />
          编辑
        </Button>
      ),
    },
  ]

  return (
    <AdminPageContainer>
      <AdminPageHeading
        icon={Server}
        titleClassName="flex items-center gap-2"
        title="模型网关"
        subtitle="统一管理上游厂商模型上架、Key 池调度、动态发现审批与调用日志"
      />

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {STATS.map((s) => (
          <Card key={s.key}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between gap-2 text-label font-medium text-muted-foreground">
                <span className="min-w-0 truncate">{s.label}</span>
                <s.icon className={`h-4 w-4 shrink-0 ${s.color}`} />
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-7 w-24" />
              ) : (
                <div className={`text-display font-bold tabular-nums ${s.color}`}>
                  {numFmt.format(stats[s.key])}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 min-[1024px]:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-body">
              <Coins className="h-4 w-4 text-amber-600" />近 30 天 Token 用量
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-32" />
            ) : (
              <div className="text-display font-bold tabular-nums">
                {numFmt.format(stats.last30dTokens)}
              </div>
            )}
            <p className="mt-1 text-label text-muted-foreground">累计 prompt + completion tokens</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-body">厂商分布(已上架)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading ? (
              <Skeleton variant="list" rows={3} />
            ) : stats.providerDistribution.length === 0 ? (
              <p className="py-4 text-center text-body text-muted-foreground">暂无数据</p>
            ) : (
              stats.providerDistribution.map((p) => (
                <div key={p.providerCode} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 text-label text-muted-foreground">
                    {p.providerCode}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-xs bg-muted">
                    <div
                      className="h-full bg-primary"
                      style={{ width: `${(p.count / maxProviderCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-label tabular-nums">{p.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body">全部分区</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {RELAY_SUB_PAGES.map((s) => (
            <Button key={s.href} asChild variant="outline" size="sm">
              <Link href={s.href}>{s.label}</Link>
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-body">
            <Percent className="h-4 w-4 text-primary" />
            BYOK 平台抽成配置
          </CardTitle>
          <CardDescription className="text-label">
            用户自带 Key 调用时平台收取的服务费比例(免费 provider 不收费)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {commissionQ.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : commissionList.length === 0 ? (
            <p className="py-6 text-center text-body text-muted-foreground">
              暂无全局 provider 配置
            </p>
          ) : (
            <DataTable
              columns={commissionColumns}
              data={commissionList}
              rowKey={(p) => p.providerCode}
            />
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-4">
        {[
          {
            href: '/admin/relay/models',
            label: '模型管理',
            desc: '上下架 / 定价 / 排序',
            icon: Package,
          },
          {
            href: '/admin/relay/key-pool',
            label: 'Key 池',
            desc: '调度 / 健康检查',
            icon: KeyRound,
          },
          {
            href: '/admin/relay/discovery',
            label: '动态发现',
            desc: '上游模型审批',
            icon: Activity,
          },
          {
            href: '/admin/relay/logs',
            label: '调用日志',
            desc: '请求 / Token / 错误',
            icon: Coins,
          },
        ].map((entry) => (
          <Link
            key={entry.href}
            href={entry.href}
            className="group flex items-center justify-between rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-muted/50"
          >
            <div className="flex items-center gap-2">
              <entry.icon className="h-5 w-5 text-primary" />
              <div>
                <div className="text-body font-medium">{entry.label}</div>
                <div className="text-label text-muted-foreground">{entry.desc}</div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>

      <Dialog open={editTarget !== null} onOpenChange={(v) => !v && setEditTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>编辑 BYOK 抽成率</DialogTitle>
            <DialogDescription>
              {editTarget
                ? `设置 ${editTarget.providerCode} 的平台服务费抽成比例`
                : '设置 provider 的平台服务费抽成比例'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitCommissionEdit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="commission-rate" className="text-label">
                抽成率(%)
              </Label>
              <Input
                id="commission-rate"
                type="number"
                inputMode="decimal"
                step="0.1"
                min={0}
                max={100}
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="h-9"
              />
              <p className="text-label text-muted-foreground">
                范围 0~100,支持 1 位小数(如 10.5 表示 10.5%)
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="tertiary"
                size="sm"
                onClick={() => setEditTarget(null)}
                disabled={updateCommission.isPending}
              >
                取消
              </Button>
              <Button type="submit" size="sm" disabled={updateCommission.isPending}>
                {updateCommission.isPending ? '保存中…' : '保存'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminPageContainer>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
