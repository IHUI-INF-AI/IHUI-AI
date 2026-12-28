// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { t } from '@/i18n'
import { View, Text, type InputProps } from '@tarojs/components'
import { FocusInput as Input } from '@/components/FocusField'
import { useState } from 'react'
import { taroGeometry } from '@ihui/design-tokens'
import LineIcon from '@/components/LineIcon'
import { useUiField } from '@/lib/ui-field-registry'
import { useSearchHistory } from '@/hooks/use-search-history'
// 聚焦态描边走本端唯一实现(墨档 var(--color-primary),只换色不换宽 ⇒ 零布局跳动)
import { useFieldFocus } from '@/hooks/use-field-focus'
import { Button } from '@ihui/ui-native'

type ConfirmType = NonNullable<InputProps['confirmType']>

interface SearchBarProps {
  value?: string
  placeholder?: string
  onInput?: (value: string) => void
  onSearch?: () => void
  onClear?: () => void
  /** 键盘确认键类型,默认 'search' */
  confirmType?: ConfirmType
  /**
   * 外层容器附加类。圆角输入井本体(bg-muted rounded-md border + 聚焦变色)始终保留;
   * 提供本属性时不再追加默认外边距 mx-3 my-2,用于嵌入 flex 行(如 flex-1 / mx-0)。
   */
  className?: string
}

/** 圆角输入井本体样式(不含外边距与边框色,边框色由聚焦态决定) */
// 角色档 control(=sm,4px):输入框与 web 的 searchInputWellClassName 同档,ui-control 是身份声明。
const searchBarWellClassName =
  'ui-control flex items-center gap-sm px-md py-sm bg-muted rounded-md border border-line-container transition-colors'

export default function SearchBar({
  value = '',
  placeholder = t('course.list.search'),
  onInput,
  onSearch,
  onClear,
  confirmType = 'search',
  className,
}: SearchBarProps) {
  const ff = useFieldFocus()
  const { history, addHistory, clearHistory } = useSearchHistory()
  const [historyOpen, setHistoryOpen] = useState(false)
  /** 历史点击后面板先关;延迟 180ms 让输入框 blur 不抢在点击事件前把面板拆掉 */
  const closeHistorySoon = (): void => {
    setTimeout(() => setHistoryOpen(false), 180)
  }
  /** 提交:先落一次历史(本地 + 后端),再交给页面执行搜索 */
  const submit = (): void => {
    const query = value.trim()
    if (query) addHistory(query)
    setHistoryOpen(false)
    onSearch?.()
  }
  const chooseHistory = (query: string): void => {
    onInput?.(query)
    addHistory(query)
    setHistoryOpen(false)
    // 受控 value 的 state 更新在下一拍生效,等一拍再触发页面搜索。
    setTimeout(() => onSearch?.(), 80)
  }
  // AI 操控通道:只有父组件真的给了 onInput 才登记写通道 —— 没有 onInput 时"填进去"
  // 改变不了任何状态,登记了就是假成功。onConfirm(键盘搜索键)作为 onPress 一并交出。
  useUiField(
    onInput
      ? {
          kind: 'input',
          label: placeholder,
          placeholder,
          readValue: () => value,
          setValue: (next) => onInput(next),
          ...(onSearch ? { onPress: () => submit() } : {}),
        }
      : null,
  )
  return (
    <View className={`relative ${className ?? 'mx-md my-sm'}`}>
      <View
        className={`${searchBarWellClassName} w-full border-line-container`}
        style={ff.focusStyle}
      >
        <LineIcon name="search" size={24} color="var(--color-muted-foreground)" />
        <Input
          className="flex-1 text-body"
          {...ff.spread}
          placeholder={placeholder}
          value={value}
          confirmType={confirmType}
          onFocus={() => setHistoryOpen(true)}
          onBlur={closeHistorySoon}
          onInput={(e) => onInput?.(e.detail.value)}
          onConfirm={submit}
        />
        {value && (
          <Button
            variant="bare"
            className="text-body text-muted-foreground"
            hoverClass="opacity-60"
            onClick={onClear}
          >
            <LineIcon name="x" size={taroGeometry.glyphSm} color="var(--color-muted-foreground)" />
          </Button>
        )}
      </View>
      {historyOpen && !value.trim() && history.length > 0 ? (
        <View
          className="bg-card border border-line-container ui-panel rounded-xl p-md"
          style={{ position: 'absolute', left: 0, right: 0, top: '100%', marginTop: 4, zIndex: 20 }}
        >
          <View className="flex items-center justify-between mb-sm">
            <Text className="text-caption text-muted-foreground">
              {t('searchHistoryPage.title')}
            </Text>
            <Button variant="bare" hoverClass="opacity-60" onClick={() => clearHistory()}>
              <Text className="text-caption text-muted-foreground">
                {t('searchHistoryPage.clearAll')}
              </Text>
            </Button>
          </View>
          <View className="flex flex-wrap gap-sm">
            {history.map((item) => (
              <Button
                variant="bare"
                key={item}
                className="px-md py-xs bg-muted rounded-md"
                hoverClass="opacity-60"
                onClick={() => chooseHistory(item)}
              >
                <Text className="text-caption text-foreground">{item}</Text>
              </Button>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
