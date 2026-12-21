// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 公众号/口播业务表单中文文案(与 Web 同文),内容体系中文单语 until 2027-06-30

/**
 * 自媒体助手「公众号 / 口播」原生生成、校验、发布面板。
 * 端点与 Web /self-media/wechat 与 /self-media/koubo 完全同源:
 *  - POST /api/self-media/wechat/{generate,validate,publish}
 *  - POST /api/self-media/koubo/{generate,validate}
 * 发布默认 dryRun(与 Web 一键流水线一致),不会误触发真实群发。
 */
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { ErrorToast, FieldError, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { cardSurface, Input } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import { ActionButton } from './ActionButton'

interface RunResult {
  ok: boolean
  stdout?: string
  stderr?: string
  error?: string
  mdPath?: string
  outputPath?: string
  articles?: { title?: string; content?: string }[]
}

export type ChannelPanelTab = 'wechat' | 'koubo'

export function SelfMediaChannelPanel({
  tab,
  onDone,
}: {
  tab: ChannelPanelTab
  onDone: () => void
}) {
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [running, setRunning] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toastError, setToastError] = useState<string | null>(null)
  const [result, setResult] = useState<RunResult | null>(null)

  const [title, setTitle] = useState('')
  const [digest, setDigest] = useState('')
  const [mdPath, setMdPath] = useState('')
  const [mdContent, setMdContent] = useState('')
  const [cover, setCover] = useState('')

  const [date, setDate] = useState('')
  const [topic, setTopic] = useState('')
  const [filePath, setFilePath] = useState('')

  const card = cardSurface(tk)
  const inputStyle = [
    styles.input,
    {
      backgroundColor: tk.surface.inputBg,
      borderColor: tk.line.container,
      borderWidth: STROKE_WIDTH.base,
      color: tk.text.primary,
    },
  ]
  const caption = { color: tk.text.tertiary, fontSize: rnType.caption.size }
  const body = { color: tk.text.primary, fontSize: rnType.bodySm.size }

  const post = async <T,>(path: string, payload: Record<string, unknown>): Promise<T> => {
    const res = await fetchApi<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.success || !res.data) throw new Error(res.error || '请求失败')
    return res.data
  }

  const runWechat = async (op: 'generate' | 'validate' | 'publish' | 'all') => {
    if (running) return
    if ((op === 'generate' || op === 'all') && !title.trim()) {
      setError('请先填写文章标题')
      return
    }
    if ((op === 'validate' || op === 'publish') && !mdPath.trim()) {
      setError('请先填写或生成 Markdown 路径')
      return
    }
    setRunning(op)
    setError(null)
    setToastError(null)
    setResult(null)
    try {
      const endpoint = (name: string) => `/api/self-media/wechat/${name}`
      if (op === 'all') {
        const r1 = await post<RunResult>(endpoint('generate'), {
          title: title.trim(),
          digest,
          topic: '',
          mdPath,
          mdContent,
          dryRun: true,
        })
        if (!r1.ok) {
          setResult(r1)
          return
        }
        const finalPath = r1.mdPath || mdPath
        if (finalPath) setMdPath(finalPath)
        const r2 = await post<RunResult>(endpoint('validate'), { mdPath: finalPath })
        if (!r2.ok) {
          setResult({ ...r1, ok: false, error: '校验失败：' + (r2.error || r2.stderr || '') })
          return
        }
        const r3 = await post<RunResult>(endpoint('publish'), {
          mdPath: finalPath,
          title: title.trim(),
          digest,
          cover,
          dryRun: true,
        })
        setResult(r3)
        if (r3.ok) onDone()
        return
      }
      const data =
        op === 'generate'
          ? await post<RunResult>(endpoint('generate'), {
              title: title.trim(),
              digest,
              topic: '',
              mdPath,
              mdContent,
              dryRun: true,
            })
          : op === 'validate'
            ? await post<RunResult>(endpoint('validate'), { mdPath: mdPath.trim() })
            : await post<RunResult>(endpoint('publish'), {
                mdPath: mdPath.trim(),
                title: title.trim(),
                digest,
                cover,
                dryRun: true,
              })
      if (op === 'generate' && data.mdPath) setMdPath(data.mdPath)
      setResult(data)
      if (op === 'publish' && data.ok) onDone()
    } catch (e) {
      setToastError(errorMessageOr(e, '执行失败'))
    } finally {
      setRunning(null)
    }
  }

  const runKoubo = async (op: 'generate' | 'validate' | 'all') => {
    if (running) return
    if ((op === 'generate' || op === 'all') && !/^\d{4}$/.test(date.trim())) {
      setError('请先填写 4 位日期（如 1216）')
      return
    }
    if (op === 'validate' && !filePath.trim()) {
      setError('请先填写或生成文件路径')
      return
    }
    setRunning(op)
    setError(null)
    setToastError(null)
    setResult(null)
    try {
      const endpoint = (name: string) => `/api/self-media/koubo/${name}`
      if (op === 'generate' || op === 'all') {
        const r1 = await post<RunResult>(endpoint('generate'), {
          date: date.trim(),
          topic,
          dryRun: true,
        })
        if (!r1.ok) {
          setResult(r1)
          return
        }
        const finalPath = r1.outputPath || filePath
        if (finalPath) setFilePath(finalPath)
        if (op === 'all' && finalPath) {
          const r2 = await post<RunResult>(endpoint('validate'), { filePath: finalPath })
          setResult({
            ...r1,
            ok: r1.ok && r2.ok,
            stdout: r2.stdout ?? r1.stdout,
            stderr: r2.stderr ?? r1.stderr,
            error: r2.ok ? undefined : '校验失败：' + (r2.error || r2.stderr || ''),
          })
        } else {
          setResult(r1)
        }
        onDone()
        return
      }
      const data = await post<RunResult>(endpoint('validate'), { filePath: filePath.trim() })
      setResult(data)
    } catch (e) {
      setToastError(errorMessageOr(e, '执行失败'))
    } finally {
      setRunning(null)
    }
  }

  return (
    <View style={styles.stack}>
      {toastError ? <ErrorToast message={toastError} /> : null}
      <View style={[styles.card, card]}>
        <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>
          {tab === 'wechat' ? '生成 / 校验 / 发布公众号文章' : '生成 / 校验口播稿'}
        </Text>
        {tab === 'wechat' ? (
          <>
            <Input
              plain
              value={title}
              onChangeText={setTitle}
              placeholder="文章标题"
              placeholderTextColor={tk.text.tertiary}
              style={inputStyle}
            />
            <Input
              plain
              value={digest}
              onChangeText={setDigest}
              placeholder="摘要（可选）"
              placeholderTextColor={tk.text.tertiary}
              style={inputStyle}
            />
            <Input
              plain
              value={mdPath}
              onChangeText={setMdPath}
              placeholder="已有 Markdown 路径（可选）"
              placeholderTextColor={tk.text.tertiary}
              autoCapitalize="none"
              style={inputStyle}
            />
            <Input
              plain
              value={cover}
              onChangeText={setCover}
              placeholder="封面图片地址（可选）"
              placeholderTextColor={tk.text.tertiary}
              autoCapitalize="none"
              style={inputStyle}
            />
            <Input
              plain
              value={mdContent}
              onChangeText={setMdContent}
              placeholder="Markdown 正文（直接粘贴内容）"
              placeholderTextColor={tk.text.tertiary}
              multiline
              textAlignVertical="top"
              style={[...inputStyle, styles.multiline]}
            />
            <View style={styles.actions}>
              <ActionButton
                label={running === 'all' ? '执行中…' : '一键生成校验发布'}
                busy={running !== null}
                size="mini"
                style={styles.actionBtn}
                accessibilityLabel={running === 'all' ? '执行中…' : '一键生成校验发布'}
                onPress={() => void runWechat('all')}
              />
              <ActionButton
                label={running === 'generate' ? '生成中…' : '生成'}
                busy={running !== null}
                variant="secondary"
                size="mini"
                style={styles.actionBtn}
                accessibilityLabel={running === 'generate' ? '生成中…' : '生成'}
                onPress={() => void runWechat('generate')}
              />
              <ActionButton
                label={running === 'validate' ? '校验中…' : '校验'}
                busy={running !== null}
                variant="secondary"
                size="mini"
                style={styles.actionBtn}
                accessibilityLabel={running === 'validate' ? '校验中…' : '校验'}
                onPress={() => void runWechat('validate')}
              />
              <ActionButton
                label={running === 'publish' ? '发布中…' : '发布'}
                busy={running !== null}
                variant="secondary"
                size="mini"
                style={styles.actionBtn}
                accessibilityLabel={running === 'publish' ? '发布中…' : '发布'}
                onPress={() => void runWechat('publish')}
              />
            </View>
          </>
        ) : (
          <>
            <Input
              plain
              value={date}
              onChangeText={setDate}
              placeholder="日期（4 位，如 1216）"
              placeholderTextColor={tk.text.tertiary}
              keyboardType="number-pad"
              style={inputStyle}
            />
            <Input
              plain
              value={topic}
              onChangeText={setTopic}
              placeholder="选题方向（可选）"
              placeholderTextColor={tk.text.tertiary}
              style={inputStyle}
            />
            <Input
              plain
              value={filePath}
              onChangeText={setFilePath}
              placeholder="已有口播文件路径（校验用，可选）"
              placeholderTextColor={tk.text.tertiary}
              autoCapitalize="none"
              style={inputStyle}
            />
            <View style={styles.actions}>
              <ActionButton
                label={running === 'all' ? '执行中…' : '一键生成并校验'}
                busy={running !== null}
                size="mini"
                style={styles.actionBtn}
                accessibilityLabel={running === 'all' ? '执行中…' : '一键生成并校验'}
                onPress={() => void runKoubo('all')}
              />
              <ActionButton
                label={running === 'generate' ? '生成中…' : '生成'}
                busy={running !== null}
                variant="secondary"
                size="mini"
                style={styles.actionBtn}
                accessibilityLabel={running === 'generate' ? '生成中…' : '生成'}
                onPress={() => void runKoubo('generate')}
              />
              <ActionButton
                label={running === 'validate' ? '校验中…' : '校验'}
                busy={running !== null}
                variant="secondary"
                size="mini"
                style={styles.actionBtn}
                accessibilityLabel={running === 'validate' ? '校验中…' : '校验'}
                onPress={() => void runKoubo('validate')}
              />
            </View>
          </>
        )}
        <Text style={caption}>
          发布走 dryRun 预演，不会直接群发；真实发布请在确认内容后由后台执行。
        </Text>
        <FieldError message={error} colorScheme={resolvedTheme} />
      </View>

      {result ? (
        <View style={[styles.card, card]}>
          <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>
            执行结果：{result.ok ? '成功' : '失败'}
          </Text>
          {result.error ? (
            <Text selectable style={{ ...body, color: tk.danger.deepText }}>
              {result.error}
            </Text>
          ) : null}
          {result.mdPath || result.outputPath ? (
            <Text selectable style={body}>
              产物路径：{result.mdPath || result.outputPath}
            </Text>
          ) : null}
          {result.articles?.length ? (
            <Text selectable style={body}>
              {result.articles
                .map((a, i) => `${i + 1}. ${a.title ?? ''}\n${a.content ?? ''}`)
                .join('\n\n')}
            </Text>
          ) : null}
          {result.stdout || result.stderr ? (
            <Text selectable style={caption}>
              {(result.stdout || '') + (result.stderr ? `\n${result.stderr}` : '')}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  stack: { gap: rnSpacingFor.cardGap },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  actionBtn: { minWidth: 0 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
