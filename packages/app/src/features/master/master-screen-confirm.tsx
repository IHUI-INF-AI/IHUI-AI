// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」的删除二次确认弹层（2026-12-10 O76 第三十二刀），从 MasterScreen 原样抽出。
 *
 * 自绘弹层，不依赖平台 Alert：Taro 侧没有 Alert，用同一份屏才能两端行为一致
 * （项目禁原生 confirm）。两种删除链文案不同，这里按 kind 出词，动作由屏本体决定。
 */
import { Text, View } from 'react-native'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'

import { Button } from '@ihui/ui-native'
type ScreenStyles = ReturnType<typeof createMasterStyles>

const COPY_KEYS = {
  workspace: {
    title: 'master.confirm.workspaceTitle',
    body: 'master.confirm.workspaceBody',
    cancelLabel: 'master.confirm.cancelWorkspace',
    confirmLabel: 'master.confirm.confirmWorkspace',
  },
  definition: {
    title: 'master.confirm.definitionTitle',
    body: 'master.confirm.definitionBody',
    cancelLabel: 'master.confirm.cancelDefinition',
    confirmLabel: 'master.confirm.confirmDefinition',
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
  const t = useMasterT()
  const copy = COPY_KEYS[kind]
  return (
    <View style={styles.confirmMask}>
      <View style={styles.confirmCard}>
        <Text style={styles.confirmTitle}>{t(copy.title)}</Text>
        <Text style={styles.confirmName}>{name}</Text>
        <Text style={styles.confirmText}>{t(copy.body)}</Text>
        <View style={styles.confirmRow}>
          <Button
            variant="secondary"
            size="regular"
            style={styles.confirmButton}
            onPress={onCancel}
            accessibilityLabel={t(copy.cancelLabel)}
          >
            <Text style={styles.confirmButtonText}>{t('common.cancel')}</Text>
          </Button>
          <Button
            variant="destructive"
            size="regular"
            style={[styles.confirmButton, styles.confirmButtonDanger]}
            onPress={onConfirm}
            accessibilityLabel={t(copy.confirmLabel)}
          >
            <Text style={styles.confirmButtonDangerText}>{t('master.confirm.delete')}</Text>
          </Button>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
