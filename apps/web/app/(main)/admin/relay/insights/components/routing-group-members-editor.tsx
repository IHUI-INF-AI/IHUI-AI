// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/** 路由组成员编辑行（2026-12-21）：模型 / 优先级 / 权重 / 启用 / 移除 + 加成员。 */
import { Plus, Trash2 } from 'lucide-react'
import { Button, Input, Label, Switch } from '@ihui/ui-react'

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
  const patch = (idx: number, part: Partial<MemberDraft>) =>
    onChange(members.map((m, i) => (i === idx ? { ...m, ...part } : m)))

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label>成员（按优先级数字越小越靠前）</Label>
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
          加成员
        </Button>
      </div>
      {members.length === 0 ? (
        <p className="text-label text-muted-foreground">还没有成员。</p>
      ) : (
        <div className="space-y-1.5">
          {members.map((m, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1.5">
              <Input
                value={m.model}
                onChange={(e) => patch(i, { model: e.target.value })}
                placeholder="模型名（如 claude-opus-5-5）"
                aria-label={`成员 ${i + 1} 模型`}
                className="min-w-[160px] flex-1"
              />
              <Input
                value={m.priority}
                onChange={(e) => patch(i, { priority: e.target.value })}
                aria-label={`成员 ${i + 1} 优先级`}
                className="w-16"
                inputMode="numeric"
                title="优先级"
              />
              <Input
                value={m.weight}
                onChange={(e) => patch(i, { weight: e.target.value })}
                aria-label={`成员 ${i + 1} 权重`}
                className="w-16"
                inputMode="numeric"
                title="权重"
              />
              <Switch
                checked={m.enabled}
                onCheckedChange={(v) => patch(i, { enabled: v })}
                aria-label={`成员 ${i + 1} 启用`}
              />
              <Button
                size="xs"
                variant="outline"
                onClick={() => onChange(members.filter((_, idx) => idx !== i))}
                aria-label={`移除成员 ${i + 1}`}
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
