// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { t as tStatic } from '@/i18n'
import { useState, useEffect, useCallback } from 'react'
import { useTt, t } from '@/i18n'
import type { CSSProperties } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import { Button } from '@ihui/ui-native'
import {
  FONT_WEIGHTS,
  getRnTokens,
  type RnThemeTokens,
  type RnThemeMode,
} from '@ihui/design-tokens'
import { useAppTheme } from '@/lib/theme'

/**
 * Taro 适配层:Selecter
 *
 * 平台特有:依赖 @tarojs/components 的 ScrollView + View/Text + onTap,
 * 不适合共享层。
 *
 * 复用 packages/app/src/components/Selecter 的 5 种 type 行为 + 二级选择状态机,
 * 替换 web 元素(`div` + overflowX:auto → Taro ScrollView)+ 事件(`onClick` → `onTap`)。
 * 颜色通过 `getRnTokens(colorScheme)` 共享注入,保持与 web 端主题一致。
 */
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

const getRatioIconSize = (str: string): { width: number; height: number } => {
  if (!str) return { width: 16, height: 16 }
  if (str === '1:1') return { width: 16, height: 16 }
  const arr = str.split(':')
  const a = Number(arr[0])
  const b = Number(arr[1])
  if (Number.isFinite(a) && Number.isFinite(b)) {
    if (a < b) return { width: 13, height: 18 }
    if (a > b) return { width: 20, height: 15 }
  }
  return { width: 16, height: 16 }
}

// ===== 样式(view/text 分离) =====
// 圆角一律引用档位变量 var(--radius-md)(6px,单一源头 design-tokens/radius.js),
// 不得再用 toRpx(<数字>) 算圆角(AGENTS §4 圆角单一源头 / 守门 77 B1)。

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
    paddingLeft: toRpx(10),
    paddingRight: toRpx(10),
    paddingTop: toRpx(6),
    paddingBottom: toRpx(6),
    marginTop: toRpx(10),
    // 整行内嵌区块 = card→lg(8),与 RN 侧 rnRadiusFor.card 同档(radius.js 角色档)
    borderRadius: 'var(--radius-lg)',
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
    paddingLeft: toRpx(8),
    paddingRight: toRpx(8),
    height: toRpx(25),
    borderRadius: 'var(--radius-md)',
    marginRight: toRpx(10),
    flexShrink: 0,
    border: `1px solid ${active ? tk.line.selected : tk.line.containerStrong}`,
    backgroundColor: tk.gray[100],
    opacity: disabled ? 0.5 : 1,
    ...extra,
  }),
  ratioIcon: (tk: RnThemeTokens, active: boolean, w: number, h: number): CSSProperties => ({
    marginRight: toRpx(8),
    border: `1px solid ${active ? tk.line.selected : tk.line.containerStrong}`,
    width: toRpx(w),
    height: toRpx(h),
    // 13–20px 装饰小盒 = control→sm(4),与 RN 侧 rnRadius.md 同档
    borderRadius: 'var(--radius-md)',
  }),
  backBtn: (): CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: toRpx(8),
    paddingRight: toRpx(8),
    height: toRpx(25),
    borderRadius: 'var(--radius-md)',
    marginRight: toRpx(10),
    flexShrink: 0,
    border: '2rpx solid',
  }),
  sizeLabel: (): CSSProperties => ({
    display: 'inline-flex',
    alignItems: 'center',
    paddingLeft: toRpx(8),
    paddingRight: toRpx(8),
    height: toRpx(25),
    marginRight: toRpx(10),
    flexShrink: 0,
  }),
}

const textStyles = {
  item: (tk: RnThemeTokens, active: boolean): CSSProperties => ({
    fontSize: toRpx(14),
    lineHeight: toRpx(25),
    color: active ? tk.brand.DEFAULT : tk.text.primary,
  }),
  videoItem: (tk: RnThemeTokens, active: boolean): CSSProperties => ({
    fontSize: toRpx(14),
    color: active ? tk.brand.DEFAULT : tk.text.primary,
  }),
  videoSub: (tk: RnThemeTokens): CSSProperties => ({
    fontSize: toRpx(10),
    color: tk.text.secondary,
    marginLeft: toRpx(4),
    marginTop: toRpx(1),
  }),
  backText: (tk: RnThemeTokens): CSSProperties => ({
    fontSize: toRpx(14),
    lineHeight: toRpx(25),
    color: tk.text.secondary,
  }),
  sizeLabel: (): CSSProperties => ({
    fontSize: toRpx(14),
    lineHeight: toRpx(25),
    fontWeight: FONT_WEIGHTS.bold,
  }),
  ratioSelected: (tk: RnThemeTokens): CSSProperties => ({
    fontSize: toRpx(15),
    fontWeight: FONT_WEIGHTS.bold,
    color: tk.brand.DEFAULT,
  }),
}

export function Selecter({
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
            const iconSize = getRatioIconSize(str)
            const active = value === index
            const disabled = isDisabled()
            return (
              <Button
                key={index}
                variant="bare"
                ariaRole="button"
                ariaLabel={str}
                disabled={disabled}
                style={viewStyles.item(tk, active, disabled)}
                onClick={() => !disabled && select(item, index)}
                hoverClass="opacity-60"
              >
                <View style={viewStyles.ratioIcon(tk, active, iconSize.width, iconSize.height)} />
                <Text style={textStyles.item(tk, active)}>{str}</Text>
              </Button>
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
              <Button
                key={it.val}
                variant="bare"
                ariaRole="button"
                ariaLabel={`${it.label} ${it.sub}`}
                style={viewStyles.item(tk, active, false, {
                  height: toRpx(32),
                  paddingLeft: toRpx(10),
                  paddingRight: toRpx(10),
                })}
                onClick={() => selectVideo(it.val)}
                hoverClass="opacity-60"
              >
                <Text style={textStyles.videoItem(tk, active)}>{it.label}</Text>
                <Text style={textStyles.videoSub(tk)}>{it.sub}</Text>
              </Button>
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
              <Button
                key={index}
                variant="bare"
                ariaRole="button"
                ariaLabel={name}
                style={viewStyles.item(tk, active, false)}
                onClick={() => select(item, index)}
                hoverClass="opacity-60"
              >
                <Text style={textStyles.item(tk, active)}>{name}</Text>
              </Button>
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
                  <Button
                    key={index}
                    variant="bare"
                    ariaRole="button"
                    ariaLabel={label}
                    style={viewStyles.item(tk, active, false)}
                    onClick={() => selectSize(obj, index)}
                    hoverClass="opacity-60"
                  >
                    <Text style={textStyles.item(tk, active)}>{label}</Text>
                  </Button>
                )
              })}
            </View>
          ) : (
            <View style={viewStyles.inner()}>
              {/* back-label-exempt: 面板内"回到上一步"按钮,文字即标签,非页头返回键 until 2026-12-31 */}
              <Button
                variant="bare"
                ariaRole="button"
                ariaLabel={tt('adaptersSelectertaro.back4', '← 返回')}
                style={{ ...viewStyles.backBtn(), borderColor: tk.line.containerStrong }}
                onClick={resetRatioSelection}
                hoverClass="opacity-60"
              >
                <Text style={textStyles.backText(tk)}>
                  {tt('adaptersSelectertaro.back4', '← 返回')}
                </Text>
              </Button>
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
                  <Button
                    key={index}
                    variant="bare"
                    ariaRole="button"
                    ariaLabel={`${ratioKey} (${resolution})`}
                    style={viewStyles.item(tk, active, false)}
                    onClick={() => selectRatio(item, index)}
                    hoverClass="opacity-60"
                  >
                    <Text style={textStyles.item(tk, active)}>
                      {ratioKey} ({resolution})
                    </Text>
                  </Button>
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
            <Button
              key={index}
              variant="bare"
              ariaRole="button"
              ariaLabel={label}
              style={viewStyles.item(tk, active, false)}
              onClick={() => select(item, index)}
              hoverClass="opacity-60"
            >
              <Text style={textStyles.item(tk, active)}>{label}</Text>
            </Button>
          )
        })}
      </View>
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠