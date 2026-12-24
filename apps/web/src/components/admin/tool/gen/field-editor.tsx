// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { useTranslations } from 'next-intl'
import {
  Button,
  Card,
  CardContent,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ihui/ui-react'
import { Plus } from 'lucide-react'
import type { GenField, GenType, GenTypeMeta } from '@ihui/api-client'
import { createClientId } from '@/lib/client-id'

interface FieldEditorProps {
  fields: GenField[]
  onChange: (next: GenField[]) => void
  fieldTypes: GenTypeMeta['fieldTypes']
  disabled?: boolean
}

const FIELD_TYPE_OPTIONS: GenField['type'][] = ['string', 'number', 'boolean', 'date']

/** 生成可变列表项的稳定 uid(仅用于 React key 和 DOM id,不进入 GenField 契约) */
function genUid(): string {
  return createClientId()
}

export function FieldEditor({ fields, onChange, fieldTypes, disabled }: FieldEditorProps) {
  const tA11y = useTranslations('a11y')
  const t = useTranslations('adminTool')
  const supported = FIELD_TYPE_OPTIONS.filter((t) => fieldTypes.includes(t))

  // 为可变列表项维护稳定 uid:删除中间项时避免 DOM 复用导致输入框焦点和值错乱。
  // uid 仅用于 React key 和 DOM id,不进入 GenField 契约(onChange 仍传纯 GenField[])。
  const [uids, setUids] = React.useState<string[]>(() => fields.map(() => genUid()))
  React.useEffect(() => {
    setUids((prev) => {
      if (prev.length === fields.length) return prev
      // 长度变化时同步:保留已有 uid,补齐新位
      return Array.from({ length: fields.length }, (_, i) => prev[i] ?? genUid())
    })
  }, [fields.length])

  function add() {
    setUids((prev) => [...prev, genUid()])
    onChange([...fields, { name: '', type: 'string' }])
  }
  function remove(i: number) {
    setUids((prev) => prev.filter((_, idx) => idx !== i))
    onChange(fields.filter((_, idx) => idx !== i))
  }
  function update(i: number, patch: Partial<GenField>) {
    onChange(fields.map((f, idx) => (idx === i ? { ...f, ...patch } : f)))
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{t('fieldsLabel')}</Label>
        <Button type="button" variant="outline" size="sm" onClick={add} disabled={disabled}>
          <Plus className="h-4 w-4" />
          <span>{t('addField')}</span>
        </Button>
      </div>
      <div className="space-y-2">
        {fields.map((f, i) => {
          const uid = uids[i] ?? genUid()
          return (
            <Card key={uid}>
              <CardContent className="flex items-end gap-2 pt-3">
                <div className="flex-1 min-w-0 space-y-1">
                  <Label htmlFor={`f-name-${uid}`} className="text-label">
                    {t('fieldName')}
                  </Label>
                  <Input
                    id={`f-name-${uid}`}
                    value={f.name}
                    onChange={(e) => update(i, { name: e.target.value })}
                    placeholder="userName"
                    disabled={disabled}
                  />
                </div>
                <div className="w-32 space-y-1">
                  <Label htmlFor={`f-label-${uid}`} className="text-label">
                    {t('fieldDisplayName')}
                  </Label>
                  <Input
                    id={`f-label-${uid}`}
                    value={f.label ?? ''}
                    onChange={(e) => update(i, { label: e.target.value })}
                    placeholder={t('usernamePlaceholder')}
                    disabled={disabled}
                  />
                </div>
                <div className="w-32 space-y-1">
                  <Label htmlFor={`f-type-${uid}`} className="text-label">
                    {t('fieldType')}
                  </Label>
                  <Select
                    value={f.type}
                    onValueChange={(v) => update(i, { type: v as GenField['type'] })}
                    disabled={disabled}
                  >
                    <SelectTrigger id={`f-type-${uid}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {supported.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 pb-2">
                  <label className="flex items-center gap-1 text-label">
                    <input
                      type="checkbox"
                      checked={Boolean(f.required)}
                      onChange={(e) => update(i, { required: e.target.checked })}
                      disabled={disabled}
                    />
                    {t('fieldRequired')}
                  </label>
                </div>
                <RowDeleteButton
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(i)}
                  disabled={disabled}
                  aria-label={tA11y('deleteField')}
                  tone="default"
                  iconClassName="h-4 w-4"
                />
              </CardContent>
            </Card>
          )
        })}
        {fields.length === 0 && (
          <p className="text-label text-muted-foreground">{t('emptyFieldsHint')}</p>
        )}
      </div>
    </div>
  )
}

interface TemplateSelectorProps {
  types: GenTypeMeta[]
  value: GenType
  onChange: (v: GenType) => void
  disabled?: boolean
  getLabel: (key: GenType) => string
}

export function TemplateSelector({
  types,
  value,
  onChange,
  disabled,
  getLabel,
}: TemplateSelectorProps) {
  const t = useTranslations('adminTool')
  return (
    <div className="space-y-2">
      <Label htmlFor="gen-type">{t('templateType')}</Label>
      <Select value={value} onValueChange={(v) => onChange(v as GenType)} disabled={disabled}>
        <SelectTrigger id="gen-type" className="w-full max-w-md">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {types.map((t) => (
            <SelectItem key={t.type} value={t.type}>
              {getLabel(t.type)} — {t.description}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠