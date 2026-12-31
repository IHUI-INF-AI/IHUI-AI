// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Switch,
} from '@ihui/ui-react'
import type { WechatAutoReplyRuleView } from '@ihui/types'
import { cn } from '@/lib/utils'
import AutoReplyPreview from './AutoReplyPreview'
import AutoReplyRuleForm from './AutoReplyRuleForm'
import { wechatHubApi } from './wechat-hub-api'

type TFn = (key: string, values?: Record<string, string | number>) => string

export default function AutoReplyPanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatAutoReply') as unknown as TFn
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [showForm, setShowForm] = React.useState(false)

  const rulesQuery = useQuery({
    queryKey: ['wechat-hub', 'auto-reply-rules', accountId],
    queryFn: () => wechatHubApi.autoReplyRules(accountId),
    refetchInterval: 30_000,
  })
  const rules = rulesQuery.data ?? []
  const selected = rules.find((item) => item.id === selectedId) ?? null

  const toggleMutation = useMutation({
    mutationFn: (input: { rule: WechatAutoReplyRuleView; enabled: boolean }) =>
      wechatHubApi.updateAutoReplyRule(accountId, input.rule.id, { enabled: input.enabled }),
    onSuccess: () => void rulesQuery.refetch(),
  })

  return (
    <div className="grid grid-cols-1 gap-3 min-[1100px]:grid-cols-[360px_1fr]">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-body">{t('title')}</CardTitle>
          <CardDescription>{t('desc')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={() => {
              setSelectedId(null)
              setShowForm(true)
            }}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            {t('newRule')}
          </Button>
          {rulesQuery.isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 py-4 text-body text-muted-foreground">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('loading')}
            </div>
          ) : rules.length === 0 ? (
            <p className="font-[weight:inherit] py-4 text-body text-muted-foreground">
              {t('empty')}
            </p>
          ) : (
            <div className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-md px-2 py-2 transition-colors',
                    selectedId === rule.id ? 'bg-muted text-foreground' : 'hover:bg-muted/60',
                  )}
                >
                  <Button
                    variant="ghost"
                    size="auto"
                    type="button"
                    onClick={() => {
                      setSelectedId(rule.id)
                      setShowForm(true)
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-body font-medium">{rule.name}</span>
                    <span className="font-[weight:inherit] mt-0.5 block truncate text-label text-muted-foreground">
                      {rule.matchType === 'agent' ? t('agentReply') : rule.matchType} ·{' '}
                      {rule.keywords.join(' / ') ||
                        (rule.matchType === 'agent' ? t('allMessages') : t('noKeywords'))}
                    </span>
                  </Button>
                  <Switch
                    checked={rule.enabled}
                    size="sm"
                    onCheckedChange={(enabled) => toggleMutation.mutate({ rule, enabled })}
                    aria-label={t('enableAria', { name: rule.name })}
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="space-y-3">
        <AutoReplyRuleForm
          accountId={accountId}
          rule={selected}
          visible={showForm}
          onSaved={(rule) => {
            setSelectedId(rule.id)
            setShowForm(true)
            void rulesQuery.refetch()
          }}
          onDeleted={() => {
            setSelectedId(null)
            setShowForm(false)
            void rulesQuery.refetch()
          }}
        />
        {selected?.matchType === 'agent' ? (
          <AutoReplyPreview key={selected.id} accountId={accountId} rule={selected} />
        ) : null}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
