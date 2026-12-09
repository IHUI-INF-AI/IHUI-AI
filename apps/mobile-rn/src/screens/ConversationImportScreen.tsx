// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:依赖 expo-document-picker + RN FormData 文件对象({uri,type,name}),不适合共享
import { useCallback, useRef, useState } from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import * as DocumentPicker from '@/platform/document-picker'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  commitConversationImport,
  fetchApi,
  getConversationImportHistory,
  type ConversationImportCommitPayload,
  type ConversationImportParseResult,
  type ConversationImportSource,
  type ParsedImportConversation,
} from '@ihui/api-client'
import {
  ConversationImportScreen as SharedConversationImportScreen,
  type CommittedImportConversation,
  type ConversationImportHistoryRow,
  type ConversationImportHistoryStatus,
  type ConversationImportSourceOption,
  type ImportCommitResult,
  type ImportParseResult,
  type ImportPreviewRow,
  type PickedImportFile,
} from '@ihui/rn-app/features/conversation-import/ConversationImportScreen'
import { useHostPorts } from '../host/use-host-ports'
import { apiFailureToText } from '@ihui/shared/utils'
import type { ImportSource } from '@ihui/shared/import-analysis'
import { NavBar } from '../components/NavBar'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { NavChrome } from '../components/NavChrome'
import { CliImportPanel } from './CliImportPanel'

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'ConversationImport'>

/** 客户端预校验上限:与 web 端 / ai-service 解析上限一致 20MB */
const MAX_IMPORT_FILE_SIZE = 20 * 1024 * 1024
/** 解析为同步阻塞调用(ai-service 逐行读导出文件),放宽 fetchApi 默认 30s 超时 */
const PARSE_TIMEOUT_MS = 120_000

/** 来源卡片:label/hint 走 i18n,value 为后端枚举字面量 */
const IMPORT_SOURCES: ReadonlyArray<{
  value: ConversationImportSource
  labelKey: string
  hintKey: string
}> = [
  {
    value: 'claude_code',
    labelKey: 'conversationImport.sourceClaudeCode',
    hintKey: 'conversationImport.sourceClaudeCodeHint',
  },
  {
    value: 'codex',
    labelKey: 'conversationImport.sourceCodex',
    hintKey: 'conversationImport.sourceCodexHint',
  },
  {
    value: 'cursor',
    labelKey: 'conversationImport.sourceCursor',
    hintKey: 'conversationImport.sourceCursorHint',
  },
  {
    value: 'aider',
    labelKey: 'conversationImport.sourceAider',
    hintKey: 'conversationImport.sourceAiderHint',
  },
  {
    value: 'wechat',
    labelKey: 'conversationImport.sourceWechat',
    hintKey: 'conversationImport.sourceWechatHint',
  },
]

/**
 * 各来源可选后缀 —— 必须与 ai-service 路由白名单 + 解析器分派一致,
 * 否则用户选到一个必被服务端 400 的文件(且无后缀文件名会被直接拒)。
 */
const ALLOWED_EXTENSIONS: Record<ConversationImportSource, readonly string[]> = {
  claude_code: ['.jsonl', '.json'],
  codex: ['.jsonl', '.json'],
  cursor: ['.json', '.jsonl', '.vscdb', '.db', '.sqlite'],
  aider: ['.md', '.json', '.jsonl'],
  // E2 两源只吃解包后的单个 conversations.json / conversation-*.json(importers 解析器口径)
  chatgpt: ['.json'],
  claude_ai: ['.json'],
  // 微信导出物是归档包/纯文本,与其余四源的 jsonl/sqlite 家族完全不同
  wechat: ['.zip', '.txt'],
}

function hasAllowedName(name: string | undefined, source: ConversationImportSource): boolean {
  if (!name) return false
  const lower = name.toLowerCase()
  return ALLOWED_EXTENSIONS[source].some((ext) => lower.endsWith(ext))
}

/** 字符串 → 后端来源枚举(穷举收窄,无 cast / 无 any) */
function toImportSource(value: string): ConversationImportSource | undefined {
  switch (value) {
    case 'claude_code':
    case 'codex':
    case 'cursor':
    case 'aider':
    case 'wechat':
      return value
    default:
      return undefined
  }
}

/** 后端批次状态 → 共享层状态联合(未知状态保留 unknown,由端侧原文展示) */
function toHistoryStatus(status: string): ConversationImportHistoryStatus {
  switch (status) {
    case 'success':
    case 'partial':
    case 'failed':
      return status
    default:
      return 'unknown'
  }
}

/** ISO 时间 → YYYY-MM-DD(不可解析时退化为原串前 10 位,避免抛 Invalid Date) */
function toDateLabel(value?: string | null): string {
  if (!value) return ''
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value.slice(0, 10) : parsed.toISOString().slice(0, 10)
}

/**
 * RN 端「外部会话导入」wrapper — 渲染共享 @ihui/rn-app 会话导入屏,
 * 注入平台能力:expo-document-picker 选文件 → fetchApi 拼 RN FormData multipart 解析
 * → commitConversationImport 逐会话串行落库 → getConversationImportHistory 历史。
 *
 * 为什么 parse 不复用 api-client 的 parseConversationImport:该封装签名是 Web `File`,
 * RN/Hermes 无 File 构造能力;此处按 AGENTS.md §3 走 api-client 已导出的底层 fetchApi,
 * 并复用仓库既有 RN multipart 形态(参见 api-client files.ts 的 uploadFileMultipart)。
 */
export function ConversationImportScreen() {
  const { t } = useI18n()
  const [tab, setTab] = useState<'cli' | 'conversation'>('conversation')
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const { onToast } = useHostPorts()

  /** 解析结果正文只留内存:预览行仅元信息,提交时按 id 取回 */
  const parsedRef = useRef<Map<number, ParsedImportConversation>>(new Map())
  const pickedRef = useRef<PickedImportFile | null>(null)

  const sources: ConversationImportSourceOption[] = IMPORT_SOURCES.map((s) => ({
    value: s.value,
    label: t(s.labelKey),
    hint: t(s.hintKey),
  }))

  const onPickFile = useCallback(async (): Promise<PickedImportFile | null> => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      })
      if (result.canceled || result.assets.length === 0) {
        // 取消不是错误,但不能静默:给用户一个明确的"本次未选择"反馈
        onToast(t('common.cancel'))
        return null
      }
      const asset = result.assets[0]
      if (!asset) return null
      return {
        // 无 name 时从 uri 末段取真实文件名(带后缀才能过后端白名单校验);
        // 硬编码 'conversation-export' 这种无后缀名会被服务端以"无后缀"400 拒掉。
        name: asset.name ?? asset.uri.split(/[/?#]/).filter(Boolean).pop() ?? 'conversation-export',
        uri: asset.uri,
        mimeType: asset.mimeType ?? 'application/octet-stream',
        size: asset.size,
      }
    } catch (e) {
      // 选择器缺失/权限/读取失败:必须走 toast 明确告知,禁止 catch 后静默返回 null
      const detail = e instanceof Error && e.message ? `(${e.message})` : ''
      onToast(`${t('common.failed')}${detail}`)
      return null
    }
  }, [onToast, t])

  const onParse = useCallback(
    async (picked: PickedImportFile, sourceValue: string): Promise<ImportParseResult> => {
      const source = toImportSource(sourceValue)
      if (!source) return { ok: false, error: t('conversationImport.errorNoSource') }
      // 先按来源白名单卡后缀:DocumentPicker 的 type 只能按 MIME 过滤,选到服务端必拒的
      // 文件时在这里给出可读错误,而不是把请求打到后端换回一个 400。
      if (!hasAllowedName(picked.name, source)) {
        return { ok: false, error: t('conversationImport.errorFileType') }
      }
      if (picked.size !== undefined && picked.size > MAX_IMPORT_FILE_SIZE) {
        return { ok: false, error: t('conversationImport.fileTooLarge') }
      }

      const formData = new FormData()
      formData.append('source', source)
      // RN FormData 的文件部分为 { uri, type, name } 对象(既有 RN 上传链路同形态);
      // 标准库 append 签名不含该形态,用 as never 绕过(平台特性,非 any 兜底)。
      formData.append('file', {
        uri: picked.uri,
        type: picked.mimeType,
        name: picked.name,
      } as never)

      const res = await fetchApi<ConversationImportParseResult>(
        '/api/user/conversation-import/parse',
        { method: 'POST', body: formData, timeoutMs: PARSE_TIMEOUT_MS },
      )
      // 走唯一出口按 errorCode → status → 文案 定身份:共享渲染器把 parsed.error **原样**显示
      // (packages/app ConversationImportScreen `setError(parsed.error)`),直取 res.error 会让
      // 401 以「Invalid or expired token / 操作失败,请稍后重试」裸串落在页面上,登录身份丢失。
      if (!res.success) return { ok: false, error: apiFailureToText(res) }

      const rows: ImportPreviewRow[] = []
      const parsed = new Map<number, ParsedImportConversation>()
      res.data.conversations.forEach((conv, index) => {
        rows.push({
          id: index,
          title: conv.title?.trim() ?? '',
          messageCount: conv.messages.length,
          model: conv.model?.trim() ?? '',
          createdAt: toDateLabel(conv.sourceCreatedAt ?? conv.sourceUpdatedAt),
        })
        parsed.set(index, conv)
      })
      parsedRef.current = parsed
      pickedRef.current = picked
      return {
        ok: true,
        rows,
        truncated: res.data.truncated,
        warnings: res.data.warnings,
      }
    },
    [t],
  )

  /** 串行提交:单会话失败只计数,不中断其余导入 */
  const onCommit = useCallback(
    async (
      sourceValue: string,
      rowIds: readonly number[],
      reportProgress: (progress: { done: number; total: number }) => void,
    ): Promise<ImportCommitResult | string> => {
      const source = toImportSource(sourceValue)
      if (!source) return t('conversationImport.errorNoSource')

      const total = rowIds.length
      let done = 0
      let imported = 0
      let failed = 0
      // D28 补齐层:成功落库的会话清单 —— 结果区两个出口的载荷。
      // source 取**本次提交实际用的那一份**(不是 UI 当前选中态):用户导完可能顺手
      // 切了来源卡,若下游按当前态取,微信导入的会话会拿到 codex 的推荐场景。
      const committed: CommittedImportConversation[] = []
      // 部分失败原因原样带回(去重后截 3 条);只报一个 failed 数字无法判断是谁的问题
      const failureReasons: string[] = []
      reportProgress({ done, total })

      for (const id of rowIds) {
        const conv = parsedRef.current.get(id)
        const messages = (conv?.messages ?? [])
          .filter((m) => typeof m.content === 'string' && m.content.trim().length > 0)
          .map((m) => ({ role: m.role, content: m.content, createdAt: m.createdAt }))
        // api 侧校验 messages 非空:空会话直接计失败,不发请求
        if (messages.length === 0) {
          failed += 1
          failureReasons.push(t('conversationImport.noValidContent'))
          reportProgress({ done: ++done, total })
          continue
        }
        const title = conv?.title?.trim()
        // 不透传 conv.model:该列会直接进 LLM 网关(api chat.ts 的 conversation.model),
        // 外部工具模型 id 未必在用户目录内,写入会让导入会话首次续聊报错(与 web/CLI 同口径)
        const payload: ConversationImportCommitPayload = {
          source,
          fileName: pickedRef.current?.name,
          title: title ? title.slice(0, 255) : undefined,
          createdAt: conv?.sourceCreatedAt ?? conv?.sourceUpdatedAt ?? undefined,
          messages,
        }
        const res = await commitConversationImport(payload)
        if (res.success) {
          imported += 1
          committed.push({
            conversationId: res.data.conversationId,
            title: payload.title ?? t('conversationImport.conversationUntitled'),
            messageCount: messages.length,
            source: toImportSource(source) as ImportSource,
          })
        } else {
          failed += 1
          failureReasons.push(apiFailureToText(res))
        }
        reportProgress({ done: ++done, total })
      }
      if (failed > 0) {
        const reasons = [...new Set(failureReasons.filter((r) => r.length > 0))].slice(0, 3)
        return {
          imported,
          failed,
          committed,
          errorMessage: t('conversationImport.commitFailed', {
            error: `${t('conversationImport.commitDone', { imported, failed })} ${reasons.join('; ')}`,
          }),
        }
      }
      return { imported, failed, committed }
    },
    [t],
  )

  const onLoadHistory = useCallback(async (): Promise<ConversationImportHistoryRow[]> => {
    const res = await getConversationImportHistory()
    // 刻意用 apiFailureToText 而不是 apiFailureToError:消费侧(共享渲染器)的 catch 只取
    // `e.message`(packages/app ConversationImportScreen 的 toMessage),Error 上挂的
    // status/errorCode 结构上到不了屏幕 —— 换 apiFailureToError 会产出"看起来改了、实际没好"。
    // 故在抛出前就把 errorCode → status → 文案 判序走完,消息本身即最终文案。
    if (!res.success) throw new Error(apiFailureToText(res))
    return res.data.list.map((item) => {
      const status = toHistoryStatus(item.status)
      const statusKey =
        status === 'success'
          ? 'conversationImport.statusSuccess'
          : status === 'partial'
            ? 'conversationImport.statusPartial'
            : status === 'failed'
              ? 'conversationImport.statusFailed'
              : ''
      return {
        id: item.id,
        fileName: item.fileName ?? '',
        status,
        statusLabel: statusKey ? t(statusKey) : item.status,
        parsedCount: item.parsedCount,
        importedCount: item.importedCount,
        importedAt: toDateLabel(item.importedAt),
        failedCount: item.failedCount,
        // 后端原文为空串时按"无"处理,避免历史行多出一块空行
        errorMessage: item.errorMessage ?? undefined,
      }
    })
  }, [t])

  /**
   * D28 补齐层:「打开会话」—— 跳 Chat 路由并按 conversationId 回填历史。
   * 既有唯一出口(RootNavigator 的 Chat 路由 + ChatScreen 的 loadConversationMessages),
   * 不新造深链。
   */
  const onOpenConversation = useCallback(
    (conversationId: string) => {
      navigation.navigate('Chat', { conversationId })
    },
    [navigation],
  )

  /**
   * D28 补齐层:「用场景分析」发起 —— 跳 Chat 路由,带 autoSendPrompt。
   *
   * 分析指令作为**该导入会话的下一条用户消息**发出(ChatScreen 内走既有 send()
   * → streamChat,与 P1.4 网页链接同一出口),历史里的导入记录即本轮上下文。
   * 不新建会话:另起一个会话会让"基于这份记录分析"失去依据。
   */
  const onAnalyze = useCallback(
    (params: { conversationId: string; source: ImportSource; prompt: string }) => {
      navigation.navigate('Chat', {
        conversationId: params.conversationId,
        autoSendPrompt: params.prompt,
      })
    },
    [navigation],
  )

  return (
    <View style={{ flex: 1 }}>
      <NavChrome>
        <NavBar
          title={t(tab === 'cli' ? 'cliImport.pageTitle' : 'conversationImport.pageTitle')}
          onBack={() => navigation.goBack()}
        />
      </NavChrome>
      <View className="flex-row px-4 dark:">
        <TouchableOpacity
          activeOpacity={0.6}
          onPress={() => setTab('cli')}
          className={`mr-4 border-b-2 py-2.5 ${tab === 'cli' ? 'border-neutral-900 dark:border-neutral-100' : 'border-transparent'}`}
        >
          <Text
            className={`text-xs ${tab === 'cli' ? 'font-medium text-neutral-900 dark:text-neutral-100' : 'text-neutral-500'}`}
          >
            {t('cliImport.title')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.6}
          onPress={() => setTab('conversation')}
          className={`border-b-2 py-2.5 ${tab === 'conversation' ? 'border-neutral-900 dark:border-neutral-100' : 'border-transparent'}`}
        >
          <Text
            className={`text-xs ${tab === 'conversation' ? 'font-medium text-neutral-900 dark:text-neutral-100' : 'text-neutral-500'}`}
          >
            {t('conversationImport.tab')}
          </Text>
        </TouchableOpacity>
      </View>
      {tab === 'cli' ? (
        <CliImportPanel />
      ) : (
        <SharedConversationImportScreen
          t={t}
          colorScheme={resolvedTheme}
          sources={sources}
          onPickFile={onPickFile}
          onParse={onParse}
          onCommit={onCommit}
          onLoadHistory={onLoadHistory}
          onOpenConversation={onOpenConversation}
          onAnalyze={onAnalyze}
        />
      )}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
