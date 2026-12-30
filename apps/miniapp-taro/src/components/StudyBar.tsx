// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View, Text } from '@tarojs/components'
import { useState, type CSSProperties } from 'react'
import { taroType, FONT_WEIGHTS, rnRadius, taroSpacing } from '@ihui/design-tokens'
import { rpx } from '@/utils/rpx'
import { Button } from '@ihui/ui-native'

interface StudyBarItem {
  id: number
  name: string
}

interface StudyBarProps {
  barList: StudyBarItem[]
  onChange?: (item: StudyBarItem) => void
  className?: string
}

const styles: Record<string, CSSProperties> = {
  headBar: {
    width: '100%',
    boxSizing: 'border-box',
    marginBottom: `${rpx(18)}`,
  },
  colorBg: {
    padding: `${rpx(2)}`,
    borderRadius: rnRadius.lg,
    overflow: 'hidden',
    width: '100%',
  },
  colorCont: {
    width: '100%',
    backgroundColor: 'var(--color-muted)',
    backgroundSize: '100% 100%',
    backgroundRepeat: 'no-repeat',
    borderRadius: rnRadius.lg,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: `${rpx(taroSpacing['2xs'])} 0`,
    border: '1px solid var(--color-line-container)',
  },
  barItem: {
    flex: 1,
    margin: '0 6rpx',
    height: `${rpx(56)}`,
    borderRadius: rnRadius.lg,
    color: 'var(--color-muted-foreground)',
    fontSize: taroType.body.fontSize,
    fontWeight: FONT_WEIGHTS.regular,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  } as CSSProperties,
  barItemSelect: {
    flex: 1,
    margin: '0 6rpx',
    height: `${rpx(56)}`,
    borderRadius: rnRadius.md,
    color: 'var(--color-foreground)',
    fontSize: taroType.body.fontSize,
    fontWeight: FONT_WEIGHTS.bold,
    background: 'var(--color-card)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  } as CSSProperties,
}

/**
 * StudyBar 组件 — 对齐原项目 components/study/bar.vue
 * 水平标签栏，选中项高亮背景，点击切换。
 */
export default function StudyBar({ barList, onChange, className = '' }: StudyBarProps) {
  const [selectIndex, setSelectIndex] = useState(0)

  function handleSelect(item: StudyBarItem, index: number) {
    setSelectIndex(index)
    onChange?.(item)
  }

  return (
    <View style={styles.headBar} className={className}>
      <View style={styles.colorBg}>
        <View style={styles.colorCont}>
          {barList.map((item, index) => (
            <Button
              size="auto"
              variant="bare"
              key={item.id}
              style={selectIndex === index ? styles.barItemSelect : styles.barItem}
              onClick={() => handleSelect(item, index)}
              hoverClass="opacity-60"
            >
              <Text>{item.name}</Text>
            </Button>
          ))}
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
