// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的删除二次确认弹层（2026-12-10 O76 第三十二刀），从 MasterScreen 原样抽出。
 *
 * 自绘弹层，不依赖平台 Alert：Taro 侧没有 Alert，用同一份屏才能两端行为一致
 * （项目禁原生 confirm）。两种删除链文案不同，这里按 kind 出词，动作由屏本体决定。
 */
import { Text, TouchableOpacity, View } from 'react-native'
import type { createMasterStyles } from './master-styles'

type ScreenStyles = ReturnType<typeof createMasterStyles>

const COPY = {
  workspace: {
    title: '删除这个智能体?',
    body: '删除后不可恢复;它名下的调度定义会一并停用,总管不会再派活给它。',
    cancelLabel: '取消删除',
    confirmLabel: '确认删除',
  },
  definition: {
    title: '删除这个智能体定义?',
    body: '删后它会从总管派活清单里消失,30 天内可在回收站恢复;市场里的智能体本体不受影响。',
    cancelLabel: '取消删除定义',
    confirmLabel: '确认删除定义',
  },
} as const

export function MasterAgentDeleteConfirm({
  kind,
  name,
  styles,
  onCancel,
  onConfirm,
}: {
  kind: 'workspace' | 'definition'
  name: string
  styles: ScreenStyles
  onCancel: () => void
  onConfirm: () => void
}) {
  const copy = COPY[kind]
  return (
    <View style={styles.confirmMask}>
      <View style={styles.confirmCard}>
        <Text style={styles.confirmTitle}>{copy.title}</Text>
        <Text style={styles.confirmName}>{name}</Text>
        <Text style={styles.confirmText}>{copy.body}</Text>
        <View style={styles.confirmRow}>
          <TouchableOpacity
            activeOpacity={0.6}
            style={styles.confirmButton}
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel={copy.cancelLabel}
          >
            <Text style={styles.confirmButtonText}>取消</Text>
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.6}
            style={[styles.confirmButton, styles.confirmButtonDanger]}
            onPress={onConfirm}
            accessibilityRole="button"
            accessibilityLabel={copy.confirmLabel}
          >
            <Text style={styles.confirmButtonDangerText}>删除</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
