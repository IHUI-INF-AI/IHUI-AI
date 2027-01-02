// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台 · 工作台智能体页签（2026-12-31 Q4-01）。
 * 对应 workspace_agents 五动作：清单 / 新建 / 修改 / 接调度 / 删除。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'
import { useMasterWorkspaceAgents } from './use-master-ops'
import { OpsField } from './master-ops-field'

type Styles = ReturnType<typeof createMasterStyles>

export function MasterOpsAgentsTab({
  request,
  styles,
}: {
  request: NonNullable<Parameters<typeof useMasterWorkspaceAgents>[0]>
  styles: Styles
}) {
  const t = useMasterT()
  const hook = useMasterWorkspaceAgents(request)
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [prompt, setPrompt] = useState('')
  const [model, setModel] = useState('')
  const [formBusy, setFormBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const resetForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setName('')
    setDescription('')
    setPrompt('')
    setModel('')
    setFormError('')
  }

  const openCreate = () => {
    resetForm()
    setActionError('')
    setFormOpen(true)
  }

  const openEdit = async (id: string) => {
    setFormError('')
    setActionError('')
    const detail = await hook.loadDetail(id)
    if (!detail) return
    setEditingId(id)
    setName(detail.name)
    setDescription(detail.description)
    setPrompt(detail.prompt)
    setModel(detail.model)
    setFormOpen(true)
  }

  const submit = async () => {
    setFormBusy(true)
    setFormError('')
    const input = { name, description, prompt, model }
    const result = editingId ? await hook.save(editingId, input) : await hook.create(input)
    setFormBusy(false)
    if (!result.ok) {
      setFormError(result.message)
      return
    }
    resetForm()
  }

  return (
    <ScrollView style={styles.sheetList} contentContainerStyle={styles.sheetListContent}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: rnSpacing.sm,
        }}
      >
        <Text style={styles.sheetHint}>{t('master.opsHub.agents.hint')}</Text>
        <Button
          variant="outline"
          size="xs"
          onPress={openCreate}
          accessibilityLabel={t('master.opsHub.agents.new')}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.agents.new')}</Text>
        </Button>
      </View>
      {formOpen ? (
        <View style={{ marginBottom: rnSpacing.md, gap: rnSpacing.xs }}>
          <Text style={styles.sheetTitle}>
            {editingId ? t('master.opsHub.agents.edit') : t('master.opsHub.agents.new')}
          </Text>
          <OpsField
            styles={styles}
            label={t('master.opsHub.agents.name')}
            value={name}
            onChangeText={setName}
            busy={formBusy}
          />
          <OpsField
            styles={styles}
            label={t('master.opsHub.agents.description')}
            value={description}
            onChangeText={setDescription}
            busy={formBusy}
          />
          <OpsField
            styles={styles}
            label={t('master.opsHub.agents.prompt')}
            value={prompt}
            onChangeText={setPrompt}
            multiline
            busy={formBusy}
          />
          <OpsField
            styles={styles}
            label={t('master.opsHub.agents.model')}
            value={model}
            onChangeText={setModel}
            busy={formBusy}
          />
          {formError ? <Text style={styles.sheetHint}>{formError}</Text> : null}
          <View style={{ flexDirection: 'row', gap: rnSpacing.sm }}>
            <Button
              variant="outline"
              size="xs"
              disabled={formBusy}
              onPress={() => void submit()}
              accessibilityLabel={t('master.opsHub.common.save')}
            >
              <Text style={styles.headerActionText}>{t('master.opsHub.common.save')}</Text>
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={formBusy}
              onPress={resetForm}
              accessibilityLabel={t('master.opsHub.common.cancel')}
            >
              <Text style={styles.headerActionText}>{t('master.opsHub.common.cancel')}</Text>
            </Button>
          </View>
        </View>
      ) : null}
      {hook.loading && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.common.loading')}</Text>
      ) : null}
      {hook.error ? <Text style={styles.sheetHint}>{hook.error}</Text> : null}
      {!hook.loading && !hook.error && hook.items.length === 0 ? (
        <Text style={styles.sheetHint}>{t('master.opsHub.agents.empty')}</Text>
      ) : null}
      {hook.items.map((item) => (
        <View key={item.id} style={{ paddingVertical: rnSpacing.sm, gap: rnSpacing.xs }}>
          <Text style={styles.sheetTitle}>{item.name}</Text>
          {item.description ? <Text style={styles.sheetHint}>{item.description}</Text> : null}
          <Text style={styles.sheetHint}>
            {item.definitionId
              ? t('master.opsHub.agents.linkedAs', {
                  name: item.definitionName || item.id,
                })
              : t('master.opsHub.agents.notLinked')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm }}>
            {!item.definitionId ? (
              <Button
                variant="outline"
                size="xs"
                disabled={hook.busyId === item.id}
                onPress={async () => {
                  setActionError('')
                  const result = await hook.link(item.id)
                  if (!result.ok) setActionError(result.message)
                }}
                accessibilityLabel={t('master.opsHub.agents.link')}
              >
                <Text style={styles.headerActionText}>{t('master.opsHub.agents.link')}</Text>
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="xs"
              disabled={hook.busyId === item.id || Boolean(hook.detailBusyId)}
              onPress={() => void openEdit(item.id)}
              accessibilityLabel={t('master.opsHub.common.edit')}
            >
              <Text style={styles.headerActionText}>
                {hook.detailBusyId === item.id
                  ? t('master.opsHub.common.loading')
                  : t('master.opsHub.common.edit')}
              </Text>
            </Button>
            <Button
              variant="outline"
              size="xs"
              disabled={hook.busyId === item.id}
              onPress={async () => {
                if (confirmDeleteId !== item.id) {
                  setConfirmDeleteId(item.id)
                  return
                }
                setConfirmDeleteId(null)
                setActionError('')
                const result = await hook.remove(item.id)
                if (!result.ok) setActionError(result.message)
              }}
              accessibilityLabel={
                confirmDeleteId === item.id
                  ? t('master.opsHub.common.confirmDelete')
                  : t('master.opsHub.common.delete')
              }
            >
              <Text style={styles.headerActionText}>
                {confirmDeleteId === item.id
                  ? t('master.opsHub.common.confirmDelete')
                  : t('master.opsHub.common.delete')}
              </Text>
            </Button>
          </View>
        </View>
      ))}
      {actionError ? <Text style={styles.sheetHint}>{actionError}</Text> : null}
      <Button
        variant="outline"
        size="xs"
        disabled={hook.loading}
        onPress={() => void hook.refresh()}
        accessibilityLabel={t('master.opsHub.common.refresh')}
      >
        <Text style={styles.headerActionText}>{t('master.opsHub.common.refresh')}</Text>
      </Button>
    </ScrollView>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
