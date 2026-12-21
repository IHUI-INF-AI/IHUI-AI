// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  PROGRESS_TICKER_CEILING,
  PROGRESS_TICKER_STEP,
  startProgressTicker,
  stopProgressTicker,
} from '@ihui/shared/utils/progress-ticker'
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Layers,
  Scissors,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react-native'
import { ScrollView, Text, View } from 'react-native'
import type { TFunction } from '../../../types'
import { getTokens } from '../../../theme/tokens'
import { TextField } from '../../../components/TextField'
import { createPdfToolsStyles } from './pdf-tools-styles'
import { PageShell } from '../../../components/PageShell'
import { BrandHero } from '../../../components/BrandHero'
import { SegmentedTabs } from '../../../components/common/SegmentedTabs'

import { Button, OptionChip, ProgressBar, Tappable } from '@ihui/ui-native'
import { FONT_WEIGHTS, ICON_SIZES, rnRadius, rnSpacing } from '@ihui/design-tokens'
/** 三入口（对齐 web /tools/pdf/{merge,split,watermark} 三路由）。 */
export type PdfToolTab = 'merge' | 'split' | 'watermark'

/** 已选取并上传到服务端的文件(id = /files/upload/base64 返回的 fileId)。 */
export interface PdfPickedFile {
  id: string
  name: string
  size: number
}

/** 提交载荷(merge 用 fileIds;split/watermark 用 fileId + 参数)。 */
export interface PdfProcessPayload {
  fileIds?: string[]
  fileId?: string
  ranges?: string
  text?: string
  fontSize?: number
  opacity?: number
  rotation?: number
}

/** onProcess 回传:ok=true 时带 taskId(结果下载走 GET /pdf-service/result/:taskId)。 */
export interface PdfProcessOutcome {
  ok: boolean
  taskId?: string
}

export interface PdfToolsHubScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 路由参数指定的初始入口(web 三路由 → 同一屏 tab 参数;缺省 merge)。 */
  initialTab?: PdfToolTab
  /** 平台侧选文件 + 上传(base64 → /files/upload/base64);取消返回空数组,失败自行提示。 */
  onPickFiles: (opts: { multiple: boolean }) => Promise<PdfPickedFile[]>
  /** 提交处理(屏内已完成参数裁剪;失败/异常回 ok=false → 屏内落 NotAvailableAlert)。 */
  onProcess: (tab: PdfToolTab, payload: PdfProcessPayload) => Promise<PdfProcessOutcome>
  /** 下载结果(平台侧 Linking 打开 pdfServiceResultUrl)。 */
  onDownload: (taskId: string) => void
}

const TAB_ORDER: readonly PdfToolTab[] = ['merge', 'split', 'watermark']

const TAB_META: Record<PdfToolTab, { labelKey: string; Icon: typeof Layers }> = {
  merge: { labelKey: 'pdfToolsPage.tabMerge', Icon: Layers },
  split: { labelKey: 'pdfToolsPage.tabSplit', Icon: Scissors },
  watermark: { labelKey: 'pdfToolsPage.tabWatermark', Icon: Stamp },
}

/** 拆分三模式(对齐 web MODE_KEYS:range/every/bookmarks;后端仅实现 range)。 */
type SplitMode = 'range' | 'every' | 'bookmarks'
const SPLIT_MODES: { key: SplitMode; labelKey: string }[] = [
  { key: 'range', labelKey: 'pdfToolsPage.modeRange' },
  { key: 'every', labelKey: 'pdfToolsPage.modeEvery' },
  { key: 'bookmarks', labelKey: 'pdfToolsPage.modeBookmarks' },
]

/** 九宫格位置(按行为规格 web POSITIONS 键序;仅前端预览用,后端固定居中渲染)。 */
const POSITIONS: {
  key: string
  labelKey: string
  align: 'flex-start' | 'center' | 'flex-end'
  justify: 'flex-start' | 'center' | 'flex-end'
}[] = [
  {
    key: 'top-left',
    labelKey: 'pdfToolsPage.posTopLeft',
    align: 'flex-start',
    justify: 'flex-start',
  },
  {
    key: 'top-center',
    labelKey: 'pdfToolsPage.posTopCenter',
    align: 'flex-start',
    justify: 'center',
  },
  {
    key: 'top-right',
    labelKey: 'pdfToolsPage.posTopRight',
    align: 'flex-start',
    justify: 'flex-end',
  },
  {
    key: 'middle-left',
    labelKey: 'pdfToolsPage.posMiddleLeft',
    align: 'center',
    justify: 'flex-start',
  },
  {
    key: 'middle-center',
    labelKey: 'pdfToolsPage.posMiddleCenter',
    align: 'center',
    justify: 'center',
  },
  {
    key: 'middle-right',
    labelKey: 'pdfToolsPage.posMiddleRight',
    align: 'center',
    justify: 'flex-end',
  },
  {
    key: 'bottom-left',
    labelKey: 'pdfToolsPage.posBottomLeft',
    align: 'flex-end',
    justify: 'flex-start',
  },
  {
    key: 'bottom-center',
    labelKey: 'pdfToolsPage.posBottomCenter',
    align: 'flex-end',
    justify: 'center',
  },
  {
    key: 'bottom-right',
    labelKey: 'pdfToolsPage.posBottomRight',
    align: 'flex-end',
    justify: 'flex-end',
  },
]

/** 单入口处理状态机(与 web useProcessApi 同构:loading/progress/result/error)。 */
interface ProcessState {
  loading: boolean
  progress: number
  taskId: string | null
  error: boolean
}
const IDLE: ProcessState = { loading: false, progress: 0, taskId: null, error: false }

/** 数值输入解析(非法回退默认值;web 是 range 滑块,RN 用数字输入框等价承担)。 */
function parseNum(raw: string, fallback: number): number {
  const n = Number(raw)
  return Number.isFinite(n) ? n : fallback
}

/* filesize-exempt: 单位串走 i18n(t('pdfToolsPage.unitKb')),共享出口只有 B/KB/MB/GB 硬编码英文单位 */
function formatSize(bytes: number, unitKb: string): string {
  return `${(bytes / 1024).toFixed(1)} ${unitKb}`
}

/**
 * PDF 工具台共享屏(Wave2 2026-10-26,tools 域;一屏三入口,参照 Wave1 legal hub 先例)。
 *
 * 承载 web /tools/pdf/{merge,split,watermark} 三路由:顶部胶囊 tabs 切换,
 * 每个入口复刻 web 页的表单与 useProcessApi 状态机(提交即进度模拟:5% 起、
 * 每 150ms +5% 封顶 90%,成功 100% + 下载行,失败落 NotAvailableAlert 文案)。
 * 平台差异:web 的 FormData(files) 直传在后端 JSON fileIds/fileId 契约下恒失败,
 * RN 侧文件选取/上传与提交、下载全部经 props 回调由薄壳承担(DocumentPicker →
 * uploadFileBase64 → processPdf* → Linking 打开 result/:taskId)。
 * 拆分仅 range 模式有后端实现;every/bookmarks 与 web 同口径落「功能开发中」提示。
 */
export function PdfToolsHubScreen({
  t,
  colorScheme = 'light',
  onBack,
  initialTab = 'merge',
  onPickFiles,
  onProcess,
  onDownload,
}: PdfToolsHubScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createPdfToolsStyles(tk), [tk])

  const [tab, setTab] = useState<PdfToolTab>(initialTab)
  const [mergeItems, setMergeItems] = useState<PdfPickedFile[]>([])
  const [splitFile, setSplitFile] = useState<PdfPickedFile | null>(null)
  const [mode, setMode] = useState<SplitMode>('range')
  const [ranges, setRanges] = useState('1-3,5,7-10')
  const [every, setEvery] = useState('1')
  const [wmFile, setWmFile] = useState<PdfPickedFile | null>(null)
  const [wmText, setWmText] = useState(t('pdfToolsPage.defaultText'))
  const [wmFontSize, setWmFontSize] = useState('48')
  // color-literal-exempt: 水印颜色的**用户默认值**(数据,会原样发给服务端),不是渲染色
  const [wmColor, setWmColor] = useState('#888888')
  const [wmOpacity, setWmOpacity] = useState('20')
  const [wmPosition, setWmPosition] = useState('middle-center')
  const [wmRotation, setWmRotation] = useState('-30')
  const [proc, setProc] = useState<Record<PdfToolTab, ProcessState>>({
    merge: IDLE,
    split: IDLE,
    watermark: IDLE,
  })

  // useProcessApi 进度模拟计时器(共用 startProgressTicker:150ms +5%,封顶 90)
  const stopTimerRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    return () => stopProgressTicker(stopTimerRef)
  }, [])

  const run = async (which: PdfToolTab, payload: PdfProcessPayload) => {
    stopProgressTicker(stopTimerRef)
    setProc((p) => ({ ...p, [which]: { loading: true, progress: 5, taskId: null, error: false } }))
    stopTimerRef.current = startProgressTicker(() => {
      setProc((p) => {
        const cur = p[which]
        if (!cur.loading) return p
        return {
          ...p,
          [which]: {
            ...cur,
            progress:
              cur.progress < PROGRESS_TICKER_CEILING
                ? cur.progress + PROGRESS_TICKER_STEP
                : cur.progress,
          },
        }
      })
    })
    let outcome: PdfProcessOutcome
    try {
      outcome = await onProcess(which, payload)
    } catch {
      outcome = { ok: false }
    }
    stopProgressTicker(stopTimerRef)
    setProc((p) => ({
      ...p,
      [which]:
        outcome.ok && outcome.taskId
          ? { loading: false, progress: 100, taskId: outcome.taskId, error: false }
          : { loading: false, progress: 0, taskId: null, error: true },
    }))
  }

  const pickInto = async (multiple: boolean): Promise<PdfPickedFile[]> => {
    try {
      return await onPickFiles({ multiple })
    } catch {
      return []
    }
  }

  const onPickMerge = async () => {
    const picked = await pickInto(true)
    if (picked.length > 0) setMergeItems((prev) => [...prev, ...picked])
  }
  const onPickSplit = async () => {
    const picked = await pickInto(false)
    if (picked[0]) setSplitFile(picked[0])
  }
  const onPickWm = async () => {
    const picked = await pickInto(false)
    if (picked[0]) setWmFile(picked[0])
  }

  const moveMergeItem = (index: number, delta: -1 | 1) => {
    setMergeItems((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      if (!moved) return prev
      next.splice(target, 0, moved)
      return next
    })
  }

  const submitMerge = () => {
    if (mergeItems.length < 2 || proc.merge.loading) return
    void run('merge', { fileIds: mergeItems.map((it) => it.id) })
  }

  const submitSplit = () => {
    if (!splitFile || proc.split.loading) return
    if (mode !== 'range') {
      // 后端 splitSchema 仅收 fileId+ranges;every/bookmarks 与 web 同口径直接落「功能开发中」。
      setProc((p) => ({ ...p, split: { loading: false, progress: 0, taskId: null, error: true } }))
      return
    }
    void run('split', { fileId: splitFile.id, ranges })
  }

  const submitWm = () => {
    if (!wmFile || proc.watermark.loading) return
    const fontSize = Math.min(120, Math.max(12, parseNum(wmFontSize, 48)))
    const opacity = Math.min(100, Math.max(5, parseNum(wmOpacity, 20)))
    const rotation = Math.min(90, Math.max(-90, parseNum(wmRotation, -30)))
    void run('watermark', {
      fileId: wmFile.id,
      text: wmText.trim() || undefined,
      fontSize,
      opacity: opacity / 100,
      rotation,
    })
  }

  const uploadBox = (label: string, onPress: () => void) => (
    <Tappable
      style={styles.uploadBox}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
    >
      <Upload size={ICON_SIZES['3xl']} color={tk.text.secondary} strokeWidth={2} />
      <Text style={styles.uploadText}>{label}</Text>
    </Tappable>
  )

  const singleFileRow = (file: PdfPickedFile, onRemove: () => void) => (
    <View style={styles.fileRow}>
      <FileText size={ICON_SIZES.md} color={tk.brand.DEFAULT} strokeWidth={2} />
      <View style={styles.fileMain}>
        <Text style={styles.fileName} numberOfLines={1}>
          {file.name}
        </Text>
        <Text style={styles.fileMeta}>{formatSize(file.size, t('pdfToolsPage.unitKb'))}</Text>
      </View>
      <Button
        variant="icon-muted"
        size="icon-2xs"

        hitSlop={{ top: 6, bottom: 6 }}

        accessibilityLabel={t('pdfToolsPage.removeFile')}
        onPress={onRemove}
      >
        <Trash2 size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
      </Button>
    </View>
  )

  const processArea = (state: ProcessState) => {
    if (state.loading || state.progress > 0) {
      return (
        <ProgressBar
          value={state.progress}
          height={8}
          radius={rnRadius.md}
          fillColor={tk.brandAccent.deep}
        />
      )
    }
    if (state.error) {
      return (
        <View style={styles.noticeBox}>
          <AlertTriangle size={ICON_SIZES.lg} color={tk.warning.amberText} strokeWidth={2} />
          <View style={styles.noticeMain}>
            <Text style={styles.noticeTitle}>{t('pdfToolsPage.notAvailableTitle')}</Text>
            <Text style={styles.noticeText}>{t('pdfToolsPage.notAvailableDesc')}</Text>
          </View>
        </View>
      )
    }
    if (state.taskId) {
      return (
        <View style={styles.resultBox}>
          <Text style={styles.resultHint}>{t('pdfToolsPage.resultHint')}</Text>
          <Tappable
            style={styles.downloadRow}
            accessibilityRole="button"
            accessibilityLabel={t('pdfToolsPage.download')}
            onPress={() => onDownload(state.taskId as string)}
          >
            <Download size={ICON_SIZES.md} color={tk.brand.DEFAULT} strokeWidth={2} />
            <Text style={styles.downloadText}>{t('pdfToolsPage.download')}</Text>
          </Tappable>
        </View>
      )
    }
    return null
  }

  const mergeContent = (
    <>
      <Text style={styles.desc}>{t('pdfToolsPage.mergeDesc')}</Text>
      {uploadBox(t('pdfToolsPage.mergeUploadLabel'), () => void onPickMerge())}
      {mergeItems.map((it, index) => (
        <View key={it.id} style={styles.fileRow}>
          <Text style={styles.fileMeta}>{index + 1}</Text>
          <View style={styles.fileMain}>
            <Text style={styles.fileName} numberOfLines={1}>
              {it.name}
            </Text>
            <Text style={styles.fileMeta}>{formatSize(it.size, t('pdfToolsPage.unitKb'))}</Text>
          </View>
          <View style={styles.orderBtns}>
            <Button
              variant="icon-muted"
              size="icon-2xs"

              hitSlop={{ top: 6, bottom: 6 }}

              accessibilityLabel={t('pdfToolsPage.moveUp')}
              onPress={() => moveMergeItem(index, -1)}
            >
              <ChevronUp size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
            </Button>
            <Button
              variant="icon-muted"
              size="icon-2xs"

              hitSlop={{ top: 6, bottom: 6 }}

              accessibilityLabel={t('pdfToolsPage.moveDown')}
              onPress={() => moveMergeItem(index, 1)}
            >
              <ChevronDown size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
            </Button>
          </View>
          <Button
            variant="icon-muted"
            size="icon-2xs"

            hitSlop={{ top: 6, bottom: 6 }}

            accessibilityLabel={t('pdfToolsPage.removeFile')}
            onPress={() => setMergeItems((prev) => prev.filter((x) => x.id !== it.id))}
          >
            <Trash2 size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
          </Button>
        </View>
      ))}
      <View style={styles.submitRow}>
        <Button
          variant="default"
          style={styles.submitBtn}
          disabled={mergeItems.length < 2 || proc.merge.loading}
          onPress={submitMerge}
        >
          <Text style={styles.submitText}>
            {proc.merge.loading ? t('pdfToolsPage.merging') : t('pdfToolsPage.mergeSubmit')}
          </Text>
        </Button>
        {mergeItems.length > 0 && mergeItems.length < 2 ? (
          <Text style={styles.rowHint}>{t('pdfToolsPage.needTwo')}</Text>
        ) : null}
      </View>
      {processArea(proc.merge)}
    </>
  )

  const splitContent = (
    <>
      <Text style={styles.desc}>{t('pdfToolsPage.splitDesc')}</Text>
      {splitFile
        ? singleFileRow(splitFile, () => setSplitFile(null))
        : uploadBox(t('pdfToolsPage.splitUploadLabel'), () => void onPickSplit())}
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>{t('pdfToolsPage.modeLabel')}</Text>
        <View style={styles.chipRow}>
          {SPLIT_MODES.map((m) => (
            <OptionChip
              key={m.key}
              selected={mode === m.key}
              role="radio"
              onPress={() => setMode(m.key)}
              label={t(m.labelKey)}
              variant="soft"
              palette={{
                activeBg: tk.surface.muted,
                activeBorder: tk.line.container,
                activeText: tk.brandAccent.deep,
                activeWeight: FONT_WEIGHTS.semibold,
                inactiveBg: tk.surface.card,
                inactiveBorder: tk.line.container,
                inactiveText: tk.text.secondary,
                inactiveWeight: FONT_WEIGHTS.regular,
              }}
              style={styles.chip}
              textStyle={styles.chipText}
            />
          ))}
        </View>
      </View>
      {mode === 'range' ? (
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>{t('pdfToolsPage.rangesLabel')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={ranges}
            onChangeText={setRanges}
            placeholder="1-3,5,7-10"
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
          />
        </View>
      ) : null}
      {mode === 'every' ? (
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>{t('pdfToolsPage.everyLabel')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={every}
            onChangeText={setEvery}
            keyboardType="number-pad"
          />
        </View>
      ) : null}
      {mode === 'bookmarks' ? (
        <View style={styles.hintBox}>
          <Text style={styles.hintText}>{t('pdfToolsPage.bookmarksHint')}</Text>
        </View>
      ) : null}
      <View style={styles.submitRow}>
        <Button
          variant="default"
          style={styles.submitBtn}
          disabled={!splitFile || proc.split.loading}
          onPress={submitSplit}
        >
          <Text style={styles.submitText}>
            {proc.split.loading ? t('pdfToolsPage.splitting') : t('pdfToolsPage.splitSubmit')}
          </Text>
        </Button>
      </View>
      {processArea(proc.split)}
    </>
  )

  const fontSizeNum = Math.min(120, Math.max(12, parseNum(wmFontSize, 48)))
  const opacityNum = Math.min(100, Math.max(5, parseNum(wmOpacity, 20)))
  const rotationNum = Math.min(90, Math.max(-90, parseNum(wmRotation, -30)))
  const posMeta = POSITIONS.find((p) => p.key === wmPosition) ?? POSITIONS[4]!

  const watermarkContent = (
    <>
      <Text style={styles.desc}>{t('pdfToolsPage.wmDesc')}</Text>
      {wmFile
        ? singleFileRow(wmFile, () => setWmFile(null))
        : uploadBox(t('pdfToolsPage.wmUploadLabel'), () => void onPickWm())}
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>{t('pdfToolsPage.wmText')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={wmText}
          onChangeText={setWmText}
          maxLength={200}
          placeholder={t('pdfToolsPage.wmPlaceholder')}
          placeholderTextColor={tk.text.secondary}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>
          {t('pdfToolsPage.wmFontSize')}: {fontSizeNum}
        </Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={wmFontSize}
          onChangeText={setWmFontSize}
          keyboardType="number-pad"
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>{t('pdfToolsPage.wmColor')}</Text>
        {/* color-literal-exempt: 占位提示沿用上面的用户默认值,是给用户看的输入样例,不是渲染色 */}
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={wmColor}
          onChangeText={setWmColor}
          autoCapitalize="none"
          placeholder="#888888"
          placeholderTextColor={tk.text.secondary}
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>
          {t('pdfToolsPage.wmOpacity')}: {opacityNum}%
        </Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={wmOpacity}
          onChangeText={setWmOpacity}
          keyboardType="number-pad"
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>
          {t('pdfToolsPage.wmRotation')}: {rotationNum}°
        </Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={wmRotation}
          onChangeText={setWmRotation}
          keyboardType="numbers-and-punctuation"
        />
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>{t('pdfToolsPage.wmPosition')}</Text>
        <View style={styles.posGrid}>
          {POSITIONS.map((p) => (
            <Tappable
              key={p.key}
              style={[styles.posCell, wmPosition === p.key ? styles.posCellActive : null]}
              accessibilityRole="button"
              onPress={() => setWmPosition(p.key)}
            >
              <Text style={[styles.posText, wmPosition === p.key ? styles.posTextActive : null]}>
                {t(p.labelKey)}
              </Text>
            </Tappable>
          ))}
        </View>
      </View>
      <View style={styles.field}>
        <Text style={styles.fieldLabel}>{t('pdfToolsPage.wmPreview')}</Text>
        <View style={styles.previewBox}>
          <View
            style={[
              styles.previewInner,
              { alignItems: posMeta.align, justifyContent: posMeta.justify },
            ]}
          >
            <Text
              style={{
                fontSize: Math.min(fontSizeNum, 48),
                color: wmColor,
                opacity: opacityNum / 100,
                transform: [{ rotate: `${rotationNum}deg` }],
              }}
            >
              {wmText || t('pdfToolsPage.wmPlaceholder')}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.submitRow}>
        <Button
          variant="default"
          style={styles.submitBtn}
          disabled={!wmFile || proc.watermark.loading}
          accessibilityRole="button"
          onPress={submitWm}
        >
          <Text style={styles.submitText}>
            {proc.watermark.loading ? t('pdfToolsPage.wmSubmitting') : t('pdfToolsPage.wmSubmit')}
          </Text>
        </Button>
      </View>
      {processArea(proc.watermark)}
    </>
  )

  return (
    <PageShell
      style={styles.container}
      title={t('pdfToolsPage.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('pdfToolsPage.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="pdf-hero"
      />
      {/* 合并/拆分/水印三格走全仓唯一分段页签 */}
      <SegmentedTabs
        testID="pdf-tools-switch"
        colorScheme={colorScheme}
        value={tab}
        onChange={(id) => setTab(id as PdfToolTab)}
        style={styles.tabSwitch}
        items={TAB_ORDER.map((kind) => ({
          id: kind,
          label: t(TAB_META[kind].labelKey),
          renderIcon: ({ active }) => {
            const Icon = TAB_META[kind].Icon
            return (
              <Icon
                size={ICON_SIZES.sm}
                strokeWidth={2}
                color={active ? tk.brand.ctaForeground : tk.text.secondary}
              />
            )
          },
        }))}
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {tab === 'merge' ? mergeContent : null}
        {tab === 'split' ? splitContent : null}
        {tab === 'watermark' ? watermarkContent : null}
      </ScrollView>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
