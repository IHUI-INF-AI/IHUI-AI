// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import dynamic from 'next/dynamic'
import { Loader2, Upload, FileText, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
  Textarea,
} from '@ihui/ui-react'

import { ImageUpload } from '@/components/form/ImageUpload'
import { selectClass, RESOURCE_TYPES } from './helpers'
import type { ResourceType } from './types'

/** TipTap 富文本编辑器本体较重:拆出路由入口包异步加载,先画出表单骨架再挂编辑器。 */
const TiptapRichText = dynamic(
  () => import('@/components/form/TiptapRichText').then((m) => m.TiptapRichText),
  {
    loading: () => (
      <div
        className="min-h-[240px] rounded-md border border-line-subtle bg-muted/30"
        aria-hidden="true"
      />
    ),
  },
)

interface Props {
  title: string
  setTitle: (v: string) => void
  intro: string
  setIntro: (v: string) => void
  cidList: string
  setCidList: (v: string) => void
  categories: { id: string; name: string }[]
  type: ResourceType
  setType: (v: ResourceType) => void
  productId: string
  setProductId: (v: string) => void
  tagIdList: string
  setTagIdList: (v: string) => void
  image: string
  setImage: (v: string) => void
  introduction: string
  setIntroduction: (v: string) => void
  fileName: string
  uploadPending: boolean
  uploadIsError: boolean
  uploadError: unknown
  formError: string | null
  savePending: boolean
  saveIsError: boolean
  saveError: unknown
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemoveFile: () => void
  onSubmit: () => void
  onCancel: () => void
  isEdit: boolean
}

export function ResourceForm({
  title,
  setTitle,
  intro,
  setIntro,
  cidList,
  setCidList,
  categories,
  type,
  setType,
  productId,
  setProductId,
  tagIdList,
  setTagIdList,
  image,
  setImage,
  introduction,
  setIntroduction,
  fileName,
  uploadPending,
  uploadIsError,
  uploadError,
  formError,
  savePending,
  saveIsError,
  saveError,
  onFileChange,
  onRemoveFile,
  onSubmit,
  onCancel,
  isEdit,
}: Props) {
  const t = useTranslations('resourceFormPage')
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{t('cardTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="title">{t('fields.title.label')}</Label>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('fields.title.placeholder')}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="intro">{t('fields.intro.label')}</Label>
          <Textarea
            id="intro"
            value={intro}
            onChange={(e) => setIntro(e.target.value)}
            placeholder={t('fields.intro.placeholder')}
            rows={3}
            className="w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="cidList">{t('fields.cidList.label')}</Label>
          <Input
            id="cidList"
            value={cidList}
            onChange={(e) => setCidList(e.target.value)}
            placeholder={t('fields.cidList.placeholder')}
          />
          {categories.length > 0 && (
            <p className="text-label text-muted-foreground">
              {t('fields.cidList.available')}: {categories.map((c) => c.name).join(' / ')}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label>{t('fields.type.label')}</Label>
          <Select value={type} onValueChange={(v) => setType(v as ResourceType)}>
            <SelectTrigger className={selectClass} aria-label={t('fields.type.label')}>
              <SelectValue placeholder={t('fields.type.placeholder')} />
            </SelectTrigger>
            <SelectContent>
              {RESOURCE_TYPES.map((rt) => (
                <SelectItem key={rt.value} value={rt.value}>
                  {rt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="productId">{t('fields.productId.label')}</Label>
          <Input
            id="productId"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            placeholder={t('fields.productId.placeholder')}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tagIdList">{t('fields.tagIdList.label')}</Label>
          <Input
            id="tagIdList"
            value={tagIdList}
            onChange={(e) => setTagIdList(e.target.value)}
            placeholder={t('fields.tagIdList.placeholder')}
          />
        </div>

        <div className="space-y-2">
          <Label>{t('fields.image.label')}</Label>
          <ImageUpload
            value={image || undefined}
            onChange={(v) => setImage(typeof v === 'string' ? v : (v[0] ?? ''))}
            placeholder={t('fields.image.placeholder')}
          />
        </div>

        <div className="space-y-2">
          <Label>{t('fields.introduction.label')}</Label>
          <TiptapRichText
            value={introduction}
            onChange={setIntroduction}
            placeholder={t('fields.introduction.placeholder')}
            className="w-full"
          />
        </div>

        <div className="space-y-2">
          <Label>{t('fields.file.label')}</Label>
          {fileName ? (
            <div className="flex items-center justify-between rounded-md px-3 py-2">
              <span className="flex items-center gap-2 text-body">
                <FileText className="h-4 w-4 text-primary" />
                {fileName}
              </span>
              <button
                type="button"
                onClick={onRemoveFile}
                className="text-muted-foreground hover:text-destructive"
                aria-label={t('fields.file.removeLabel')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-line-container px-3 py-6 text-body text-muted-foreground transition-colors hover:bg-accent hover:text-primary">
              <Upload className="h-5 w-5" />
              {uploadPending ? t('fields.file.uploading') : t('fields.file.select')}
              <input
                type="file"
                className="hidden"
                onChange={onFileChange}
                disabled={uploadPending}
              />
            </label>
          )}
          {uploadIsError && (
            <p className="text-label text-destructive">{toUserFriendlyMessage(uploadError)}</p>
          )}
        </div>

        {formError && <p className="text-body text-destructive">{formError}</p>}
        {saveIsError && !formError && (
          <p className="text-body text-destructive">{toUserFriendlyMessage(saveError)}</p>
        )}

        <div className="flex items-center gap-3 pt-2">
          <Button onClick={onSubmit} disabled={savePending}>
            {savePending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? t('submit.edit') : t('submit.create')}
          </Button>
          <Button variant="outline" onClick={onCancel}>
            {t('submit.cancel')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
