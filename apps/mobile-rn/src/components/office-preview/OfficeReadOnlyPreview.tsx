import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PanResponder, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '../../context/ThemeContext'
import { Button, Input, Loading } from '@ihui/ui-native'
import { SearchInput } from '@ihui/rn-app'
import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'
import {
  clampOfficePreviewZoom,
  computeOfficePreviewPresetZoom,
  type OfficePreviewZoomPreset,
} from '@ihui/shared/utils/office-preview-zoom'
import { AppModal } from '../common/AppModal'
import { OfficePreviewZoomBar } from './OfficePreviewZoomBar'
import { DocxPaperPage } from './DocxPaperPage'
import { PptxSlidePage } from './PptxSlidePage'
import { XlsxSheetPage } from './XlsxSheetPage'
import { useOfficePreviewZoom } from './useOfficePreviewZoom'
import {
  OFFICE_PREVIEW_EMPTY_VIEWPORT,
  OFFICE_PREVIEW_FALLBACK_DOCX_SIZE,
  OFFICE_PREVIEW_FALLBACK_PPTX_SIZE,
  OFFICE_PREVIEW_FALLBACK_XLSX_SIZE,
} from './office-preview-geometry'
import {
  buildOfficePreviewModel,
  type OfficePreviewModel,
  type OfficeReadOnlyKind,
  type PptxPreviewModel,
  type XlsxPreviewModel,
} from './office-preview-model'
import {
  paginateDocxDocument,
  type DocxPageMetrics,
  type DocxPageItem,
} from './office-preview-pagination'
import {
  findDocxMatches,
  findPptxMatches,
  findXlsxMatches,
  type DocxFindMatch,
  type PptxFindMatch,
  type XlsxFindMatch,
} from './office-preview-find'

export interface OfficeReadOnlyPreviewProps {
  readonly fileId: string
  readonly fileName: string
  readonly kind: OfficeReadOnlyKind
  readonly bytes: Uint8Array
  /** 宿主屏提供的「编辑」入口：只用于切回编辑态，本组件不接任何输入框与保存写回。 */
  readonly onRequestEdit?: () => void
}

type PreviewModelState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | { readonly status: 'ready'; readonly model: OfficePreviewModel }

const CANVAS_GUTTER = rnSpacing.md
/** 底部缩放条悬浮占位（约一条按钮高 + 上下留白）。 */
const ZOOM_BAR_RESERVED = rnSpacing['6xl'] - rnSpacing.xs
/** XLSX 只读网格的基准单位尺寸（与 XlsxSheetPage 同一口径）。 */
const XLSX_BASE_COL = 64
const XLSX_BASE_ROW = 20

function errorMessageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '只读预览生成失败'
}

/**
 * RN 办公只读预览（DOCX / PPTX / XLSX）：
 * - 只吃「文件字节 + 文件身份」，自己离线提取只读模型；与编辑页的输入框、保存写回完全解耦
 * - DOCX：A4 纸面（保留页边距）悬浮在灰阶画布上，支持翻页/跳页、整页/适宽/1:1、按文件记忆缩放、双指捏合、预览内查找分段高亮、全屏阅读
 * - PPTX：按页面宽高比渲染每页幻灯片（形状 + 文本框），同样具备缩放条/预设/记忆/横向滚动
 * - XLSX：只读单元格网格 + 工作表切换，横向滚动 + 缩放条 + 缩放记忆
 */
export function OfficeReadOnlyPreview({
  fileId,
  fileName,
  kind,
  bytes,
  onRequestEdit,
}: OfficeReadOnlyPreviewProps) {
  const insets = useSafeAreaInsets()
  const { resolvedTheme } = useTheme()
  const [modelState, setModelState] = useState<PreviewModelState>({ status: 'loading' })
  const [pageIndex, setPageIndex] = useState(0)
  const [viewport, setViewport] = useState(OFFICE_PREVIEW_EMPTY_VIEWPORT)
  const [fullscreen, setFullscreen] = useState(false)
  const [findOpen, setFindOpen] = useState(false)
  const [findQuery, setFindQuery] = useState('')
  const [findIndex, setFindIndex] = useState(0)
  const [jumpOpen, setJumpOpen] = useState(false)
  const [jumpDraft, setJumpDraft] = useState('')
  const { zoom, setZoom } = useOfficePreviewZoom(kind === 'docx' ? 'docx' : 'office', fileId)
  const zoomRef = useRef(zoom)
  useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    setModelState({ status: 'loading' })
    setPageIndex(0)
    setFindOpen(false)
    setFindQuery('')
    setFindIndex(0)
    buildOfficePreviewModel(kind, bytes)
      .then((model) => {
        if (!cancelled) setModelState({ status: 'ready', model })
      })
      .catch((error: unknown) => {
        if (!cancelled) setModelState({ status: 'error', message: errorMessageOf(error) })
      })
    return () => {
      cancelled = true
    }
  }, [kind, bytes])

  const model = modelState.status === 'ready' ? modelState.model : null
  const docxModel = model?.kind === 'docx' ? model : null
  const pptxModel: PptxPreviewModel | null = model?.kind === 'pptx' ? model : null
  const xlsxModel: XlsxPreviewModel | null = model?.kind === 'xlsx' ? model : null

  const pagination = useMemo(
    () => (docxModel ? paginateDocxDocument(docxModel) : null),
    [docxModel],
  )

  const pageCount =
    docxModel && pagination
      ? pagination.pages.length
      : pptxModel
        ? pptxModel.slides.length
        : xlsxModel
          ? xlsxModel.sheets.length
          : 0
  const safePage = Math.min(pageIndex, Math.max(0, pageCount - 1))
  const currentPage = safePage + 1

  const docxPage: readonly DocxPageItem[] =
    docxModel && pagination ? (pagination.pages[safePage] ?? []) : []
  const docxMetrics: DocxPageMetrics | null = pagination ? pagination.metrics : null
  const pptxSlide = pptxModel ? (pptxModel.slides[safePage] ?? null) : null
  const xlsxSheet = xlsxModel ? (xlsxModel.sheets[safePage] ?? null) : null

  const naturalSize = useMemo(() => {
    if (docxModel && pagination) {
      return { width: pagination.metrics.pageWidthPt, height: pagination.metrics.pageHeightPt }
    }
    if (pptxModel) {
      const slide = pptxModel.slides[safePage] ?? pptxModel.slides[0]
      if (slide) return { width: slide.cx / 12700, height: slide.cy / 12700 }
      return OFFICE_PREVIEW_FALLBACK_PPTX_SIZE
    }
    if (xlsxModel) {
      const sheet = xlsxModel.sheets[safePage] ?? xlsxModel.sheets[0]
      if (sheet) {
        const rows = sheet.rows.slice(0, 200)
        const cols = rows.reduce((max, row) => Math.max(max, row.length), 0)
        let height = 0
        for (let row = 0; row < rows.length; row += 1) {
          height += sheet.rowHeights?.[row + 1] ?? XLSX_BASE_ROW
        }
        let width = 0
        for (let col = 0; col < cols; col += 1) width += sheet.colWidths?.[col] ?? XLSX_BASE_COL
        return { width: Math.max(1, width), height: Math.max(1, height) }
      }
      return OFFICE_PREVIEW_FALLBACK_XLSX_SIZE
    }
    return OFFICE_PREVIEW_FALLBACK_DOCX_SIZE
  }, [docxModel, pagination, pptxModel, xlsxModel, safePage])

  const availableWidth = Math.max(120, (viewport.width || 360) - CANVAS_GUTTER * 2)
  const availableHeight = Math.max(
    160,
    (viewport.height || 520) - ZOOM_BAR_RESERVED - insets.bottom,
  )
  const fitScale = availableWidth / naturalSize.width
  const scale = fitScale * zoom
  const renderedWidth = naturalSize.width * scale

  const applyPreset = useCallback(
    (preset: OfficePreviewZoomPreset) => {
      setZoom(
        computeOfficePreviewPresetZoom(preset, {
          naturalWidth: naturalSize.width,
          naturalHeight: naturalSize.height,
          renderedWidth,
          currentZoom: zoomRef.current,
          availableWidth,
          availableHeight,
        }),
      )
    },
    [
      availableHeight,
      availableWidth,
      naturalSize.height,
      naturalSize.width,
      renderedWidth,
      setZoom,
    ],
  )

  // ── 预览内查找：按类型收集匹配，命中后自动跳到所在页 ────────────────────────────
  const findEnabled = modelState.status === 'ready' && findQuery.trim().length > 0
  const docxMatches: DocxFindMatch[] = useMemo(
    () =>
      docxModel && pagination && findEnabled
        ? findDocxMatches(docxModel, pagination.pages, findQuery)
        : [],
    [docxModel, pagination, findEnabled, findQuery],
  )
  const pptxMatches: PptxFindMatch[] = useMemo(
    () => (pptxModel && findEnabled ? findPptxMatches(pptxModel, findQuery) : []),
    [pptxModel, findEnabled, findQuery],
  )
  const xlsxMatches: XlsxFindMatch[] = useMemo(
    () => (xlsxModel && findEnabled ? findXlsxMatches(xlsxModel, findQuery) : []),
    [xlsxModel, findEnabled, findQuery],
  )
  const totalMatches = docxModel
    ? docxMatches.length
    : pptxModel
      ? pptxMatches.length
      : xlsxModel
        ? xlsxMatches.length
        : 0
  const safeFindIndex = totalMatches > 0 ? Math.min(findIndex, totalMatches - 1) : 0
  const activeMatch = docxModel
    ? (docxMatches[safeFindIndex] ?? null)
    : pptxModel
      ? (pptxMatches[safeFindIndex] ?? null)
      : xlsxModel
        ? (xlsxMatches[safeFindIndex] ?? null)
        : null
  const activeMatchId = activeMatch ? activeMatch.id : null
  const activeMatchPageIndex = activeMatch ? activeMatch.pageIndex : null

  useEffect(() => {
    setFindIndex(0)
  }, [findQuery, kind, fileId])

  useEffect(() => {
    if (activeMatchId !== null && activeMatchPageIndex !== null) setPageIndex(activeMatchPageIndex)
  }, [activeMatchId, activeMatchPageIndex])

  const moveFindMatch = useCallback(
    (delta: number) => {
      if (totalMatches <= 0) return
      setFindIndex((safeFindIndex + delta + totalMatches) % totalMatches)
    },
    [safeFindIndex, totalMatches],
  )

  const closeFind = useCallback(() => {
    setFindOpen(false)
    setFindQuery('')
    setFindIndex(0)
  }, [])

  const confirmJump = useCallback(() => {
    const parsed = Number.parseInt(jumpDraft.trim(), 10)
    if (Number.isFinite(parsed) && pageCount > 0) {
      setPageIndex(Math.min(pageCount, Math.max(1, parsed)) - 1)
    }
    setJumpOpen(false)
    setJumpDraft('')
  }, [jumpDraft, pageCount])

  // ── 双指捏合 = 移动端的「滚轮等价物」：以捏合起始距离为基准同比缩放 ──────────────
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: (event) => event.nativeEvent.touches.length === 2,
        onMoveShouldSetPanResponder: (event) => event.nativeEvent.touches.length === 2,
        onPanResponderGrant: (event) => {
          const touches = event.nativeEvent.touches
          if (touches.length < 2) return
          const first = touches[0]!
          const second = touches[1]!
          const distance = Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY)
          pinchRef.current = { distance: Math.max(1, distance), zoom: zoomRef.current }
        },
        onPanResponderMove: (event) => {
          const touches = event.nativeEvent.touches
          const start = pinchRef.current
          if (touches.length < 2 || !start) return
          const first = touches[0]!
          const second = touches[1]!
          const distance = Math.hypot(first.pageX - second.pageX, first.pageY - second.pageY)
          setZoom(clampOfficePreviewZoom(start.zoom * (distance / start.distance)))
        },
        onPanResponderRelease: () => {
          pinchRef.current = null
        },
        onPanResponderTerminate: () => {
          pinchRef.current = null
        },
      }),
    [setZoom],
  )

  const handleCanvasLayout = useCallback(
    (event: { nativeEvent: { layout: { width: number; height: number } } }) => {
      const { width, height } = event.nativeEvent.layout
      setViewport((current) =>
        Math.abs(current.width - width) < 0.5 && Math.abs(current.height - height) < 0.5
          ? current
          : { width, height },
      )
    },
    [],
  )

  const sheetTabs = useMemo(() => {
    if (!xlsxModel || xlsxModel.sheets.length <= 1) return null
    return (
      <View className="px-3 pb-1">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {xlsxModel.sheets.map((sheet, index) => (
            <Button
              key={`sheet-${sheet.name}-${index}`}
              variant={index === safePage ? 'secondary' : 'ghost'}
              size="xs"
              testID={`office-preview-sheet-tab-${index}`}
              onPress={() => setPageIndex(index)}
            >
              <Text className="mx-1 text-xs text-foreground">{sheet.name}</Text>
            </Button>
          ))}
        </ScrollView>
      </View>
    )
  }, [xlsxModel, safePage])

  const renderCanvas = () => {
    if (modelState.status === 'loading') {
      return (
        <View className="flex-1 items-center justify-center gap-2">
          <Loading size={ICON_SIZES['2xl']} />
          <Text className="text-xs text-muted-foreground">正在生成只读预览…</Text>
        </View>
      )
    }
    if (modelState.status === 'error') {
      return (
        <View className="flex-1 items-center justify-center gap-2 px-6">
          <Text className="text-center text-sm text-destructive">{modelState.message}</Text>
        </View>
      )
    }
    const bottomPad = ZOOM_BAR_RESERVED + insets.bottom + rnSpacing.lg
    if (docxModel && docxMetrics) {
      return (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            alignItems: 'center',
            paddingTop: rnSpacing.sm,
            paddingBottom: bottomPad,
          }}
        >
          {renderedWidth > availableWidth + 0.5 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ paddingHorizontal: CANVAS_GUTTER }}>
                <DocxPaperPage
                  testID={`office-preview-paper-${currentPage}`}
                  model={docxModel}
                  items={docxPage}
                  metrics={docxMetrics}
                  width={renderedWidth}
                  scale={scale}
                  matches={docxMatches}
                  activeMatchId={activeMatchId}
                />
              </View>
            </ScrollView>
          ) : (
            <DocxPaperPage
              testID={`office-preview-paper-${currentPage}`}
              model={docxModel}
              items={docxPage}
              metrics={docxMetrics}
              width={renderedWidth}
              scale={scale}
              matches={docxMatches}
              activeMatchId={activeMatchId}
            />
          )}
        </ScrollView>
      )
    }
    if (pptxModel && pptxSlide) {
      return (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            alignItems: 'center',
            paddingTop: rnSpacing.sm,
            paddingBottom: bottomPad,
          }}
        >
          {renderedWidth > availableWidth + 0.5 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ paddingHorizontal: CANVAS_GUTTER }}>
                <PptxSlidePage
                  testID={`office-preview-slide-${currentPage}`}
                  slide={pptxSlide}
                  width={renderedWidth}
                  matches={pptxMatches}
                  activeMatchId={activeMatchId}
                />
              </View>
            </ScrollView>
          ) : (
            <PptxSlidePage
              testID={`office-preview-slide-${currentPage}`}
              slide={pptxSlide}
              width={renderedWidth}
              matches={pptxMatches}
              activeMatchId={activeMatchId}
            />
          )}
        </ScrollView>
      )
    }
    if (xlsxModel && xlsxSheet) {
      return (
        <View className="flex-1">
          {sheetTabs}
          <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: bottomPad }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ paddingHorizontal: CANVAS_GUTTER, paddingTop: rnSpacing.xs }}>
                <XlsxSheetPage
                  testID={`office-preview-sheet-page-${currentPage}`}
                  sheet={xlsxSheet}
                  scale={scale}
                  matches={xlsxMatches}
                  activeMatchId={activeMatchId}
                />
              </View>
            </ScrollView>
          </ScrollView>
        </View>
      )
    }
    return (
      <View className="flex-1 items-center justify-center px-6">
        <Text className="text-center text-sm text-muted-foreground">没有可预览的内容</Text>
      </View>
    )
  }

  const renderToolbar = (isFullscreen: boolean) => (
    <View
      className="flex-row items-center justify-between gap-2 px-3"
      style={{
        paddingTop: isFullscreen ? Math.max(insets.top, rnSpacing.sm) : rnSpacing['xs-loose'],
      }}
    >
      <Text className="flex-1 text-xs text-muted-foreground" numberOfLines={1}>
        {`${fileName} · 只读预览`}
      </Text>
      <View className="flex-row items-center">
        <Button
          variant="ghost"
          size="xs"
          testID="office-preview-find-toggle"
          onPress={() => (findOpen ? closeFind() : setFindOpen(true))}
        >
          <Text className="text-xs text-primary">{findOpen ? '收起查找' : '查找'}</Text>
        </Button>
        {pageCount > 1 ? (
          <Button
            variant="ghost"
            size="xs"
            testID="office-preview-jump-toggle"
            onPress={() => {
              setJumpDraft('')
              setJumpOpen((open) => !open)
            }}
          >
            <Text className="text-xs text-primary">跳页</Text>
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="xs"
          testID="office-preview-fullscreen-toggle"
          onPress={() => setFullscreen((value) => !value)}
        >
          <Text className="text-xs text-primary">{isFullscreen ? '退出全屏' : '全屏'}</Text>
        </Button>
        {onRequestEdit && !isFullscreen ? (
          <Button variant="ghost" size="xs" testID="office-preview-edit" onPress={onRequestEdit}>
            <Text className="text-xs text-primary">编辑</Text>
          </Button>
        ) : null}
      </View>
    </View>
  )

  const renderFindBar = () => (
    <View className="flex-row items-center gap-1 px-3 py-1">
      <SearchInput
        inline
        colorScheme={resolvedTheme}
        value={findQuery}
        placeholder="在文档中查找"
        onChangeText={setFindQuery}
        voiceEnabled={false}
        containerStyle={{ flex: 1 }}
      />
      <Text
        testID="office-preview-find-count"
        className="min-w-10 text-center text-xs tabular-nums text-muted-foreground"
      >
        {findEnabled ? `${totalMatches > 0 ? safeFindIndex + 1 : 0}/${totalMatches}` : ''}
      </Text>
      <Button
        variant="ghost"
        size="xs"
        testID="office-preview-find-prev"
        disabled={totalMatches <= 0}
        onPress={() => moveFindMatch(-1)}
      >
        <Text className="text-xs text-foreground">上一条</Text>
      </Button>
      <Button
        variant="ghost"
        size="xs"
        testID="office-preview-find-next"
        disabled={totalMatches <= 0}
        onPress={() => moveFindMatch(1)}
      >
        <Text className="text-xs text-foreground">下一条</Text>
      </Button>
      <Button variant="ghost" size="xs" testID="office-preview-find-close" onPress={closeFind}>
        <Text className="text-xs text-foreground">关闭</Text>
      </Button>
    </View>
  )

  const renderJumpBar = () => (
    <View className="flex-row items-center gap-1 px-3 py-1">
      <Input
        plain
        className="flex-1 rounded-md border border-line-container px-2 py-1 text-xs text-foreground"
        value={jumpDraft}
        placeholder="输入页码"
        onChangeText={setJumpDraft}
      />
      <Button variant="ghost" size="xs" testID="office-preview-jump-confirm" onPress={confirmJump}>
        <Text className="text-xs text-primary">跳转</Text>
      </Button>
      <Button
        variant="ghost"
        size="xs"
        testID="office-preview-jump-cancel"
        onPress={() => {
          setJumpOpen(false)
          setJumpDraft('')
        }}
      >
        <Text className="text-xs text-muted-foreground">取消</Text>
      </Button>
    </View>
  )

  const renderBody = (isFullscreen: boolean) => (
    <View className="flex-1 bg-background" testID="office-readonly-preview-body">
      {renderToolbar(isFullscreen)}
      {findOpen ? renderFindBar() : null}
      {jumpOpen ? renderJumpBar() : null}
      <View className="flex-1 bg-muted" onLayout={handleCanvasLayout} {...panResponder.panHandlers}>
        {renderCanvas()}
      </View>
      <OfficePreviewZoomBar
        zoom={zoom}
        onZoomChange={setZoom}
        pageCount={pageCount}
        currentPage={currentPage}
        onPageChange={(page) => setPageIndex(page - 1)}
        onPreset={applyPreset}
        bottomInset={insets.bottom}
      />
    </View>
  )

  return (
    <View className="flex-1" testID="office-readonly-preview">
      {renderBody(false)}
      {fullscreen ? (
        <AppModal
          visible
          variant="full"
          onRequestClose={() => setFullscreen(false)}
          testID="office-readonly-fullscreen"
        >
          {renderBody(true)}
        </AppModal>
      ) : null}
    </View>
  )
}
