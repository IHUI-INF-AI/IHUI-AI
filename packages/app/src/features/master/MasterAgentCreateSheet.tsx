// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「新建智能体」共享抽屉（2026-12-09 立）。
 *
 * 为什么有这一层：Web 的 `MasterAgentCreateForm` 一直只有桌面一份，移动端此前
 * 想加一个能干活的智能体只能去电脑 —— 而用户对总管的核心要求恰恰是「随时新增
 * 智能体」。本组件把新建的最小必需字段搬到共享层，RN 与小程序直渲同一份。
 *
 * 刻意不做团队下拉/模板/工具多选：手机先建个人智能体（scope=personal），
 * 团队归属、角色微调、技能模板这些高级配置去 Web 面板补；后端 POST 的缺省
 * 语义与 Web 一致（role 缺省 custom、model 缺省用默认）。
 *
 * 取数与提交由宿主注入（use-master-agents 的 createDefinition）；
 * 机器名（name）由 @ihui/shared 的 masterAgentSlug 生成，组件与端内都不自算。
 */

import { useEffect, useMemo } from 'react'
import { Text, View } from 'react-native'
import { getTokens } from '../../theme/tokens'
import { createMasterStyles } from './master-styles'
import { createMasterEditorStyles } from './master-styles-editor'
import type { MasterAgentCreateInput } from './use-master-agents'
import { useMasterAgentCreateForm } from './master-agent-create-form-model'
import { MasterAgentCreateFields } from './master-agent-create-fields'
import { ErrorToast } from '../../components/ErrorToast'

import {
  CloseButton,
  Button,
  DIALOG_HEIGHT_RATIOS,
  Loading,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import { useMasterT } from './master-i18n'
interface MasterAgentCreateSheetProps {
  visible: boolean
  colorScheme?: 'light' | 'dark'
  /** 宿主正在提交（按钮转圈、禁止重复点）。 */
  busy?: boolean
  /** 上一次提交失败的回执（宿主传入）。 */
  error?: string
  onClose: () => void
  onSubmit: (input: MasterAgentCreateInput) => void | Promise<void>
}

export function MasterAgentCreateSheet({
  visible,
  colorScheme,
  busy = false,
  error = '',
  onClose,
  onSubmit,
}: MasterAgentCreateSheetProps) {
  const t = useMasterT()
  const mode = colorScheme ?? 'light'
  const tk = useMemo(() => getTokens(mode), [mode])
  const styles = useMemo(
    () => ({ ...createMasterStyles(tk), ...createMasterEditorStyles(tk) }),
    [tk],
  )
  // 编辑器限高走统一比例档,不在样式表里写裸百分比
  const cardMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)
  const {
    applySeed,
    draftNote,
    focusedField,
    form,
    localError,
    oneLiner,
    patch,
    reset,
    setFocusedField,
    setOneLiner,
    submit,
  } = useMasterAgentCreateForm({
    busy,
    onSubmit,
  })

  useEffect(() => {
    if (!visible) reset()
  }, [visible, reset])

  if (!visible) return null
  return (
    <View style={styles.editorMask}>
      <View style={[styles.editorCard, cardMaxStyle]}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{t('master.agentCreate.title')}</Text>
          <CloseButton onPress={onClose} accessibilityLabel={t('master.agentCreate.closeA11y')} />
        </View>

        <MasterAgentCreateFields
          form={form}
          patch={patch}
          focusedField={focusedField}
          setFocusedField={setFocusedField}
          oneLiner={oneLiner}
          setOneLiner={setOneLiner}
          applySeed={applySeed}
          draftNote={draftNote}
          styles={styles}
          tk={tk}
          fieldError={localError}
        />
        {error ? <ErrorToast message={error} /> : null}
        <View style={styles.editorFooter}>
          <Button
            variant="secondary"
            size="regular"
            style={styles.confirmButton}
            onPress={onClose}
            disabled={busy}
            accessibilityLabel={t('master.agentCreate.cancelA11y')}
          >
            {t('common.cancel')}
          </Button>
          <Button
            variant="default"
            style={[styles.confirmButton, styles.editorSaveButton]}
            onPress={() => void submit()}
            disabled={busy}
            accessibilityLabel={t('common.create')}
          >
            {busy ? (
              <Loading size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
            ) : (
              <Text style={styles.confirmButtonDangerText}>{t('common.create')}</Text>
            )}
          </Button>
        </View>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠