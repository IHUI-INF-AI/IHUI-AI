// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View, Text } from '@tarojs/components'
import { useState, type CSSProperties } from 'react'
import { rnRadius, taroSpacing } from '@ihui/design-tokens'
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
              size="xs"
              variant="ghost"
              key={item.id}
              className={`flex-1 mx-[6rpx] text-body ${
                selectIndex === index
                  ? 'bg-card text-foreground font-bold'
                  : 'text-muted-foreground'
              }`}
              onClick={() => handleSelect(item, index)}
              hoverClass="opacity-60"
            >
              <Text
                className={
                  selectIndex === index ? 'text-foreground' : 'text-muted-foreground'
                }
              >
                {item.name}
              </Text>
            </Button>
          ))}
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
