// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「新建智能体」共享抽屉的表单状态（2026-12-10 O76 第二十三刀）。
 *
 * 字段形状、空表单、逗号/顿号拆词与提交校验从抽屉原样搬出。
 */
import { useCallback, useState } from 'react'
import type { AgentDraftSeed } from '@ihui/shared'
import type { MasterAgentCreateInput } from './use-master-agents'
import { useMasterT } from './master-i18n'

export interface CreateForm {
  displayName: string
  role: string
  description: string
  systemPrompt: string
  model: string
  tools: string
  skills: string
}

const EMPTY_FORM: CreateForm = {
  displayName: '',
  role: 'custom',
  description: '',
  systemPrompt: '',
  model: '',
  tools: '',
  skills: '',
}

/** 逗号/顿号/空白都能当分隔符；空项过滤掉，不把 "" 当工具名提交。 */
function splitList(text: string): string[] {
  return text
    .split(/[,，、\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function useMasterAgentCreateForm({
  busy,
  onSubmit,
}: {
  busy: boolean
  onSubmit: (input: MasterAgentCreateInput) => void | Promise<void>
}) {
  const t = useMasterT()
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM)
  const [localError, setLocalError] = useState('')
  const [oneLiner, setOneLiner] = useState('')
  const [draftNote, setDraftNote] = useState('')
  // 裸 TextInput 必须给出可见聚焦反馈(G-978007 普查锁):记录当前聚焦字段,换品牌色描边。
  const [focusedField, setFocusedField] = useState<string | null>(null)

  const patch = <K extends keyof CreateForm>(key: K, value: CreateForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  /** 抽屉关闭后复位：新建成功或取消再打开时不能把上一只智能体的内容带进来。 */
  const reset = useCallback(() => {
    setForm(EMPTY_FORM)
    setLocalError('')
    setOneLiner('')
    setDraftNote('')
    setFocusedField(null)
  }, [])

  /** 把「一句话起草」结果落到表单：不碰用户已填的工具/模型，描述与技能跟随草案。 */
  const applySeed = (seed: AgentDraftSeed) => {
    setForm((prev) => ({
      ...prev,
      displayName: seed.displayName,
      role: seed.role,
      description: seed.description,
      systemPrompt: seed.systemPrompt,
      skills: seed.skills.join(', '),
    }))
    setDraftNote(seed.note)
    setLocalError('')
  }

  const submit = async () => {
    if (busy) return
    if (!form.displayName.trim()) {
      setLocalError(t('master.agentsHook.nameRequired'))
      return
    }
    setLocalError('')
    await onSubmit({
      displayName: form.displayName,
      role: form.role,
      description: form.description,
      systemPrompt: form.systemPrompt,
      model: form.model,
      tools: splitList(form.tools),
      skills: splitList(form.skills),
    })
  }

  return {
    applySeed,
    focusedField,
    form,
    localError,
    oneLiner,
    setOneLiner,
    draftNote,
    patch,
    reset,
    setFocusedField,
    submit,
  }
}
