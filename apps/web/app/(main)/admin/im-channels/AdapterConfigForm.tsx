// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { Send } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Switch,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { imChannelsApi } from './im-channels-api'
import type {
  ImAdapterConfig,
  ImAdapterFieldSchema,
  ImAdapterUpsertInput,
  ImPlatformMeta,
} from '@ihui/types'

interface AdapterConfigFormProps {
  platform: ImPlatformMeta
  adapter?: ImAdapterConfig
  onSaved: () => void
}

/** 表单字段值(字符串字段 + boolean switch) */
type FormValues = Record<string, string | boolean>

/** ImAdapterFieldSchema.name 联合类型(从契约层推导) */
type AdapterFieldName = ImAdapterFieldSchema['name']

/** 把已配置 adapter 转成表单初始值 */
function adapterToForm(adapter: ImAdapterConfig | undefined): FormValues {
  return {
    webhookSecret: adapter?.webhookSecret ?? '',
    botToken: adapter?.botToken ?? '',
    appId: adapter?.appId ?? '',
    appSecret: adapter?.appSecret ?? '',
    callbackUrl: adapter?.callbackUrl ?? '',
    useLarkCli: adapter?.useLarkCli ?? false,
  }
}

const FIELD_INPUT_TYPE: Record<ImAdapterFieldSchema['type'], 'text' | 'password' | 'url'> = {
  text: 'text',
  password: 'password',
  url: 'url',
  switch: 'text',
}

export default function AdapterConfigForm({ platform, adapter, onSaved }: AdapterConfigFormProps) {
  const t = useTranslations('admin.adapterConfigForm')
  const [enabled, setEnabled] = React.useState<boolean>(adapter?.enabled ?? false)
  const [values, setValues] = React.useState<FormValues>(() => adapterToForm(adapter))
  const [saving, setSaving] = React.useState<boolean>(false)
  const [testing, setTesting] = React.useState<boolean>(false)

  // 切换平台时重置表单
  React.useEffect(() => {
    setEnabled(adapter?.enabled ?? false)
    setValues(adapterToForm(adapter))
  }, [platform.platform, adapter])

  const updateField = (name: string, val: string | boolean): void => {
    setValues((prev) => ({ ...prev, [name]: val }))
  }

  const buildUpsertInput = (): ImAdapterUpsertInput => {
    const v = values
    return {
      platform: platform.platform,
      enabled,
      webhookSecret: v.webhookSecret ? String(v.webhookSecret) : undefined,
      botToken: v.botToken ? String(v.botToken) : undefined,
      appId: v.appId ? String(v.appId) : undefined,
      appSecret: v.appSecret ? String(v.appSecret) : undefined,
      callbackUrl: v.callbackUrl ? String(v.callbackUrl) : undefined,
      useLarkCli: Boolean(v.useLarkCli),
    }
  }

  const handleSave = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    // 必填项校验
    for (const f of platform.fields) {
      if (f.required) {
        const val = values[f.name]
        if (f.type === 'switch') {
          if (!Boolean(val)) {
            toast.error(t('mustEnable', { label: f.label }))
            return
          }
        } else if (!val || !String(val).trim()) {
          toast.error(t('requiredField', { label: f.label }))
          return
        }
      }
    }
    setSaving(true)
    try {
      await imChannelsApi.upsertAdapter(buildUpsertInput())
      toast.success(t('saved', { name: platform.displayName }))
      onSaved()
    } catch (err) {
      toast.error(toFriendlyOr(err, t('saveFailed')))
    } finally {
      setSaving(false)
    }
  }

  const handleTestSend = async (): Promise<void> => {
    setTesting(true)
    try {
      const result = await imChannelsApi.sendMessage({
        platform: platform.platform,
        chatId: 'test',
        text: 'ping',
        messageType: 'text',
      })
      if (result.sent) {
        toast.success(t('testSent', { name: platform.displayName }))
      } else {
        toast.error(t('testSendFailedPrefix', { reason: result.error ?? t('unknownError') }))
      }
    } catch (err) {
      toast.error(toFriendlyOr(err, t('testSendFailed')))
    } finally {
      setTesting(false)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              {platform.icon ? (
                <span aria-hidden className="shrink-0">
                  {platform.icon}
                </span>
              ) : null}
              <span className="truncate">{platform.displayName}</span>
            </CardTitle>
            <CardDescription className="break-all">
              {t('inbound', { type: platform.inboundFieldType })}
              {platform.signatureHeader
                ? t('signatureVerify', { header: platform.signatureHeader, encoding: platform.signatureEncoding })
                : t('noSignature')}
            </CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Label htmlFor="adapter-enabled" className="text-label text-muted-foreground">
              {t('enable')}
            </Label>
            <Switch
              id="adapter-enabled"
              checked={enabled}
              onCheckedChange={setEnabled}
              aria-label={t('enableName', { name: platform.displayName })}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-3">
          {platform.fields.map((f) => {
            const fieldName = f.name as AdapterFieldName
            const val = values[fieldName]
            if (f.type === 'switch') {
              return (
                <div
                  key={f.name}
                  className="flex items-center justify-between gap-3 rounded-md p-3"
                >
                  <div className="space-y-0.5">
                    <Label className="text-body">
                      {f.label}
                      {f.required ? <span className="ml-0.5 text-destructive">*</span> : null}
                    </Label>
                    {f.helpText ? (
                      <p className="text-label text-muted-foreground">{f.helpText}</p>
                    ) : null}
                  </div>
                  <Switch
                    checked={Boolean(val)}
                    onCheckedChange={(c) => updateField(f.name, c)}
                    aria-label={f.label}
                  />
                </div>
              )
            }
            const inputType = FIELD_INPUT_TYPE[f.type]
            return (
              <div key={f.name} className="space-y-1">
                <Label htmlFor={`field-${f.name}`} className="text-body">
                  {f.label}
                  {f.required ? <span className="ml-0.5 text-destructive">*</span> : null}
                </Label>
                <Input
                  id={`field-${f.name}`}
                  type={inputType}
                  value={typeof val === 'string' ? val : ''}
                  placeholder={f.placeholder}
                  onChange={(e) => updateField(f.name, e.target.value)}
                  autoComplete="off"
                />
                {f.helpText ? (
                  <p className="text-label text-muted-foreground">{f.helpText}</p>
                ) : null}
              </div>
            )
          })}

          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" disabled={saving}>
              {saving ? <Loading iconOnly size="md" className="mr-1 h-3 w-3" /> : null}
              {t('saveConfig')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleTestSend}
              disabled={testing || !enabled}
              className={cn(testing && 'opacity-70')}
            >
              {testing ? (
                <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
              ) : (
                <Send className="mr-1 h-3 w-3" />
              )}
              {t('testSend')}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠