// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * AI 生涯指导页 — 承载器。
 *
 * 渲染体走共享屏 AiCareerScreen(与 RN、小程序同一份):问卷卡片 + 提交 + 建议正文 + PDF/Word/PPT 导出。
 * 本端只保留:8 题问卷定义(Web 版比移动端问卷短,只问 school/classLevel/scoreRange/
 * languageDifficulty/scienceCharacteristics/learningObstacle/hobbies/target)、取数与导出下载。
 *
 * 与旧页的差异:导出从下拉菜单改成格式 chips(共享屏形态,同样三档,少一次点开);其余信息一致。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { getCareerAdvice, exportCareerReport } from '@ihui/api-client'
import {
  AiCareerScreen,
  type AiCareerFieldKey,
  type AiCareerFormData,
  type AiCareerQuestion,
  type AiCareerReportFormat,
} from '@ihui/rn-app/pilot'

const EMPTY_FORM: AiCareerFormData = {
  school: '',
  classLevel: '',
  scoreRange: '',
  languageDifficulty: '',
  scienceCharacteristics: '',
  learningObstacle: '',
  hobbies: '',
  target: '',
  personality: '',
  extraTime: '',
  pressureTolerance: '',
  learningGoal: '',
  personalityTest1: '',
  personalityTest2: '',
  personalityTest3: '',
  personalityTest4: '',
  personalityTest5: '',
}

/** Web 问卷的题干/占位/选项键(选项与占位文案来自 web 消息文件,键必须字面量才能过 next-intl 类型) */
const QUESTION_SPECS = [
  { key: 'school', required: true },
  { key: 'classLevel', required: true },
  { key: 'scoreRange', required: true },
  { key: 'languageDifficulty', required: true },
  { key: 'scienceCharacteristics', required: false },
  { key: 'learningObstacle', required: true },
  { key: 'hobbies', required: false },
  { key: 'target', required: true },
] as const satisfies ReadonlyArray<{ key: AiCareerFieldKey; required: boolean }>

export default function AICareerPage() {
  const router = useRouter()
  const t = useTranslations('aiCareerPage')
  const tRoot = useTranslations()
  const [form, setForm] = React.useState<AiCareerFormData>(EMPTY_FORM)
  const [submitting, setSubmitting] = React.useState(false)
  const [result, setResult] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [format, setFormat] = React.useState<AiCareerReportFormat>('pdf')
  const [exporting, setExporting] = React.useState(false)

  const questions = React.useMemo<AiCareerQuestion[]>(() => {
    const toOptions = (arr: string[]) => arr.map((opt) => ({ label: opt, value: opt }))
    return [
      {
        key: 'school',
        title: t('fields.school'),
        required: true,
        type: 'choice',
        section: 'basic',
        options: toOptions(t.raw('options.school') as string[]),
      },
      {
        key: 'classLevel',
        title: t('fields.classLevel'),
        required: true,
        type: 'choice',
        section: 'basic',
        options: toOptions(t.raw('options.classLevel') as string[]),
      },
      {
        key: 'scoreRange',
        title: t('fields.scoreRange'),
        required: true,
        type: 'input',
        section: 'basic',
        placeholder: t('fields.scoreRangePlaceholder'),
        maxLength: 100,
      },
      {
        key: 'languageDifficulty',
        title: t('fields.languageDifficulty'),
        required: true,
        type: 'choice',
        section: 'basic',
        options: toOptions(t.raw('options.difficulty') as string[]),
      },
      {
        key: 'scienceCharacteristics',
        title: t('fields.scienceCharacteristics'),
        required: false,
        type: 'textarea',
        section: 'basic',
        placeholder: t('fields.scienceCharacteristicsPlaceholder'),
        maxLength: 500,
      },
      {
        key: 'learningObstacle',
        title: t('fields.learningObstacle'),
        required: true,
        type: 'choice',
        section: 'basic',
        options: toOptions(t.raw('options.obstacle') as string[]),
      },
      {
        key: 'hobbies',
        title: t('fields.hobbies'),
        required: false,
        type: 'input',
        section: 'basic',
        placeholder: t('fields.hobbiesPlaceholder'),
        maxLength: 100,
      },
      {
        key: 'target',
        title: t('fields.target'),
        required: true,
        type: 'input',
        section: 'basic',
        placeholder: t('fields.targetPlaceholder'),
        maxLength: 100,
      },
    ]
  }, [t])

  const onSelectOption = (key: AiCareerFieldKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setError(null)
  }
  const onInputChange = (key: AiCareerFieldKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }))
    setError(null)
  }

  const canSubmit = QUESTION_SPECS.every((spec) => !spec.required || form[spec.key].trim())

  const onSubmit = async () => {
    if (!canSubmit) return
    setSubmitting(true)
    setResult('')
    setError(null)
    try {
      const r = await getCareerAdvice({
        school: form.school,
        classLevel: form.classLevel,
        scoreRange: form.scoreRange,
        languageDifficulty: form.languageDifficulty,
        scienceCharacteristics: form.scienceCharacteristics,
        learningObstacle: form.learningObstacle,
        hobbies: form.hobbies,
        target: form.target,
      })
      if (!r.success) {
        setError(r.error || t('result.failed'))
        return
      }
      setResult(r.data.content)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('result.failed'))
    } finally {
      setSubmitting(false)
    }
  }

  const onExport = async () => {
    if (!result) {
      toast.error(t('export.empty'))
      return
    }
    setExporting(true)
    try {
      const resp = await exportCareerReport({
        school: form.school,
        classLevel: form.classLevel,
        scoreRange: form.scoreRange,
        languageDifficulty: form.languageDifficulty,
        scienceCharacteristics: form.scienceCharacteristics,
        learningObstacle: form.learningObstacle,
        hobbies: form.hobbies,
        target: form.target,
        format,
        content: result,
      })
      if (!resp.ok) {
        toast.error(t('export.failed'))
        return
      }
      const blob = await resp.blob()
      const url = URL.createObjectURL(blob)
      const cd = resp.headers.get('Content-Disposition') ?? ''
      const match = /filename="?([^";]+)"?/.exec(cd)
      const ext = format === 'pdf' ? 'pdf' : format === 'word' ? 'docx' : 'pptx'
      const filename = match?.[1] ?? `ai-career-report.${ext}`
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(t('export.success'))
    } catch {
      toast.error(t('export.failed'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <AiCareerScreen
      t={tRoot}
      titleText={t('title')}
      subtitleText={t('subtitle')}
      submitLabel={t('submit')}
      resultTitle={t('result.title')}
      exportLabel={t('export.button')}
      questions={questions}
      formData={form}
      error={error}
      submitting={submitting}
      onSelectOption={onSelectOption}
      onInputChange={onInputChange}
      onSubmit={() => void onSubmit()}
      onBack={() => router.back()}
      result={result || undefined}
      format={format}
      onFormatChange={setFormat}
      onExport={result ? () => void onExport() : undefined}
      exporting={exporting}
      submitDisabled={!canSubmit}
    />
  )
}
