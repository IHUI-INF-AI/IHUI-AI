// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { LazyRichTextEditor } from '@/components/editor/LazyRichTextEditor'
import { DatePicker } from '@/components/form/DatePicker'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Input,
  Label,
} from '@ihui/ui-react'

import type { useNewsInformation } from './useNewsInformation'

type Props = ReturnType<typeof useNewsInformation>

export function NewsInfoDialog(props: Props) {
  const t = useTranslations('admin.news')
  const tc = useTranslations('common')
  const {
    infoOpen,
    setInfoOpen,
    editingInfo,
    infoForm,
    setInfoForm,
    infoErr,
    closeInfoDialog,
    submitInfo,
    saveInfoMut,
  } = props

  return (
    <Dialog open={infoOpen} onOpenChange={(o) => (o ? setInfoOpen(true) : closeInfoDialog())}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <form onSubmit={submitInfo} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editingInfo ? t('editInfo') : t('createInfo')}</DialogTitle>
          </DialogHeader>
          {infoErr && <div className="form-error">{infoErr}</div>}
          <div className="space-y-2">
            <Label htmlFor="info-title">{t('colTitle')} *</Label>
            <Input
              id="info-title"
              value={infoForm.title}
              onChange={(e) => setInfoForm({ ...infoForm, title: e.target.value })}
              placeholder={t('titlePlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="info-type">{t('type')}</Label>
              <Input
                id="info-type"
                value={infoForm.type}
                onChange={(e) => setInfoForm({ ...infoForm, type: e.target.value })}
                placeholder={t('typePlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="info-url">URL</Label>
              <Input
                id="info-url"
                value={infoForm.url}
                onChange={(e) => setInfoForm({ ...infoForm, url: e.target.value })}
                placeholder={t('urlPlaceholder')}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="info-sourceName">{t('sourceName')}</Label>
              <Input
                id="info-sourceName"
                value={infoForm.sourceName}
                onChange={(e) => setInfoForm({ ...infoForm, sourceName: e.target.value })}
                placeholder={t('sourceNamePlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="info-sourceUrl">{t('sourceUrl')}</Label>
              <Input
                id="info-sourceUrl"
                value={infoForm.sourceUrl}
                onChange={(e) => setInfoForm({ ...infoForm, sourceUrl: e.target.value })}
                placeholder={t('sourceUrlPlaceholder')}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="info-sourceCreator">{t('sourceCreator')}</Label>
              <Input
                id="info-sourceCreator"
                value={infoForm.sourceCreator}
                onChange={(e) => setInfoForm({ ...infoForm, sourceCreator: e.target.value })}
                placeholder={t('sourceCreatorPlaceholder')}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="info-browse">{t('browse')}</Label>
              <Input
                id="info-browse"
                type="number"
                min="0"
                value={infoForm.browse}
                onChange={(e) => setInfoForm({ ...infoForm, browse: e.target.value })}
                placeholder={t('browsePlaceholder')}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t('sourceTime')}</Label>
              <DatePicker
                value={infoForm.sourceTime}
                onChange={(v) => setInfoForm({ ...infoForm, sourceTime: v })}
                placeholder={t('selectSourceTime')}
              />
            </div>
            <div>
              <Label>{t('insertTime')}</Label>
              <DatePicker
                value={infoForm.insertTime}
                onChange={(v) => setInfoForm({ ...infoForm, insertTime: v })}
                placeholder={t('selectInsertTime')}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="info-creator">{t('creator')}</Label>
              <Input
                id="info-creator"
                value={infoForm.creator}
                onChange={(e) => setInfoForm({ ...infoForm, creator: e.target.value })}
                placeholder={t('creatorPlaceholder')}
              />
            </div>
            <div>
              <Label>{t('colCreatedAt')}</Label>
              <DatePicker
                value={infoForm.crearedTime}
                onChange={(v) => setInfoForm({ ...infoForm, crearedTime: v })}
                placeholder={t('selectCreatedAt')}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t('fieldContent')}</Label>
            <LazyRichTextEditor
              ariaLabel={t('fieldContent')}
              value={infoForm.content}
              onChange={(html) => setInfoForm({ ...infoForm, content: html })}
              placeholder={t('contentPlaceholder')}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="tertiary"
              onClick={closeInfoDialog}
              disabled={saveInfoMut.isPending}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={saveInfoMut.isPending}>
              {saveInfoMut.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {tc('confirm')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠