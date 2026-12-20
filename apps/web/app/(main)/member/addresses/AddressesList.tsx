'use client'

import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Empty } from '@/components/common'
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { MapPin, Pencil, Check } from 'lucide-react'
import { Card, CardContent, Button } from '@ihui/ui-react'
import { AiAssistButton } from '@/components/ai/ai-assist'
import type { Address } from './types'

interface Props {
  list: Address[]
  delPending: boolean
  defaultPending: boolean
  onEdit: (a: Address) => void
  onDelete: (id: string) => void
  onSetDefault: (id: string) => void
}

export function AddressesList({
  list,
  delPending,
  defaultPending,
  onEdit,
  onDelete,
  onSetDefault,
}: Props) {
  const t = useTranslations('memberAddressesPage')
  if (list.length === 0) {
    return (
      <Empty
        icon={MapPin}
        title={t('emptyTitle')}
        action={<AiAssistButton ctx={{ channel: 'list', errorCode: 'address.empty' }} />}
        className="rounded-lg border border-line-container border-dashed"
      />
    )
  }

  return (
    <div className="space-y-2">
      {list.map((a) => (
        <Card key={a.id} className="transition-colors hover:bg-accent">
          <CardContent className="min-[640px]:p-3 space-y-1 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-body font-medium">{a.name}</span>
                <span className="text-label text-muted-foreground">{a.phone}</span>
                {a.isDefault && (
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-label font-medium text-primary">
                    {t('defaultBadge')}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  aria-label={t('editAria')}
                  variant="ghost"
                  size="icon"
                  onClick={() => onEdit(a)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <RowDeleteButton
                  aria-label={t('deleteAria')}
                  variant="ghost"
                  size="icon-xs"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => onDelete(a.id)}
                  disabled={delPending}
                  tone="default"
                  iconClassName="h-3.5 w-3.5"
                />
              </div>
            </div>
            <p className="text-body text-muted-foreground">
              {a.province}
              {a.city}
              {a.district}
              {a.detail}
            </p>
            {!a.isDefault && (
              <Button
                variant="ghost"
                size="xs"
                className="px-2 text-label"
                onClick={() => onSetDefault(a.id)}
                disabled={defaultPending}
              >
                <Check className="h-3 w-3" />
                {t('setDefault')}
              </Button>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
