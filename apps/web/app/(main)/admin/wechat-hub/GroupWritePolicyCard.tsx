// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 群写策略卡：写开关、单次人数上限与每小时次数上限的展示与编辑。
 * 策略是账号级全局闸门，关闭时群动作卡只保留说明，不进入预览/确认流程。
 */

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { Loading, Button, Input, Label, Switch } from '@ihui/ui-react'

import type { WechatGroupWritePolicy } from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { describeGroupActionError, type GroupActionErrorView } from './group-action-errors'
import { ErrorState } from '@/components/common/ErrorState'

interface GroupWritePolicyCardProps {
  accountId: string
  policy: WechatGroupWritePolicy | undefined
  loading: boolean
}

const MIN_LIMIT = 1
const MAX_LIMIT = 100

function parseLimit(raw: string): number | null {
  const value = Number(raw)
  if (!Number.isInteger(value) || value < MIN_LIMIT || value > MAX_LIMIT) return null
  return value
}

export default function GroupWritePolicyCard({
  accountId,
  policy,
  loading,
}: GroupWritePolicyCardProps) {
  const t = useTranslations('admin.wechatGroupWritePolicy')
  const te = useTranslations('admin.wechatGroupActionErrors')
  const qc = useQueryClient()
  const [targetsDraft, setTargetsDraft] = React.useState('')
  const [actionsDraft, setActionsDraft] = React.useState('')
  const [draftTouched, setDraftTouched] = React.useState(false)
  const [policyError, setPolicyError] = React.useState<GroupActionErrorView | null>(null)

  // 后端策略刷新后，未手动改过的草稿跟随最新值，避免输入框显示旧上限
  React.useEffect(() => {
    if (policy && !draftTouched) {
      setTargetsDraft(String(policy.maxTargetsPerAction))
      setActionsDraft(String(policy.maxActionsPerHour))
    }
  }, [policy, draftTouched])

  const mutation = useMutation({
    mutationFn: (patch: {
      enabled?: boolean
      maxTargetsPerAction?: number
      maxActionsPerHour?: number
    }) => wechatHubApi.updateGroupPolicy(accountId, patch),
    onSuccess: () => {
      setDraftTouched(false)
      setPolicyError(null)
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'group-write-policy', accountId] })
      // 上限改了，审计卡上的「本小时还剩 N 次」跟着变，一起刷
      void qc.invalidateQueries({ queryKey: ['wechat-hub', 'group-write-audit', accountId] })
    },
    onError: (e) => setPolicyError(describeGroupActionError(e, (key) => te(key))),
  })

  if (loading && !policy) {
    return (
      <div className="font-[weight:inherit] flex items-center gap-2 py-2 text-body text-muted-foreground">
        <Loading iconOnly size="md" className="h-4 w-4" />
        <span>{t('loading')}</span>
      </div>
    )
  }
  if (!policy) {
    return <ErrorState message={t('loadFailed')} hint={t('loadFailedHint')} dense />
  }

  const targetsLimit = parseLimit(targetsDraft)
  const actionsLimit = parseLimit(actionsDraft)
  const canSaveLimits =
    targetsLimit !== null &&
    actionsLimit !== null &&
    (targetsLimit !== policy.maxTargetsPerAction || actionsLimit !== policy.maxActionsPerHour)

  return (
    <div className="space-y-3 rounded-lg p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" />
          <p className="text-body font-medium">{t('switchTitle')}</p>
        </div>
        <Switch
          checked={policy.enabled}
          onCheckedChange={(enabled) => mutation.mutate({ enabled })}
          aria-label={t('switchTitle')}
          disabled={mutation.isPending}
        />
      </div>
      {policy.enabled ? (
        <>
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            {t('summary', { maxTargets: policy.maxTargetsPerAction, maxActions: policy.maxActionsPerHour })}
          </p>
          <div className="grid grid-cols-1 gap-3 min-[800px]:grid-cols-2">
            <div className="space-y-1">
              <Label
                htmlFor="wechat-group-max-targets"
                className="font-[weight:inherit] text-label text-muted-foreground"
              >
                {t('maxTargetsLabel')}
              </Label>
              <Input
                id="wechat-group-max-targets"
                type="number"
                min={MIN_LIMIT}
                max={MAX_LIMIT}
                value={targetsDraft}
                onChange={(e) => {
                  setTargetsDraft(e.target.value)
                  setDraftTouched(true)
                }}
                className="font-[weight:inherit] h-8 w-24 px-2 text-body"
              />
            </div>
            <div className="space-y-1">
              <Label
                htmlFor="wechat-group-max-actions"
                className="font-[weight:inherit] text-label text-muted-foreground"
              >
                {t('maxActionsLabel')}
              </Label>
              <Input
                id="wechat-group-max-actions"
                type="number"
                min={MIN_LIMIT}
                max={MAX_LIMIT}
                value={actionsDraft}
                onChange={(e) => {
                  setActionsDraft(e.target.value)
                  setDraftTouched(true)
                }}
                className="font-[weight:inherit] h-8 w-24 px-2 text-body"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!canSaveLimits || mutation.isPending}
              onClick={() => {
                if (targetsLimit === null || actionsLimit === null) return
                mutation.mutate({
                  maxTargetsPerAction: targetsLimit,
                  maxActionsPerHour: actionsLimit,
                })
              }}
            >
              {mutation.isPending ? <Loading iconOnly size="md" className="mr-2 h-3.5 w-3.5" /> : null}
              <span>{t('save')}</span>
            </Button>
            {targetsDraft && targetsLimit === null ? (
              <span className="font-[weight:inherit] text-label text-red-500 dark:text-red-400">
                {t('targetsInvalid', { min: MIN_LIMIT, max: MAX_LIMIT })}
              </span>
            ) : null}
            {actionsDraft && actionsLimit === null ? (
              <span className="font-[weight:inherit] text-label text-red-500 dark:text-red-400">
                {t('actionsInvalid', { min: MIN_LIMIT, max: MAX_LIMIT })}
              </span>
            ) : null}
          </div>
        </>
      ) : (
        <p className="font-[weight:inherit] text-body text-muted-foreground">
          {t('disabledHint', { maxTargets: policy.maxTargetsPerAction, maxActions: policy.maxActionsPerHour })}
        </p>
      )}
      {policyError ? (
        <ErrorState message={policyError.title} hint={policyError.detail || undefined} dense />
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠