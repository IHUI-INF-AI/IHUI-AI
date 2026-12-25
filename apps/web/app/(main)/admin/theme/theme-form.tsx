// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
} from '@ihui/ui-react'
import { STROKE_WIDTH } from '@ihui/design-tokens'
import { AiAlert } from '@/components/ai/ai-assist'
import { ColorField } from './color-field'

export interface ThemeFormData {
  name: string
  description: string
  baseColor: string
  accentColor: string
  bgColor: string
  textColor: string
  borderColor: string
  radius: string
  font: string
}

export const EMPTY_THEME_FORM: ThemeFormData = {
  name: '',
  description: '',
  baseColor: '#ffffff',
  accentColor: '#456f88',
  bgColor: '#ffffff',
  textColor: '#1f2937',
  borderColor: '#e5e7eb', // stroke-exempt: 主题配色表单默认值
  radius: '8',
  font: 'system-ui',
}

const FONTS = ['system-ui', 'PingFang SC', 'Microsoft YaHei', 'Arial', 'Helvetica', 'Georgia']

/** 主题创建/编辑页共用的表单与实时预览区。 */
export function ThemeEditorForm({
  form,
  setField,
  error,
  onSubmit,
  errorCode,
  previewTitle,
  variant,
  actions,
}: {
  form: ThemeFormData
  setField: <K extends keyof ThemeFormData>(key: K, value: ThemeFormData[K]) => void
  error: string | null
  onSubmit: (e: React.FormEvent) => void
  errorCode: string
  previewTitle: string
  variant: 'create' | 'edit'
  actions: React.ReactNode
}) {
  const t = useTranslations('admin.themeForm')
  const isCreate = variant === 'create'
  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('basic')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-label">{t('name')}</Label>
            <Input
              value={form.name}
              onChange={(e) => setField('name', e.target.value)}
              placeholder={isCreate ? t('namePlaceholder') : undefined}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-label">{t('description')}</Label>
            <Input
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder={isCreate ? t('descPlaceholder') : undefined}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <ColorField
              label={t('baseColor')}
              value={form.baseColor}
              onChange={(v) => setField('baseColor', v)}
            />
            <ColorField
              label={t('accentColor')}
              value={form.accentColor}
              onChange={(v) => setField('accentColor', v)}
            />
            <ColorField
              label={t('bgColor')}
              value={form.bgColor}
              onChange={(v) => setField('bgColor', v)}
            />
            <ColorField
              label={t('textColor')}
              value={form.textColor}
              onChange={(v) => setField('textColor', v)}
            />
            <ColorField
              label={t('borderColor')}
              value={form.borderColor}
              onChange={(v) => setField('borderColor', v)}
            />
            <div className="space-y-1.5">
              <Label className="text-label">{t('radius')}</Label>
              <Input
                type="number"
                value={form.radius}
                onChange={(e) => setField('radius', e.target.value)}
                className="h-8"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-label">{t('font')}</Label>
            <NativeSelect
              value={form.font}
              onChange={(e) => setField('font', e.target.value)}
              className="h-9 w-full rounded-md border border-line-container bg-transparent px-3 text-body"
            >
              {FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </NativeSelect>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{previewTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <div
            className="space-y-3 p-3"
            style={{
              backgroundColor: form.bgColor,
              color: form.textColor,
              borderRadius: Number(form.radius) || 0,
              borderColor: form.borderColor, // stroke-exempt: 主题实时预览边框
              borderWidth: STROKE_WIDTH.base,
              fontFamily: form.font,
            }}
          >
            <p className="section-title">{t('sampleTitle')}</p>
            <p className="text-body opacity-80">{t('sampleBody')}</p>
            {isCreate ? (
              <div className="flex gap-2">
                <span
                  className="rounded-md px-3 py-1 text-label font-medium"
                  style={{ backgroundColor: form.accentColor, color: '#fff' }}
                >
                  {t('primary')}
                </span>
                <span
                  className="rounded-md px-3 py-1 text-label font-medium"
                  style={{
                    borderColor: form.borderColor, // stroke-exempt: 主题实时预览边框
                    borderWidth: STROKE_WIDTH.base,
                    color: form.textColor,
                  }}
                >
                  {t('secondary')}
                </span>
              </div>
            ) : (
              <span
                className="inline-block rounded-md px-3 py-1 text-label font-medium"
                style={{ backgroundColor: form.accentColor, color: '#fff' }}
              >
                {t('primary')}
              </span>
            )}
            {isCreate ? (
              <div className="flex items-center gap-2">
                <span className="h-4 w-4 rounded" style={{ backgroundColor: form.baseColor }} />
                <span className="text-label">{t('baseColor')}</span>
                <span
                  className="ml-2 h-4 w-4 rounded"
                  style={{ backgroundColor: form.accentColor }}
                />
                <span className="text-label">{t('accentColor')}</span>
              </div>
            ) : null}
          </div>

          {error && (
            <AiAlert
              ctx={{ channel: 'list', errorCode }}
              variant="danger"
              description={error}
              className="mt-3"
            />
          )}

          <div
            className={
              isCreate ? 'mt-4 flex justify-end gap-2' : 'mt-4 flex flex-wrap justify-end gap-2'
            }
          >
            {actions}
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
