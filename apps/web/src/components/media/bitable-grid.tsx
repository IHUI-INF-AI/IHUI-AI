// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Check, Minus, Plus, Trash2 } from 'lucide-react'
import { Button, Input, NativeSelect } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { cn } from '@/lib/utils'
import {
  addBitableField,
  addBitableRecord,
  addBitableTable,
  BITABLE_FIELD_TYPES,
  removeBitableField,
  removeBitableRecord,
  removeBitableTable,
  renameBitableTable,
  updateBitableCell,
  updateBitableField,
  type BitableDoc,
  type BitableField,
  type BitableFieldType,
  type BitableRecord,
} from './bitable-model'

interface BitableGridProps {
  readonly doc: BitableDoc
  readonly editable?: boolean
  readonly onChange?: (updater: (doc: BitableDoc) => BitableDoc) => void
  readonly className?: string
}

function splitOptions(text: string): string[] {
  return text
    .split(/[,，、]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

/**
 * 多维表格网格（预览与编辑共用同一渲染）。
 * 预览态只读展示；编辑态提供数据表/字段/记录增删改，保存由外层编辑面板负责。
 */
export function BitableGrid({ doc, editable = false, onChange, className }: BitableGridProps) {
  const t = useTranslations('docs.projectFiles')
  const [activeTableId, setActiveTableId] = React.useState(doc.tables[0]?.id ?? '')
  const [fieldFormOpen, setFieldFormOpen] = React.useState(false)
  const [newFieldName, setNewFieldName] = React.useState('')
  const [newFieldType, setNewFieldType] = React.useState<BitableFieldType>('text')
  const [newFieldOptions, setNewFieldOptions] = React.useState('')
  const [fieldError, setFieldError] = React.useState('')
  const formId = React.useId()

  const table = doc.tables.find((item) => item.id === activeTableId) ?? doc.tables[0]

  React.useEffect(() => {
    if (!doc.tables.some((item) => item.id === activeTableId)) {
      setActiveTableId(doc.tables[doc.tables.length - 1]?.id ?? '')
    }
  }, [doc.tables, activeTableId])

  if (!table) return null

  const fieldTypeLabel = (type: BitableFieldType): string => {
    switch (type) {
      case 'text':
        return t('bitableFieldTypeText')
      case 'number':
        return t('bitableFieldTypeNumber')
      case 'single_select':
        return t('bitableFieldTypeSingleSelect')
      case 'date':
        return t('bitableFieldTypeDate')
      case 'checkbox':
        return t('bitableFieldTypeCheckbox')
    }
  }

  const patch = (updater: (current: BitableDoc) => BitableDoc): void => {
    onChange?.(updater)
  }

  const submitNewField = (): void => {
    if (!newFieldName.trim()) {
      setFieldError(t('bitableFieldRequired'))
      return
    }
    patch((current) =>
      addBitableField(
        current,
        table.id,
        newFieldName.trim(),
        newFieldType,
        splitOptions(newFieldOptions),
      ),
    )
    setNewFieldName('')
    setNewFieldType('text')
    setNewFieldOptions('')
    setFieldError('')
    setFieldFormOpen(false)
  }

  const addTable = (): void => {
    setActiveTableId('')
    patch((current) => addBitableTable(current))
  }

  const cellInput = (field: BitableField, record: BitableRecord): React.ReactNode => {
    const raw = record.cells[field.id]
    const label = `${field.name} · ${table.records.indexOf(record) + 1}`
    if (field.type === 'checkbox') {
      const checked = raw === true
      if (editable) {
        return (
          <input
            type="checkbox"
            aria-label={label}
            checked={checked}
            onChange={(event) =>
              patch((current) =>
                updateBitableCell(current, table.id, record.id, field.id, event.target.checked),
              )
            }
            className="h-4 w-4 cursor-pointer"
          />
        )
      }
      return checked ? (
        <Check className="h-4 w-4 text-primary" aria-label="✓" />
      ) : (
        <Minus className="h-4 w-4 text-muted-foreground" aria-label="—" />
      )
    }
    if (field.type === 'single_select') {
      const value = typeof raw === 'string' ? raw : ''
      const options = field.options ?? []
      if (editable) {
        return (
          <NativeSelect
            aria-label={label}
            value={value}
            onChange={(event) =>
              patch((current) =>
                updateBitableCell(current, table.id, record.id, field.id, event.target.value),
              )
            }
            className="h-8 min-w-[7rem] text-body"
          >
            <option value="">{t('bitableNoOptions')}</option>
            {value && !options.includes(value) ? <option value={value}>{value}</option> : null}
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </NativeSelect>
        )
      }
      return value ? (
        <span className="inline-flex rounded-full bg-secondary px-2 py-0.5 text-label">
          {value}
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      )
    }
    const value = typeof raw === 'string' ? raw : ''
    if (editable) {
      return (
        <Input
          aria-label={label}
          type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
          value={value}
          onChange={(event) =>
            patch((current) =>
              updateBitableCell(current, table.id, record.id, field.id, event.target.value),
            )
          }
          className="h-8 min-w-[8rem] text-body"
        />
      )
    }
    return value ? (
      <span className="whitespace-pre-wrap">{value}</span>
    ) : (
      <span className="text-muted-foreground">—</span>
    )
  }

  return (
    <div
      className={cn(
        'flex min-h-0 flex-col gap-2 rounded-lg border border-line-container bg-background p-3',
        className,
      )}
      data-testid="bitable-grid"
    >
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          aria-label={t('bitableTables')}
          value={table.id}
          onChange={(event) => setActiveTableId(event.target.value)}
          className="h-8 w-auto min-w-[8rem] max-w-[14rem] text-body"
        >
          {doc.tables.map((item, index) => (
            <option key={item.id} value={item.id}>
              {item.name.trim() || `${t('bitableTableName')} ${index + 1}`}
            </option>
          ))}
        </NativeSelect>
        {editable ? (
          <>
            <Input
              aria-label={t('bitableTableName')}
              value={table.name}
              onChange={(event) =>
                patch((current) => renameBitableTable(current, table.id, event.target.value))
              }
              placeholder={t('bitableTableName')}
              className="h-8 w-44 text-body"
            />
            <Button variant="outline" size="sm" onClick={addTable}>
              <Plus className="mr-1 h-3.5 w-3.5" />
              {t('bitableNewTable')}
            </Button>
            <Tooltip content={t('bitableDeleteTable')}>
              <span className="inline-flex">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={doc.tables.length <= 1}
                  aria-label={t('bitableDeleteTable')}
                  onClick={() => patch((current) => removeBitableTable(current, table.id))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </span>
            </Tooltip>
            <span className="ml-auto text-label text-muted-foreground">
              {t('bitableRecordCount', { count: table.records.length })}
            </span>
          </>
        ) : null}
      </div>

      {editable && fieldFormOpen ? (
        <div className="flex flex-wrap items-end gap-2 rounded-md border border-line-container bg-muted/40 p-2">
          <div className="grid gap-1">
            <label htmlFor={`${formId}-name`} className="text-label text-muted-foreground">
              {t('bitableFieldName')}
            </label>
            <Input
              id={`${formId}-name`}
              data-testid="bitable-new-field-name"
              value={newFieldName}
              onChange={(event) => {
                setNewFieldName(event.target.value)
                if (fieldError) setFieldError('')
              }}
              className="h-8 w-40 text-body"
            />
          </div>
          <div className="grid gap-1">
            <label htmlFor={`${formId}-type`} className="text-label text-muted-foreground">
              {t('bitableFieldType')}
            </label>
            <NativeSelect
              id={`${formId}-type`}
              data-testid="bitable-new-field-type"
              value={newFieldType}
              onChange={(event) => setNewFieldType(event.target.value as BitableFieldType)}
              className="h-8 w-28 text-body"
            >
              {BITABLE_FIELD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {fieldTypeLabel(type)}
                </option>
              ))}
            </NativeSelect>
          </div>
          {newFieldType === 'single_select' ? (
            <div className="grid min-w-[12rem] flex-1 gap-1">
              <label htmlFor={`${formId}-options`} className="text-label text-muted-foreground">
                {t('bitableFieldOptions')}
              </label>
              <Input
                id={`${formId}-options`}
                data-testid="bitable-new-field-options"
                value={newFieldOptions}
                onChange={(event) => setNewFieldOptions(event.target.value)}
                placeholder={t('bitableFieldOptions')}
                className="h-8 text-body"
              />
            </div>
          ) : null}
          <Button size="sm" data-testid="bitable-submit-field" onClick={submitNewField}>
            {t('bitableAddField')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFieldFormOpen(false)
              setFieldError('')
            }}
          >
            {t('bitableCancel')}
          </Button>
          {fieldError ? (
            <span className="w-full text-label text-destructive">{fieldError}</span>
          ) : null}
        </div>
      ) : null}

      <div className="min-h-0 overflow-auto rounded-md border border-line-container">
        <table className="w-full min-w-max border-separate border-spacing-0 text-body">
          <thead className="sticky top-0 z-10 bg-muted/70">
            <tr>
              <th className="w-10 border-b border-line-container px-2 py-2 text-left text-label font-medium text-muted-foreground">
                #
              </th>
              {table.fields.map((field) => (
                <th
                  key={field.id}
                  className="min-w-[10rem] border-b border-l border-line-container px-2 py-2 text-left align-top font-medium"
                >
                  {editable ? (
                    <div className="grid gap-1">
                      <Input
                        aria-label={t('bitableFieldName')}
                        value={field.name}
                        onChange={(event) =>
                          patch((current) =>
                            updateBitableField(current, table.id, field.id, {
                              name: event.target.value,
                            }),
                          )
                        }
                        className="h-8 text-body font-medium"
                      />
                      <div className="flex items-center gap-1">
                        <NativeSelect
                          aria-label={`${t('bitableFieldType')} ${field.name}`}
                          value={field.type}
                          onChange={(event) =>
                            patch((current) =>
                              updateBitableField(current, table.id, field.id, {
                                type: event.target.value as BitableFieldType,
                              }),
                            )
                          }
                          className="h-7 text-label"
                        >
                          {BITABLE_FIELD_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {fieldTypeLabel(type)}
                            </option>
                          ))}
                        </NativeSelect>
                        <Tooltip content={t('bitableDeleteField')}>
                          <span className="inline-flex shrink-0">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={table.fields.length <= 1}
                              aria-label={`${t('bitableDeleteField')} ${field.name}`}
                              onClick={() =>
                                patch((current) => removeBitableField(current, table.id, field.id))
                              }
                              className="h-7 shrink-0 px-1.5"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </span>
                        </Tooltip>
                      </div>
                      {field.type === 'single_select' ? (
                        <FieldOptionsInput
                          field={field}
                          placeholder={t('bitableFieldOptions')}
                          onCommit={(options) =>
                            patch((current) =>
                              updateBitableField(current, table.id, field.id, { options }),
                            )
                          }
                        />
                      ) : null}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span>{field.name}</span>
                      <span className="rounded bg-background px-1.5 py-0.5 text-label font-normal text-muted-foreground">
                        {fieldTypeLabel(field.type)}
                      </span>
                    </div>
                  )}
                </th>
              ))}
              {editable ? <th className="w-10 border-b border-l border-line-container" /> : null}
            </tr>
          </thead>
          <tbody>
            {table.records.length === 0 ? (
              <tr>
                <td
                  colSpan={table.fields.length + (editable ? 2 : 1)}
                  className="px-3 py-8 text-center text-body text-muted-foreground"
                >
                  {t('bitableEmptyRecords')}
                </td>
              </tr>
            ) : (
              table.records.map((record, recordIndex) => (
                <tr key={record.id} className="hover:bg-muted/20">
                  <td className="border-b border-line-container px-2 py-1.5 text-label text-muted-foreground">
                    {recordIndex + 1}
                  </td>
                  {table.fields.map((field) => (
                    <td
                      key={field.id}
                      className="border-b border-l border-line-container px-2 py-1.5 align-middle"
                    >
                      {cellInput(field, record)}
                    </td>
                  ))}
                  {editable ? (
                    <td className="border-b border-l border-line-container px-1 py-1.5 text-center">
                      <Tooltip content={t('bitableDeleteRecord')}>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`${t('bitableDeleteRecord')} ${recordIndex + 1}`}
                          onClick={() =>
                            patch((current) => removeBitableRecord(current, table.id, record.id))
                          }
                          className="h-7 px-1.5"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </Tooltip>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editable ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            data-testid="bitable-add-record"
            onClick={() => patch((current) => addBitableRecord(current, table.id))}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            {t('bitableAddRecord')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            data-testid="bitable-open-field-form"
            onClick={() => {
              setNewFieldName('')
              setNewFieldType('text')
              setNewFieldOptions('')
              setFieldError('')
              setFieldFormOpen(true)
            }}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            {t('bitableAddField')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function FieldOptionsInput({
  field,
  placeholder,
  onCommit,
}: {
  readonly field: BitableField
  readonly placeholder: string
  readonly onCommit: (options: string[]) => void
}) {
  const [value, setValue] = React.useState((field.options ?? []).join(', '))

  React.useEffect(() => {
    setValue((field.options ?? []).join(', '))
  }, [field.id, field.options])

  const commit = (): void => {
    const next = splitOptions(value)
    const current = field.options ?? []
    if (next.join('|') !== current.join('|')) onCommit(next)
    setValue((next.length > 0 ? next : ['选项一', '选项二']).join(', '))
  }

  return (
    <Input
      aria-label={placeholder}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          commit()
        }
      }}
      placeholder={placeholder}
      className="h-7 text-label"
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
