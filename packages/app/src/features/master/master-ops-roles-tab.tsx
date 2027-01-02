// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台 · 自定义角色页签（2026-12-31 Q4-01）。
 * 对应 subagent_roles 四动作：清单 / 新建 / 修改 / 删除；写操作仍受服务端管理员权限约束。
 */
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { Button } from '@ihui/ui-native'
import { rnSpacing } from '@ihui/design-tokens'
import type { createMasterStyles } from './master-styles'
import { useMasterT } from './master-i18n'
import { useMasterCustomRoles } from './use-master-ops'
import { OpsField } from './master-ops-field'

type Styles = ReturnType<typeof createMasterStyles>

function splitList(value: string): string[] {
  return value
    .split(/[,，\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function MasterOpsRolesTab({
  request,
  styles,
}: {
  request: NonNullable<Parameters<typeof useMasterCustomRoles>[0]>
  styles: Styles
}) {
  const t = useMasterT()
  const hook = useMasterCustomRoles(request)
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [role, setRole] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [systemPrompt, setSystemPrompt] = useState('')
  const [skills, setSkills] = useState('')
  const [recommendedTasks, setRecommendedTasks] = useState('')
  const [formBusy, setFormBusy] = useState(false)
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const resetForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setRole('')
    setDisplayName('')
    setSystemPrompt('')
    setSkills('')
    setRecommendedTasks('')
    setFormError('')
  }

  const openCreate = () => {
    resetForm()
    setActionError('')
    setFormOpen(true)
  }

  const openEdit = (row: (typeof hook.items)[number]) => {
    setFormError('')
    setActionError('')
    setEditingId(row.id)
    setRole(row.role)
    setDisplayName(row.displayName)
    setSystemPrompt(row.systemPrompt)
    setSkills(row.skills.join(', '))
    setRecommendedTasks(row.recommendedTasks.join(', '))
    setFormOpen(true)
  }

  const submit = async () => {
    if (!role.trim() || !displayName.trim() || !systemPrompt.trim()) {
      setFormError(t('master.opsHub.roles.required'))
      return
    }
    setFormBusy(true)
    setFormError('')
    const result = await hook.save(editingId, {
      role: role.trim(),
      displayName: displayName.trim(),
      systemPrompt: systemPrompt.trim(),
      skills: splitList(skills),
      recommendedTasks: splitList(recommendedTasks),
    })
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
        <Text style={styles.sheetHint}>{t('master.opsHub.roles.readonlyHint')}</Text>
        <Button
          variant="outline"
          size="xs"
          onPress={openCreate}
          accessibilityLabel={t('master.opsHub.roles.new')}
        >
          <Text style={styles.headerActionText}>{t('master.opsHub.roles.new')}</Text>
        </Button>
      </View>
      {formOpen ? (
        <View style={{ marginBottom: rnSpacing.md, gap: rnSpacing.xs }}>
          <Text style={styles.sheetTitle}>
            {editingId ? t('master.opsHub.roles.edit') : t('master.opsHub.roles.new')}
          </Text>
          <OpsField
            styles={styles}
            label={t('master.opsHub.roles.role')}
            value={role}
            onChangeText={setRole}
            busy={formBusy || Boolean(editingId)}
          />
          <OpsField
            styles={styles}
            label={t('master.opsHub.roles.displayName')}
            value={displayName}
            onChangeText={setDisplayName}
            busy={formBusy}
          />
          <OpsField
            styles={styles}
            label={t('master.opsHub.roles.prompt')}
            value={systemPrompt}
            onChangeText={setSystemPrompt}
            multiline
            busy={formBusy}
          />
          <OpsField
            styles={styles}
            label={t('master.opsHub.roles.skills')}
            value={skills}
            onChangeText={setSkills}
            busy={formBusy}
          />
          <OpsField
            styles={styles}
            label={t('master.opsHub.roles.recommended')}
            value={recommendedTasks}
            onChangeText={setRecommendedTasks}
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
        <Text style={styles.sheetHint}>{t('master.opsHub.roles.empty')}</Text>
      ) : null}
      {hook.items.map((item) => (
        <View key={item.id} style={{ paddingVertical: rnSpacing.sm, gap: rnSpacing.xs }}>
          <Text style={styles.sheetTitle}>
            {item.displayName}（{item.role}）
          </Text>
          {item.systemPrompt ? <Text style={styles.sheetHint}>{item.systemPrompt}</Text> : null}
          {item.skills.length > 0 ? (
            <Text style={styles.sheetHint}>
              {t('master.opsHub.roles.skillsLabel', { value: item.skills.join('、') })}
            </Text>
          ) : null}
          {item.recommendedTasks.length > 0 ? (
            <Text style={styles.sheetHint}>
              {t('master.opsHub.roles.recommendedLabel', {
                value: item.recommendedTasks.join('、'),
              })}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm }}>
            <Button
              variant="outline"
              size="xs"
              disabled={hook.busyId === item.id}
              onPress={() => openEdit(item)}
              accessibilityLabel={t('master.opsHub.common.edit')}
            >
              <Text style={styles.headerActionText}>{t('master.opsHub.common.edit')}</Text>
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
