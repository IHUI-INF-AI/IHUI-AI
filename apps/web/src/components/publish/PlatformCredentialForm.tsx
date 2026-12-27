// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 各平台动态凭据表单
 * 从 platform-schemas 取 schema,动态渲染字段(text/password/textarea/select)
 * password 字段有显示/隐藏切换 + 粘贴按钮(小白友好)
 * browser_cookie 类型平台显示 BrowserAuthHelper 引导
 * 表单值用 Record<string, string> 精确类型(禁 any)
 */

import * as React from 'react'
import { ClipboardPaste, Eraser, Info } from 'lucide-react'
import {
  Input,
  Label,
  Button,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Textarea,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { readTextFromClipboard } from '@/lib/clipboard'
import { PasswordInput } from '@/components/ui/password-input'
import { getPlatformSchema, type PlatformCredentialField } from '@/lib/publish/platform-schemas'
import { BrowserAuthHelper } from './BrowserAuthHelper'
import { useTranslations } from 'next-intl'

interface PlatformCredentialFormProps {
  platformId: string
  value: Record<string, string>
  onChange: (value: Record<string, string>) => void
  disabled?: boolean
}

export function PlatformCredentialForm({
  platformId,
  value,
  onChange,
  disabled,
}: PlatformCredentialFormProps) {
  const t = useTranslations('publishCredentials')
  const schema = getPlatformSchema(platformId)

  if (!schema) {
    return (
      <p className="font-[weight:inherit] text-label text-muted-foreground">
        {t('unsupportedVisual')}
      </p>
    )
  }

  const isBrowserCookie = schema.authType === 'browser_cookie'
  const cookieFields = isBrowserCookie
    ? schema.fields.map((f) => ({ name: f.name, label: f.label }))
    : []

  function setField(name: string, v: string): void {
    onChange({ ...value, [name]: v })
  }

  async function pasteField(name: string): Promise<void> {
    const text = await readTextFromClipboard()
    if (text !== null) setField(name, text.trim())
  }

  function clearField(name: string): void {
    setField(name, '')
  }

  return (
    <div className="space-y-3">
      {isBrowserCookie && cookieFields.length > 0 && (
        <BrowserAuthHelper
          platformName={schema.platformName}
          platformUrl={schema.setupGuideUrl}
          cookieFields={cookieFields}
        />
      )}
      <div className="space-y-2.5">
        {schema.fields.map((field) => (
          <FieldRenderer
            key={field.name}
            field={field}
            value={value[field.name] ?? ''}
            onChange={(v) => setField(field.name, v)}
            onPaste={() => void pasteField(field.name)}
            onClear={() => clearField(field.name)}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  )
}

interface FieldRendererProps {
  field: PlatformCredentialField
  value: string
  onChange: (v: string) => void
  onPaste: () => void
  onClear: () => void
  disabled?: boolean
}

function FieldRenderer({ field, value, onChange, onPaste, onClear, disabled }: FieldRendererProps) {
  const t = useTranslations('publishCredentials')
  const [show, setShow] = React.useState(false)
  const isPassword = field.type === 'password'
  const isTextarea = field.type === 'textarea'
  const isSelect = field.type === 'select'
  const hasValue = value.length > 0

  const labelEl = (
    <div className="flex items-center gap-1">
      <Label className="font-[weight:inherit] text-label">
        {field.label}
        {field.required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {field.helpText && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="icon-muted"
              size="icon-3xs"
              type="button"
              className="text-muted-foreground hover:text-foreground"
              aria-label={t('helpAria', { field: field.label })}
            >
              <Info className="h-3 w-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right" className="max-w-xs">
            {field.helpText}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  )

  if (isSelect) {
    return (
      <div className="space-y-1">
        {labelEl}
        <Select value={value} onValueChange={onChange} disabled={disabled}>
          <SelectTrigger className="font-[weight:inherit] h-8 text-label">
            <SelectValue placeholder={field.placeholder ?? t('selectPlaceholder')} />
          </SelectTrigger>
          <SelectContent>
            {(field.options ?? []).map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )
  }

  if (isTextarea) {
    return (
      <div className="space-y-1">
        {labelEl}
        <div className="relative">
          <Textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            rows={3}
            placeholder={field.placeholder}
            className="font-[weight:inherit] flex w-full resize-y rounded-md border border-line-container bg-transparent px-3 py-2 pr-[calc(var(--spacing-6xl)_+_var(--spacing-lg))] text-label font-mono shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-50"
          />
          <div className="absolute right-1.5 top-1.5 flex gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={onPaste}
              disabled={disabled}
              aria-label={t('paste')}
            >
              <ClipboardPaste className="h-3 w-3" />
            </Button>
            {hasValue && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={onClear}
                disabled={disabled}
                aria-label={t('clear')}
              >
                <Eraser className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (isPassword) {
    return (
      <div className="space-y-1">
        {labelEl}
        <PasswordInput
          visible={show}
          onVisibleChange={setShow}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={field.placeholder}
          className={cn('font-[weight:inherit] h-8 text-label', hasValue ? 'pr-[calc(var(--spacing-6xl)_+_var(--spacing-5xl))]' : 'pr-[calc(var(--spacing-6xl)_+_var(--spacing-lg))]')}
          endAdornment={
            <>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                onClick={onPaste}
                disabled={disabled}
                aria-label={t('paste')}
              >
                <ClipboardPaste className="h-3 w-3" />
              </Button>
              {hasValue && (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={onClear}
                  disabled={disabled}
                  aria-label={t('clear')}
                >
                  <Eraser className="h-3 w-3" />
                </Button>
              )}
            </>
          }
        />
      </div>
    )
  }

  return (
    <div className="space-y-1">
      {labelEl}
      <div className="relative">
        <Input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={field.placeholder}
          className={cn('font-[weight:inherit] h-8 text-label', hasValue ? 'pr-[calc(var(--spacing-6xl)_+_var(--spacing-lg))]' : 'pr-10')}
        />
        <div className="absolute right-1 top-1/2 flex -translate-y-1/2 gap-0.5">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={onPaste}
            disabled={disabled}
            aria-label={t('paste')}
          >
            <ClipboardPaste className="h-3 w-3" />
          </Button>
          {hasValue && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={onClear}
              disabled={disabled}
              aria-label={t('clear')}
            >
              <Eraser className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
