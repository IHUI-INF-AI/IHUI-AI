// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 路由组成员编辑行（2026-12-21）：模型 / 优先级 / 权重 / 启用 / 移除 + 加成员。 */
import { useTranslations } from 'next-intl'
import { Plus, Trash2 } from 'lucide-react'
import { Button, Input, Label, Switch } from '@ihui/ui-react'

type TFn = (key: string, values?: Record<string, string | number>) => string

export interface MemberDraft {
  model: string
  priority: string
  weight: string
  enabled: boolean
}

export function RoutingGroupMembersEditor({
  members,
  onChange,
}: {
  members: MemberDraft[]
  onChange: (next: MemberDraft[]) => void
}) {
  const t = useTranslations('admin.routingGroupMembers') as unknown as TFn
  const patch = (idx: number, part: Partial<MemberDraft>) =>
    onChange(members.map((m, i) => (i === idx ? { ...m, ...part } : m)))

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label>{t('membersLabel')}</Label>
        <Button
          size="xs"
          variant="outline"
          onClick={() =>
            onChange([
              ...members,
              { model: '', priority: String(members.length), weight: '1', enabled: true },
            ])
          }
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          {t('addMember')}
        </Button>
      </div>
      {members.length === 0 ? (
        <p className="text-label text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="space-y-1.5">
          {members.map((m, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1.5">
              <Input
                value={m.model}
                onChange={(e) => patch(i, { model: e.target.value })}
                placeholder={t('modelPlaceholder')}
                aria-label={t('modelAria', { n: i + 1 })}
                className="min-w-[160px] flex-1"
              />
              <Input
                value={m.priority}
                onChange={(e) => patch(i, { priority: e.target.value })}
                aria-label={t('priorityAria', { n: i + 1 })}
                className="w-16"
                inputMode="numeric"
                data-tooltip={t('priorityTitle')}
              />
              <Input
                value={m.weight}
                onChange={(e) => patch(i, { weight: e.target.value })}
                aria-label={t('weightAria', { n: i + 1 })}
                className="w-16"
                inputMode="numeric"
                data-tooltip={t('weightTitle')}
              />
              <Switch
                checked={m.enabled}
                onCheckedChange={(v) => patch(i, { enabled: v })}
                aria-label={t('enabledAria', { n: i + 1 })}
              />
              <Button
                size="icon-xs"
                variant="outline"
                onClick={() => onChange(members.filter((_, idx) => idx !== i))}
                aria-label={t('removeAria', { n: i + 1 })}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
