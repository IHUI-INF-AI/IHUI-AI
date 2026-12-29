// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」页头的导出 / 导入入口（ihui-agent-pack v1）。
 * 导出：勾了人就只导勾选的，没勾就导「在用的」全部自建智能体（内置系统定义不导出）。
 * 导入：选一份 .json 包，逐条新建到当前账号名下，逐项回执（谁成了 / 谁没成、为什么）。
 */
'use client'

import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslations } from 'next-intl'
import { Download, Upload } from 'lucide-react'

import { MasterButton } from './master-button'
import { Tooltip } from '@/components/feedback'
import { downloadBlob } from '@/lib/download'
import { masterApi as api } from './master-api'
import { describeMasterError } from './master-error-text'
import type { CreatedAgentsCtx } from './created-agents-data'
import {
  AgentPackError,
  agentPackFilename,
  buildAgentPack,
  importAgentPack,
  parseAgentPack,
  pickPortableAgent,
  serializeAgentPack,
  type AgentPackAgent,
} from './agent-pack'
import { Input } from '@ihui/ui-react'

export function CreatedAgentsTransfer({ ctx }: { ctx: CreatedAgentsCtx }) {
  const t = useTranslations('createdAgentsTransfer')
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'export' | 'import' | ''>('')

  const exportable = ctx.visibleDefinitions.filter(
    (item) => !item.isBuiltin && item.status !== 'deleted',
  )
  const chosen =
    ctx.selectedCount > 0 ? exportable.filter((item) => ctx.selected.has(item.id)) : exportable

  const onExport = async () => {
    if (!chosen.length || busy) return
    setBusy('export')
    try {
      const settled = await Promise.allSettled(
        chosen.map((item) =>
          api<Record<string, unknown>>(`/api/agent-registry/definitions/${item.id}`),
        ),
      )
      const agents: AgentPackAgent[] = []
      for (const r of settled) {
        if (r.status !== 'fulfilled' || !r.value) continue
        const picked = pickPortableAgent(r.value)
        if (picked) agents.push(picked)
      }
      if (!agents.length) {
        ctx.setError(t('exportEmpty'))
        return
      }
      const text = serializeAgentPack(buildAgentPack(agents))
      downloadBlob(new Blob([text], { type: 'application/json' }), agentPackFilename(), {
        revokeDelayMs: 1000,
      })
      ctx.setError('')
      ctx.setNotice(t('exported', { count: agents.length }))
    } catch (err) {
      ctx.setNotice('')
      ctx.setError(describeMasterError(err, t('exportFailed')))
    } finally {
      setBusy('')
    }
  }

  const onImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || busy) return
    setBusy('import')
    try {
      const text = await file.text()
      let pack
      try {
        pack = parseAgentPack(text)
      } catch (err) {
        const code = err instanceof AgentPackError ? err.code : 'format'
        const map: Record<string, string> = {
          format: t('errFormat'),
          version: t('errVersion'),
          empty: t('errEmpty'),
          agent: t('errAgent'),
        }
        ctx.setNotice('')
        ctx.setError(map[code] ?? t('errFormat'))
        return
      }
      const receipt = await importAgentPack(
        pack,
        (body) =>
          api('/api/agent-registry/definitions', { method: 'POST', body: JSON.stringify(body) }),
        (err) => describeMasterError(err, t('itemFailed')),
      )
      await Promise.all([ctx.load(true), ctx.loadUnified(true)])
      if (receipt.failed === 0) {
        ctx.setError('')
        ctx.setNotice(t('importedAll', { count: receipt.succeeded }))
      } else {
        const failed = receipt.items
          .filter((item) => !item.ok)
          .map((item) => `${item.name}：${item.reason ?? ''}`)
          .join('；')
        ctx.setNotice('')
        ctx.setError(
          `${t('importedPartial', { succeeded: receipt.succeeded, failed: receipt.failed })}（${failed}）`,
        )
      }
    } catch (err) {
      ctx.setNotice('')
      ctx.setError(describeMasterError(err, t('importFailed')))
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <Input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label={t('import')}
        onChange={(e) => void onImportFile(e)}
      />
      <Tooltip content={chosen.length === 0 ? t('exportDisabledHint') : t('exportHint')}>
        <span className="inline-flex">
          <MasterButton
            size="label"
            type="button"
            disabled={busy !== '' || chosen.length === 0}
            onClick={() => void onExport()}
            className="px-3"
          >
            <Download className="h-3.5 w-3.5" />
            {ctx.selectedCount > 0 ? t('exportSelected', { count: chosen.length }) : t('exportAll')}
          </MasterButton>
        </span>
      </Tooltip>
      <Tooltip content={t('importHint')}>
        <span className="inline-flex">
          <MasterButton
            size="label"
            type="button"
            disabled={busy !== ''}
            onClick={() => fileRef.current?.click()}
            className="px-3"
          >
            <Upload className="h-3.5 w-3.5" />
            {busy === 'import' ? t('importing') : t('import')}
          </MasterButton>
        </span>
      </Tooltip>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
