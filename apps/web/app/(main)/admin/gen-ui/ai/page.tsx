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

import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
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
import { Button, Textarea, NativeSelect } from '@ihui/ui-react'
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
import {
  loadPageSpec,
  publishPageSpec,
  savePageSpec,
  type PageSpecSource,
} from '@/gen-ui/spec/store'
import { webSpecStore } from '@/gen-ui/spec/store-web'
import { useAuth } from '@/hooks/use-auth'
import { PageShell } from '@/components/common'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'
const MagicIcon = semanticIconComponent('aiMagic')

/** AI 页能产出的来源；rollback 只发生在管理台，不在本页 */
type PublishSource = Exclude<PageSpecSource, 'rollback'>

interface PublishProvenance {
  source: PublishSource
  model: string | null
  instruction: string | null
}

const PROVENANCE_LABEL: Record<PublishSource, string> = {
  manual: '手动发布',
  'ai-generate': 'AI 生成',
  'ai-revise': 'AI 修订',
}

const SAMPLE_REQUIREMENT = [
  '做一个系统参数管理页（表 sys_config，主键 config_id）。',
  '列表列：config_key（代码字体）、config_value（超长截断）、config_type（badge）、remark。',
  '顶部按 config_type 做 tabs 筛选（client）：string / number / boolean / json。',
  '表单字段：config_key（必填）、config_value（必填，textarea）、config_type（select：string/number/boolean/json）、remark（textarea，占两列）。',
  '允许新建、编辑、删除；删除需要二次确认。',
].join('\n')

const AREA_CLASS =
  'w-full resize-y rounded-md border border-stroke-field bg-transparent p-3 font-mono text-xs leading-relaxed shadow-elevation-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus'

/** 从 spec 的 list 能力反推来源表；只有 gen.<AdminTable>.list 才能回读 gen_table 详情 */
function generatedTableFromSpec(spec: { list: { capability: string } }): string | null {
  const match = /^gen\.([a-z][a-z0-9_]{0,62})\.list$/.exec(spec.list.capability)
  return match?.[1] ?? null
}

function FieldLabel({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-1 flex items-baseline gap-2">
      <span className="text-label font-medium">{children}</span>
      {hint && <span className="text-size-caption text-muted-foreground">{hint}</span>}
    </div>
  )
}

export default function GenUiAiPage() {
  const { user } = useAuth()
  const actor = user?.nickname || user?.username || user?.email || '管理员'
  const [requirement, setRequirement] = React.useState(SAMPLE_REQUIREMENT)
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
    try {
      await navigator.clipboard.writeText(text)
      setMessage(okText)
    } catch {
      setMessage('复制失败（浏览器不允许写剪贴板），请手动全选复制下方预览。')
    }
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
    const variantLabel = variant === 'draft' ? '草稿' : '已发布'
    if (!id) {
      setMessage('先填一个 spec id，例如 ai.e2e_gen_widget')
      return
    }
    setExistingSpecId(id)
    setLoadVariant(variant)
    setLoadingExisting(true)
    setMessage('')
    setLoadStatus('')
    try {
      const loaded = await loadPageSpec(id, webSpecStore, variant)
      if (!loaded.found) throw new Error(`没有找到 ${variantLabel} spec：${id}`)
      if (!loaded.spec) throw new Error(loaded.errors.join('；') || 'spec 校验未通过')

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
        setLoadStatus(`已加载${variantLabel} spec ${id}（非通用表能力，未回读表结构）`)
        setMessage(`已加载${variantLabel} spec ${id}（非通用表能力，未回读表结构）`)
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
          `已加载${variantLabel} spec ${id}（来源表 ${tableName}，${payload.columns.length} 列，表结构已回读）`,
        )
        setMessage(
          `已加载${variantLabel} spec ${id}（来源表 ${tableName}，${payload.columns.length} 列，表结构已回读）`,
        )
      } catch (error) {
        setLoadedTable(null)
        setLoadedPayload(null)
        const reason = error instanceof Error ? error.message : String(error)
        setLoadStatus(
          `已加载${variantLabel} spec ${id}（表 ${tableName} 回读失败，字典候选可能不完整）`,
        )
        setMessage(
          `已加载${variantLabel} spec ${id}，但回读表 ${tableName} 失败：${reason}（字典候选可能不完整）`,
        )
      }
    } catch (error) {
      setMessage(
        `加载 ${variantLabel} spec 失败：${error instanceof Error ? error.message : String(error)}`,
      )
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
      setMessage('先填一个已导入 gen_table 的表名')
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
        `已读取 ${payload.table.tableName}：${payload.columns.length} 列，需求与表结构提示已填好。`,
      )
    } catch (error) {
      setLoadedTable(null)
      setMessage(`读取表结构失败：${error instanceof Error ? error.message : String(error)}`)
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
      setMessage('正在核对来源表结构，请稍后再发布。')
      return
    }
    if (drift.report?.blocking) {
      if (!(drift.report.overridable && driftOverride)) {
        setMessage(`表结构漂移会阻断发布：${drift.report.errors.join('；')}`)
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
        setMessage(`${summarizeDiff(diff)}；请核对下方差异并勾选后再发布。`)
        return
      }
      await savePageSpec(spec.id, spec, webSpecStore, 'draft')
      const result = await publishPageSpec(spec.id, webSpecStore, {
        meta: {
          source: provenance.source,
          actor,
          model: provenance.source === 'manual' ? null : provenance.model,
          instruction: provenance.source === 'ai-revise' ? provenance.instruction : null,
          note: provenance.source === 'manual' ? 'AI 页手动发布' : null,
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
        auditError = error instanceof Error ? error.message : String(error)
      }
      setPendingDiff(null)
      setConfirmOverwrite(false)
      setPublishedId(spec.id)
      const failures = [
        result.metaError ? `来源记录失败：${result.metaError}` : '',
        auditError ? `审计事件失败：${auditError}` : '',
      ].filter(Boolean)
      setMessage(
        failures.length > 0
          ? `已发布 ${result.key}（${result.created ? '新建' : '覆盖'}），但${failures.join('；')}`
          : `已发布 ${result.key}（${result.created ? '新建' : '覆盖'}），可直接打开页面。`,
      )
    } catch (error) {
      setMessage(`发布失败：${error instanceof Error ? error.message : String(error)}`)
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
      setMessage('先写业务需求')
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
              ? `已跳过 ${start.attempts.map((attempt) => attempt.model).join('、')}`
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
          ? `模型 ${result.model ?? '未知'} 生成通过（${result.attempts.length} 次尝试${result.stub ? '，stub 降级' : ''}）`
          : `模型 ${result.model ?? '未知'} 连续 ${result.attempts.length} 次未通过校验；错误已列在下方，可复制修复提示词继续。`,
      )
    } catch (error) {
      if (controller.signal.aborted) {
        setMessage('已停止生成（已收到的内容保留在编辑框）')
      } else {
        setMessage(`生成失败：${error instanceof Error ? error.message : String(error)}`)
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
      setMessage('先让当前 spec 通过校验，再做 AI 增量修改')
      return
    }
    const instruction = revision.trim()
    if (!instruction) {
      setMessage('先写一句修改要求，例如「把列表的 remark 列改成 truncate」')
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
              ? `已跳过 ${start.attempts.map((attempt) => attempt.model).join('、')}`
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
          ? `修订完成：模型 ${result.model ?? '未知'} 输出通过校验（${result.attempts.length} 次尝试${result.stub ? '，stub 降级' : ''}）`
          : `修订未通过：模型 ${result.model ?? '未知'} 连续 ${result.attempts.length} 次未通过校验；错误已列在下方，可复制修复提示词继续。`,
      )
    } catch (error) {
      if (controller.signal.aborted) {
        setMessage('已停止修订（已收到的内容保留在编辑框）')
      } else {
        setMessage(`修订失败：${error instanceof Error ? error.message : String(error)}`)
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
      setMessage(`草稿已保存：${result.key}（${result.created ? '新建' : '覆盖'}）`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell
      adminSurface
      padded={false}
      back={false}
      className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6"
    >
      <header className="space-y-1">
        <AdminPageTitle>AI 生成页面（spec 合同）</AdminPageTitle>
        <p className="font-[weight:inherit] text-label text-muted-foreground">
          模型只产出 CrudSpec JSON，合法性由校验器决定，落库走
          savePageSpec。一键生成走真实模型流式通道；
          也可复制提示词去任意模型里粘贴，再回来解析校验。
        </p>
        <p className="font-[weight:inherit] text-label text-muted-foreground">
          <a className="underline" href="/admin/gen-ui">
            <ChevronLeft aria-hidden="true" className="inline size-3.5 align-[-2px]" />
            <span>返回生成式 UI 管理台</span>
          </a>
        </p>
      </header>

      <section
        data-testid="gen-ui-ai-existing-panel"
        className="space-y-2 rounded-lg border border-stroke-field p-4"
      >
        <FieldLabel hint={'从 admin_page_spec.<id> 读取，加载后可直接 AI 增量修改'}>
          编辑已有 spec
        </FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="gen-ui-ai-existing-spec"
            className="font-[weight:inherit] min-w-48 flex-1 rounded-md border border-stroke-field bg-transparent px-3 py-2 font-mono text-label shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
            value={existingSpecId}
            onChange={(event) => setExistingSpecId(event.target.value)}
            placeholder="例如 ai.e2e_gen_widget"
            spellCheck={false}
          />
          <NativeSelect
            id="gen-ui-ai-load-variant"
            value={loadVariant}
            onChange={(event) => setLoadVariant(event.target.value as 'published' | 'draft')}
            className="font-[weight:inherit] h-9 rounded-md border border-stroke-field bg-transparent px-2 text-label"
            aria-label="加载版本"
          >
            <option value="published">已发布</option>
            <option value="draft">草稿</option>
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
            加载 spec
          </Button>
        </div>
        <p className="text-size-caption text-muted-foreground">
          已发布版本可用于修订线上页面；草稿版本用于继续上次未发布的改动。加载后会回读来源表结构（仅
          gen.&lt;table&gt;.list 能力），不覆盖数据库里的草稿/生产值。
        </p>
        {loadStatus && (
          <div
            data-testid="gen-ui-ai-load-status"
            className="rounded-md border border-stroke-selected/30 bg-primary/5 px-2 py-1 text-size-caption text-primary"
          >
            {loadStatus}
          </div>
        )}
      </section>

      <section className="space-y-2 rounded-lg border border-stroke-field p-4">
        <FieldLabel hint="已导入 gen_table 的业务表；读取会把真实列名/类型/非空/注释写进提示词">
          来源表
        </FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="font-[weight:inherit] min-w-48 flex-1 rounded-md border border-stroke-field bg-transparent px-3 py-2 font-mono text-label shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
            value={sourceTable}
            onChange={(event) => {
              setSourceTable(event.target.value)
              setLoadedTable(null)
              setLoadedPayload(null)
            }}
            placeholder="例如 e2e_gen_widget"
            spellCheck={false}
          />
          <Button variant="outline" onClick={loadTableStructure} disabled={loadingTable}>
            {loadingTable ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Database className="mr-1 h-4 w-4" />
            )}
            读取表结构并填充需求
          </Button>
          {loadedTable && (
            <span className="text-size-caption text-emerald-600">已读取 {loadedTable}</span>
          )}
        </div>
        <p className="text-size-caption text-muted-foreground">
          读取后仍可改需求与表结构提示；不读取也能直接手写。表必须先由管理台导入 gen_table。
        </p>

        <FieldLabel hint="自然语言，越具体越好">业务需求</FieldLabel>
        <Textarea
          className={cn(AREA_CLASS, 'h-44')}
          value={requirement}
          onChange={(event) => setRequirement(event.target.value)}
          aria-label="业务需求"
          spellCheck={false}
        />

        <FieldLabel hint="可选：字段名与类型，模型据此对齐列 key">表结构提示</FieldLabel>
        <input
          className="font-[weight:inherit] w-full rounded-md border border-stroke-field bg-transparent px-3 py-2 font-mono text-label shadow-elevation-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus"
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
            一键生成
          </Button>
          {(generating || revising) && (
            <Button variant="outline" onClick={() => abortRef.current?.abort()}>
              <Square className="mr-1 h-4 w-4" />
              停止
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => copyText(prompt, '提示词已复制，去模型里粘贴即可。')}
          >
            <ClipboardCopy className="mr-1 h-4 w-4" />
            复制提示词
          </Button>
          <span className="text-size-caption text-muted-foreground">
            {generating
              ? `模型流式生成中${streamModel ? `（${streamModel}）` : ''}${streamNotice ? `，${streamNotice}` : ''}（最多 2 轮自动修复）… 已接收 ${output.length} 字符`
              : '提示词已锁定字段枚举、能力白名单、i18n 规则，禁止 URL/SQL/JS；主模型失败会自动换下一档'}
          </span>
        </div>

        <details className="rounded-md border border-stroke-field bg-muted/20">
          <summary className="font-[weight:inherit] cursor-pointer px-3 py-2 text-label text-muted-foreground">
            查看完整提示词（{prompt.length} 字符）
          </summary>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap px-3 pb-3 font-mono text-size-caption leading-relaxed text-muted-foreground">
            {prompt}
          </pre>
        </details>
      </section>

      <section className="space-y-2 rounded-lg border border-stroke-field p-4">
        <FieldLabel hint="整个 JSON、```json 代码块、前后带解释都能解析">模型输出</FieldLabel>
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
          aria-label="模型输出"
          placeholder='把模型返回的整段内容粘进来，例如 {"version":"1.0", ...}'
          spellCheck={false}
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={runParse} disabled={!output.trim()}>
            <MagicIcon className="mr-1 h-4 w-4" />
            解析并校验
          </Button>
          {parsed && !parsed.ok && (
            <Button
              variant="outline"
              onClick={() =>
                copyText(
                  buildRepairPrompt(prompt, parsed.errors),
                  '修复提示词已复制，连同原始需求一起发回模型即可。',
                )
              }
            >
              复制修复提示词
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
                存为草稿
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
                发布
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  window.open(specPreviewPath(parsed.spec!.id), '_blank', 'noopener,noreferrer')
                }
              >
                <ExternalLink className="mr-1 h-4 w-4" />
                预览草稿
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
            清空
          </Button>
        </div>

        {message && (
          <p className="font-[weight:inherit] text-label text-muted-foreground">{message}</p>
        )}

        {parsed?.ok && (
          <p data-testid="gen-ui-ai-provenance" className="text-size-caption text-muted-foreground">
            发布会记录：{PROVENANCE_LABEL[provenance.source]} · {actor}
            {provenance.source !== 'manual' && provenance.model
              ? ` · 模型 ${provenance.model}`
              : ''}
            {provenance.source === 'ai-revise' && provenance.instruction
              ? ` · 指令「${provenance.instruction}」`
              : ''}
          </p>
        )}

        {pendingDiff && (
          <div className="space-y-2 rounded-md border border-stroke-warning/40 bg-amber-500/5 p-3">
            <p className="flex items-center gap-1 text-label font-medium">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              发布前确认：{summarizeDiff(pendingDiff)}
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
              我已核对差异，确认覆盖生产版本
            </label>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => publishCurrent(true)} disabled={!confirmOverwrite || busy}>
                <Rocket className="mr-1 h-4 w-4" />
                确认发布
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setPendingDiff(null)
                  setConfirmOverwrite(false)
                  setMessage('已取消覆盖，生产版本未变')
                }}
              >
                取消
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
            打开已发布页面 /admin/gen/{publishedId}
          </a>
        )}

        {parsed && (
          <div className="space-y-2 rounded-md border border-stroke-field p-3">
            <p className="flex items-center gap-1 text-label font-medium">
              {parsed.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-destructive" />
              )}
              {parsed.ok ? '校验通过' : '校验未通过'}
              <span className="font-normal text-muted-foreground">
                （错误 {parsed.errors.length} 条 / 警告 {parsed.warnings.length} 条）
              </span>
            </p>

            {drift.isLoading ? (
              <p
                data-testid="gen-ui-ai-drift-panel"
                className="flex items-center text-size-caption text-muted-foreground"
              >
                <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                正在核对来源表结构…
              </p>
            ) : drift.report?.applicable ? (
              <div
                data-testid="gen-ui-ai-drift-panel"
                className={cn(
                  'rounded-md border border-stroke-default px-2 py-1.5 text-size-caption',
                  drift.report.status === 'error'
                    ? 'border-stroke-danger/40 bg-destructive/10 text-destructive'
                    : drift.report.status === 'warning' || drift.report.status === 'unavailable'
                      ? 'border-stroke-warning/40 bg-amber-500/5 text-amber-700'
                      : 'border-stroke-selected/30 bg-primary/5 text-primary',
                )}
              >
                <span className="font-medium">
                  {drift.report.status === 'error'
                    ? '表结构漂移会阻断发布'
                    : drift.report.status === 'unavailable'
                      ? '未读到来源表结构'
                      : drift.report.status === 'warning'
                        ? '来源表有变化，请确认'
                        : '来源表结构与 spec 一致'}
                </span>
                <span className="ml-2 font-mono text-muted-foreground">
                  {drift.report.table} · spec {drift.report.specColumns} 列 / 源表{' '}
                  {drift.report.tableColumns} 列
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
                      结构检查本身不可用（不是列/主键冲突）。我已人工确认来源表结构，仍允许这一次发布。
                    </span>
                  </label>
                )}
              </div>
            ) : null}

            {run && run.attempts.length > 0 && (
              <ul className="space-y-1 pt-2">
                {run.attempts.map((attempt) => (
                  <li key={attempt.round} className="text-size-caption text-muted-foreground">
                    第 {attempt.round} 轮：{attempt.ok ? '通过' : '未通过'}（错误{' '}
                    {attempt.errors.length} / 警告 {attempt.warnings.length}，{attempt.textLength}{' '}
                    字符
                    {attempt.model ? `，${attempt.model}` : ''}）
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
                  {'　'}主键：<code className="font-mono">{parsed.spec.primaryKey}</code>
                  {'　'}列 {parsed.spec.columns.length} / 字段 {parsed.spec.form.fields.length} /
                  筛选 {parsed.spec.filters.length} / 动作 {parsed.spec.actions.length}
                </p>
                <p>
                  草稿键：<code className="font-mono">admin_page_spec.{parsed.spec.id}_draft</code>
                </p>
              </div>
            )}
          </div>
        )}

        {parsed?.ok && parsed.spec && (
          <div
            data-testid="gen-ui-ai-revision-panel"
            className="space-y-2 rounded-md border border-stroke-selected/30 bg-primary/5 p-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-label font-medium">AI 增量修改（基于当前通过校验的 spec）</span>
              <span className="text-size-caption text-muted-foreground">
                基线 id：<code className="font-mono">{parsed.spec.id}</code>
              </span>
            </div>
            <p className="text-size-caption text-muted-foreground">
              把当前 spec 作为唯一基线，只改下面这句话点到的地方；模型仍输出完整
              spec，校验通过后照常走 diff 确认/存草稿/发布。
            </p>
            <Textarea
              id="gen-ui-ai-revision"
              aria-label="AI 增量修改指令"
              className={cn(AREA_CLASS, 'h-20')}
              value={revision}
              onChange={(event) => setRevision(event.target.value)}
              placeholder="例如：把列表里的 remark 列改成 truncate，并在表单把 remark 改成 textarea"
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
                让 AI 修改
              </Button>
              {revising && (
                <Button variant="outline" onClick={() => abortRef.current?.abort()}>
                  <Square className="mr-1 h-4 w-4" />
                  停止修订
                </Button>
              )}
              <span className="text-size-caption text-muted-foreground">
                {revising
                  ? `修订流式生成中${streamModel ? `（${streamModel}）` : ''}${streamNotice ? `，${streamNotice}` : ''}… 已接收 ${output.length} 字符`
                  : '修订不会自动发布；覆盖生产版本前仍需人工核对差异'}
              </span>
            </div>
          </div>
        )}
      </section>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
