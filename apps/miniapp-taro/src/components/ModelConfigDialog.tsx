// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, t, t as tStatic } from '@/i18n'

import { useCallback, useEffect, useState, type CSSProperties } from 'react'

import { useUiField } from '@/lib/ui-field-registry'

import { View, Text, ScrollView } from '@tarojs/components'
import { FocusInput as Input, FocusTextarea as Textarea } from '@/components/FocusField'

import Taro from '@tarojs/taro'

import type { ModelConfigType } from '@ihui/types'

import { MODEL_CONFIG_ASPECT_RATIOS } from '@ihui/shared'

import { isBoolean as isBool } from '@ihui/shared/utils/is-boolean'

import {
  FONT_WEIGHTS,
  TARO_RPX_PER_PX,
  getRnTokens,
  type RnThemeTokens,
  type RnThemeMode,
} from '@ihui/design-tokens'

import {
  SAMPLING_DIALOG_COPY,
  SAMPLING_NUMBER_INPUT_HEIGHT_PX,
  samplingFieldsFor,
  type SamplingNumberField,
} from '@ihui/shared/ui/sampling-params-spec'

import {
  MODEL_CONFIG_SELECTER_SPEC,
  modelConfigSelecterRadiusCard,
  modelConfigSelecterRadiusControl,
  modelConfigSelecterRatioIconSize,
  MODEL_CONFIG_BLOCK_GLYPH_PX,
  MODEL_CONFIG_CHIP_GAP_PX,
  MODEL_CONFIG_INLINE_GLYPH_PX,
  MODEL_CONFIG_INPUT_PAD_X_PX,
  MODEL_CONFIG_LABEL_GAP_PX,
  MODEL_CONFIG_MENU_PAD_PX,
  MODEL_CONFIG_MENU_ROW_PAD_Y_PX,
  MODEL_CONFIG_UPLOAD_TILE_PX,
  modelConfigAudioMenuIconStyle,
  modelConfigChipRowGapStyle,
  modelConfigInputBoxStyle,
  modelConfigLabelGapStyle,
  modelConfigMenuCardStyle,
  modelConfigMenuRowStyle,
  modelConfigPanelStyle,
  modelConfigScopeBarStyle,
  modelConfigSquareStyle,
  modelConfigSysPromptBoxStyle,
} from '@ihui/shared/ui/model-config-dialog-spec'

import { toUnit } from '@/utils/rpx'

import { useAppTheme } from '@/lib/theme'

import './ModelConfigDialog.css'
import LineIcon from '@/components/LineIcon'
import { Button, Switch } from '@ihui/ui-native'

/// 本组件所有会显形的几何数字(删除角标 / 音色菜单图标块 / 上传图块 /
/// 参数输入行高与横向内衬 / 选项胶囊内衬与间距 / 字段标签间距 /
/// 音色弹窗内衬与行纵向内衬 / 行内字形与块内字形)一律不在本文件取数 —— 唯一源是
/// @ihui/shared/ui/model-config-dialog-spec(与 RN 端同档,裁决依据写在该文件);
/// 本文件只做 rpx 换算与挂自己的布局原语。胶囊间距两端用同一档但各挂自己的机制
/// (本端容器 `gap`、RN 条目 margin),换机制属重构不在本票,故只统一数值。

// O81 票⑤续(2026-09-26):本组件 aigc variant 原先有 7 处把 aizhs.top 的 CDN 位图
// (icon-album / icon-yinpin / icon-audio-success / icon-kelong / icon-video-success /
// model_edit_yes)当 UI 图标。位图不随主题反色、不跟字号缩放,违反 AGENTS §4「UI 图标一律
// 用矢量图标库」,故按"矢量优先"全部换成与 RN 端 `ModelConfigDialog.tsx` 同一 lucide 字形:
// 上传图块空态 = `plus`(RN UploadButton `<Plus>`)/ 已上传态 = `check`(RN `<Check>`)/
// 克隆音色行前 = `mic`(RN 克隆行 `<Mic>`)。墨迹档一律取 spec 的 BLOCK_GLYPH(=RN 同槽 18),
// 默认色 `var(--color-muted-foreground)`(=RN tokens.text.secondary,见 LineIcon 头注)。

// ===== 默认 variant 用:简化版配置 =====
export interface ModelConfig {
  temperature?: number
  maxTokens?: number
  topP?: number
  topK?: number
  systemPrompt?: string
  /** 知识库增强:true = 默认开,false = 显式关闭 */
  knowledgeContext?: boolean
  streamEnabled?: boolean
  aspectRatio?: string
  resolution?: string
  frameCount?: number
  timbre?: string
}

// 共享类型 ModelConfigType 已下沉到 packages/types,两端复用(替代原内联字面量)
interface ModelConfigDialogProps {
  /** 可见性(必填,对齐 RN 端契约) */
  visible: boolean
  /** 'default' = 简化版;'aigc' = 对齐原项目 ModelConfigDialog/indexa.vue */
  variant?: 'default' | 'aigc'
  /** default variant 用 */
  modelType?: ModelConfigType
  /** default variant 用(必填,对齐 RN 端契约) */
  config: ModelConfig
  /** 配置变化(必填,对齐 RN 端契约) */
  onChange: (config: ModelConfig | Record<string, unknown>) => void
  onClose?: () => void
  /** 把当前会话参数提升为全局默认(对齐 RN `onPromoteToDefaults`);不传则不显示该出口 */
  onPromoteToDefaults?: () => void
  /** 「全部重置」:会话态清本会话覆盖,无会话清全局默认;不传则逐键回退 */
  onResetAll?: () => void
  // ===== aigc variant 专用 =====
  /** aigc variant:动态配置项(来自后端 modelInfo.variables) */
  variables?: AigcVariable[]
  /** aigc variant:当前模型名(用于判断视频模型) */
  modelName?: string
  /** aigc variant:系统音色列表(默认使用内置 SYSTEM_VOICES) */
  systemVoices?: Array<string | SelecterOptionObj>
}

// ===== aigc variant:动态配置项类型 =====
interface AigcVariable {
  name: string
  desc: string
  value: boolean | string | number | Array<string | number | SelecterOptionObj>
}

interface SelecterOptionObj {
  name?: string
  desc?: string
  value?: string | number
  [key: string]: unknown
}

const ASPECT_RATIOS = MODEL_CONFIG_ASPECT_RATIOS
const RESOLUTIONS = ['512', '768', '1024', '1536', '2048']
const FRAME_COUNTS = [16, 24, 30, 60]
const TIMBRES = [
  { id: 'longxiaoxia', name: t('ModelConfigDialog.d1') },
  { id: 'longxiaoze', name: t('ModelConfigDialog.d2') },
  { id: 'longchengcheng', name: t('ModelConfigDialog.d3') },
  { id: 'longshu', name: t('ModelConfigDialog.d4') },
  { id: 'longmom', name: t('ModelConfigDialog.d5') },
]

// aigc variant:对齐原项目 indexa.vue 的系统音色与视频比例
const SYSTEM_VOICES = [
  '默认音色',
  t('ModelConfigDialog.q1'),
  t('ModelConfigDialog.q2'),
  t('ModelConfigDialog.q3'),
  t('ModelConfigDialog.q4'),
  t('ModelConfigDialog.q5'),
]
const VIDEO_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '16:9', '9:16', '21:9']

const isArray = (v: unknown): v is Array<unknown> => Array.isArray(v)
const isSizeType = (arr: Array<unknown>): boolean => arr.length > 0 && typeof arr[0] === 'object'

// 获取音色项的显示标签(字符串或 {name} 对象)
const voiceLabel = (v: string | SelecterOptionObj | undefined): string => {
  if (v === undefined) return ''
  return typeof v === 'string' ? v : (v.name ?? '')
}

// ===== aigc variant:上传按钮项 =====
type UploadKey = 'firstFrame' | 'lastFrame' | 'audio' | 'video'

interface UploadEntry {
  url: string
  name: string
}

type UploadsState = Record<UploadKey, UploadEntry>

interface UploadItem {
  key: UploadKey
  label: string
  url: string
  name: string
}

/**
 * 采样参数数字行 —— 与 Web `NumberField` 同构:
 * 标签在左、清除按钮 + 数字框在右、说明在下一行;输入过程不夹紧,失焦/回车时夹紧到
 * [min,max] 并按 step 取整。空串 = 清除,回落到模型默认。
 */
function SamplingNumberRow({
  field,
  value,
  onChange,
  onClear,
}: {
  field: SamplingNumberField
  value: number | undefined
  onChange: (value: number) => void
  onClear: () => void
}) {
  const [draft, setDraft] = useState(value === undefined ? '' : String(value))

  // 外部值变化(重置 / 提升为默认 / AI 操控)时同步草稿
  useEffect(() => {
    setDraft(value === undefined ? '' : String(value))
  }, [value])

  const commit = () => {
    const raw = draft.trim()
    if (raw === '') {
      onClear()
      return
    }
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) {
      setDraft(value === undefined ? '' : String(value))
      return
    }
    const clamped = Math.min(field.max, Math.max(field.min, parsed))
    const stepped =
      field.step >= 1 ? Math.round(clamped) : Math.round(clamped / field.step) * field.step
    const next = Number(stepped.toFixed(field.step < 1 ? 2 : 0))
    setDraft(String(next))
    if (next !== value) onChange(next)
  }

  return (
    <View className="mcd-param-row">
      <View className="mcd-param-head">
        <Text className="text-label font-medium text-foreground">{field.label}</Text>
        <View className="mcd-param-control">
          {draft !== '' ? (
            <Button
              size="icon-xs"
              variant="ghost"
              hoverClass="opacity-60"
              ariaRole="button"
              ariaLabel={SAMPLING_DIALOG_COPY.clearParam(field.label)}
              onClick={() => {
                setDraft('')
                onClear()
              }}
            >
              <LineIcon
                name="x"
                size={MODEL_CONFIG_INLINE_GLYPH_PX * TARO_RPX_PER_PX}
                color="var(--color-muted-foreground)"
              />
            </Button>
          ) : null}
          <Input
            className="mcd-param-input text-label"
            style={{
              ...modelConfigInputBoxStyle(MODEL_CONFIG_INPUT_PAD_X_PX, toUnit),
              height: toUnit(SAMPLING_NUMBER_INPUT_HEIGHT_PX),
              textAlign: 'right',
            }}
            type={field.step < 1 ? 'digit' : 'number'}
            value={draft}
            placeholder={SAMPLING_DIALOG_COPY.useModelDefault}
            onInput={(e) => setDraft(e.detail.value)}
            onBlur={commit}
            onConfirm={commit}
          />
        </View>
      </View>
      <Text className="mcd-param-hint text-caption text-muted-foreground">{field.hint}</Text>
    </View>
  )
}

type SelecterType = 'scale' | 'video' | 'ratio' | 'voice' | ''

interface SelecterOption {
  name?: string
  desc?: string
  value?: string | number
  [key: string]: unknown
}

interface SelecterProps {
  type?: SelecterType
  options: Array<string | SelecterOption | Record<string, unknown>>
  defaultVal?: string
  desc?: string
  isVip?: number
  onChange?: (val: unknown, index?: number) => void
  /** 显式覆盖主题(缺省时跟随小程序全局主题 useAppTheme) */
  colorScheme?: RnThemeMode
}

const isObject = (v: unknown): v is SelecterOption =>
  v !== null && typeof v === 'object' && !Array.isArray(v)

const firstKey = (obj: Record<string, unknown> | null | undefined): string => {
  if (!obj) return ''
  const keys = Object.keys(obj)
  return keys.length > 0 ? (keys[0] ?? '') : ''
}

const sel = MODEL_CONFIG_SELECTER_SPEC

// ===== 样式(view/text 分离) =====
// 圆角与几何档统一走共享 spec 出口（rnRadiusFor 角色档 + 逻辑 px 档），组件内不再抄裸数字。

const toRpx = (px: number): string => `${px * 2}rpx`

const viewStyles = {
  scroll: (): CSSProperties => ({
    width: '100%',
    whiteSpace: 'nowrap',
  }),
  inner: (): CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
  }),
  ratioRoot: (): CSSProperties => ({ width: '100%' }),
  ratioSelected: (tk: RnThemeTokens): CSSProperties => ({
    width: '100%',
    paddingLeft: toRpx(sel.padX),
    paddingRight: toRpx(sel.padX),
    paddingTop: toRpx(sel.padY),
    paddingBottom: toRpx(sel.padY),
    marginTop: toRpx(sel.padX),
    ...modelConfigSelecterRadiusCard(toRpx),
    backgroundColor: tk.surface.muted,
  }),
  item: (
    tk: RnThemeTokens,
    active: boolean,
    disabled: boolean,
    extra?: CSSProperties,
  ): CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: toRpx(sel.chipPadX),
    paddingRight: toRpx(sel.chipPadX),
    height: toRpx(sel.chipHeight),
    ...modelConfigSelecterRadiusControl(toRpx),
    marginRight: toRpx(sel.gap),
    flexShrink: 0,
    border: `1px solid ${active ? tk.line.selected : tk.line.containerStrong}`,
    backgroundColor: tk.gray[100],
    opacity: disabled ? 0.5 : 1,
    ...extra,
  }),
  ratioIcon: (tk: RnThemeTokens, active: boolean, w: number, h: number): CSSProperties => ({
    marginRight: toRpx(sel.chipPadX),
    border: `1px solid ${active ? tk.line.selected : tk.line.containerStrong}`,
    width: toRpx(w),
    height: toRpx(h),
    ...modelConfigSelecterRadiusControl(toRpx),
  }),
  backBtn: (): CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: toRpx(sel.chipPadX),
    paddingRight: toRpx(sel.chipPadX),
    height: toRpx(sel.chipHeight),
    ...modelConfigSelecterRadiusControl(toRpx),
    marginRight: toRpx(sel.gap),
    flexShrink: 0,
    border: '2rpx solid',
  }),
  sizeLabel: (): CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    paddingLeft: toRpx(sel.chipPadX),
    paddingRight: toRpx(sel.chipPadX),
    height: toRpx(sel.chipHeight),
    marginRight: toRpx(sel.gap),
    flexShrink: 0,
  }),
}

const textStyles = {
  item: (tk: RnThemeTokens, active: boolean): CSSProperties => ({
    fontSize: toRpx(sel.itemFontPx),
    lineHeight: toRpx(sel.chipHeight),
    color: active ? tk.brand.DEFAULT : tk.text.primary,
  }),
  videoItem: (tk: RnThemeTokens, active: boolean): CSSProperties => ({
    fontSize: toRpx(sel.itemFontPx),
    color: active ? tk.brand.DEFAULT : tk.text.primary,
  }),
  videoSub: (tk: RnThemeTokens): CSSProperties => ({
    fontSize: toRpx(sel.subFontPx),
    color: tk.text.secondary,
    marginLeft: toRpx(sel.subGapPx),
    marginTop: toRpx(sel.subTopPx),
  }),
  backText: (tk: RnThemeTokens): CSSProperties => ({
    fontSize: toRpx(sel.itemFontPx),
    lineHeight: toRpx(sel.chipHeight),
    color: tk.text.secondary,
  }),
  sizeLabel: (): CSSProperties => ({
    fontSize: toRpx(sel.itemFontPx),
    lineHeight: toRpx(sel.chipHeight),
    fontWeight: FONT_WEIGHTS.bold,
  }),
  ratioSelected: (tk: RnThemeTokens): CSSProperties => ({
    fontSize: toRpx(sel.ratioFontPx),
    fontWeight: FONT_WEIGHTS.bold,
    color: tk.brand.DEFAULT,
  }),
}
function Selecter({
  type = '',
  options,
  defaultVal,
  desc,
  isVip = 0,
  onChange,
  colorScheme,
}: SelecterProps) {
  const tt = useTt()
  const { resolved: appTheme } = useAppTheme()
  const effectiveScheme: RnThemeMode = colorScheme ?? appTheme
  const tk = getRnTokens(effectiveScheme)
  const [value, setValue] = useState<number | string>('')
  const [selectedSizeIndex, setSelectedSizeIndex] = useState<number | null>(null)
  const [selectedSize, setSelectedSize] = useState<Record<string, unknown> | null>(null)
  const [selectedRatio, setSelectedRatio] = useState<Record<string, unknown> | null>(null)

  // 默认选中第一个(ratio 类型除外)
  useEffect(() => {
    if (type === 'ratio') return
    if (options && options.length > 0 && value === '') {
      setValue(0)
      const first = options[0]
      onChange?.(isObject(first) ? first.value : first, 0)
    }
  }, [options, type, onChange, value])

  // defaultVal 变化时同步选中
  useEffect(() => {
    if (!defaultVal || type === 'ratio') return
    for (let i = 0; i < options.length; i += 1) {
      // eslint-disable-next-line eqeqeq
      if (options[i] == defaultVal) {
        setValue(i)
        break
      }
    }
  }, [defaultVal, options, type])

  const select = useCallback(
    (item: string | SelecterOption | Record<string, unknown>, index: number) => {
      if (value === index) {
        setValue('')
        onChange?.('', 0)
      } else {
        setValue(index)
        onChange?.(isObject(item) ? item.value : item, index)
      }
    },
    [onChange, value],
  )

  const selectVideo = useCallback(
    (val: string) => {
      setValue(val)
      onChange?.(val)
    },
    [onChange],
  )

  const selectSize = useCallback((item: Record<string, unknown>, index: number) => {
    setSelectedSizeIndex(index)
    setSelectedSize(item)
    setValue('')
    setSelectedRatio(null)
  }, [])

  const selectRatio = useCallback(
    (item: Record<string, unknown>, index: number) => {
      setValue(index)
      setSelectedRatio(item)
      const sizeKey = selectedSize ? firstKey(selectedSize) : ''
      const ratioKey = firstKey(item)
      const resolution = (item as Record<string, string>)[ratioKey]
      onChange?.({ size: sizeKey, ratio: ratioKey, resolution, fullData: item }, index)
    },
    [onChange, selectedSize],
  )

  const getCurrentRatioOptions = (): Array<Record<string, unknown>> => {
    if (!selectedSize) return []
    const sizeKey = firstKey(selectedSize)
    return (selectedSize as Record<string, Array<Record<string, unknown>>>)[sizeKey] || []
  }

  const resetRatioSelection = useCallback(() => {
    setSelectedSizeIndex(null)
    setSelectedSize(null)
    setSelectedRatio(null)
    setValue('')
  }, [])

  const isDisabled = (): boolean =>
    !!(desc && desc.includes(t('adaptersSelectertaro.q1')) && isVip === 0)

  // ===== type='scale' =====
  if (type === 'scale') {
    return (
      <ScrollView scrollX style={viewStyles.scroll()}>
        <View style={viewStyles.inner()}>
          {options.map((item, index) => {
            const str = String(item)
            const iconSize = modelConfigSelecterRatioIconSize(str)
            const active = value === index
            const disabled = isDisabled()
            return (
              <View
                key={index}
                ariaRole="button"
                ariaLabel={str}
                style={viewStyles.item(tk, active, disabled)}
                onClick={() => !disabled && select(item, index)}
                hoverClass="opacity-60"
              >
                <View style={viewStyles.ratioIcon(tk, active, iconSize.width, iconSize.height)} />
                <Text style={textStyles.item(tk, active)}>{str}</Text>
              </View>
            )
          })}
        </View>
      </ScrollView>
    )
  }

  // ===== type='video' =====
  if (type === 'video') {
    const items: Array<{ label: string; sub: string; val: string }> = [
      { label: tt('adaptersSelectertaro.text1', '标清 480p'), sub: '(640×480)', val: '480P' },
      { label: tt('adaptersSelectertaro.text2', '超清 720p'), sub: '(1280×720)', val: '720P' },
      { label: tt('adaptersSelectertaro.text3', '高清 1080p'), sub: '(1920×1080)', val: '1080P' },
    ]
    return (
      <ScrollView scrollX style={viewStyles.scroll()}>
        <View style={viewStyles.inner()}>
          {items.map((it) => {
            const active = value === it.val
            return (
              <View
                key={it.val}
                ariaRole="button"
                ariaLabel={`${it.label} ${it.sub}`}
                style={viewStyles.item(tk, active, false, {
                  height: toRpx(sel.videoItemHeightPx),
                  paddingLeft: toRpx(sel.padX),
                  paddingRight: toRpx(sel.padX),
                })}
                onClick={() => selectVideo(it.val)}
                hoverClass="opacity-60"
              >
                <Text style={textStyles.videoItem(tk, active)}>{it.label}</Text>
                <Text style={textStyles.videoSub(tk)}>{it.sub}</Text>
              </View>
            )
          })}
        </View>
      </ScrollView>
    )
  }

  // ===== type='voice' =====
  if (type === 'voice') {
    return (
      <ScrollView scrollX style={viewStyles.scroll()}>
        <View style={viewStyles.inner()}>
          {options.map((item, index) => {
            const name = isObject(item) ? item.name || '' : String(item)
            const active = value === index
            return (
              <View
                key={index}
                ariaRole="button"
                ariaLabel={name}
                style={viewStyles.item(tk, active, false)}
                onClick={() => select(item, index)}
                hoverClass="opacity-60"
              >
                <Text style={textStyles.item(tk, active)}>{name}</Text>
              </View>
            )
          })}
        </View>
      </ScrollView>
    )
  }

  // ===== type='ratio' =====
  if (type === 'ratio') {
    return (
      <View style={viewStyles.ratioRoot()}>
        <ScrollView scrollX style={viewStyles.scroll()}>
          {!selectedSize ? (
            <View style={viewStyles.inner()}>
              {options.map((item, index) => {
                const obj = item as Record<string, unknown>
                const label = firstKey(obj)
                const active = selectedSizeIndex === index
                return (
                  <View
                    key={index}
                    ariaRole="button"
                    ariaLabel={label}
                    style={viewStyles.item(tk, active, false)}
                    onClick={() => selectSize(obj, index)}
                    hoverClass="opacity-60"
                  >
                    <Text style={textStyles.item(tk, active)}>{label}</Text>
                  </View>
                )
              })}
            </View>
          ) : (
            <View style={viewStyles.inner()}>
              {/* back-label-exempt: 面板内"回到上一步"按钮,文字即标签,非页头返回键 until 2026-12-31 */}
              <View
                ariaRole="button"
                ariaLabel={tt('adaptersSelectertaro.back4', '← 返回')}
                style={{ ...viewStyles.backBtn(), borderColor: tk.line.containerStrong }}
                onClick={resetRatioSelection}
                hoverClass="opacity-60"
              >
                <Text style={textStyles.backText(tk)}>
                  {tt('adaptersSelectertaro.back4', '← 返回')}
                </Text>
              </View>
              <View style={viewStyles.sizeLabel()}>
                <Text style={{ ...textStyles.sizeLabel(), color: tk.brand.DEFAULT }}>
                  {firstKey(selectedSize)}
                </Text>
              </View>
              {getCurrentRatioOptions().map((item, index) => {
                const ratioKey = firstKey(item)
                const resolution = (item as Record<string, string>)[ratioKey]
                const active = value === index
                return (
                  <View
                    key={index}
                    ariaRole="button"
                    ariaLabel={`${ratioKey} (${resolution})`}
                    style={viewStyles.item(tk, active, false)}
                    onClick={() => selectRatio(item, index)}
                    hoverClass="opacity-60"
                  >
                    <Text style={textStyles.item(tk, active)}>
                      {ratioKey} ({resolution})
                    </Text>
                  </View>
                )
              })}
            </View>
          )}
        </ScrollView>
        {selectedRatio ? (
          <View style={viewStyles.ratioSelected(tk)}>
            <Text style={textStyles.ratioSelected(tk)}>
              {tStatic('uiText.selectedLabel')}
              {firstKey(selectedSize)} - {firstKey(selectedRatio)} (
              {(selectedRatio as Record<string, string>)[firstKey(selectedRatio)]})
            </Text>
          </View>
        ) : null}
      </View>
    )
  }

  // ===== 默认 =====
  return (
    <ScrollView scrollX style={viewStyles.scroll()}>
      <View style={viewStyles.inner()}>
        {options.map((item, index) => {
          const label = isObject(item) ? item.desc || '' : String(item)
          const active = value === index
          return (
            <View
              key={index}
              ariaRole="button"
              ariaLabel={label}
              style={viewStyles.item(tk, active, false)}
              onClick={() => select(item, index)}
              hoverClass="opacity-60"
            >
              <Text style={textStyles.item(tk, active)}>{label}</Text>
            </View>
          )
        })}
      </View>
    </ScrollView>
  )
}

export default function ModelConfigDialog({
  visible = false,
  variant = 'default',
  modelType = 'text',
  config = {},
  onChange,
  onClose,
  onPromoteToDefaults,
  onResetAll,
  variables = [],
  modelName = '',
  systemVoices = SYSTEM_VOICES,
}: ModelConfigDialogProps) {
  const tt = useTt()
  // aigc variant 内部状态
  const [configParamsObj, setConfigParamsObj] = useState<Record<string, unknown>>({})
  const [setVariables, setSetVariables] = useState<
    Array<{ name: string; desc: string; value: unknown }>
  >([])
  const [uploads, setUploads] = useState<UploadsState>({
    firstFrame: { url: '', name: '' },
    lastFrame: { url: '', name: '' },
    audio: { url: '', name: '' },
    video: { url: '', name: '' },
  })
  const [showAudioMenu, setShowAudioMenu] = useState(false)
  const [selectedVoiceIndex, setSelectedVoiceIndex] = useState<number>(-1)
  // AI 操控通道(2026-09-21):default variant 的三个固定数值/文本输入框交出写通道,
  // 写入走与 onInput 完全相同的 onChange 合并逻辑(与界面渲染同一真相源)。
  // 弹窗关闭时传 null → 不注册,旧 id 如实失败,不会指到别的控件。
  // 未注册:最大 Token(标签命中注册表 SENSITIVE_RE 的 token 关键词,按硬规矩连快照都不出现);
  // 自定义参数项(在 configParams.map 内、项数可变,hook 不能进循环,需抽子组件=改 JSX)。
  const aiParamVisible = visible && variant === 'default'
  useUiField(
    aiParamVisible
      ? {
          kind: 'number',
          label: tt('model.temperature', '温度 (0-2)'),
          placeholder: '0.7',
          inputType: 'digit',
          constraint: '0-2,超出由 parseFloat 归零',
          readValue: () => config.temperature?.toString() || '',
          setValue: (next) => onChange?.({ ...config, temperature: parseFloat(next) || 0 }),
        }
      : null,
  )
  useUiField(
    aiParamVisible
      ? {
          kind: 'number',
          label: '候选词范围（0-1）',
          placeholder: '0.9',
          inputType: 'digit',
          constraint: '0-1,超出由 parseFloat 归零',
          readValue: () => config.topP?.toString() || '',
          setValue: (next) => onChange?.({ ...config, topP: parseFloat(next) || 0 }),
        }
      : null,
  )
  useUiField(
    aiParamVisible
      ? {
          kind: 'number',
          label: tt('model.topK', '候选词数量'),
          placeholder: '40',
          inputType: 'number',
          constraint: '1-1000,整数',
          readValue: () => config.topK?.toString() || '',
          setValue: (next) => onChange?.({ ...config, topK: parseInt(next, 10) || 0 }),
        }
      : null,
  )
  useUiField(
    aiParamVisible
      ? {
          kind: 'input',
          label: tt('model.systemPrompt', '系统提示词'),
          placeholder: '例如：你是一位耐心的数学老师',
          readValue: () => config.systemPrompt || '',
          setValue: (next) => onChange?.({ ...config, systemPrompt: next }),
        }
      : null,
  )

  if (!visible) return null

  // ===== default variant:采样参数面板(与 Web SamplingParamsPanel 同构) =====
  if (variant === 'default') {
    const update = (patch: Partial<ModelConfig>) => {
      onChange?.({ ...config, ...patch })
    }
    const showImage = modelType === 'image' || modelType === 'multimodal'
    const showVideo = modelType === 'video' || modelType === 'multimodal'
    const showAudio = modelType === 'audio'
    const fields = samplingFieldsFor('miniapp')
    const knowledgeEnabled = config.knowledgeContext !== false
    const systemPrompt = config.systemPrompt ?? ''

    const resetAll = () => {
      if (onResetAll) {
        onResetAll()
        return
      }
      update({
        temperature: undefined,
        topP: undefined,
        topK: undefined,
        maxTokens: undefined,
        systemPrompt: '',
        knowledgeContext: undefined,
      })
    }

    return (
      <View
        className="fixed z-[2000] flex items-center justify-center"
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 2000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        onClick={onClose}
      >
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            background: 'var(--color-black-40)',
          }}
        />
        <View
          className="mcd-panel ui-panel bg-card"
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            maxWidth: '32rem',
            margin: '0 var(--spacing-md-loose)',
            maxHeight: '88vh',
            overflow: 'hidden',
            backgroundColor: 'var(--color-card)',
            border: '1px solid var(--color-line-container)',
            ...modelConfigPanelStyle(toUnit),
            boxShadow: 'var(--shadow-elevation-lg)',
            boxSizing: 'border-box',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <View className="mcd-panel-header">
            <View className="mcd-panel-title-row">
              <View className="mcd-panel-title">
                <LineIcon
                  name="sliders-horizontal"
                  size={MODEL_CONFIG_BLOCK_GLYPH_PX * TARO_RPX_PER_PX}
                  color="var(--color-foreground)"
                />
                <Text className="text-title text-foreground">{SAMPLING_DIALOG_COPY.title}</Text>
              </View>
              <Button
                size="icon-xs"
                variant="ghost"
                hoverClass="opacity-60"
                ariaRole="button"
                ariaLabel={tt('common.close', '关闭')}
                onClick={onClose}
              >
                <LineIcon
                  name="x"
                  size={MODEL_CONFIG_BLOCK_GLYPH_PX * TARO_RPX_PER_PX}
                  color="var(--color-muted-foreground)"
                />
              </Button>
            </View>
            <Text className="mcd-panel-desc text-caption text-muted-foreground">
              {SAMPLING_DIALOG_COPY.desc}
            </Text>
          </View>

          <View className="mcd-scope-bar" style={modelConfigScopeBarStyle(toUnit)}>
            <Text className="text-caption text-muted-foreground">
              {onPromoteToDefaults
                ? SAMPLING_DIALOG_COPY.scopeSession
                : SAMPLING_DIALOG_COPY.scopeDefault}
            </Text>
            {onPromoteToDefaults ? (
              <Button
                size="xs"
                variant="ghost"
                className="shrink-0"
                hoverClass="opacity-60"
                onClick={onPromoteToDefaults}
              >
                <Text className="mcd-scope-action text-caption">
                  {SAMPLING_DIALOG_COPY.promoteToDefaults}
                </Text>
              </Button>
            ) : null}
          </View>

          <View className="mcd-panel-body">
            {fields.map((field) => {
              if (field.control === 'number') {
                return (
                  <SamplingNumberRow
                    key={field.key}
                    field={field}
                    value={config[field.key]}
                    onChange={(next) => update({ [field.key]: next } as Partial<ModelConfig>)}
                    onClear={() => update({ [field.key]: undefined } as Partial<ModelConfig>)}
                  />
                )
              }
              if (field.control === 'switch') {
                return (
                  <View key={field.key} className="mcd-knowledge-row">
                    <View className="mcd-knowledge-copy">
                      <Text className="block text-label font-medium text-foreground">
                        {field.label}
                      </Text>
                      <Text className="mcd-param-hint text-caption text-muted-foreground">
                        {field.hint}
                      </Text>
                    </View>
                    <Switch
                      checked={knowledgeEnabled}
                      onCheckedChange={(next) => update({ knowledgeContext: next })}
                      accessibilityLabel={field.label}
                    />
                  </View>
                )
              }
              return (
                <View key={field.key} className="mcd-system-prompt">
                  <View className="mcd-param-head">
                    <Text className="text-label font-medium text-foreground">{field.label}</Text>
                    <Text className="text-caption text-muted-foreground">
                      {systemPrompt.length}/{field.maxLength}
                    </Text>
                  </View>
                  <Textarea
                    className="mcd-textarea text-label"
                    style={modelConfigSysPromptBoxStyle(MODEL_CONFIG_INPUT_PAD_X_PX, toUnit)}
                    maxlength={field.maxLength}
                    placeholder={field.placeholder}
                    value={systemPrompt}
                    onInput={(e) => update({ systemPrompt: e.detail.value })}
                  />
                  <Text className="mcd-param-hint text-caption text-muted-foreground">
                    {field.hint}
                  </Text>
                </View>
              )
            })}

            {showImage && (
              <View className="mt-lg pt-sm">
                <Text className="block text-label text-muted-foreground mb-sm">
                  {tt('ModelConfigDialog.settings1', '图片设置')}
                </Text>
                <View style={{ marginBottom: 'var(--spacing-md)' }}>
                  <Text
                    className="block text-label text-muted-foreground"
                    style={modelConfigLabelGapStyle(MODEL_CONFIG_LABEL_GAP_PX, toUnit)}
                  >
                    {tt('ModelConfigDialog.text2', '比例')}
                  </Text>
                  <View
                    className="flex flex-wrap"
                    style={modelConfigChipRowGapStyle(MODEL_CONFIG_CHIP_GAP_PX, toUnit)}
                  >
                    {ASPECT_RATIOS.map((r) => (
                      <Button
                        size="xs"
                        variant={config.aspectRatio === r ? 'default' : 'outline'}
                        key={r}
                        onClick={() => update({ aspectRatio: r })}
                        hoverClass="opacity-60"
                      >
                        {r}
                      </Button>
                    ))}
                  </View>
                </View>
                <View style={{ marginBottom: 'var(--spacing-md)' }}>
                  <Text
                    className="block text-label text-muted-foreground"
                    style={modelConfigLabelGapStyle(MODEL_CONFIG_LABEL_GAP_PX, toUnit)}
                  >
                    {tt('ModelConfigDialog.text3', '分辨率')}
                  </Text>
                  <View
                    className="flex flex-wrap"
                    style={modelConfigChipRowGapStyle(MODEL_CONFIG_CHIP_GAP_PX, toUnit)}
                  >
                    {RESOLUTIONS.map((r) => (
                      <Button
                        size="xs"
                        variant={config.resolution === r ? 'default' : 'outline'}
                        key={r}
                        onClick={() => update({ resolution: r })}
                        hoverClass="opacity-60"
                      >
                        {r}
                      </Button>
                    ))}
                  </View>
                </View>
              </View>
            )}
            {showVideo && (
              <View className="mt-sm pt-sm">
                <Text className="block text-label text-muted-foreground mb-sm">
                  {tt('ModelConfigDialog.settings4', '视频设置')}
                </Text>
                <View style={{ marginBottom: 'var(--spacing-md)' }}>
                  <Text
                    className="block text-label text-muted-foreground"
                    style={modelConfigLabelGapStyle(MODEL_CONFIG_LABEL_GAP_PX, toUnit)}
                  >
                    {tt('ModelConfigDialog.text5', '帧数')}
                  </Text>
                  <View
                    className="flex flex-wrap"
                    style={modelConfigChipRowGapStyle(MODEL_CONFIG_CHIP_GAP_PX, toUnit)}
                  >
                    {FRAME_COUNTS.map((f) => (
                      <Button
                        size="xs"
                        variant={config.frameCount === f ? 'default' : 'outline'}
                        key={f}
                        onClick={() => update({ frameCount: f })}
                        hoverClass="opacity-60"
                      >
                        {f}fps
                      </Button>
                    ))}
                  </View>
                </View>
              </View>
            )}
            {showAudio && (
              <View className="mt-lg pt-sm">
                <Text className="block text-label text-muted-foreground mb-sm">
                  {tt('ModelConfigDialog.settings6', '音频设置')}
                </Text>
                <View style={{ marginBottom: 'var(--spacing-md)' }}>
                  <Text
                    className="block text-label text-muted-foreground"
                    style={modelConfigLabelGapStyle(MODEL_CONFIG_LABEL_GAP_PX, toUnit)}
                  >
                    {tt('ai.voice.timbre', '音色')}
                  </Text>
                  <View
                    className="flex flex-wrap"
                    style={modelConfigChipRowGapStyle(MODEL_CONFIG_CHIP_GAP_PX, toUnit)}
                  >
                    {TIMBRES.map((tb) => (
                      <Button
                        size="xs"
                        variant={config.timbre === tb.id ? 'default' : 'outline'}
                        key={tb.id}
                        onClick={() => update({ timbre: tb.id })}
                        hoverClass="opacity-60"
                      >
                        {tb.name}
                      </Button>
                    ))}
                  </View>
                </View>
              </View>
            )}
          </View>

          <View className="mcd-panel-footer">
            <Button
              size="xs"
              variant="ghost"
              hoverClass="opacity-60"
              onClick={resetAll}
            >
              <LineIcon
                name="rotate-ccw"
                size={MODEL_CONFIG_INLINE_GLYPH_PX * TARO_RPX_PER_PX}
                color="var(--color-muted-foreground)"
              />
              <Text className="text-label text-foreground">{SAMPLING_DIALOG_COPY.resetAll}</Text>
            </Button>
            <Button
              size="xs"
              variant="default"
              hoverClass="opacity-80"
              onClick={onClose}
            >
              <LineIcon
                name="check"
                size={MODEL_CONFIG_INLINE_GLYPH_PX * TARO_RPX_PER_PX}
                color="var(--color-primary-foreground)"
              />
              <Text className="text-label" style={{ color: 'var(--color-primary-foreground)' }}>
                {SAMPLING_DIALOG_COPY.done}
              </Text>
            </Button>
          </View>
        </View>
      </View>
    )
  }

  // ===== aigc variant:对齐原项目 indexa.vue =====
  const isVideoModel = !!(modelName && (modelName.includes('t2v') || modelName.includes('i2v')))

  // 判断是否显示某个配置项(视频特有项只在视频模型显示)
  const shouldShowItem = (item: AigcVariable): boolean => {
    if (['duration', 'movement', 'frames', 'enhanceClarity'].includes(item.name)) {
      return isVideoModel
    }
    return true
  }

  // 设置配置项值
  const setConfigValue = (name: string, val: unknown) => {
    const newParams = { ...configParamsObj, [name]: val }
    setConfigParamsObj(newParams)
    // 同步 setVariables
    const idx = setVariables.findIndex((it) => it.name === name)
    let newSetVars = setVariables
    if (idx !== -1) {
      newSetVars = setVariables.map((it, i) =>
        i === idx ? { name: it.name, desc: it.desc, value: val } : it,
      )
      setSetVariables(newSetVars)
    }
    onChange?.({ ...newParams, setVariables: newSetVars })
  }

  // 处理上传
  const handleUpload = async (key: UploadKey) => {
    try {
      if (key === 'audio') {
        // 音频:从会话文件选
        const res = await Taro.chooseMessageFile({
          count: 1,
          type: 'file',
          extension: ['mp3', 'wav', 'm4a'],
        })
        const f = res.tempFiles?.[0]
        if (f) {
          const url = f.path || ''
          setUploads((prev) => ({ ...prev, [key]: { url, name: f.name } }))
          setConfigValue('audio', url)
        }
      } else if (key === 'video') {
        const res = await Taro.chooseVideo({ sourceType: ['album', 'camera'] })
        if (res.tempFilePath) {
          setUploads((prev) => ({ ...prev, [key]: { url: res.tempFilePath, name: 'video.mp4' } }))
          setConfigValue('video', res.tempFilePath)
        }
      } else {
        // 首帧/尾帧图
        const res = await Taro.chooseImage({ count: 1, sourceType: ['album', 'camera'] })
        const path = res.tempFilePaths?.[0]
        if (path) {
          setUploads((prev) => ({ ...prev, [key]: { url: path, name: 'image.png' } }))
          setConfigValue(key, path)
        }
      }
    } catch (err) {
      // 用户取消或权限不足,不抛错
      console.warn('[ModelConfigDialog] upload failed:', err)
    }
  }

  const deleteUpload = (key: UploadKey) => {
    setUploads((prev) => ({ ...prev, [key]: { url: '', name: '' } }))
    setConfigValue(key, '')
  }

  // 上传按钮配置。空态/成功态字形在渲染处统一取 `plus`/`check`(与 RN 端 UploadButton
  // 的 `<Plus>`/`<Check>` 同槽同字形,RN 侧本就不按上传类型区分图标,故这里也不再各带一枚位图)。
  const uploadItems: UploadItem[] = [
    {
      key: 'firstFrame',
      label: t('ModelConfigDialog.text7'),
      url: uploads.firstFrame.url,
      name: uploads.firstFrame.name,
    },
    {
      key: 'lastFrame',
      label: t('ModelConfigDialog.text8'),
      url: uploads.lastFrame.url,
      name: uploads.lastFrame.name,
    },
    {
      key: 'audio',
      label: t('ModelConfigDialog.text9'),
      url: uploads.audio.url,
      name: uploads.audio.name,
    },
    {
      key: 'video',
      label: t('ModelConfigDialog.text10'),
      url: uploads.video.url,
      name: uploads.video.name,
    },
  ]

  return (
    <View className="fixed inset-none z-[2000] flex items-center justify-center" onClick={onClose}>
      <View className="absolute inset-none bg-[var(--color-black-40)]" />
      <View
        className="relative bg-card ui-panel mx-lg w-full max-h-[85vh] overflow-y-auto"
        style={modelConfigPanelStyle(toUnit)}
        onClick={(e) => e.stopPropagation()}
      >
        <View className="flex items-center justify-between px-lg py-md mb-sm">
          <Text className="text-body font-medium text-foreground">
            {tt('model.configTitle', '模型配置')}
          </Text>
          <Button
            size="xs"
            variant="ghost"
            className="text-muted-foreground hover:text-muted-foreground"
            hoverClass="opacity-60"
            onClick={onClose}
          >
            <Text>{tt('common.close', '关闭')}</Text>
          </Button>
        </View>
        <View className="px-lg py-md">
          {/* 4 个上传按钮 */}
          <View className="flex items-center justify-between py-sm">
            {uploadItems.map((it) => (
              <View
                key={it.key}
                className="flex flex-col items-center"
                onClick={() => (it.key === 'audio' ? setShowAudioMenu(true) : handleUpload(it.key))}
                hoverClass="opacity-60"
              >
                <View className="relative">
                  {!it.url ? (
                    <View
                      className="flex items-center justify-center bg-muted"
                      style={modelConfigSquareStyle(MODEL_CONFIG_UPLOAD_TILE_PX, toUnit)}
                    >
                      {/* RN 同槽(UploadButton 空态)= `<Plus>`;LineIcon number 量纲是 rpx,乘系数 */}
                      <LineIcon
                        name="plus"
                        size={MODEL_CONFIG_BLOCK_GLYPH_PX * TARO_RPX_PER_PX}
                        color="var(--color-muted-foreground)"
                      />
                    </View>
                  ) : (
                    <View
                      className="flex items-center justify-center bg-muted-soft"
                      style={modelConfigSquareStyle(MODEL_CONFIG_UPLOAD_TILE_PX, toUnit)}
                    >
                      {/* RN 同槽(UploadButton 已上传态)= `<Check>` */}
                      <LineIcon
                        name="check"
                        size={MODEL_CONFIG_BLOCK_GLYPH_PX * TARO_RPX_PER_PX}
                        color="var(--color-muted-foreground)"
                      />
                    </View>
                  )}
                  {it.url && (
                    <Button
                      size="icon-xs"
                      variant="destructive"
                      ariaRole="button"
                      ariaLabel={tt('common.delete', '删除')}
                      className="absolute -top-xs -right-xs"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteUpload(it.key)
                      }}
                      hoverClass="opacity-60"
                    >
                      {/* 载体换为矢量:lucide X(登记表键 x),与 RN 同槽 `<X size={INLINE_GLYPH}>`
                          同字形同档;墨迹档取 spec 的 INLINE_GLYPH(不新增端内字面量,见守门 128),
                          前景仍取本元素原档 destructive-foreground(只换载体,不改色档来源)。 */}
                      <LineIcon
                        name="x"
                        size={MODEL_CONFIG_INLINE_GLYPH_PX * TARO_RPX_PER_PX}
                        color="var(--color-destructive-foreground)"
                      />
                    </Button>
                  )}
                </View>
                <Text className="text-label text-muted-foreground mt-xs">
                  {it.name || it.label}
                </Text>
              </View>
            ))}
          </View>

          {/* 音色选择弹窗 — 集成 Selecter type='voice' 选系统音色 + 上传克隆音色 */}
          {showAudioMenu && (
            <View
              className="fixed inset-none z-[2100] flex items-center justify-center bg-[var(--color-black-40)]"
              onClick={() => setShowAudioMenu(false)}
            >
              <View
                className="audio-menu mx-2xl w-full"
                style={modelConfigMenuCardStyle(MODEL_CONFIG_MENU_PAD_PX, toUnit)}
                onClick={(e) => e.stopPropagation()}
              >
                <View className="flex items-center justify-between mb-md">
                  <Text className="text-body font-medium">
                    {tt('ModelConfigDialog.text11', '选择音色')}
                  </Text>
                  {/* 载体换为矢量:lucide X(登记表键 x),与 RN 音色菜单头部同槽
                      `<X size={INLINE_GLYPH} color={tokens.text.secondary}>` 同字形同档;
                      墨迹档走 spec 具名档(不新增端内字面量),前景仍是本元素原档 muted-foreground。 */}
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    ariaRole="button"
                    ariaLabel={tt('a11y.close', '关闭')}
                    hoverClass="opacity-60"
                    onClick={() => setShowAudioMenu(false)}
                  >
                    <LineIcon
                      name="x"
                      size={MODEL_CONFIG_INLINE_GLYPH_PX * TARO_RPX_PER_PX}
                      color="var(--color-muted-foreground)"
                    />
                  </Button>
                </View>
                {/* 系统音色选择 - Selecter type='voice' */}
                <View style={{ marginBottom: 'var(--spacing-md)' }}>
                  <Text className="block text-label text-muted-foreground mb-sm">
                    {selectedVoiceIndex >= 0
                      ? t('ModelConfigDialog.y1', {
                          p1: voiceLabel(systemVoices[selectedVoiceIndex]),
                        })
                      : tt('ModelConfigDialog.p1', '系统音色库')}
                  </Text>
                  <Selecter
                    type="voice"
                    options={systemVoices}
                    onChange={(val, idx) => {
                      setSelectedVoiceIndex(typeof idx === 'number' ? idx : -1)
                      setConfigValue('voice', val)
                      setShowAudioMenu(false)
                    }}
                  />
                </View>
                {/* 克隆音色 - 上传音频文件 */}
                <View
                  className="flex items-center rounded-md border border-line-container"
                  style={{
                    ...modelConfigMenuRowStyle(MODEL_CONFIG_MENU_ROW_PAD_Y_PX, toUnit),
                    paddingLeft: 0,
                    paddingRight: 0,
                  }}
                  onClick={() => {
                    setShowAudioMenu(false)
                    handleUpload('audio')
                  }}
                  hoverClass="opacity-60"
                >
                  {/* RN 克隆音色行前图标 = 40 盒(AudioMenuIcon)+ 18 字形(Mic),本端同构:
                      盒子沿用 modelConfigAudioMenuIconStyle(原位图占据的同一档),字形档取 BLOCK_GLYPH */}
                  <View
                    className="flex items-center justify-center mr-sm"
                    style={modelConfigAudioMenuIconStyle(toUnit)}
                  >
                    <LineIcon
                      name="mic"
                      size={MODEL_CONFIG_BLOCK_GLYPH_PX * TARO_RPX_PER_PX}
                      color="var(--color-muted-foreground)"
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="block text-body">
                      {uploads.audio.name
                        ? tt('ModelConfigDialog.p2', '当前：') + uploads.audio.name
                        : tt('ModelConfigDialog.p3', '克隆音色')}
                    </Text>
                    <Text className="block text-label text-muted-foreground">
                      {tt('ModelConfigDialog.upload12', '上传音频文件克隆音色')}
                    </Text>
                  </View>
                  {/* LineIcon 的 number size 量纲是 rpx(见 components/LineIcon),故把逻辑 px 乘系数 */}
                  <LineIcon
                    name="chevron-right"
                    size={MODEL_CONFIG_INLINE_GLYPH_PX * TARO_RPX_PER_PX}
                    color="var(--color-muted-foreground)"
                  />
                </View>
              </View>
            </View>
          )}

          {/* 动态配置项 */}
          {variables.filter(shouldShowItem).map((item) => {
            // 1. boolean 开关
            if (isBool(item.value)) {
              const checked = !!configParamsObj[item.name]
              return (
                <View key={item.name} className="flex items-center justify-between py-sm mb-sm">
                  <Text className="text-body text-foreground">{item.desc}</Text>
                  <Switch
                    checked={checked}
                    onCheckedChange={(next) => setConfigValue(item.name, next)}
                    accessibilityLabel={item.desc}
                  />
                </View>
              )
            }
            // 2. 数组选择器
            if (isArray(item.value) && item.value.length > 0 && !isBool(item.value[0])) {
              const selecterType = isSizeType(item.value) ? 'ratio' : ''
              return (
                <View key={item.name} className="mb-md">
                  <Text
                    className="block text-label text-muted-foreground"
                    style={modelConfigLabelGapStyle(MODEL_CONFIG_LABEL_GAP_PX, toUnit)}
                  >
                    {item.desc}
                  </Text>
                  <Selecter
                    type={selecterType as 'ratio' | ''}
                    options={
                      item.value as Array<string | SelecterOptionObj | Record<string, unknown>>
                    }
                    desc={item.desc}
                    onChange={(val) => setConfigValue(item.name, val)}
                  />
                </View>
              )
            }
            // 3. 文本输入
            return (
              <View key={item.name} className="mb-md">
                <Text
                  className="block text-label text-muted-foreground"
                  style={modelConfigLabelGapStyle(MODEL_CONFIG_LABEL_GAP_PX, toUnit)}
                >
                  {item.desc}
                </Text>
                <Input
                  className="w-full py-sm text-body bg-muted"
                  style={modelConfigInputBoxStyle(MODEL_CONFIG_INPUT_PAD_X_PX, toUnit)}
                  placeholder={t('ModelConfigDialog.y2', { p1: item.desc })}
                  value={(configParamsObj[item.name] as string) || ''}
                  onInput={(e) => setConfigValue(item.name, e.detail.value)}
                />
              </View>
            )
          })}

          {/* 视频模型额外配置(对齐原项目固定项) */}
          {isVideoModel && (
            <View className="mt-md pt-sm">
              <Text className="block text-label text-muted-foreground mb-sm">
                {tt('ModelConfigDialog.settings4', '视频设置')}
              </Text>
              <View style={{ marginBottom: 'var(--spacing-md)' }}>
                <Text
                  className="block text-label text-muted-foreground"
                  style={modelConfigLabelGapStyle(MODEL_CONFIG_LABEL_GAP_PX, toUnit)}
                >
                  {tt('ModelConfigDialog.text14', '视频比例')}
                </Text>
                <Selecter
                  type="scale"
                  options={VIDEO_ASPECT_RATIOS}
                  onChange={(val) => setConfigValue('aspect_ratio', val)}
                />
              </View>
              <View style={{ marginBottom: 'var(--spacing-md)' }}>
                <Text
                  className="block text-label text-muted-foreground"
                  style={modelConfigLabelGapStyle(MODEL_CONFIG_LABEL_GAP_PX, toUnit)}
                >
                  {tt('ModelConfigDialog.text15', '视频分辨率')}
                </Text>
                <Selecter
                  type="video"
                  options={[]}
                  onChange={(val) => setConfigValue('videoResolution', val)}
                />
              </View>
            </View>
          )}
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
