// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import type { InlineDiffInfo } from '@/components/ai/types'
import type { ToolCall } from '@/stores/chat'
import { ArtifactCanvas, type Artifact } from '@/components/chat/artifact-canvas'
import { ToolCallCard, deriveDiffInfo } from '@/components/ai/tool-call-card'

/** O76b-3:工具调用列表 —— 从 MessageItem 抽出,行为与布局逐字保持 */
export interface MessageToolCallsProps {
  /** 已按窗口与折叠双重过滤后的可见工具调用(顺序即渲染顺序) */
  visibleToolCalls: readonly ToolCall[]
  /** 所属消息 id,透传给 diff 回调与 ArtifactCanvas */
  messageId: string
  /** 图片画廊(tc 数量 > 1 时下发给 ToolCallCard) */
  imageGallery: Array<{ url: string }>
  /** 每个带图工具调用在画廊内的下标(与 messageImages 同序得出) */
  galleryIndexByCallId: Map<string, number>
  /** 宿主自记的画廊翻页状态(受控组件无内部兜底) */
  galleryIndices: Record<string, number>
  setGalleryIndices: React.Dispatch<React.SetStateAction<Record<string, number>>>
  onApplyDiff?: (messageId: string, toolCallId: string, diffInfo: InlineDiffInfo) => Promise<void>
  onRejectDiff?: (messageId: string, toolCallId: string) => void
  /** W5(2026-09-18 立):hunk 级部分应用回调,newContent 为已接受 hunk 重组后的最终内容 */
  onApplyPartialDiff?: (
    messageId: string,
    toolCallId: string,
    diffInfo: InlineDiffInfo,
    newContent: string,
  ) => Promise<void>
  /** ai.toolCall 命名空间的翻译函数(仅用于 diff 文件名的兜底文案) */
  tTool: (key: string) => string
}

export function MessageToolCalls({
  visibleToolCalls,
  messageId: m,
  imageGallery,
  galleryIndexByCallId,
  galleryIndices,
  setGalleryIndices,
  onApplyDiff,
  onRejectDiff,
  onApplyPartialDiff,
  tTool,
}: MessageToolCallsProps) {
  return (
    <>
      {visibleToolCalls.map((tc) => {
        // edit_file/write_file:为 Accept/Reject 回调构造 diffInfo
        // 优先用 store 中的 tc.diffInfo,否则从 args 推导(与 ToolCallCard 内部逻辑一致)
        const effectiveDiffInfo =
          tc.diffInfo ?? deriveDiffInfo(tc.toolName, tc.args, tTool('toolUnknownFile')) ?? undefined
        const hasDiff = !!effectiveDiffInfo

        // image_generation/summarize_artifacts:从 tc 显式字段或 result 推导 imageUrl/summaryData
        // 优先用 tc.image_url / tc.summary_data(SSE 推送已填充时),
        // 否则从 tc.result 兜底推导(适配旧后端不显式推 image_url 字段的场景)
        const tcResult =
          tc.result && typeof tc.result === 'object'
            ? (tc.result as Record<string, unknown>)
            : null
        const effectiveImageUrl: string | undefined =
          tc.image_url ||
          (typeof tcResult?.image_url === 'string' ? tcResult.image_url : undefined) ||
          (typeof tcResult?.imageUrl === 'string' ? tcResult.imageUrl : undefined)
        // music_generation/video_generation:从 result 兜底推导播放地址
        // (完成后 result 顶层含 audio_url/video_url;未完成时无 URL 走通用 result 展示)
        const effectiveAudioUrl: string | undefined =
          (typeof tcResult?.audio_url === 'string' ? tcResult.audio_url : undefined) ||
          (typeof tcResult?.audioUrl === 'string' ? tcResult.audioUrl : undefined)
        const effectiveVideoUrl: string | undefined =
          (typeof tcResult?.video_url === 'string' ? tcResult.video_url : undefined) ||
          (typeof tcResult?.videoUrl === 'string' ? tcResult.videoUrl : undefined)
        // 2026-09-09 长任务 task_id:后端 SSE tool-result 顶层扁平化已填充 tc.task_id,
        // 无 URL 时透传给 ToolCallCard 渲染"任务进行中"状态
        const effectiveTaskId: string | undefined =
          tc.task_id || (typeof tcResult?.task_id === 'string' ? tcResult.task_id : undefined)
        const effectiveSummaryData =
          tc.summary_data ??
          (tcResult &&
          (tcResult.plans || tcResult.sources || tcResult.artifacts || tcResult.tool_calls_summary)
            ? ({
                plans: Array.isArray(tcResult.plans) ? tcResult.plans : undefined,
                sources: Array.isArray(tcResult.sources) ? tcResult.sources : undefined,
                artifacts: Array.isArray(tcResult.artifacts) ? tcResult.artifacts : undefined,
                tool_calls_summary:
                  tcResult.tool_calls_summary && typeof tcResult.tool_calls_summary === 'object'
                    ? tcResult.tool_calls_summary
                    : undefined,
              } as unknown as React.ComponentProps<typeof ToolCallCard>['summaryData'])
            : undefined)

        // 内联 content 型 artifact(html/css/js 等)→ Artifact 画布渲染对象
        const effectiveArtifacts: Artifact[] | undefined =
          tcResult && Array.isArray(tcResult.artifacts)
            ? (tcResult.artifacts as Array<Record<string, unknown>>).map((a) => ({
                type: typeof a.type === 'string' ? a.type : undefined,
                content: typeof a.content === 'string' ? a.content : undefined,
                path: typeof a.path === 'string' ? a.path : undefined,
                name: typeof a.name === 'string' ? a.name : undefined,
                created_at: typeof a.created_at === 'string' ? a.created_at : undefined,
              }))
            : undefined

        return (
          <React.Fragment key={tc.id}>
            <ToolCallCard
              toolName={tc.toolName}
              args={tc.args}
              partialDiff={tc.partialDiff}
              partialArgs={tc.partialArgs}
              argsStreaming={tc.argsStreaming}
              result={tc.result}
              status={tc.status}
              duration={tc.duration ?? tc.durationMs}
              error={tc.error}
              iteration={tc.iteration}
              toolCallId={tc.id}
              diffInfo={tc.diffInfo}
              applyStatus={tc.applyStatus}
              applyError={tc.applyError}
              repeated={tc.repeated}
              retryCount={tc.retryCount}
              imageUrl={effectiveImageUrl}
              gallery={imageGallery.length > 1 ? imageGallery : undefined}
              galleryIndex={galleryIndices[tc.id] ?? galleryIndexByCallId.get(tc.id)}
              onGalleryIndexChange={(index) =>
                setGalleryIndices((prev) => ({ ...prev, [tc.id]: index }))
              }
              audioUrl={effectiveAudioUrl}
              videoUrl={effectiveVideoUrl}
              taskId={effectiveTaskId}
              imagePreview={tc.image_preview}
              summaryData={effectiveSummaryData}
              serverSource={tc.serverSource}
              serverId={tc.serverId}
              serverName={tc.serverName}
              onApply={
                hasDiff && onApplyDiff
                  ? () => onApplyDiff(m, tc.id, effectiveDiffInfo!)
                  : undefined
              }
              onReject={hasDiff && onRejectDiff ? () => onRejectDiff(m, tc.id) : undefined}
              onApplyPartial={
                hasDiff && onApplyPartialDiff
                  ? (newContent) => onApplyPartialDiff(m, tc.id, effectiveDiffInfo!, newContent)
                  : undefined
              }
            />
            {/* 内联 content 型 artifact:HTML 走沙箱 iframe 预览,代码型走代码视图 */}
            {effectiveArtifacts?.map((art, i) => (
              <ArtifactCanvas key={`${tc.id}-${i}`} artifact={art} turnMessageId={m} />
            ))}
          </React.Fragment>
        )
      })}
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
