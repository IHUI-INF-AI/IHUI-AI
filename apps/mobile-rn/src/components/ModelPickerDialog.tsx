// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌​‌‌​⁠

/**
 * ModelPickerDialog —— RN 模型选择弹窗唯一出口(2026-12-23 立)
 *
 * 首页与对话页以前各写一份弹窗壳:首页还是旧底部 sheet(带计数副标题、旧来源档、
 * 搜索开关),对话页已经是 ListDialog + 96% 宽的新选择器,用户打开同一功能看到两套脸。
 * 这里把弹窗外壳收成一份,两屏只传状态与数据,任何视觉调整自动同步两处。
 */
import type { ReactNode } from 'react'
import { ListDialog } from './common/ListDialog'
import ModelPickerList, { type ModelListItem } from './ModelPickerList'
import { useI18n } from '../i18n'

export interface ModelPickerDialogProps {
  visible: boolean
  onClose: () => void
  items: ModelListItem[]
  selectedIds: string[]
  topContent?: ReactNode
  onSelectChange?: (ids: string[]) => void
  onSelectItem?: (item: ModelListItem) => void
  onSelectAuto?: () => void
  autoSelected?: boolean
  autoDisabled?: boolean
  showPlatformGroups?: boolean
  onManageModels?: () => void
}

export function ModelPickerDialog({
  visible,
  onClose,
  items,
  selectedIds,
  topContent,
  onSelectChange,
  onSelectItem,
  onSelectAuto,
  autoSelected,
  autoDisabled,
  showPlatformGroups,
  onManageModels,
}: ModelPickerDialogProps): React.ReactElement {
  const { t } = useI18n()
  return (
    <ListDialog
      visible={visible}
      onClose={onClose}
      title={t('chat.selectModel')}
      closeLabel={t('common.close')}
      widthPercent={96}
    >
      <ModelPickerList
        items={items}
        surfaceTone="card"
        selectedIds={selectedIds}
        topContent={topContent}
        onSelectChange={onSelectChange}
        onSelectItem={onSelectItem}
        onSelectAuto={onSelectAuto}
        autoSelected={autoSelected}
        autoDisabled={autoDisabled}
        showPlatformGroups={showPlatformGroups}
        onManageModels={onManageModels}
      />
    </ListDialog>
  )
}

export default ModelPickerDialog