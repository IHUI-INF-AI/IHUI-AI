// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useMutation } from '@tanstack/react-query'
import { Save } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from '@ihui/ui-react'

import type {
  WechatAutoReplyMatchType,
  WechatAutoReplyRuleView,
  WechatAutoReplyScope,
} from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { AiAlert } from '@/components/ai/ai-assist'
import { confirmDialog } from '@/components/feedback'

interface RuleForm {
  name: string
  matchType: WechatAutoReplyMatchType
  keywords: string
  replyText: string
  scope: WechatAutoReplyScope
  cooldownSeconds: number
  enabled: boolean
}

const EMPTY_RULE_FORM: RuleForm = {
  name: '',
  matchType: 'contains',
  keywords: '',
  replyText: '',
  scope: 'all',
  cooldownSeconds: 0,
  enabled: false,
}

function ruleToForm(rule: WechatAutoReplyRuleView): RuleForm {
  return {
    name: rule.name,
    matchType: rule.matchType,
    keywords: rule.keywords.join(', '),
    replyText: rule.replyText,
    scope: rule.scope,
    cooldownSeconds: rule.cooldownSeconds,
    enabled: rule.enabled,
  }
}

interface Props {
  accountId: string
  rule: WechatAutoReplyRuleView | null
  visible: boolean
  onSaved: (rule: WechatAutoReplyRuleView) => void
  onDeleted: () => void
}

export default function AutoReplyRuleForm({ accountId, rule, visible, onSaved, onDeleted }: Props) {
  const t = useTranslations('admin.wechatAutoReplyForm')
  const tc = useTranslations('common')
  const [form, setForm] = React.useState<RuleForm>(EMPTY_RULE_FORM)

  React.useEffect(() => {
    setForm(rule ? ruleToForm(rule) : EMPTY_RULE_FORM)
  }, [rule])

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        matchType: form.matchType,
        keywords: form.keywords
          .split(/[,，\s]+/)
          .map((item) => item.trim())
          .filter(Boolean),
        replyText: form.replyText,
        scope: form.scope,
        cooldownSeconds: form.cooldownSeconds,
        enabled: form.enabled,
      }
      return rule
        ? wechatHubApi.updateAutoReplyRule(accountId, rule.id, payload)
        : wechatHubApi.createAutoReplyRule(accountId, payload)
    },
    onSuccess: (saved) => {
      setForm(ruleToForm(saved))
      onSaved(saved)
    },
  })
  const deleteMutation = useMutation({
    mutationFn: () => wechatHubApi.deleteAutoReplyRule(accountId, rule?.id ?? ''),
    onSuccess: () => {
      setForm(EMPTY_RULE_FORM)
      onDeleted()
    },
  })
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-body">{rule ? t('editRule') : t('createRule')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!visible ? (
          <p className="font-[weight:inherit] text-body text-muted-foreground">
            {t('chooseHint')}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="wechat-rule-name">{t('ruleName')}</Label>
                <Input
                  id="wechat-rule-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder={t('namePlaceholder')}
                />
              </div>
              <div className="space-y-1">
                <Label>{t('matchType')}</Label>
                <Select
                  value={form.matchType}
                  onValueChange={(value) =>
                    setForm({ ...form, matchType: value as WechatAutoReplyMatchType })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="contains">{t('matchContains')}</SelectItem>
                    <SelectItem value="exact">{t('matchExact')}</SelectItem>
                    <SelectItem value="prefix">{t('matchPrefix')}</SelectItem>
                    <SelectItem value="agent">{t('matchAgent')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="wechat-rule-keywords">
                {form.matchType === 'agent' ? t('keywordsAgent') : t('keywords')}
              </Label>
              <Input
                id="wechat-rule-keywords"
                value={form.keywords}
                onChange={(event) => setForm({ ...form, keywords: event.target.value })}
                placeholder={
                  form.matchType === 'agent'
                    ? t('keywordsAgentPlaceholder')
                    : t('keywordsPlaceholder')
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wechat-rule-reply">
                {form.matchType === 'agent' ? t('replyAgent') : t('reply')}
              </Label>
              <Textarea
                id="wechat-rule-reply"
                value={form.replyText}
                onChange={(event) => setForm({ ...form, replyText: event.target.value })}
                rows={4}
                maxLength={5000}
                className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
                placeholder={
                  form.matchType === 'agent'
                    ? t('replyAgentPlaceholder')
                    : t('replyPlaceholderA') + '{{knowledge}}' + t('replyPlaceholderB')
                }
              />
              {form.matchType === 'agent' ? (
                <p className="font-[weight:inherit] text-label text-muted-foreground">
                  {t('agentHint')}
                </p>
              ) : null}
            </div>
            <div className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-3">
              <div className="space-y-1">
                <Label>{t('scope')}</Label>
                <Select
                  value={form.scope}
                  onValueChange={(value) =>
                    setForm({ ...form, scope: value as WechatAutoReplyScope })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('scopeAll')}</SelectItem>
                    <SelectItem value="private">{t('scopePrivate')}</SelectItem>
                    <SelectItem value="group">{t('scopeGroup')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="wechat-rule-cooldown">{t('cooldown')}</Label>
                <Input
                  id="wechat-rule-cooldown"
                  type="number"
                  min={0}
                  max={86_400}
                  value={form.cooldownSeconds}
                  onChange={(event) =>
                    setForm({ ...form, cooldownSeconds: Number(event.target.value) || 0 })
                  }
                />
              </div>
              <div className="flex items-end gap-2 pb-1">
                <Switch
                  id="wechat-rule-enabled"
                  checked={form.enabled}
                  onCheckedChange={(enabled) => setForm({ ...form, enabled })}
                  size="sm"
                />
                <Label htmlFor="wechat-rule-enabled">{t('enabled')}</Label>
              </div>
            </div>
            {saveMutation.isError ? (
              <AiAlert
                ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
                variant="danger"
                title={t('saveFailed')}
                description={toFriendlyOr(saveMutation.error, t('unknownError'))}
              />
            ) : null}
            <div className="flex items-center gap-2">
              <Button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || !form.name.trim() || !form.replyText.trim()}
              >
                {saveMutation.isPending ? (
                  <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
                ) : (
                  <Save className="mr-1 h-4 w-4" />
                )}
                {t('save')}
              </Button>
              {rule ? (
                <RowDeleteButton
                  variant="outline"
                  onClick={() => {
                    void confirmDialog({
                      title: tc('delete'),
                      content: tc('confirmIrreversibleDesc'),
                      confirmText: tc('delete'),
                      variant: 'danger',
                    }).then((ok) => {
                      if (ok) deleteMutation.mutate()
                    })
                  }}
                  disabled={deleteMutation.isPending}
                  tone="default"
                  iconClassName="mr-1 h-4 w-4"
                >
                  {t('delete')}
                </RowDeleteButton>
              ) : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠