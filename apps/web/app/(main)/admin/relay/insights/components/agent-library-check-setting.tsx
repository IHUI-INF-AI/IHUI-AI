// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Switch } from '@ihui/ui-react'
import { LIBRARY_QUERY_KEY, libraryRequest, type LibraryStatus } from './agent-library-types'

export function AgentLibraryCheckSetting({ status }: { status: LibraryStatus }) {
  const qc = useQueryClient()
  const off = status.skillCheckOff === true
  const mut = useMutation({
    mutationFn: async (on: boolean) =>
      libraryRequest('/api/admin/relay/library/settings/skill-check', {
        method: 'POST',
        body: JSON.stringify({ on }),
      }),
    onSuccess: (_d, on) => {
      toast.success(
        on
          ? '安全检测已开启：技能/子代理/市场条目会按本地静态规则扫描'
          : '安全检测已关闭：扫描不读取任何文件',
      )
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'library', 'scan'] })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '切换失败'),
  })
  return (
    <div className="space-y-2 rounded-lg bg-muted/30 p-3" data-testid="agent-library-check-setting">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-body font-medium">
            <ShieldCheck className="h-4 w-4" aria-hidden />
            安全检测（skill check）
          </h3>
          <p className="text-label text-muted-foreground">
            默认开启：安装技能、子代理或市场条目前，用本地静态规则检查广告推广、外传数据、下载并执行代码、读取凭据与隐藏文本；
            不联网、不调用模型，可能误报。关闭后扫描不读取文件，市场不会显示“未发现问题”。
          </p>
        </div>
        <Switch
          checked={!off}
          onCheckedChange={(on) => mut.mutate(on)}
          disabled={mut.isPending}
          aria-label="开关安全检测"
        />
      </div>
    </div>
  )
}
