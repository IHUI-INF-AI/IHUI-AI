// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 健康板块 · 健康档案编辑（身高/出生年/性别/血型/过敏史/慢性病/用药/家族史）。

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Save } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import {
  Input,
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  NativeSelect,
} from '@ihui/ui-react'
import { updateHealthProfile } from '@ihui/api-client'
import { bmiCategory, computeBmi, type HealthProfile, type HealthRecord } from '@ihui/shared/health'

interface ProfileFormProps {
  profile: HealthProfile
  records: HealthRecord[]
  onSaved: () => void
}

const FIELD_CLASS =
  'h-8 w-full rounded-md border border-line-container bg-background px-2 text-xs text-foreground shadow-none outline-none focus:border-line-focus focus-visible:outline-none'

const BMI_KEY = {
  thin: 'bmiThin',
  normal: 'bmiNormal',
  overweight: 'bmiOverweight',
  obese: 'bmiObese',
  unknown: '',
} as const

export function ProfileForm({ profile, records, onSaved }: ProfileFormProps) {
  const t = useTranslations('healthPage')
  const [form, setForm] = React.useState<HealthProfile>(profile)
  const [saving, setSaving] = React.useState(false)

  React.useEffect(() => {
    setForm(profile)
  }, [profile])

  const latestWeight = React.useMemo(() => {
    const ws = records
      .filter((r) => r.metric === 'weight' && typeof r.value === 'number')
      .sort((a, b) => new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime())
    return ws[0]?.value ?? null
  }, [records])

  const bmi = computeBmi(latestWeight, form.heightCm)
  const bmiCat = bmiCategory(bmi)

  const set = <K extends keyof HealthProfile>(key: K, value: HealthProfile[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const save = async () => {
    setSaving(true)
    try {
      const res = await updateHealthProfile({
        heightCm: form.heightCm,
        birthYear: form.birthYear,
        sex: form.sex,
        bloodType: form.bloodType,
        allergies: form.allergies,
        chronicConditions: form.chronicConditions,
        medications: form.medications,
        familyHistory: form.familyHistory,
      })
      if (!res.success) {
        toast.error(res.error || t('profileFailed'))
        return
      }
      toast.success(t('profileSaved'))
      onSaved()
    } catch (e) {
      toast.error(toFriendlyOr(e, t('profileFailed')))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('profileTitle')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-size-caption text-muted-foreground">
            <span>{t('profileHeight')}</span>
            <Input
              type="number"
              className={FIELD_CLASS}
              value={form.heightCm ?? ''}
              onChange={(e) => set('heightCm', e.target.value ? Number(e.target.value) : null)}
            />
          </label>
          <label className="space-y-1 text-size-caption text-muted-foreground">
            <span>{t('profileBirthYear')}</span>
            <Input
              type="number"
              className={FIELD_CLASS}
              value={form.birthYear ?? ''}
              onChange={(e) => set('birthYear', e.target.value ? Number(e.target.value) : null)}
            />
          </label>
          <label className="space-y-1 text-size-caption text-muted-foreground">
            <span>{t('profileSex')}</span>
            <NativeSelect
              className={FIELD_CLASS}
              value={form.sex ?? ''}
              onChange={(e) => set('sex', (e.target.value || null) as HealthProfile['sex'])}
            >
              <option value="">—</option>
              <option value="male">{t('sexMale')}</option>
              <option value="female">{t('sexFemale')}</option>
              <option value="other">{t('sexOther')}</option>
            </NativeSelect>
          </label>
          <label className="space-y-1 text-size-caption text-muted-foreground">
            <span>{t('profileBloodType')}</span>
            <Input
              className={FIELD_CLASS}
              value={form.bloodType ?? ''}
              onChange={(e) => set('bloodType', e.target.value || null)}
            />
          </label>
        </div>

        {bmi !== null ? (
          <div className="rounded-md bg-muted-soft px-2.5 py-1.5 text-xs">
            {t('bmiLabel')} {bmi} · {bmiCat !== 'unknown' ? t(BMI_KEY[bmiCat]) : ''}
          </div>
        ) : null}

        <label className="block space-y-1 text-size-caption text-muted-foreground">
          <span>{t('profileAllergies')}</span>
          <Input
            className={FIELD_CLASS}
            value={form.allergies ?? ''}
            onChange={(e) => set('allergies', e.target.value || null)}
          />
        </label>
        <label className="block space-y-1 text-size-caption text-muted-foreground">
          <span>{t('profileChronic')}</span>
          <Input
            className={FIELD_CLASS}
            value={form.chronicConditions ?? ''}
            onChange={(e) => set('chronicConditions', e.target.value || null)}
          />
        </label>
        <label className="block space-y-1 text-size-caption text-muted-foreground">
          <span>{t('profileMeds')}</span>
          <Input
            className={FIELD_CLASS}
            value={form.medications ?? ''}
            onChange={(e) => set('medications', e.target.value || null)}
          />
        </label>
        <label className="block space-y-1 text-size-caption text-muted-foreground">
          <span>{t('profileFamily')}</span>
          <Input
            className={FIELD_CLASS}
            value={form.familyHistory ?? ''}
            onChange={(e) => set('familyHistory', e.target.value || null)}
          />
        </label>

        <div className="flex justify-end">
          <Button size="sm" disabled={saving} onClick={() => void save()}>
            {saving ? (
              <Loading iconOnly size="md" className="h-3.5 w-3.5" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            {t('profileSave')}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
