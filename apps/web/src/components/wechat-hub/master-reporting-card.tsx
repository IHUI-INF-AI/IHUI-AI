// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing, Check, Clock, Loader2, Moon } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Card, CardContent, Input, Label, Switch } from '@ihui/ui-react'
import type { WechatMasterReportCategory, WechatMasterReportingPrefs } from '@ihui/types'
import { fetchWechatMasterReporting, updateWechatMasterReporting } from '@ihui/api-client'

const CATEGORY_META: Array<{
  key: WechatMasterReportCategory
  label: string
  desc: string
}> = [
  { key: 'dailyNews', label: '每日 AI 资讯', desc: '每天 8:00 推一条 AI 资讯摘要' },
  { key: 'approval', label: '审批提醒', desc: '有待您确认的审批时提醒，微信内可直接确认/拒绝' },
  { key: 'publish', label: '发布完成', desc: '内容发布任务结束后汇总结果' },
  { key: 'keepalive', label: '保活与系统告警', desc: '账号保活失败、服务异常等告警' },
  { key: 'scheduled', label: '定时任务与 7×24 值班', desc: '到点提醒、定时派活、常驻巡检失败提醒' },
  { key: 'automation', label: '自动化规则', desc: '我的自动化规则执行成功/失败后通知总管' },
  { key: 'execution', label: '总管执行与后台任务', desc: '总管执行、后台派活收口回报' },
  { key: 'siteNotice', label: '站内业务通知', desc: '站内信/系统通知同步到微信' },
  {
    key: 'wechatTransfer',
    label: '个人微信转账日报',
    desc: '每天统计收到/发出的微信转账并提醒待收款（只读本机微信，或电脑小助手只读上传当天摘要）',
  },
  {
    key: 'wechatGroupDigest',
    label: '个人微信群聊精选',
    desc: '每天从全部群聊里筛出高价值信息和 @您 的消息（只读本机微信，或电脑小助手只读上传当天摘要）',
  },
]

const QUERY_KEY = ['wechat-hub', 'master-reporting'] as const

function allCategories(enabled: boolean): Record<WechatMasterReportCategory, boolean> {
  return CATEGORY_META.reduce(
    (acc, item) => {
      acc[item.key] = enabled
      return acc
    },
    {} as Record<WechatMasterReportCategory, boolean>,
  )
}

export default function MasterReportingCard({
  embedded = false,
}: {
  /** 嵌入弹窗等自有标题容器时去掉外层卡片与重复标题。 */
  embedded?: boolean
} = {}) {
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchWechatMasterReporting,
    staleTime: 30_000,
  })
  const [draft, setDraft] = React.useState<WechatMasterReportingPrefs | null>(null)

  const saved = query.data
  React.useEffect(() => {
    if (!query.data) return
    // 后台刷新（如微信端改完后切回页面）同步新值；本地有未保存改动时不覆盖用户正在编辑的草稿。
    setDraft((prev) => {
      const savedNow = query.data
      if (prev && saved && JSON.stringify(prev) !== JSON.stringify(saved)) return prev
      return savedNow
    })
  }, [query.data, saved])

  const dirty = Boolean(draft && saved && JSON.stringify(draft) !== JSON.stringify(saved))
  const timeInvalid = Boolean(draft?.quietHoursEnabled && draft.quietStart === draft.quietEnd)
  const allEnabled = Boolean(
    draft && CATEGORY_META.every((item) => draft.categories[item.key] !== false),
  )

  const mutation = useMutation({
    mutationFn: (prefs: WechatMasterReportingPrefs) => updateWechatMasterReporting(prefs),
    onSuccess: (next) => {
      qc.setQueryData(QUERY_KEY, next)
      setDraft(next)
      toast.success('总管汇报设置已保存')
    },
    onError: (error) => {
      toast.error(error instanceof Error ? toUserFriendlyMessage(error) : '保存总管汇报设置失败')
    },
  })

  const updateCategory = (key: WechatMasterReportCategory, value: boolean) => {
    setDraft((prev) =>
      prev ? { ...prev, categories: { ...prev.categories, [key]: value } } : prev,
    )
  }

  const handleSave = () => {
    if (!draft || timeInvalid) return
    mutation.mutate(draft)
  }

  const enabledCount = draft
    ? CATEGORY_META.filter((item) => draft.categories[item.key] !== false).length
    : 0
  const actions = (
    <div className="flex shrink-0 items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!draft || allEnabled || mutation.isPending}
        onClick={() => draft && setDraft({ ...draft, categories: allCategories(true) })}
      >
        全部开启
      </Button>
      <Button
        type="button"
        size="sm"
        disabled={!dirty || !draft || timeInvalid || mutation.isPending}
        onClick={handleSave}
      >
        {mutation.isPending ? (
          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" aria-hidden />
        ) : dirty ? (
          <Check className="mr-1 h-3.5 w-3.5" aria-hidden />
        ) : null}
        {mutation.isPending ? '保存中…' : dirty ? '保存设置' : '已保存'}
      </Button>
    </div>
  )

  const content = (
    <CardContent className={embedded ? 'space-y-4 p-0' : 'space-y-4 p-4'}>
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-label text-muted-foreground">
            共 {CATEGORY_META.length} 项 · 已开启 {enabledCount} 项
          </p>
          {actions}
        </div>
      ) : (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BellRing className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="section-title-sm">总管秘书 · 汇报设置</p>
              <p className="mt-0.5 text-label text-muted-foreground">
                在一个地方决定哪些事让总管盯着并向微信汇报；关掉的只留在站内和值班汇报里，不推微信。
                微信里也可以发「/汇报」查看或临时开关。
              </p>
            </div>
          </div>
          {actions}
        </div>
      )}

      {query.isError && !draft ? (
        <div className="flex items-center gap-2 py-3 text-label text-destructive">
          <span>{query.error instanceof Error ? toUserFriendlyMessage(query.error) : '加载总管汇报设置失败'}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => void query.refetch()}>
            重试
          </Button>
        </div>
      ) : query.isLoading || !draft ? (
        <div className="flex items-center gap-2 py-3 text-label text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          加载总管汇报设置…
        </div>
      ) : (
        <>
          {query.isError ? (
            <div className="flex items-center gap-2 text-label text-destructive">
              <span>
                {query.error instanceof Error ? toUserFriendlyMessage(query.error) : '加载总管汇报设置失败'}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
              >
                重试
              </Button>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {CATEGORY_META.map((item) => {
              const enabled = draft.categories[item.key] !== false
              const switchId = `master-report-${item.key}`
              return (
                <div key={item.key} className="flex items-start justify-between gap-3 py-1">
                  <div className="min-w-0">
                    <Label htmlFor={switchId} className="cursor-pointer text-body font-medium">
                      {item.label}
                    </Label>
                    <p className="mt-0.5 text-label text-muted-foreground">{item.desc}</p>
                  </div>
                  <Switch
                    id={switchId}
                    checked={enabled}
                    aria-label={`${item.label}微信汇报`}
                    onCheckedChange={(value) => updateCategory(item.key, value)}
                  />
                </div>
              )
            })}
          </div>

          <div className="rounded-xl bg-muted/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <Label
                    htmlFor="master-report-personal-time"
                    className="cursor-pointer text-body font-medium"
                  >
                    个人微信日报时间
                  </Label>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    每天这个时间（东八区）推送「个人微信转账日报」和「个人微信群聊精选」；只读本机已登录的个人微信本地消息库，不发言、不操作支付。
                  </p>
                </div>
              </div>
              <Input
                id="master-report-personal-time"
                type="time"
                value={draft.personalWechatTime}
                onChange={(event) =>
                  setDraft((prev) =>
                    prev ? { ...prev, personalWechatTime: event.target.value } : prev,
                  )
                }
                className="h-8 w-[116px]"
              />
            </div>
          </div>

          <div className="rounded-xl bg-muted/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <Moon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <Label
                    htmlFor="master-report-quiet-enabled"
                    className="cursor-pointer text-body font-medium"
                  >
                    免打扰时段
                  </Label>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    普通汇报在这段时间静音；审批提醒与保活告警属于紧急类，仍会送达。
                  </p>
                </div>
              </div>
              <Switch
                id="master-report-quiet-enabled"
                checked={draft.quietHoursEnabled}
                aria-label="开启免打扰时段"
                onCheckedChange={(value) =>
                  setDraft((prev) => (prev ? { ...prev, quietHoursEnabled: value } : prev))
                }
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Label
                htmlFor="master-report-quiet-start"
                className="text-label text-muted-foreground"
              >
                从
              </Label>
              <Input
                id="master-report-quiet-start"
                type="time"
                value={draft.quietStart}
                disabled={!draft.quietHoursEnabled}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, quietStart: event.target.value } : prev))
                }
                className="h-8 w-[116px]"
              />
              <Label htmlFor="master-report-quiet-end" className="text-label text-muted-foreground">
                到次日/当天
              </Label>
              <Input
                id="master-report-quiet-end"
                type="time"
                value={draft.quietEnd}
                disabled={!draft.quietHoursEnabled}
                onChange={(event) =>
                  setDraft((prev) => (prev ? { ...prev, quietEnd: event.target.value } : prev))
                }
                className="h-8 w-[116px]"
              />
              <span className="text-label text-muted-foreground">（东八区时间）</span>
            </div>
            {timeInvalid ? (
              <p className="mt-2 text-label text-destructive">开始时间与结束时间不能相同。</p>
            ) : null}
          </div>
        </>
      )}
    </CardContent>
  )

  if (embedded) {
    return (
      <div data-testid="master-reporting-card" className="space-y-4">
        {content}
      </div>
    )
  }
  return <Card data-testid="master-reporting-card">{content}</Card>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
