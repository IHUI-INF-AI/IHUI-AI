// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt, t } from '@/i18n'
import { View, Text } from '@tarojs/components'
import { FocusTextarea } from '@/components/FocusField'
import { useState } from 'react'

export interface NoteEditorProps {
  visible?: boolean
  initialContent?: string
  title?: string
  onSave?: (content: string) => void
  onCancel?: () => void
}

export default function NoteEditor({
  visible = false,
  initialContent = '',
  title = t('study.noteTitle'),
  onSave,
  onCancel,
}: NoteEditorProps) {
  const [content, setContent] = useState(initialContent)

  const tt = useTt()

  if (!visible) return null

  return (
    <View className="fixed inset-none z-[2000] flex items-end" onClick={onCancel}>
      <View className="absolute inset-none bg-[var(--color-black-40)]" />
      <View
        className="relative bg-card ui-card rounded-t-lg w-full px-lg pb-2xl pt-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <View className="flex items-center justify-between mb-md">
          <Text className="text-body font-medium text-foreground">
            {tt('study.noteTitle', title)}
          </Text>
          <View
            className="text-body text-muted-foreground"
            hoverClass="opacity-60"
            onClick={onCancel}
          >
            <Text>{tt('study.noteClose', '关闭')}</Text>
          </View>
        </View>

        <FocusTextarea
          className="w-full px-md py-sm text-body bg-muted rounded-md"
          style={{ minHeight: '180px' }}
          placeholder={tt('study.notePlaceholder', '记录你的学习心得...')}
          value={content}
          onInput={(e) => setContent(e.detail.value)}
          maxlength={-1}
        />

        <View className="flex justify-between items-center mt-md">
          <Text className="text-label text-muted-foreground">
            {content.length} {tt('study.noteCountUnit', '字')}
          </Text>
          <View className="flex space-x-sm">
            <View
              className="px-lg py-sm rounded-md bg-muted"
              onClick={onCancel}
              hoverClass="opacity-60"
            >
              <Text className="text-body text-foreground">{tt('common.cancel', '取消')}</Text>
            </View>
            <View
              className="px-lg py-sm rounded-md bg-primary"
              onClick={() => onSave?.(content)}
              hoverClass="opacity-60"
            >
              <Text className="text-body text-primary-foreground">{tt('common.save', '保存')}</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
