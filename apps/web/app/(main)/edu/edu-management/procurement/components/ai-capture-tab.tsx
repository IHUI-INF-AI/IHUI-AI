// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Camera, ScanLine, RotateCcw, Loader2, Receipt } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { toast } from '@/components/common'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  TapTarget,
} from '@ihui/ui-react'
import { Checkbox } from '@/components/form'
import type { ProcurementItem, ProcurementRow } from '../types'
import { PROC_KEY, STATUS_META } from '../constants'
import { fmtAmount } from '../helpers'
import { StatusBadge } from './status-badge'

/** 服务端 image 字段上限 13MB 字符(data URI);base64 膨胀 4/3,原图限 9MB 留余量。 */
const MAX_IMAGE_SIZE = 9 * 1024 * 1024

const AI_STEP_KEYS = ['ai.step1', 'ai.step2', 'ai.step3'] as const

/* ═══════════════════════ Tab 1 · AI 拍照记账 ═══════════════════════ */

export function AiCaptureTab({ onGoLedger }: { onGoLedger: (id: string) => void }) {
  const t = useTranslations('eduProcurement')
  const qc = useQueryClient()
  const [imageUrl, setImageUrl] = React.useState('')
  const [hint, setHint] = React.useState('')
  const [notes, setNotes] = React.useState('')
  const [saveImage, setSaveImage] = React.useState(true)
  const [result, setResult] = React.useState<{
    procurement: ProcurementRow
    items: ProcurementItem[]
  } | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const analyze = useMutation({
    mutationFn: () =>
      apiOrThrow<{ procurement: ProcurementRow; items: ProcurementItem[] }>(
        '/api/edu-canteen/procurement/ai-analyze',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image: imageUrl,
            hint: hint.trim() || undefined,
            saveImage,
            notes: notes.trim() || undefined,
          }),
        },
      ),
    onSuccess: (data) => {
      setResult(data)
      const st = STATUS_META[data.procurement.status]
      toast.success(
        t('ai.doneToast', {
          status: st?.labelKey ? t(st?.labelKey) : data.procurement.status,
        }),
      )
      qc.invalidateQueries({ queryKey: [PROC_KEY] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const onFile = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error(t('ai.errNotImage'))
      return
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error(t('ai.errTooLarge'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setImageUrl(String(reader.result ?? ''))
      setResult(null)
    }
    reader.onerror = () => toast.error(t('ai.errReadFailed'))
    reader.readAsDataURL(file)
  }

  const resetAll = () => {
    setImageUrl('')
    setHint('')
    setNotes('')
    setResult(null)
  }

  const analyzing = analyze.isPending
  const p = result?.procurement
  const items = result?.items ?? []

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* 左:上传与参数 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Camera className="h-4 w-4" />
            {t('ai.uploadTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              onFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />

          {imageUrl ? (
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-md border border-stroke-default bg-muted/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt={t('ai.previewAlt')}
                  className="max-h-80 w-full object-contain"
                />
              </div>
              <div className="flex items-center justify-between text-label text-muted-foreground">
                <span>{(imageUrl.length / 1024 / 1024).toFixed(2)} MB(data URI)</span>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={analyzing}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t('ai.reselect')}
                </Button>
              </div>
            </div>
          ) : (
            <TapTarget
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={analyzing}
              className="flex h-56 w-full flex-col items-center justify-center gap-3 rounded-md border border-dashed border-stroke-field bg-muted/30 text-muted-foreground transition-colors hover:bg-muted/50 disabled:opacity-50"
            >
              <Camera className="h-10 w-10" />
              <span className="text-body font-medium">{t('ai.clickToSelect')}</span>
              <span className="text-label">{t('ai.supportedFormats')}</span>
            </TapTarget>
          )}

          <div className="grid gap-1.5">
            <Label>{t('ai.hintLabel')}</Label>
            <Input
              value={hint}
              maxLength={200}
              placeholder={t('ai.hintPlaceholder')}
              onChange={(e) => setHint(e.target.value)}
              disabled={analyzing}
            />
          </div>

          <div className="grid gap-1.5">
            <Label>{t('ai.notesLabel')}</Label>
            <Input
              value={notes}
              maxLength={1000}
              placeholder={t('ai.notesPlaceholder')}
              onChange={(e) => setNotes(e.target.value)}
              disabled={analyzing}
            />
          </div>

          {/* Checkbox 组件内部已渲染 <label> 包裹,外层不可再嵌 label(嵌套 label 无效 HTML 且触发 a11y 守门) */}
          <div className="flex items-center gap-2 text-body">
            <Checkbox
              checked={saveImage}
              onChange={(v) => setSaveImage(v)}
              disabled={analyzing}
              label={<span>{t('ai.keepImage')}</span>}
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              onClick={() => analyze.mutate()}
              disabled={!imageUrl || analyzing}
              className="flex-1"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('ai.analyzing')}
                </>
              ) : (
                <>
                  <ScanLine className="h-4 w-4" />
                  {t('ai.start')}
                </>
              )}
            </Button>
            {(imageUrl || result) && !analyzing && (
              <Button variant="outline" onClick={resetAll}>
                <RotateCcw className="h-4 w-4" />
                {t('ai.clear')}
              </Button>
            )}
          </div>

          <p className="text-label leading-relaxed text-muted-foreground">{t('ai.pipeline')}</p>
        </CardContent>
      </Card>

      {/* 右:识别结果 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-4 w-4" />
            {t('ai.resultTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {analyzing && (
            <div className="space-y-3 py-8">
              {AI_STEP_KEYS.map((stepKey) => (
                <div
                  key={stepKey}
                  className="flex items-center gap-3 rounded-md border border-stroke-default bg-muted/30 px-4 py-3 text-body"
                >
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  {t(stepKey)}
                </div>
              ))}
              <p className="text-center text-label text-muted-foreground">{t('ai.slowNotice')}</p>
            </div>
          )}

          {!analyzing && !p && (
            <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
              <ScanLine className="h-10 w-10 opacity-30" />
              <p className="text-body">{t('ai.emptyHint1')}</p>
              <p className="text-label">{t('ai.emptyHint2')}</p>
            </div>
          )}

          {!analyzing && p && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={p.status} />
                <span className="text-label text-muted-foreground">
                  {t('ai.roundsConfidence', { rounds: String(p.aiRounds) })}{' '}
                  {p.aiConfidence !== null && p.aiConfidence !== undefined
                    ? `${Math.round(p.aiConfidence)}%`
                    : '—'}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => onGoLedger(p.id)}
                  className="ml-auto"
                >
                  {t('ai.goLedger')}
                </Button>
              </div>

              {p.status === 'ai_conflict' && (
                <div className="rounded-md border border-stroke-warning bg-amber-50 px-4 py-3 text-body text-amber-800 dark:border-stroke-warning dark:bg-amber-950 dark:text-amber-200">
                  {t('ai.conflictNote')}
                </div>
              )}
              {p.status === 'ai_verified' && (
                <div className="rounded-md border border-stroke-success bg-emerald-50 px-4 py-3 text-body text-emerald-800 dark:border-stroke-success dark:bg-emerald-950 dark:text-emerald-200">
                  {t('ai.verifiedNote')}
                </div>
              )}

              <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-stroke-default bg-muted/30 p-4 text-body">
                <div>
                  <span className="text-muted-foreground">{t('detail.supplierLabel')}</span>{' '}
                  {p.supplierName ?? '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">{t('detail.dateLabel')}</span>{' '}
                  {p.procurementDate}
                </div>
                <div>
                  <span className="text-muted-foreground">{t('detail.receiptNoLabel')}</span>{' '}
                  {p.receiptNo ?? '—'}
                </div>
                <div>
                  <span className="text-muted-foreground">{t('detail.docTotalLabel')}</span>{' '}
                  <span className="font-semibold tabular-nums">{fmtAmount(p.totalAmount)}</span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-md border border-stroke-default">
                <table className="w-full text-body">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">{t('table.itemName')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('table.category')}</th>
                      <th className="px-3 py-2 text-right font-medium">{t('table.quantity')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('table.unit')}</th>
                      <th className="px-3 py-2 text-right font-medium">{t('table.unitPrice')}</th>
                      <th className="px-3 py-2 text-right font-medium">{t('table.subtotal')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-3 py-5 text-center text-muted-foreground">
                          {t('ai.noItems')}
                        </td>
                      </tr>
                    ) : (
                      items.map((it) => (
                        <tr key={it.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2">{it.itemName}</td>
                          <td className="px-3 py-2 text-muted-foreground">{it.category ?? '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {it.quantity ?? '—'}
                          </td>
                          <td className="px-3 py-2">{it.unit ?? '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {it.unitPrice !== null && it.unitPrice !== undefined
                              ? it.unitPrice.toFixed(2)
                              : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-medium tabular-nums">
                            {fmtAmount(it.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {p.notes && (
                <p className="text-label text-muted-foreground">
                  {t('detail.notesLabel')}
                  {p.notes}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
