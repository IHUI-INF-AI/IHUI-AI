// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 生成页面（POC 第七轮）
 *
 * 为什么先做「复制粘贴」而不是直接调模型：
 *   模型这一层是最不稳定的（鉴权、配额、流式、重试），而 spec → 校验 → 落库是最该先钉死的。
 *   这里把「合同 + 解析 + 校验 + 修复提示」做成可复用的一层，后面接任何模型/网关都只是换输入源。
 *
 * 内部工具页，文案沿用中文硬编码（与 /admin/gen-ui 一致）。
 */

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCopy,
  Database,
  ExternalLink,
  ChevronLeft,
  Loader2,
  Rocket,
  Sparkles,
  Square,
} from 'lucide-react'
import { Button, Textarea, NativeSelect, Input } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { apiOrThrow } from '@/lib/api'
import {
  buildRepairPrompt,
  buildSpecPrompt,
  generateSpecWithRetry,
  parseSpecText,
  type GenerateSpecResult,
  type ParsedSpecText,
} from '@/gen-ui/generator/ai-contract'
import {
  requirementFromGenTable,
  tableHintFromGenTable,
  type GenTablePayload,
} from '@/gen-ui/generator/from-gen-table'
import { fillDictionaryOptions } from '@/gen-ui/generator/dictionary-fill'
import { createRemoteStreamingCompletion } from '@/gen-ui/spec/generate-client'
import { diffSpecs, summarizeDiff, type SpecDiffSummary } from '@/gen-ui/spec/diff'
import { recordSpecEvent } from '@/gen-ui/spec/events'
import { useSpecDrift } from '@/gen-ui/spec/use-spec-drift'
import {
  parseSpecAiEditSearch,
  specAiEditPath,
  specPagePath,
  specPreviewPath,
  type SpecVariant,
} from '@/gen-ui/spec/links'
import { loadPageSpec, publishPageSpec, savePageSpec } from '@/gen-ui/spec/store'
import { webSpecStore } from '@/gen-ui/spec/store-web'
import {
  MagicIcon,
  PROVENANCE_KEYS,
  buildSampleRequirement,
  AREA_CLASS,
  generatedTableFromSpec,
  FieldLabel,
  copyTextFeedback,
  type PublishProvenance,
} from './gen-ui-helpers'
import { useTranslations } from 'next-intl'
import { useAuth } from '@/hooks/use-auth'
import { PageShell } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'
export default function GenUiAiPage() {
  const tf = useTranslations('admin.genUiAi') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  const { user } = useAuth()
  const actor = user?.nickname || user?.username || user?.email || tf('roleAdmin')
  const [requirement, setRequirement] = React.useState(() => buildSampleRequirement((key) => tf(key)))
  const [tableHint, setTableHint] = React.useState(
    'sys_config(config_id:int, config_key:varchar, config_value:text, config_type:varchar, remark:varchar)',
  )
  const [output, setOutput] = React.useState('')
  const [parsed, setParsed] = React.useState<ParsedSpecText | null>(null)
  const drift = useSpecDrift(parsed?.ok ? (parsed.spec ?? null) : null)
  const [driftOverride, setDriftOverride] = React.useState(false)
  const driftSpecId = parsed?.ok ? (parsed.spec?.id ?? '') : ''
  React.useEffect(() => {
    setDriftOverride(false)
  }, [driftSpecId])
  const [run, setRun] = React.useState<GenerateSpecResult | null>(null)
  const [message, setMessage] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [generating, setGenerating] = React.useState(false)
  const [streamModel, setStreamModel] = React.useState<string | null>(null)
  const [streamNotice, setStreamNotice] = React.useState('')
  const [sourceTable, setSourceTable] = React.useState('')
  const [loadedTable, setLoadedTable] = React.useState<string | null>(null)
  const [loadedPayload, setLoadedPayload] = React.useState<GenTablePayload | null>(null)
  const [loadingTable, setLoadingTable] = React.useState(false)
  const [publishedId, setPublishedId] = React.useState<string | null>(null)
  const [pendingDiff, setPendingDiff] = React.useState<SpecDiffSummary | null>(null)
  const [confirmOverwrite, setConfirmOverwrite] = React.useState(false)
  /** AI 增量修改：当前通过校验的 spec 是基线，指令只改点名的内容 */
  const [revision, setRevision] = React.useState('')
  const [revising, setRevising] = React.useState(false)
  /** 按已发布/草稿 key 加载已有 spec，加载后同样可以走 AI 增量修改 */
  const [existingSpecId, setExistingSpecId] = React.useState('')
  const [loadVariant, setLoadVariant] = React.useState<SpecVariant>('published')
  const [loadingExisting, setLoadingExisting] = React.useState(false)
  const [loadStatus, setLoadStatus] = React.useState('')
  /** 本次发布该记成什么来源；只有模型输出通过校验后才升级为 AI 生成/修订 */
  const [provenance, setProvenance] = React.useState<PublishProvenance>({
    source: 'manual',
    model: null,
    instruction: null,
  })
  const abortRef = React.useRef<AbortController | null>(null)
  /** 深链 ?spec=... 只在首次挂载自动加载一次，避免状态更新触发重复请求 */
  const deepLinkReadRef = React.useRef(false)

  const prompt = React.useMemo(
    () => buildSpecPrompt({ requirement, tableHint }),
    [requirement, tableHint],
  )

  /** 模型原始 JSON 在进入校验器前补字典 options；未读表时原样透传 */
  const transformRaw = React.useCallback(
    (raw: unknown) => (loadedPayload ? fillDictionaryOptions(raw, loadedPayload) : raw),
    [loadedPayload],
  )

  async function copyText(text: string, okText: string) {
    setMessage(await copyTextFeedback(text, okText, tf('copyFailed')))
  }

  /**
   * 按已发布/草稿 key 加载已有 spec。
   *
   * 这是 AI 修订的第二个入口：不必先在页面里生成一遍，已上线的页面可以直接按 id 读回来，
   * 再在它上面做增量修改。加载成功后如果能从 gen.<AdminTable>.list 反推出表名，会回读表结构，
   * 让字典候选/表单控件提示仍然完整。
   *
   * input 用于管理台深链/首次自动加载；手动点按钮时不传，读输入框与下拉框。
   */
  async function loadExistingSpec(input?: { id?: string; variant?: SpecVariant }) {
    const id = (input?.id ?? existingSpecId).trim()
    const variant = input?.variant ?? loadVariant
    const variantLabel = variant === 'draft' ? tf('variantDraft') : tf('variantPublished')
    if (!id) {
      setMessage(tf('needSpecId'))
      return
    }
    setExistingSpecId(id)
    setLoadVariant(variant)
    setLoadingExisting(true)
    setMessage('')
    setLoadStatus('')
    try {
      const loaded = await loadPageSpec(id, webSpecStore, variant)
      if (!loaded.found) throw new Error(tf('specNotFound', { variant: variantLabel, id }))
      if (!loaded.spec) throw new Error(loaded.errors.join('；') || tf('specInvalid'))

      setParsed({ ok: true, spec: loaded.spec, errors: [], warnings: [], raw: loaded.spec })
      setOutput(JSON.stringify(loaded.spec, null, 2))
      setRun(null)
      setPublishedId(variant === 'published' ? id : null)
      setPendingDiff(null)
      setConfirmOverwrite(false)
      setRevision('')
      setProvenance({ source: 'manual', model: null, instruction: null })

      // 成功加载后把地址收敛成可复制的深链；刷新页面仍会加载同一版本。
      const nextUrl = specAiEditPath(id, variant)
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState(null, '', nextUrl)
      }

      const tableName = generatedTableFromSpec(loaded.spec)
      if (!tableName) {
        setLoadedTable(null)
        setLoadedPayload(null)
        setLoadStatus(tf('loadedNoTable', { variant: variantLabel, id }))
        setMessage(tf('loadedNoTable', { variant: variantLabel, id }))
        return
      }

      setSourceTable(tableName)
      try {
        const payload = await apiOrThrow<GenTablePayload>(
          `/api/gen-table/tables/by-name/${encodeURIComponent(tableName)}`,
        )
        setLoadedTable(tableName)
        setLoadedPayload(payload)
        setTableHint(tableHintFromGenTable(payload, payload.dictionaries))
        setLoadStatus(
          tf('loadedWithTable', { variant: variantLabel, id, table: tableName, cols: payload.columns.length }),
        )
        setMessage(
          tf('loadedWithTable', { variant: variantLabel, id, table: tableName, cols: payload.columns.length }),
        )
      } catch (error) {
        setLoadedTable(null)
        setLoadedPayload(null)
        const reason = toFriendlyOr(error, tf('actionFailed'))
        setLoadStatus(
          tf('tableReadFailedShort', { variant: variantLabel, id, table: tableName }),
        )
        setMessage(
          tf('tableReadFailedLong', { variant: variantLabel, id, table: tableName, reason }),
        )
      }
    } catch (error) {
      setMessage(tf('loadSpecFailed', { variant: variantLabel, msg: toFriendlyOr(error, tf('actionFailed')) }))
    } finally {
      setLoadingExisting(false)
    }
  }

  // 管理台「AI 修改」/ 复制深链进入时自动加载一次；手动输入仍走「加载 spec」按钮。
  React.useEffect(() => {
    if (deepLinkReadRef.current) return
    deepLinkReadRef.current = true
    const link = parseSpecAiEditSearch(window.location.search)
    if (link) void loadExistingSpec(link)
    // 只读初始地址，不随 state/函数重建再次触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * 从 gen_table 读取真实表结构。
   *
   * 直接按名查详情（服务端单表查找），不再拉前 100 张列表；表不存在时 API 返回
   * 404「表 xxx 未导入」，页面原样展示，不猜一张近似的表。
   */
  async function loadTableStructure() {
    const name = sourceTable.trim().toLowerCase()
    if (!name) {
      setMessage(tf('needTableName'))
      return
    }
    setLoadingTable(true)
    setMessage('')
    try {
      const payload = await apiOrThrow<GenTablePayload>(
        `/api/gen-table/tables/by-name/${encodeURIComponent(name)}`,
      )
      setTableHint(tableHintFromGenTable(payload, payload.dictionaries))
      setRequirement(requirementFromGenTable(payload, payload.dictionaries))
      setSourceTable(payload.table.tableName)
      setLoadedTable(payload.table.tableName)
      setLoadedPayload(payload)
      setPublishedId(null)
      setPendingDiff(null)
      setConfirmOverwrite(false)
      setMessage(
        tf('tableLoaded', { table: payload.table.tableName, cols: payload.columns.length }),
      )
    } catch (error) {
      setLoadedTable(null)
      setMessage(tf('tableLoadFailed', { msg: toFriendlyOr(error, tf('actionFailed')) }))
    } finally {
      setLoadingTable(false)
    }
  }

  /**
   * 发布 = 先保存当前通过校验的 spec 为草稿，再整体拷到生产 key。
   *
   * 覆盖生产前先比较上一版：有差异就停在确认面板，必须勾选后才能 force 发布；
   * 新页面/完全一致则直接发，避免每轮都弹无意义的确认。
   */
  async function publishCurrent(force = false) {
    const spec = parsed?.ok ? parsed.spec : null
    if (!spec) return
    if (drift.isLoading) {
      setMessage(tf('schemaCheckingBeforePublish'))
      return
    }
    if (drift.report?.blocking) {
      if (!(drift.report.overridable && driftOverride)) {
        setMessage(tf('driftBlocksPublish', { errors: drift.report.errors.join('；') }))
        return
      }
    }
    setBusy(true)
    setPublishedId(null)
    setMessage('')
    try {
      const existing = await loadPageSpec(spec.id, webSpecStore, 'published')
      const diff = diffSpecs(existing.spec, spec)
      if (diff.status === 'changed' && !force) {
        setPendingDiff(diff)
        setConfirmOverwrite(false)
        setMessage(tf('confirmDiffNeeded', { diff: summarizeDiff(diff) }))
        return
      }
      await savePageSpec(spec.id, spec, webSpecStore, 'draft')
      const result = await publishPageSpec(spec.id, webSpecStore, {
        meta: {
          source: provenance.source,
          actor,
          model: provenance.source === 'manual' ? null : provenance.model,
          instruction: provenance.source === 'ai-revise' ? provenance.instruction : null,
          note: provenance.source === 'manual' ? tf('manualPublishNote') : null,
        },
      })
      let auditError: string | undefined
      try {
        await recordSpecEvent({
          specId: spec.id,
          action: 'publish',
          source: result.meta?.source ?? provenance.source,
          model: result.meta?.model ?? null,
          instruction: result.meta?.instruction ?? null,
          note: result.meta?.note ?? null,
        })
      } catch (error) {
        auditError = toFriendlyOr(error, tf('actionFailed'))
      }
      setPendingDiff(null)
      setConfirmOverwrite(false)
      setPublishedId(spec.id)
      const failures = [
        result.metaError ? tf('metaRecordFailed', { msg: result.metaError }) : '',
        auditError ? tf('auditEventFailed', { msg: auditError }) : '',
      ].filter(Boolean)
      setMessage(
        failures.length > 0
          ? tf('publishedPartial', { key: result.key, action: result.created ? tf('actionCreated') : tf('actionOverwritten'), failures: failures.join('；') })
          : tf('publishedOk', { key: result.key, action: result.created ? tf('actionCreated') : tf('actionOverwritten') }),
      )
    } catch (error) {
      setMessage(tf('publishFailed', { msg: toFriendlyOr(error, tf('actionFailed')) }))
    } finally {
      setBusy(false)
    }
  }

  function runParse() {
    setParsed(parseSpecText(output, {}, transformRaw))
    setRun(null)
    setPublishedId(null)
    setPendingDiff(null)
    setConfirmOverwrite(false)
    setProvenance({ source: 'manual', model: null, instruction: null })
    setMessage('')
  }

  /** 一键生成：模型逐 token 流式回传 → 校验 → 最多 2 轮修复；失败也把原文与错误留在页面上 */
  async function generate() {
    if (!requirement.trim()) {
      setMessage(tf('needRequirement'))
      return
    }
    const controller = new AbortController()
    abortRef.current = controller
    setGenerating(true)
    setLoadStatus('')
    setParsed(null)
    setRun(null)
    setOutput('')
    setMessage('')
    setStreamModel(null)
    setStreamNotice('')
    setPublishedId(null)
    setPendingDiff(null)
    setConfirmOverwrite(false)
    setProvenance({ source: 'manual', model: null, instruction: null })
    try {
      const streamed = createRemoteStreamingCompletion(
        (delta) => setOutput((prev) => prev + delta),
        controller.signal,
        (start) => {
          setStreamModel(start.model ?? null)
          setStreamNotice(
            start.attempts?.length
              ? tf('skippedModels', { models: start.attempts.map((attempt) => attempt.model).join('、') })
              : '',
          )
        },
      )
      const result = await generateSpecWithRetry({
        requirement,
        tableHint,
        complete: streamed,
        transformRaw,
        onRoundStart: () => {
          setOutput('')
          setStreamModel(null)
          setStreamNotice('')
        },
      })
      setOutput(result.text)
      setParsed(result.parsed)
      setRun(result)
      setStreamModel(result.model ?? null)
      setProvenance({
        source: result.ok ? 'ai-generate' : 'manual',
        model: result.ok ? (result.model ?? null) : null,
        instruction: null,
      })
      setMessage(
        result.ok
          ? tf('generatedOk', { model: result.model ?? tf('unknownModel'), count: result.attempts.length, stub: result.stub ? tf('stubFallback') : '' })
          : tf('generatedFail', { model: result.model ?? tf('unknownModel'), count: result.attempts.length }),
      )
    } catch (error) {
      if (controller.signal.aborted) {
        setMessage(tf('stoppedGenerate'))
      } else {
        setMessage(tf('generateFailed', { msg: toFriendlyOr(error, tf('actionFailed')) }))
      }
    } finally {
      abortRef.current = null
      setGenerating(false)
    }
  }

  /** AI 增量修改：把当前通过校验的 spec 作为基线，模型只改指令点名的内容 */
  async function revise() {
    const base = parsed?.ok ? parsed.spec : null
    if (!base) {
      setMessage(tf('needValidSpec'))
      return
    }
    const instruction = revision.trim()
    if (!instruction) {
      setMessage(tf('needInstruction'))
      return
    }
    const controller = new AbortController()
    abortRef.current = controller
    setRevising(true)
    setRun(null)
    setOutput('')
    setMessage('')
    setStreamModel(null)
    setStreamNotice('')
    setPublishedId(null)
    setPendingDiff(null)
    setConfirmOverwrite(false)
    try {
      const streamed = createRemoteStreamingCompletion(
        (delta) => setOutput((prev) => prev + delta),
        controller.signal,
        (start) => {
          setStreamModel(start.model ?? null)
          setStreamNotice(
            start.attempts?.length
              ? tf('skippedModels', { models: start.attempts.map((attempt) => attempt.model).join('、') })
              : '',
          )
        },
      )
      const result = await generateSpecWithRetry({
        requirement: instruction,
        tableHint,
        currentSpec: base,
        complete: streamed,
        transformRaw,
        onRoundStart: () => {
          setOutput('')
          setStreamModel(null)
          setStreamNotice('')
        },
      })
      setOutput(result.text)
      setParsed(result.parsed)
      setRun(result)
      setStreamModel(result.model ?? null)
      setProvenance({
        source: result.ok ? 'ai-revise' : provenance.source,
        model: result.ok ? (result.model ?? null) : provenance.model,
        instruction: result.ok ? instruction : provenance.instruction,
      })
      setMessage(
        result.ok
          ? tf('revisedOk', { model: result.model ?? tf('unknownModel'), count: result.attempts.length, stub: result.stub ? tf('stubFallback') : '' })
          : tf('revisedFail', { model: result.model ?? tf('unknownModel'), count: result.attempts.length }),
      )
    } catch (error) {
      if (controller.signal.aborted) {
        setMessage(tf('stoppedRevise'))
      } else {
        setMessage(tf('reviseFailed', { msg: toFriendlyOr(error, tf('actionFailed')) }))
      }
    } finally {
      abortRef.current = null
      setRevising(false)
    }
  }

  async function saveDraft() {
    const spec = parsed?.ok ? parsed.spec : null
    if (!spec) return
    setBusy(true)
    setMessage('')
    try {
      const result = await savePageSpec(spec.id, spec, webSpecStore, 'draft')
      setMessage(tf('draftSavedMsg', { key: result.key, action: result.created ? tf('actionCreated') : tf('actionOverwritten') }))
    } catch (error) {
      setMessage(toFriendlyOr(error, tf('actionFailed')))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell adminSurface padded={false} back={false} className="w-full space-y-sm">
      <header className="space-y-1">
        <AdminPageTitle>{tf('pageTitle')}</AdminPageTitle>
        <p className="font-[weight:inherit] text-label text-muted-foreground">
          {tf('introLine')}
        </p>
        <p className="font-[weight:inherit] text-label text-muted-foreground">
          <Link className="underline" href="/admin/gen-ui">
            <ChevronLeft aria-hidden="true" className="inline size-3.5 align-[-2px]" />
            <span>{tf('backToConsole')}</span>
          </Link>
        </p>
      </header>

      <section data-testid="gen-ui-ai-existing-panel" className="space-y-2 rounded-xl p-4">
        <FieldLabel hint={tf('existingHint')}>{tf('existingLabel')}</FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="gen-ui-ai-existing-spec"
            className="font-[weight:inherit] min-w-48 flex-1 rounded-md border border-line-container bg-transparent px-3 py-2 font-mono text-label shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus h-auto"
            value={existingSpecId}
            onChange={(event) => setExistingSpecId(event.target.value)}
            placeholder={tf('existingPlaceholder')}
            spellCheck={false}
          />
          <NativeSelect
            id="gen-ui-ai-load-variant"
            value={loadVariant}
            onChange={(event) => setLoadVariant(event.target.value as 'published' | 'draft')}
            className="font-[weight:inherit] h-9 rounded-md border border-line-container bg-transparent px-2 text-label"
            aria-label={tf('loadVariantAria')}
          >
            <option value="published">{tf('variantPublished')}</option>
            <option value="draft">{tf('variantDraft')}</option>
          </NativeSelect>
          <Button
            variant="outline"
            onClick={() => void loadExistingSpec()}
            disabled={loadingExisting}
          >
            {loadingExisting ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Database className="mr-1 h-4 w-4" />
            )}
            {tf('loadSpec')}
          </Button>
        </div>
        <p className="text-size-caption text-muted-foreground">
          {tf('existingDescription')}
        </p>
        {loadStatus && (
          <div
            data-testid="gen-ui-ai-load-status"
            className="rounded-md bg-primary/5 px-2 py-1 text-size-caption text-primary"
          >
            {loadStatus}
          </div>
        )}
      </section>

      <section className="space-y-2 rounded-lg p-4">
        <FieldLabel hint={tf('sourceTableHint')}>{tf('sourceTableLabel')}</FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            className="font-[weight:inherit] min-w-48 flex-1 rounded-md border border-line-container bg-transparent px-3 py-2 font-mono text-label shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus h-auto"
            value={sourceTable}
            onChange={(event) => {
              setSourceTable(event.target.value)
              setLoadedTable(null)
              setLoadedPayload(null)
            }}
            placeholder={tf('sourceTablePlaceholder')}
            spellCheck={false}
          />
          <Button variant="outline" onClick={loadTableStructure} disabled={loadingTable}>
            {loadingTable ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Database className="mr-1 h-4 w-4" />
            )}
            {tf('loadTableBtn')}
          </Button>
          {loadedTable && (
            <span className="text-size-caption text-emerald-600">{tf('loadedTable', { name: loadedTable })}</span>
          )}
        </div>
        <p className="text-size-caption text-muted-foreground">
          {tf('tableDesc')}
        </p>

        <FieldLabel hint={tf('requirementHint')}>{tf('requirementLabel')}</FieldLabel>
        <Textarea
          className={cn(AREA_CLASS, 'h-44')}
          value={requirement}
          onChange={(event) => setRequirement(event.target.value)}
          aria-label={tf('requirementLabel')}
          spellCheck={false}
        />

        <FieldLabel hint={tf('tableHintHint')}>{tf('tableHintLabel')}</FieldLabel>
        <Input
          className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 font-mono text-label shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus h-auto"
          value={tableHint}
          onChange={(event) => setTableHint(event.target.value)}
          spellCheck={false}
        />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button onClick={generate} disabled={generating || revising || !requirement.trim()}>
            {generating ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-1 h-4 w-4" />
            )}
            {tf('generateBtn')}
          </Button>
          {(generating || revising) && (
            <Button variant="outline" onClick={() => abortRef.current?.abort()}>
              <Square className="mr-1 h-4 w-4" />
              {tf('stopBtn')}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => copyText(prompt, tf('copyPromptDone'))}
          >
            <ClipboardCopy className="mr-1 h-4 w-4" />
            {tf('copyPromptBtn')}
          </Button>
          <span className="text-size-caption text-muted-foreground">
            {generating
              ? tf('streamingGen', {
                  model: streamModel ? tf('streamingModelWrap', { model: streamModel }) : '',
                  notice: streamNotice ? tf('streamingNoticeWrap', { notice: streamNotice }) : '',
                  count: output.length,
                })
              : tf('promptLocked')}
          </span>
        </div>

        <details className="rounded-md border border-line-container bg-muted/20">
          <summary className="font-[weight:inherit] cursor-pointer px-3 py-2 text-label text-muted-foreground">
            {tf('viewFullPrompt', { count: prompt.length })}
          </summary>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap px-3 pb-3 font-mono text-size-caption leading-relaxed text-muted-foreground">
            {prompt}
          </pre>
        </details>
      </section>

      <section className="space-y-2 rounded-lg p-4">
        <FieldLabel hint={tf('outputHint')}>{tf('outputLabel')}</FieldLabel>
        <Textarea
          className={cn(AREA_CLASS, 'h-56')}
          value={output}
          onChange={(event) => {
            setOutput(event.target.value)
            setParsed(null)
            setRun(null)
            setPublishedId(null)
            setPendingDiff(null)
            setConfirmOverwrite(false)
          }}
          aria-label={tf('outputLabel')}
          placeholder={tf('outputPlaceholder')}
          spellCheck={false}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={runParse} disabled={!output.trim()}>
            <MagicIcon className="mr-1 h-4 w-4" />
            {tf('parseBtn')}
          </Button>
          {parsed && !parsed.ok && (
            <Button
              variant="outline"
              onClick={() =>
                copyText(
                  buildRepairPrompt(prompt, parsed.errors),
                  tf('repairCopied'),
                )
              }
            >
              {tf('copyRepairBtn')}
            </Button>
          )}
          {parsed?.ok && (
            <>
              <Button onClick={saveDraft} disabled={busy}>
                {busy ? (
                  <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-1 h-4 w-4" />
                )}
                {tf('saveDraftBtn')}
              </Button>
              <Button
                variant="outline"
                onClick={() => publishCurrent()}
                disabled={
                  busy ||
                  drift.isLoading ||
                  (Boolean(drift.report?.blocking) && !(drift.report?.overridable && driftOverride))
                }
              >
                <Rocket className="mr-1 h-4 w-4" />
                {tf('publishBtn')}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  window.open(specPreviewPath(parsed.spec!.id), '_blank', 'noopener,noreferrer')
                }
              >
                <ExternalLink className="mr-1 h-4 w-4" />
                {tf('previewDraftBtn')}
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              setOutput('')
              setParsed(null)
              setPublishedId(null)
              setPendingDiff(null)
              setConfirmOverwrite(false)
              setProvenance({ source: 'manual', model: null, instruction: null })
              setMessage('')
            }}
          >
            {tf('clearBtn')}
          </Button>
        </div>

        {message && (
          <p className="font-[weight:inherit] text-label text-muted-foreground">{message}</p>
        )}

        {parsed?.ok && (
          <p data-testid="gen-ui-ai-provenance" className="text-size-caption text-muted-foreground">
            {tf('publishRecord', { source: tf(PROVENANCE_KEYS[provenance.source]), actor })}
            {provenance.source !== 'manual' && provenance.model
              ? tf('provenanceModel', { model: provenance.model })
              : ''}
            {provenance.source === 'ai-revise' && provenance.instruction
              ? tf('provenanceInstruction', { instruction: provenance.instruction })
              : ''}
          </p>
        )}

        {pendingDiff && (
          <div className="space-y-2 rounded-md bg-amber-500/5 p-3">
            <p className="flex items-center gap-1 text-label font-medium">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              {tf('confirmOverwriteTitle', { diff: summarizeDiff(pendingDiff) })}
            </p>
            <ul className="space-y-1">
              {pendingDiff.changes.map((change, index) => (
                <li key={index} className="text-size-caption text-muted-foreground">
                  {index + 1}. {change}
                </li>
              ))}
            </ul>
            <label className="font-[weight:inherit] flex items-center gap-2 text-label">
              <input
                type="checkbox"
                checked={confirmOverwrite}
                onChange={(event) => setConfirmOverwrite(event.target.checked)}
              />
              {tf('confirmOverwriteCheck')}
            </label>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => publishCurrent(true)} disabled={!confirmOverwrite || busy}>
                <Rocket className="mr-1 h-4 w-4" />
                {tf('confirmPublishBtn')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setPendingDiff(null)
                  setConfirmOverwrite(false)
                  setMessage(tf('overwriteCancelled'))
                }}
              >
                {tf('cancelBtn')}
              </Button>
            </div>
          </div>
        )}

        {publishedId && (
          <a
            className="font-[weight:inherit] inline-flex items-center gap-1 text-label underline"
            href={specPagePath(publishedId)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {tf('openPublished', { id: publishedId })}
          </a>
        )}

        {parsed && (
          <div className="space-y-2 rounded-md p-3">
            <p className="flex items-center gap-1 text-label font-medium">
              {parsed.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-destructive" />
              )}
              {parsed.ok ? tf('validOk') : tf('validFailed')}
              <span className="font-normal text-muted-foreground">
                {tf('errorsWarnings', { errors: parsed.errors.length, warnings: parsed.warnings.length })}
              </span>
            </p>

            {drift.isLoading ? (
              <p
                data-testid="gen-ui-ai-drift-panel"
                className="flex items-center text-size-caption text-muted-foreground"
              >
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                {tf('checkingSchema')}
              </p>
            ) : drift.report?.applicable ? (
              <div
                data-testid="gen-ui-ai-drift-panel"
                className={cn(
                  'rounded-md border border-line-container px-2 py-1.5 text-size-caption',
                  drift.report.status === 'error'
                    ? 'bg-destructive/10 text-destructive'
                    : drift.report.status === 'warning' || drift.report.status === 'unavailable'
                      ? 'bg-amber-500/5 text-amber-700'
                      : 'bg-primary/5 text-primary',
                )}
              >
                <span className="font-medium">
                  {drift.report.status === 'error'
                    ? tf('driftBlocking')
                    : drift.report.status === 'unavailable'
                      ? tf('driftUnavailable')
                      : drift.report.status === 'warning'
                        ? tf('driftChanged')
                        : tf('driftMatch')}
                </span>
                <span className="ml-2 font-mono text-muted-foreground">
                  {tf('driftColumns', {
                    table: drift.report.table ?? '',
                    spec: drift.report.specColumns,
                    tableCols: drift.report.tableColumns,
                  })}
                </span>
                {(drift.report.errors.length > 0 || drift.report.warnings.length > 0) && (
                  <ul className="mt-1 space-y-0.5">
                    {[...drift.report.errors, ...drift.report.warnings]
                      .slice(0, 8)
                      .map((message, index) => (
                        <li key={index}>· {message}</li>
                      ))}
                  </ul>
                )}
                {drift.report.overridable && (
                  <label className="mt-2 flex items-start gap-2 text-size-caption text-amber-800">
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={driftOverride}
                      onChange={(event) => setDriftOverride(event.target.checked)}
                    />
                    <span>
                      {tf('driftOverrideLabel')}
                    </span>
                  </label>
                )}
              </div>
            ) : null}

            {run && run.attempts.length > 0 && (
              <ul className="space-y-1 pt-2">
                {run.attempts.map((attempt) => (
                  <li key={attempt.round} className="text-size-caption text-muted-foreground">
                    {tf('roundResult', {
                      round: attempt.round,
                      status: attempt.ok ? tf('roundPass') : tf('roundFail'),
                      errors: attempt.errors.length,
                      warnings: attempt.warnings.length,
                      chars: attempt.textLength,
                      model: attempt.model ? tf('roundModel', { model: attempt.model }) : '',
                    })}
                  </li>
                ))}
              </ul>
            )}

            {parsed.errors.length > 0 && (
              <ul className="space-y-1">
                {parsed.errors.slice(0, 12).map((error, index) => (
                  <li key={index} className="text-size-caption text-destructive">
                    {index + 1}. {error}
                  </li>
                ))}
              </ul>
            )}
            {parsed.warnings.length > 0 && (
              <ul className="space-y-1">
                {parsed.warnings.slice(0, 8).map((warning, index) => (
                  <li key={index} className="text-size-caption text-muted-foreground">
                    {warning}
                  </li>
                ))}
              </ul>
            )}

            {parsed.ok && parsed.spec && (
              <div className="space-y-1 pt-2 text-size-caption text-muted-foreground">
                <p>
                  id：<code className="font-mono">{parsed.spec.id}</code>
                  {'　'}{tf('specPrimaryKey')}：<code className="font-mono">{parsed.spec.primaryKey}</code>
                  {'　'}{tf('specColumns', { n: parsed.spec.columns.length })} /{' '}
                  {tf('specFields', { n: parsed.spec.form.fields.length })} /{' '}
                  {tf('specFilters', { n: parsed.spec.filters.length })} /{' '}
                  {tf('specActions', { n: parsed.spec.actions.length })}
                </p>
                <p>
                  {tf('draftKeyLabel')}<code className="font-mono">admin_page_spec.{parsed.spec.id}_draft</code>
                </p>
              </div>
            )}
          </div>
        )}

        {parsed?.ok && parsed.spec && (
          <div
            data-testid="gen-ui-ai-revision-panel"
            className="space-y-2 rounded-md bg-primary/5 p-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-label font-medium">{tf('revisionTitle')}</span>
              <span className="text-size-caption text-muted-foreground">
                {tf('baselineId')}<code className="font-mono">{parsed.spec.id}</code>
              </span>
            </div>
            <p className="text-size-caption text-muted-foreground">
              {tf('revisionDesc')}
            </p>
            <Textarea
              id="gen-ui-ai-revision"
              aria-label={tf('revisionAria')}
              className={cn(AREA_CLASS, 'h-20')}
              value={revision}
              onChange={(event) => setRevision(event.target.value)}
              placeholder={tf('revisionPlaceholder')}
              spellCheck={false}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                data-testid="gen-ui-ai-revise"
                onClick={revise}
                disabled={revising || generating || !revision.trim()}
              >
                {revising ? (
                  <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                ) : (
                  <MagicIcon className="mr-1 h-4 w-4" />
                )}
                {tf('reviseBtn')}
              </Button>
              {revising && (
                <Button variant="outline" onClick={() => abortRef.current?.abort()}>
                  <Square className="mr-1 h-4 w-4" />
                  {tf('stopRevise')}
                </Button>
              )}
              <span className="text-size-caption text-muted-foreground">
                {revising
                  ? tf('revisingStatus', {
                      model: streamModel ? tf('streamingModelWrap', { model: streamModel }) : '',
                      notice: streamNotice ? tf('streamingNoticeWrap', { notice: streamNotice }) : '',
                      count: output.length,
                    })
                  : tf('revisionNote')}
              </span>
            </div>
          </div>
        )}
      </section>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠