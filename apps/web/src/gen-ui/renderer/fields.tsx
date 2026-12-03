// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 控件注册表：spec.field.kind → 一个具体控件。
 *
 * 这是"白名单"的落点：AI 只能在 FIELD_KINDS 里选，选不到任何能执行代码的控件。
 * 新增控件 = 在这里加一个 case，并把 kind 加进 schema 的 FIELD_KINDS。
 */

'use client'

import * as React from 'react'
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { CompiledField, FormValue } from '../spec/compile'

const CONTROL_CLASS =
  'h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

interface ControlProps {
  field: CompiledField
  value: FormValue
  disabled?: boolean
  onChange: (value: FormValue) => void
}

function TextAreaControl({ field, value, disabled, onChange }: ControlProps) {
  return (
    <textarea
      id={`gen-ui-${field.key}`}
      className={cn(
        'font-[weight:inherit] min-h-24 w-full rounded-md border border-input bg-transparent px-3 py-2 text-body shadow-elevation-sm',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus',
        'disabled:cursor-not-allowed disabled:opacity-50',
        field.mono && 'font-[weight:inherit] font-mono text-label',
      )}
      value={String(value ?? '')}
      placeholder={field.placeholder}
      maxLength={field.maxLength}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

export function FieldControl({ field, value, disabled, onChange }: ControlProps) {
  switch (field.kind) {
    case 'boolean':
      return (
        <div className="flex h-9 items-center gap-2">
          <Switch
            id={`gen-ui-${field.key}`}
            checked={value === true || value === 'true'}
            disabled={disabled}
            onCheckedChange={(checked) => onChange(checked)}
          />
          <span className="font-[weight:inherit] text-body text-muted-foreground">
            {field.placeholder ?? field.label}
          </span>
        </div>
      )

    case 'select':
      return (
        <Select
          value={String(value ?? '')}
          disabled={disabled}
          onValueChange={(next) => onChange(next)}
        >
          <SelectTrigger className={CONTROL_CLASS} id={`gen-ui-${field.key}`}>
            <SelectValue placeholder={field.placeholder} />
          </SelectTrigger>
          <SelectContent>
            {field.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )

    case 'radio':
      return (
        <div className="flex flex-wrap gap-2">
          {field.options.map((option) => {
            const active = String(value ?? '') === option.value
            return (
              <button
                key={option.value}
                type="button"
                disabled={disabled}
                onClick={() => onChange(option.value)}
                className={cn(
                  'font-[weight:inherit] rounded-md border px-2.5 py-1 text-body transition-colors',
                  active
                    ? 'border-stroke-selected bg-primary/10 text-primary'
                    : 'border-input text-muted-foreground hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      )

    case 'textarea':
    case 'json':
      return <TextAreaControl field={field} value={value} disabled={disabled} onChange={onChange} />

    case 'number':
      return (
        <Input
          id={`gen-ui-${field.key}`}
          type="number"
          value={String(value ?? '')}
          placeholder={field.placeholder}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case 'date':
      return (
        <Input
          id={`gen-ui-${field.key}`}
          type="date"
          value={String(value ?? '')}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case 'datetime':
      return (
        <Input
          id={`gen-ui-${field.key}`}
          type="datetime-local"
          value={String(value ?? '')}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    case 'time':
      return (
        <Input
          id={`gen-ui-${field.key}`}
          type="time"
          step="1"
          value={String(value ?? '')}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
      )

    default:
      return (
        <Input
          id={`gen-ui-${field.key}`}
          value={String(value ?? '')}
          placeholder={field.placeholder}
          maxLength={field.maxLength}
          disabled={disabled}
          className={cn(field.mono && 'font-[weight:inherit] font-mono text-label')}
          onChange={(event) => onChange(event.target.value)}
        />
      )
  }
}

interface FieldRowProps extends ControlProps {
  colSpan: 1 | 2
}

export function FieldRow({ field, colSpan, ...control }: FieldRowProps) {
  return (
    <div className={cn('space-y-2', colSpan === 2 ? 'sm:col-span-2' : 'sm:col-span-1')}>
      <Label htmlFor={`gen-ui-${field.key}`}>
        {field.label}
        {field.required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <FieldControl field={field} {...control} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
