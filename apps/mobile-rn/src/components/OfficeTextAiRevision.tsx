// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { useState } from 'react'
import { Text, View } from 'react-native'
import * as FileSystem from 'expo-file-system/legacy'
import { reviseOfficeDocument } from '@ihui/api-client'
import { Button, Input } from '@ihui/ui-native'
import { buildPartialContent, computeHunkDiff, type HunkDiff } from '@ihui/shared/utils/hunk-diff'

/**
 * 移动端非 Word 文本型办公文档的通用 AI 修订面板。
 *
 * 文档内容由调用方提取为“一项一行”的纯文本，复用既有修订 API 与 hunk diff；
 * 应用时回传合并后的文本，由调用方按格式写回各自模型。
 */
export function OfficeTextAiRevision({
  sourceText,
  onApply,
  onClose,
}: {
  sourceText: string
  onApply: (mergedText: string) => string | null
  onClose: () => void
}) {
  const [instruction, setInstruction] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{
    originalText: string
    diff: HunkDiff
    accepted: Set<number>
  } | null>(null)

  const run = async (): Promise<void> => {
    if (loading) return
    if (!sourceText.trim()) {
      setError('当前文档没有可修订的文字')
      return
    }
    setError('')
    setLoading(true)
    try {
      const dir = FileSystem.cacheDirectory
      const uri = dir ? `${dir}ai-revise-${Date.now()}.txt` : ''
      if (!uri) throw new Error('无法访问临时目录')
      await FileSystem.writeAsStringAsync(uri, sourceText, {
        encoding: FileSystem.EncodingType.UTF8,
      })
      try {
        const form = new FormData()
        form.append(
          'instruction',
          instruction.trim() || '请在保持原意的前提下润色文字，修正错别字与标点。',
        )
        form.append('file', {
          uri,
          name: 'revision.txt',
          type: 'text/plain',
        } as unknown as Blob)
        const res = await reviseOfficeDocument(form, new AbortController().signal)
        const payload = (await res.json().catch(() => null)) as {
          code?: number
          data?: { originalText?: string; revisedText?: string }
          message?: string
          error?: string
        } | null
        if (
          !res.ok ||
          !payload ||
          payload.code !== 0 ||
          typeof payload.data?.originalText !== 'string' ||
          typeof payload.data?.revisedText !== 'string'
        ) {
          throw new Error(payload?.message || payload?.error || `修订服务返回异常（${res.status}）`)
        }
        const diff = computeHunkDiff(payload.data.originalText, payload.data.revisedText)
        setResult({
          originalText: payload.data.originalText,
          diff,
          accepted: new Set(diff.hunks.map((hunk) => hunk.id)),
        })
      } finally {
        try {
          await FileSystem.deleteAsync(uri, { idempotent: true })
        } catch {
          // 临时文件清理失败不影响修订结果
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI 修订失败，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  const apply = (): void => {
    if (!result) return
    const merged = buildPartialContent(result.originalText, result.diff.hunks, result.accepted)
    const applyError = onApply(merged)
    if (applyError) {
      setError(applyError)
      return
    }
    setError('')
    setResult(null)
    onClose()
  }

  return (
    <View
      testID="office-text-ai-revise-panel"
      className="mx-2 mb-2 gap-2 rounded-md border border-line-container p-2"
    >
      <Text className="text-xs text-muted-foreground">AI 修订 · 当前文档文字</Text>
      <Input
        plain
        className="rounded-md border border-line-container px-2 py-1 text-sm text-foreground"
        value={instruction}
        placeholder="修订要求（如：更正式、精简）"
        onChangeText={setInstruction}
      />
      <View className="flex-row flex-wrap items-center gap-2">
        <Button
          variant="ghost"
          size="auto"
          testID="office-text-ai-start"
          disabled={loading}
          onPress={() => void run()}
        >
          <Text className="text-xs text-primary">{loading ? '修订中…' : '开始修订'}</Text>
        </Button>
        <Button
          variant="ghost"
          size="auto"
          onPress={() => {
            setResult(null)
            setError('')
            onClose()
          }}
        >
          <Text className="text-xs text-muted-foreground">收起</Text>
        </Button>
        {result ? (
          <>
            <Button
              variant="ghost"
              size="auto"
              onPress={() =>
                setResult((current) =>
                  current
                    ? { ...current, accepted: new Set(current.diff.hunks.map((hunk) => hunk.id)) }
                    : current,
                )
              }
            >
              <Text className="text-xs text-primary">全部接受</Text>
            </Button>
            <Button
              variant="ghost"
              size="auto"
              onPress={() =>
                setResult((current) =>
                  current ? { ...current, accepted: new Set<number>() } : current,
                )
              }
            >
              <Text className="text-xs text-primary">全部驳回</Text>
            </Button>
            <Button variant="ghost" size="auto" testID="office-text-ai-apply" onPress={apply}>
              <Text className="text-xs text-primary">应用修订</Text>
            </Button>
          </>
        ) : null}
      </View>
      {error ? <Text className="text-xs text-muted-foreground">{error}</Text> : null}
      {result ? (
        <View className="gap-2">
          <Text className="text-xs text-muted-foreground">
            {result.diff.hunks.length === 0
              ? '没有需要调整的内容'
              : `共 ${result.diff.hunks.length} 处修改`}
          </Text>
          {result.diff.hunks.map((hunk) => {
            const accepted = result.accepted.has(hunk.id)
            const before = hunk.rows
              .filter((row) => row.oldLine)
              .map((row) => row.oldLine?.text ?? '')
              .join('\n')
            const after = hunk.rows
              .filter((row) => row.newLine)
              .map((row) => row.newLine?.text ?? '')
              .join('\n')
            return (
              <View
                key={hunk.id}
                testID={`office-text-ai-hunk-${hunk.id}`}
                className="gap-1 rounded-md border border-line-container p-2"
              >
                {before ? <Text className="text-xs text-muted-foreground">{before}</Text> : null}
                {after ? <Text className="text-xs text-foreground">{after}</Text> : null}
                <Button
                  variant="ghost"
                  size="auto"
                  onPress={() =>
                    setResult((current) => {
                      if (!current) return current
                      const next = new Set(current.accepted)
                      if (next.has(hunk.id)) next.delete(hunk.id)
                      else next.add(hunk.id)
                      return { ...current, accepted: next }
                    })
                  }
                >
                  <Text className="text-xs text-primary">{accepted ? '保留修改' : '驳回修改'}</Text>
                </Button>
              </View>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}
