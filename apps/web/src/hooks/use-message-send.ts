// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'
import type { ChatAttachmentInput } from '@ihui/types'

import { detectDangerousCommands } from '@/lib/dangerous-command-detector'
import { analyzeCommandRisk } from '@ihui/shared/utils/command-risk'
import { compressImage } from '@/lib/file-utils'
import { formatFileSize } from '@ihui/shared/utils/format'
import {
  CHAT_ATTACHMENT_MAX_FILES,
  CHAT_ATTACHMENT_MAX_SIZE_BYTES,
  canSendReferences,
  type AttachmentRejection,
  type ReferenceItem,
} from '@/hooks/use-message-references'
import { useAnalytics } from '@/hooks/use-analytics'
import { steerChatStream } from '@ihui/api-client'
import { INPUT_NOTICES_NAMESPACE } from '@ihui/shared/chat/input-notices'
import { reorderQueue } from '@ihui/shared/chat/queue-interactions'
import {
  admitRunningSteer,
  planQueuedSteer,
  runningSteerRejectCopyKey,
  steerCapabilityOf,
} from '@ihui/shared/chat/steer-admission'
import { useChatStore } from '@/stores/chat'
import { answerSideQuestion, tryHandleSideSlash } from '@/hooks/use-chat/slash-commands'
// 2026-10-06(O59⑤):草稿清桶走加密通道(单一出口,防漏点 —— 过去是 6 处裸 localStorage)
import { clearDraft } from '@/lib/chat-draft-storage'
import { formatWorkspaceContextBlock } from '@/lib/workspace-context'

/** WebInputCore 句柄 — 与 message-input.tsx 的 WebInputCoreHandle 契约一致。
 * 独立声明(不依赖 message-input.tsx)以避免 hook 反向依赖组件,符合 hooks/ 目录
 * "被组件依赖"的方向性(参考 use-slash-action.ts 的同款做法)。 */
interface MessageSendInputCoreHandle {
  focus: () => void
  setSelectionRange: (start: number, end: number) => void
  resize: () => void
}

/** 附件引用 → 随消息内联的 markdown 文本（doSend 与队列引导共用同一份拼装）。 */
function buildAttachmentMarkdown(refs: ReferenceItem[]): string {
  return refs
    .map((r) => {
      if (r.type === 'image') {
        const url = r.serverUrl ?? r.thumbnail
        return url ? `![${r.label}](${url})` : `> 📎 ${r.label}`
      }
      if (r.type === 'video') {
        const url = r.serverUrl ?? r.thumbnail
        return url ? `<video src="${url}" controls></video>` : `> 📎 ${r.label}`
      }
      if (r.type === 'text' && r.preview) {
        return `\`\`\`\n${r.preview}\n\`\`\``
      }
      return `> 📎 ${r.label}`
    })
    .join('\n')
}

/** 输入参数 */
interface UseMessageSendParams {
  value: string
  setValue: React.Dispatch<React.SetStateAction<string>>
  isStreaming: boolean
  isHighRisk: boolean
  references: ReferenceItem[]
  resetReferences: () => void
  /** 入队专用:清空输入区引用但不释放 blob URL(W27 队列出队后还要用)。
   *  缺省回退 resetReferences,保持既有 harness/测试调用不变。 */
  detachReferences?: () => void
  addFileReference: (file: File) => void
  /** G-833 批量校验入口(可选:缺省时三入口退回逐文件 addFileReference 旧行为,
   *  保持 apps/web/tests 既有 harness 兼容)。返回结构化 reject,由本 hook 聚合为一条提示 */
  addFileReferences?: (files: readonly File[]) => AttachmentRejection[]
  /** G-833 入口预筛(与 commitFileReference 配对:先 screen 后 commit,图片压缩路径用) */
  screenAttachments?: (files: readonly File[]) => {
    accepted: File[]
    rejections: AttachmentRejection[]
  }
  /** G-833 提交已过三档校验的文件(缺省退回 addFileReference) */
  commitFileReference?: (file: File) => void
  /** 添加文本型引用(引用选中文本/代码片段,展示为 "> 📎 label" 参考块) */
  addTextReference: (text: string) => void
  onSend: (content: string, attachments?: ChatAttachmentInput[]) => Promise<boolean> | boolean
  inputCoreRef: React.RefObject<MessageSendInputCoreHandle | null>
  /** localStorage 草稿 key(发送成功后清空),由主组件传入以保证 key 来源单一 */
  draftKey: string
  /** D36 发送成功后回调(推送该条用户文本到会话输入历史栈),由主组件传入以解耦历史持久化 */
  onSent?: (text: string) => void
  /** 差距③配套(2026-10-30 立):宿主停流唯一出口(use-chat terminateStream)。
   *  interruptAndSend 入队后调用它停流;缺省时只入队不停流。 */
  onStop?: () => void
  /**
   * 高危工具审批是否正等用户决策（waiting-user）。
   * 缺省 false：调用方没有这路事实时不臆造「正在等你」。
   */
  awaitingApproval?: boolean
}

/** 返回值 */
interface UseMessageSendResult {
  isDragOver: boolean
  /** G-863(2026-10-13):三档拒绝聚合出口对语音入口开放 —— 原先只服务选/拖/贴三入口,
   *  语音录制入口拒绝静默(返回值被忽略);暴露后 message-input 语音回调走同一汇总。 */
  reportAttachmentRejections: (rejections: AttachmentRejection[]) => void
  handleDragOver: (e: React.DragEvent<HTMLDivElement>) => void
  handleDragLeave: (e: React.DragEvent<HTMLDivElement>) => void
  handleDrop: (e: React.DragEvent<HTMLDivElement>) => void
  handlePaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void
  handleFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  /** confirmed 为「仍要发送」一次性放行令牌,仅由 submit 内部确认分支递归传入 */
  submit: (overrideValue?: string, confirmed?: boolean) => Promise<void>
  /** W27 输入队列(2026-09-14 立,遵循统一工程规范):流式期间输入的预备消息 FIFO 队列,
   *  流式结束后自动发送队首,剩余条目随下一次流式结束继续出队 */
  pendingMessages: Array<{ text: string; refs: ReferenceItem[] }>
  /** 移除队列中指定条目(输入框上方队列条目「取消」时调用,文本退回主输入框) */
  removePendingMessage: (index: number) => void
  /** 立即发送队首预备消息(流式结束后调用) */
  sendPendingMessage: () => Promise<void>
  /** 运行中待发队列重排（mutateQueue reorder）。越界 / 同位为 no-op。 */
  reorderPendingMessage: (fromIndex: number, toIndex: number) => void
  /** 单条待发项「引导」(Qoder 口径):只把这一条交给当前运行中的任务,成功才移出队列。 */
  guidePendingMessage: (index: number) => Promise<void>
  /** Steer 中途引导(2026-09-19 立):流式期间闪电按钮触发,不打断当前工具执行,
   *  将输入框文本经网关 /chat/steer 注入 ai-service 队列,下一轮 LLM 调用前生效 */
  steer: () => Promise<void>
  /** 差距③配套(2026-10-30 立):「打断并发送」组合语义 —— 流式期间先按 submit 同款
   *  W27 路径入队当前输入,再 onStop() 停流;既有"流结束自动出队"effect 随即发送队首,
   *  零新状态机(不引入第三条发送路径)。 */
  interruptAndSend: () => Promise<void>
}

/**
 * i18n 静态映射表 — 用于消除 `t(`permission.dangerousPattern.${pattern}`)` 单变量动态拼接。
 * key 集合与 apps/web/src/lib/dangerous-command-detector.ts 的 DANGEROUS_PATTERNS[].id 一一对应;
 * 若 detector 新增 pattern 而本表漏改,运行时回退到 'permission.dangerousPattern.unknown'。
 */
const DANGEROUS_PATTERN_KEY: Record<string, string> = {
  rmRrfRoot: 'permission.dangerousPattern.rmRrfRoot',
  ddToDisk: 'permission.dangerousPattern.ddToDisk',
  mkfsDisk: 'permission.dangerousPattern.mkfsDisk',
  redirectToDevice: 'permission.dangerousPattern.redirectToDevice',
  chmodRoot: 'permission.dangerousPattern.chmodRoot',
  sudoAny: 'permission.dangerousPattern.sudoAny',
  curlPipeSh: 'permission.dangerousPattern.curlPipeSh',
  forkBomb: 'permission.dangerousPattern.forkBomb',
  mvRootToNull: 'permission.dangerousPattern.mvRootToNull',
  rmEnv: 'permission.dangerousPattern.rmEnv',
  rmGit: 'permission.dangerousPattern.rmGit',
  forcePushMain: 'permission.dangerousPattern.forcePushMain',
}

/**
 * 语义判定 code → 既有 i18n pattern 键的展示映射(2026-11-04 立)。
 * 仅用于标题描述复用既有翻译,不参与判定;新 code 未映射时落 unknown。
 * 判定本身只看 analyzeCommandRisk 的 level 与 code,不受本表影响。
 */
const SEMANTIC_LEGACY_PATTERN: Record<string, string> = {
  DOWNLOAD_PIPE_EXEC: 'curlPipeSh',
  DECODE_PIPE_EXEC: 'curlPipeSh',
  DOWNLOAD_TO_INTERPRETER: 'curlPipeSh',
  RM_ROOT_OR_HOME: 'rmRrfRoot',
  RM_NO_PRESERVE_ROOT: 'rmRrfRoot',
  RM_RECURSIVE_FORCE: 'rmRrfRoot',
  SENSITIVE_FILE_DELETE: 'rmEnv',
  DD_WRITE_DEVICE: 'ddToDisk',
  MKFS_DISK: 'mkfsDisk',
  REDIRECT_DEVICE: 'redirectToDevice',
  CHMOD_WORLD_WRITABLE: 'chmodRoot',
  CHOWN_OWNERSHIP: 'chmodRoot',
  SUDO_ESCALATION: 'sudoAny',
  FORCE_PUSH_PROTECTED: 'forcePushMain',
}

/** 矩阵 A #19:超长纯文本粘贴阈值,超过则转为文本引用 chip 而非塞入 textarea */
const PASTE_LONG_TEXT_THRESHOLD = 4000

/** 矩阵 A #19(2026-09-13 立):位图压缩阈值,超过 1.5MB 的图片入列引用前先压缩
 *  (GIF 动图跳过:compressImage 输出 JPEG 会丢动画帧) */
const IMAGE_COMPRESS_THRESHOLD_BYTES = 1.5 * 1024 * 1024

/**
 * 消息发送 / 拖拽 / 粘贴 / 文件输入 hook(2026-07-30 提取自 message-input.tsx)
 *
 * 职责:
 * - 维护拖拽高亮状态(isDragOver)
 * - 处理文件拖入 / 粘贴图片 / 文件输入选择,统一调用 addFileReference 添加引用
 * - 处理 submit 发送流程:危险命令检测 → toast 确认(高风险模式)→ 实际发送
 * - 实际发送逻辑(doSend):附件转 markdown + onSend 调用 + 清空输入/引用 + 释放 objectURL
 *
 * 关键边界:
 * - isStreaming 时所有 handler 静默 return(流式中不允许拖拽/粘贴/发送)
 * - 高风险模式(isHighRisk)下,critical/high 危险命令弹 10s 确认 toast,
 *   用户点「仍要发送」才真发;medium 仅警告不阻断
 * - onSend 返回 false 表示未发送(未登录/创建会话失败),保留输入内容不清空
 * - 发送成功后 revoke 所有引用的 objectURL,并清空 localStorage 草稿
 *
 * 与其他 hook 的协作:
 * - useMessageReferences(2026-07-29 提取):提供 references / addFileReference / resetReferences
 * - useSlashAction(2026-07-29 提取):动作型斜杠命令也调用 onSend,与本 hook 互不依赖
 */
export function useMessageSend(params: UseMessageSendParams): UseMessageSendResult {
  const {
    value,
    setValue,
    isStreaming,
    isHighRisk,
    references,
    resetReferences,
    detachReferences = resetReferences,
    addFileReference,
    addFileReferences,
    screenAttachments,
    commitFileReference,
    addTextReference,
    onSend,
    inputCoreRef,
    draftKey,
    onSent,
    onStop,
    awaitingApproval = false,
  } = params
  const t = useTranslations('chat')
  const tn = useTranslations(INPUT_NOTICES_NAMESPACE)
  const { track } = useAnalytics()
  const [isDragOver, setIsDragOver] = React.useState(false)
  // W27(2026-09-14):单条 pendingMessage 升级为 FIFO 队列 —— 流式期间可连续排队多条,
  // 每次流式结束自动出队一条;失败条目退回主输入框,剩余条目保留
  const [pendingMessages, setPendingMessages] = React.useState<
    Array<{ text: string; refs: ReferenceItem[] }>
  >([])

  // 矩阵 A #19(2026-09-13 立):图片入列统一走压缩守卫 ——
  // 超过 1.5MB 的位图先 canvas 压缩(1920px/JPEG q0.85),压缩后更小才采用,
  // 否则(含 GIF/压缩失败)回退原图;toast 提示压缩效果。
  // G-833(2026-09-29):落点统一切到 commitOrAddFile —— 入口已预筛的文件不再二次复筛,
  // 避免压缩路径(void 异步链)把复筛拒绝吞回静默。
  /** G-833:提交入口统一分派 —— 调用方已在入口完成三档预筛时直接 commit(不再二次校验,
   *  避免"压缩后 addFileReference 复筛被拒"被 void 异步链吞掉、重新静默);
   *  旧 harness 缺省时退回 addFileReference 自筛路径。 */
  const commitOrAddFile = React.useCallback(
    (file: File) => {
      if (commitFileReference) commitFileReference(file)
      else addFileReference(file)
    },
    [commitFileReference, addFileReference],
  )

  /** 把压缩守卫里的落引用动作同步切到 commitOrAddFile:
   *  addImageFileCompressed 内部原直调 addFileReference,现统一走分派口 */
  const addImageFileCompressed = React.useCallback(
    async (file: File) => {
      const shouldCompress = file.size > IMAGE_COMPRESS_THRESHOLD_BYTES && file.type !== 'image/gif'
      if (!shouldCompress) {
        commitOrAddFile(file)
        return
      }
      try {
        const blob = await compressImage(file)
        if (blob.size < file.size) {
          const compressed = new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, {
            type: 'image/jpeg',
          })
          commitOrAddFile(compressed)
          toast(
            t('imageCompressed', {
              before: formatFileSize(file.size),
              after: formatFileSize(blob.size),
            }),
          )
          return
        }
        commitOrAddFile(file)
      } catch {
        // Canvas 不可用等压缩失败:回退原图,不阻断附件流程
        commitOrAddFile(file)
      }
    },
    [commitOrAddFile, t],
  )

  /** G-833:一批文件的三档拒绝**聚合为一条**提示。
   *  前置纪律(票面):一次操作里多个文件被拒 ⇒ 只弹一条汇总,不得逐文件 toast 风暴。
   *  文案口径复用 workspace/upload-zone.tsx:45「文件超过大小上限(NMB)」措辞档;
   *  新键 chat.attachRejectType / attachRejectSize / attachRejectCount(见交付报告,i18n 流水线状态如实)。 */
  const reportAttachmentRejections = React.useCallback(
    (rejections: AttachmentRejection[]) => {
      if (rejections.length === 0) return
      const parts = rejections.map((r) => {
        const names = r.fileNames.join('、')
        if (r.code === 'accept') return t('attachRejectType', { count: r.fileNames.length, names })
        if (r.code === 'max_file_size') {
          return t('attachRejectSize', {
            max: Math.floor(CHAT_ATTACHMENT_MAX_SIZE_BYTES / 1024 / 1024),
            count: r.fileNames.length,
            names,
          })
        }
        return t('attachRejectCount', {
          max: CHAT_ATTACHMENT_MAX_FILES,
          count: r.fileNames.length,
        })
      })
      toast.warning(parts.join('; '), { duration: 6000 })
    },
    [t],
  )

  /** G-833:已过预筛的文件落引用 —— 图片走压缩守卫,其余直接提交 */
  const routeScreenedFiles = React.useCallback(
    (accepted: File[]) => {
      accepted.forEach((f) => {
        if (f.type.startsWith('image/')) void addImageFileCompressed(f)
        else commitOrAddFile(f)
      })
    },
    [addImageFileCompressed, commitOrAddFile],
  )

  const handleFileInputChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? [])
      // 重置 value,允许重复选择同一文件
      e.target.value = ''
      if (files.length === 0) return
      if (screenAttachments) {
        // G-833:三档判据一次过(类型→单文件大小→数量);数量超额仍收前 capacity 个,
        // 被拒名单聚合为**一条**提示 —— 选/拖/贴三入口同此形。
        const { accepted, rejections } = screenAttachments(files)
        reportAttachmentRejections(rejections)
        routeScreenedFiles(accepted)
        return
      }
      // 旧 harness 兼容(未接批量口):保留逐文件旧行为
      files.forEach((f) => {
        if (f.type.startsWith('image/')) void addImageFileCompressed(f)
        else addFileReference(f)
      })
    },
    [
      addFileReference,
      addImageFileCompressed,
      screenAttachments,
      reportAttachmentRejections,
      routeScreenedFiles,
    ],
  )

  const handleDragOver = React.useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (isStreaming) return
      // 仅在拖入文件时阻止默认行为(否则浏览器会打开文件)
      if (e.dataTransfer.types.includes('Files')) {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
        if (!isDragOver) setIsDragOver(true)
      }
    },
    [isStreaming, isDragOver],
  )

  const handleDragLeave = React.useCallback((e: React.DragEvent<HTMLDivElement>) => {
    // 仅当离开外层容器时才清除高亮(避免子元素 dragenter/dragleave 抖动)
    if (e.currentTarget === e.target) {
      setIsDragOver(false)
    }
  }, [])

  const handleDrop = React.useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      if (isStreaming) return
      if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return
      e.preventDefault()
      setIsDragOver(false)
      const files = Array.from(e.dataTransfer.files)
      if (screenAttachments) {
        // G-833:拖拽路径与选择路径同判据同聚合(浏览器 accept 可被拖拽绕过,判据在入口兜住)
        const { accepted, rejections } = screenAttachments(files)
        reportAttachmentRejections(rejections)
        routeScreenedFiles(accepted)
        requestAnimationFrame(() => inputCoreRef.current?.focus())
        return
      }
      // 旧 harness 兼容:保留逐文件旧行为(矩阵 A #19:拖入图片同样走压缩守卫)
      files.forEach((f) => {
        if (f.type.startsWith('image/')) void addImageFileCompressed(f)
        else addFileReference(f)
      })
      requestAnimationFrame(() => inputCoreRef.current?.focus())
    },
    [
      isStreaming,
      addFileReference,
      addImageFileCompressed,
      screenAttachments,
      reportAttachmentRejections,
      routeScreenedFiles,
      inputCoreRef,
    ],
  )

  const handlePaste = React.useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      if (isStreaming) return
      const items = e.clipboardData?.items
      // 矩阵 A #19:超长纯文本粘贴 → 压缩为文本引用 chip,不塞入 textarea。
      // clipboard 同时含文件项时不拦截,保留图片/文件优先的既有行为。
      const hasFileItem = items ? Array.from(items).some((item) => item.kind === 'file') : false
      const plainText = e.clipboardData?.getData('text/plain') ?? ''
      if (!hasFileItem && plainText.length > PASTE_LONG_TEXT_THRESHOLD) {
        e.preventDefault()
        addTextReference(plainText)
        toast(t('pasteLongToChip'), { duration: 5000 })
        return
      }
      if (!items) return
      const imageItems = Array.from(items).filter(
        (item) => item.kind === 'file' && item.type.startsWith('image/'),
      )
      if (imageItems.length === 0) return
      e.preventDefault()
      // G-833:粘贴路径改为**一次批量**过三档判据(类型/单文件大小/数量),
      // 拒绝名单聚合成一条提示;粘贴的图片无文件名,用时间戳生成(原行为不变)
      const pastedFiles: File[] = []
      imageItems.forEach((item) => {
        const file = item.getAsFile()
        if (file)
          pastedFiles.push(new File([file], `pasted-${Date.now()}.png`, { type: file.type }))
      })
      if (addFileReferences) {
        reportAttachmentRejections(addFileReferences(pastedFiles))
      } else {
        // 旧 harness 兼容:逐文件退回
        pastedFiles.forEach((f) => addFileReference(f))
      }
    },
    [
      isStreaming,
      addFileReference,
      addFileReferences,
      addTextReference,
      reportAttachmentRejections,
      t,
    ],
  )

  /** 实际发送逻辑(2026-07-25 立,危险命令检测拆分):供 submit / toast action 复用 */
  const doSend = React.useCallback(
    async (text: string, refs: ReferenceItem[]): Promise<boolean> => {
      // 2026-11-27 立:发送闸不能只靠按钮 disabled。文件引用处于 uploading/error 时,
      // Enter、快捷键、排队出队与 handoff 自动发送都可能绕过按钮;这里统一拒绝,
      // 否则消息会只带 `> 📎 文件名` 落库,模型把它当工作区路径去 read_file 并失败。
      const refsGate = canSendReferences(refs)
      if (!refsGate.canSend) {
        toast.error(
          t(refsGate.blockingReason === 'uploading' ? 'attachUploading' : 'attachUploadFailed'),
        )
        return false
      }
      // 附件作为引用文本随消息发送:图片用 markdown image 语法,视频用 video 标签,
      // 文本引用(超长粘贴 chip)用 fenced code block 内联全文(矩阵 A #19 合同,
      // 2026-09-15 修复:恢复被 48228f5937a 弄丢的 0eabb157844 原始分支——
      // serverUrl 优先于 blob: objectURL,文本引用展开 fenced 全文而非截断 label)
      const attachmentMarkdown = buildAttachmentMarkdown(refs)
      const finalContent = attachmentMarkdown ? `${text}\n\n${attachmentMarkdown}` : text
      // 2026-11-27 立:主对话附件不再只把文件名写进正文。文档类附件把上传得到的
      // fileId 一并上行,由 API 侧按 fileId 取回原始字节、提正文后注入本轮 LLM 上下文;
      // 图片/视频/文本引用已在正文内联,不重复走服务端解析。
      const attachments: ChatAttachmentInput[] = refs
        .filter((r) => !!r.fileId)
        .slice(0, 10)
        .map((r) => ({
          fileId: r.fileId as string,
          name: r.label,
          ...(r.size ? { size: r.size } : {}),
          ...(r.serverUrl ? { url: r.serverUrl } : {}),
          kind: r.type === 'image' || r.type === 'video' || r.type === 'text' ? r.type : 'file',
        }))
      // D22 引用回复(2026-09-19 立,遵循统一工程规范):quotedMessage 非空时把被引用
      // 消息快照以 markdown 引用块附加到正文(用户/AI 分别标注),发送成功后清除;
      // 发送失败保留引用,便于用户重试时仍带上下文。
      const quoted = useChatStore.getState().quotedMessage
      const workspaceContext = useChatStore.getState().workspaceContext
      let contentWithQuote = finalContent
      if (workspaceContext) {
        const contextBlock = formatWorkspaceContextBlock(workspaceContext)
        contentWithQuote = contentWithQuote
          ? `${contentWithQuote}\n\n${contextBlock}`
          : contextBlock
      }
      if (quoted) {
        const roleLabel = quoted.role === 'user' ? t('quotedReplyUser') : t('quotedReplyAssistant')
        const quotedBlock = [
          `> 💬 ${roleLabel}:`,
          ...quoted.content.split('\n').map((line) => `> ${line}`),
        ].join('\n')
        contentWithQuote = contentWithQuote ? `${contentWithQuote}\n\n${quotedBlock}` : quotedBlock
      }
      const ok =
        attachments.length > 0
          ? await onSend(contentWithQuote, attachments)
          : await onSend(contentWithQuote)
      if (!ok) return false
      // D36:发送成功 → 推送原始用户文本到会话输入历史栈(与附件无关,仅文本)
      if (onSent) onSent(text)
      if (quoted) useChatStore.getState().setQuotedMessage(null)
      if (workspaceContext) useChatStore.getState().setWorkspaceContext(null)
      // 埋点:聊天消息发送成功(web 端)
      track({ name: 'chat_send', category: 'chat', label: 'web' })
      // 释放所有 objectURL
      refs.forEach((r) => {
        if (r.thumbnail) URL.revokeObjectURL(r.thumbnail)
      })
      if (typeof window !== 'undefined') clearDraft(draftKey)
      resetReferences()
      setValue('')
      requestAnimationFrame(() => inputCoreRef.current?.resize())
      return true
    },
    [onSend, draftKey, resetReferences, setValue, inputCoreRef, track, onSent],
  )

  /**
   * 运行中插话的唯一出口：先过 admitRunningSteer，再走既有 steer 请求或待发队列。
   * 闪电按钮与「插话优先」模式下的 Enter 共用，避免两套处置。
   */
  const dispatchRunningSteer = React.useCallback(
    async (text: string): Promise<'steered' | 'queued' | 'held' | 'failed'> => {
      const store = useChatStore.getState()
      const messageId = store.streamingAssistantId
      const conversationId = store.conversationId
      const admission = admitRunningSteer({
        capability: steerCapabilityOf(store.runtimeInterjection),
        awaitingApproval,
        // 控制命令 / 队列漂移：本路径没有生产者。传 false，不把普通正文猜成那两因。
        isControlCommand: false,
        queueChanged: false,
        hasRunningTurn: Boolean(messageId && conversationId),
      })
      if (admission.disposition === 'hold') {
        toast.warning(tn(runningSteerRejectCopyKey(admission.reason)))
        return 'held'
      }
      if (admission.disposition === 'queue') {
        setPendingMessages((prev) => [...prev, { text, refs: references.map((r) => ({ ...r })) }])
        setValue('')
        detachReferences()
        if (typeof window !== 'undefined') clearDraft(draftKey)
        requestAnimationFrame(() => inputCoreRef.current?.resize())
        toast.warning(tn(runningSteerRejectCopyKey(admission.reason)))
        return 'queued'
      }
      if (!messageId || !conversationId) return 'failed'
      try {
        const result = await steerChatStream({ conversationId, messageId, text })
        if (!result.success) {
          toast.warning(t('steerFailed'))
          return 'failed'
        }
        track({ name: 'chat_steer', category: 'chat', label: 'web' })
        useChatStore.getState().appendSteerNotice(messageId, {
          text,
          phase: 'queued',
          queuedAt: result.data?.queuedAt ?? new Date().toISOString(),
        })
        setValue('')
        if (typeof window !== 'undefined') clearDraft(draftKey)
        requestAnimationFrame(() => inputCoreRef.current?.resize())
        return 'steered'
      } catch {
        toast.warning(t('steerFailed'))
        return 'failed'
      }
    },
    [
      awaitingApproval,
      references,
      setValue,
      detachReferences,
      draftKey,
      inputCoreRef,
      tn,
      t,
      track,
    ],
  )

  /** overrideValue:外部预填后立即发送场景(如 draftAutoSend)使用,绕开 value state 异步更新
   * 导致的闭包旧值问题(.setValue 后同帧调用 submit 仍读到旧 value) */
  /** BUG-10:confirmed=true 是「仍要发送」的一次性放行令牌 —— 用户点确认后跳过
   *  危险命令重判闸门;否则 onClick 重新 submit 同一段文本必然再次命中并再弹同一条
   *  toast,命令永远发不出去。仅本函数内部确认分支递归传入,外部调用恒走闸门。 */
  const submit = React.useCallback(
    async (overrideValue?: string, confirmed = false) => {
      const text = (overrideValue ?? value).trim()
      if (!text) return
      // D28 /side 输入层统一拦截(2026-09-20 立):置于危险命令检测之前短路处理,
      // 侧问正文不进高风险检测、不进主线发送、不进 W27 队列。
      const side = tryHandleSideSlash(text, t)
      if (side.handled) {
        if (!side.question) {
          // 空参数:仅提示用法并清空输入
          toast.info(t('sideUsage'))
          setValue('')
          requestAnimationFrame(() => inputCoreRef.current?.resize())
          return
        }
        if (isStreaming) {
          // 流式期间:入当前会话侧问队列(按会话分桶存 zustand store,切会话不丢),
          // 流结束后由 message-input.tsx 的流结束 effect 自动出队补答。
          // 不进 W27 pendingMessages、不进 doSend、附件引用不消费(保留给后续主消息)。
          const conversationId = useChatStore.getState().conversationId
          if (!conversationId) {
            // 会话未持久化(极罕见的流中状态):保留输入内容,提示后返回
            toast.error(t('sideNoConversation'))
            return
          }
          useChatStore.getState().enqueueSideQuestion(conversationId, side.question)
          toast.info(t('sideEnqueued'))
          setValue('')
          if (typeof window !== 'undefined') clearDraft(draftKey)
          requestAnimationFrame(() => inputCoreRef.current?.resize())
          return
        }
        // 非流式:等同 /btw 即答(直调 REST runBestOfN N=1,回答不入主线历史)。
        // 先清空输入让用户感觉"已发出";失败恢复为 /side <问题> 供重试。
        setValue('')
        if (typeof window !== 'undefined') clearDraft(draftKey)
        requestAnimationFrame(() => inputCoreRef.current?.resize())
        try {
          await answerSideQuestion(side.question, t)
        } catch (e: unknown) {
          toast.error(t('sideAnswerFailed', { error: toUserFriendlyMessage(e) }))
          setValue(`/side ${side.question}`)
          requestAnimationFrame(() => inputCoreRef.current?.resize())
        }
        return
      }
      // 危险命令检测(2026-07-25 立,深度对齐 OpenAI Codex CLI safety guard):
      // - 仅在高风险模式(bypass-permissions)下拦截,其他模式不阻断(用户已选择低风险)
      // - critical/high → 弹确认 toast(带「仍要发送」action),用户点 action 才真发
      // - medium → 普通 toast 警告(不阻断,只提醒)
      if (isHighRisk && !confirmed) {
        // 语义判定优先(2026-11-04):旧实现逐条正则扫原文 —— `echo <b64> | base64 -d | bash`
        // 与 `bash -c "$(curl ...)"` 这类组合会漏,而引号内的 `curl x | sh` 又会误杀。
        // 新判定先还原管道/子 shell/命令替换结构,只在可执行位置命中并给出稳定 code。
        // 旧正则表保留为兜底(仅在语义判定 safe 时运行),维持既有 critical/high 确认与
        // medium 警告契约,避免 i18n 键失效。
        const risk = analyzeCommandRisk(text)
        if (risk.level !== 'safe') {
          const topReason = risk.reasons[0]!
          const patternLabel = t(
            DANGEROUS_PATTERN_KEY[SEMANTIC_LEGACY_PATTERN[topReason.code] ?? ''] ??
              'permission.dangerousPattern.unknown',
          )
          // blocked 表示执行即不可逆(如 rm -rf /、下载内容直接交给 shell),不提供「仍要发送」入口;
          // needs-approval 仍需人工确认后才发送。
          const proceed =
            risk.level === 'blocked'
              ? {}
              : {
                  action: {
                    label: t('permission.dangerousCommandProceed'),
                    onClick: () => {
                      void submit(text, true)
                    },
                  },
                }
          toast(t('permission.dangerousCommandTitle'), {
            description: t('permission.dangerousCommandDesc', {
              pattern: patternLabel,
              reason: topReason.message,
            }),
            duration: 10_000,
            ...proceed,
            cancel: {
              label: t('permission.dangerousCommandCancel'),
              onClick: () => {},
            },
          })
          return
        }
        const detection = detectDangerousCommands(text)
        if (detection.hasDangerous) {
          // 找出最严重的 critical/high 命中的 pattern + reason 展示
          const top = detection.matches.find(
            (m) => m.severity === 'critical' || m.severity === 'high',
          )
          if (top) {
            const patternLabel = t(
              DANGEROUS_PATTERN_KEY[top.pattern] ?? 'permission.dangerousPattern.unknown',
            )
            toast(t('permission.dangerousCommandTitle'), {
              description: t('permission.dangerousCommandDesc', {
                pattern: patternLabel,
                reason: top.reason,
              }),
              duration: 10_000,
              action: {
                label: t('permission.dangerousCommandProceed'),
                onClick: () => {
                  void submit(text, true)
                },
              },
              cancel: {
                label: t('permission.dangerousCommandCancel'),
                onClick: () => {
                  // 仅关闭 toast,保留输入内容
                },
              },
            })
            return
          }
        }
        // 仅 medium → 警告但不阻断
        if (detection.matches.length > 0) {
          const medium = detection.matches[0]!
          const patternLabel = t(
            DANGEROUS_PATTERN_KEY[medium.pattern] ?? 'permission.dangerousPattern.unknown',
          )
          toast.warning(t('permission.dangerousCommandWarningOnly', { pattern: patternLabel }), {
            duration: 5_000,
          })
        }
      }
      if (isStreaming) {
        // 对齐豆包/Trae/Qoder:运行中发送一律先进队列;要中途补充就点该条的「引导」。
        // W27 输入队列(2026-09-14):流式期间入队 FIFO(可连续排队多条),
        // 显示在输入框上方,每次流式结束后自动出队发送
        setPendingMessages((prev) => [...prev, { text, refs: references.map((r) => ({ ...r })) }])
        setValue('')
        // 不释放 blob URL:队列条目出队时还要用它们拼 markdown(提前 revoke ⇒ 裂图)
        detachReferences()
        if (typeof window !== 'undefined') clearDraft(draftKey)
        requestAnimationFrame(() => inputCoreRef.current?.resize())
        return
      }
      // 非流式:直接发送。清理交给 doSend —— 它只在成功时 resetReferences/setValue。
      // 原实现在 await 之前就清空并 revoke 了附件 blob URL,失败只恢复正文
      // ⇒ 用户刚选的图片/文件白传一次,只能重选。
      const ok = await doSend(text, references)
      if (!ok) {
        setValue(text)
        requestAnimationFrame(() => inputCoreRef.current?.resize())
      }
    },
    [
      value,
      isStreaming,
      isHighRisk,
      t,
      doSend,
      references,
      setValue,
      detachReferences,
      draftKey,
      inputCoreRef,
      onSent,
      dispatchRunningSteer,
    ],
  )

  const sendPendingMessage = React.useCallback(async () => {
    // W27:每次流式结束出队队首一条;发送失败退回主输入框,剩余队列保留
    const head = pendingMessages[0]
    if (!head) return
    const { text, refs } = head
    setPendingMessages((prev) => prev.slice(1))
    const ok = await doSend(text, refs)
    if (!ok) {
      // 发送失败恢复输入内容
      setValue(text)
      requestAnimationFrame(() => inputCoreRef.current?.resize())
    }
  }, [pendingMessages, doSend, setValue, inputCoreRef])

  /** W27:移除队列指定条目(「取消」时调用);文本由调用方负责退回主输入框 */
  const removePendingMessage = React.useCallback((index: number) => {
    setPendingMessages((prev) => prev.filter((_, i) => i !== index))
  }, [])

  /** 运行中待发队列重排。越界 / 同位保持原数组（reorderQueue 同判据）。 */
  const reorderPendingMessage = React.useCallback((fromIndex: number, toIndex: number) => {
    setPendingMessages((prev) => {
      const next = reorderQueue(prev, fromIndex, toIndex)
      return next === prev ? prev : [...next]
    })
  }, [])

  /**
   * 单条待发项「引导」唯一出口(Qoder 口径,与 RN/小程序共用 planQueuedSteer):
   * 只把被点的这一条作为中途补充交给当前任务;准入被拒保持队列并出示原因,成功才移出该条。
   */
  const guidePendingMessage = React.useCallback(
    async (index: number): Promise<void> => {
      const target = pendingMessages[index]
      if (!target) return
      const store = useChatStore.getState()
      const messageId = store.streamingAssistantId
      const conversationId = store.conversationId
      const plan = planQueuedSteer(
        pendingMessages.map((item, i) => ({ id: String(i), text: item.text })),
        String(index),
        {
          capability: steerCapabilityOf(store.runtimeInterjection),
          awaitingApproval,
          isControlCommand: false,
          queueChanged: false,
          hasRunningTurn: Boolean(isStreaming && messageId && conversationId),
        },
      )
      if (plan.action === 'missing') return
      if (plan.action === 'keep') {
        toast.warning(tn(plan.copyKey))
        return
      }
      if (!messageId || !conversationId) return
      const attachmentMarkdown = buildAttachmentMarkdown(target.refs)
      const text = attachmentMarkdown ? `${target.text}\n\n${attachmentMarkdown}` : target.text
      try {
        const result = await steerChatStream({ conversationId, messageId, text })
        if (!result.success) {
          toast.warning(t('steerFailed'))
          return
        }
        track({ name: 'chat_steer', category: 'chat', label: 'web' })
        useChatStore.getState().appendSteerNotice(messageId, {
          text: target.text,
          phase: 'queued',
          queuedAt: result.data?.queuedAt ?? new Date().toISOString(),
        })
        // 成功后只移除被点的这一条(按对象身份定位,期间重排/追加不误删别的项)
        setPendingMessages((prev) => {
          const at = prev.indexOf(target)
          if (at < 0) return prev
          const next = [...prev]
          next.splice(at, 1)
          return next
        })
      } catch {
        toast.warning(t('steerFailed'))
      }
    },
    [pendingMessages, awaitingApproval, isStreaming, t, tn, track],
  )

  /** Steer(中途引导):闪电按钮。准入与「插话优先」Enter 共用 dispatchRunningSteer。 */
  const steer = React.useCallback(async () => {
    const text = value.trim()
    // 非流式 / 空输入:静默不动作(闪电按钮在非流式态不渲染,此处为双保险)
    if (!text || !isStreaming) return
    await dispatchRunningSteer(text)
  }, [value, isStreaming, dispatchRunningSteer])

  /** 差距③配套(2026-10-30 立):「打断并发送」组合语义 —— 先按 submit 流式分支同款
   *  W27 路径入队当前输入(清输入/引用/草稿),再 onStop() 停流;message-input.tsx 既有
   *  "流结束自动出队"effect 随即发送队首 ⇒ 不引入第三条发送路径、零新状态机。
   *  非流式 / 空输入:静默不动作(按钮仅流式中渲染且有内容才启用,此处为双保险)。 */
  const interruptAndSend = React.useCallback(async () => {
    const text = value.trim()
    if (!text || !isStreaming) return
    setPendingMessages((prev) => [...prev, { text, refs: references.map((r) => ({ ...r })) }])
    setValue('')
    // 不释放 blob URL:队列条目出队时还要用它们拼 markdown(同 submit 流式分支)
    detachReferences()
    if (typeof window !== 'undefined') clearDraft(draftKey)
    requestAnimationFrame(() => inputCoreRef.current?.resize())
    onStop?.()
  }, [value, isStreaming, references, setValue, detachReferences, draftKey, inputCoreRef, onStop])

  return {
    isDragOver,
    reportAttachmentRejections,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handlePaste,
    handleFileInputChange,
    submit,
    pendingMessages,
    removePendingMessage,
    sendPendingMessage,
    reorderPendingMessage,
    guidePendingMessage,
    steer,
    interruptAndSend,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
