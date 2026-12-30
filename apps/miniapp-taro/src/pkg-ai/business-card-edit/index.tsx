// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 名片新建/编辑(小程序)—— 字段与 Web `/business-card/edit` 逐项对齐:
 * name/title/company/phone/email/wechat/address/avatar/intro/template。
 * 写入口与 Web 相同:`POST /api/business-card/me`(按登录用户 upsert)。
 */
import { rpx } from '@/utils/rpx'
import { BUSINESS_CARD_TEMPLATES } from '@ihui/types'
import { asString as textOf } from '@ihui/shared/utils/trim-string'
import { updateFieldValue } from '@ihui/shared/utils/form-field'
import { useEffect, useState } from 'react'
import { View, Text } from '@tarojs/components'
import { Button as SharedButton } from '@ihui/ui-native'
import { FormPicker } from '@/components/FormPicker'
import { FocusInput, FocusTextarea } from '@/components/FocusField'
import Taro, { useRouter } from '@tarojs/taro'
import * as api from '@/api'
import { useI18n } from '@/i18n'
import ThemeRoot from '@/components/ThemeRoot'
import BackChevron from '@/components/BackChevron'
import { onToast } from '@/host/on-toast'

type FormState = {
  name: string
  title: string
  company: string
  phone: string
  email: string
  wechat: string
  address: string
  avatar: string
  intro: string
  template: string
}

const EMPTY_FORM: FormState = {
  name: '',
  title: '',
  company: '',
  phone: '',
  email: '',
  wechat: '',
  address: '',
  avatar: '',
  intro: '',
  template: 'minimal',
}

const TEMPLATE_VALUES = BUSINESS_CARD_TEMPLATES

export default function BusinessCardEditPage() {
  const { t } = useI18n()
  const router = useRouter()
  const editId = router.params.id ? decodeURIComponent(router.params.id) : ''
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [loading, setLoading] = useState(Boolean(editId))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!editId) return
    let alive = true
    void (async () => {
      try {
        const row = await api.getBusinessCardById(editId)
        if (!alive) return
        setForm({
          name: textOf(row.name),
          title: textOf(row.title),
          company: textOf(row.company),
          phone: textOf(row.phone),
          email: textOf(row.email),
          wechat: textOf(row.wechat),
          address: textOf(row.address),
          avatar: textOf(row.avatar),
          intro: textOf(row.intro),
          template: textOf(row.template) || 'minimal',
        })
      } catch {
        onToast(t('businessCardEditor.loadFailed'), { kind: 'error' })
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [editId, t])

  const onSave = async () => {
    if (saving) return
    if (!form.name.trim()) {
      onToast(t('businessCardEditor.nameRequired'), { kind: 'error' })
      return
    }
    setSaving(true)
    try {
      const body: Record<string, unknown> = { template: form.template }
      for (const key of [
        'name',
        'title',
        'company',
        'phone',
        'email',
        'wechat',
        'address',
        'avatar',
      ] as const) {
        const value = form[key].trim()
        body[key] = value || undefined
      }
      body.intro = form.intro.trim() || undefined
      await api.updateBusinessCard(body)
      onToast(editId ? t('businessCardEditor.updated') : t('businessCardEditor.created'), {
        kind: 'success',
      })
      setTimeout(() => {
        Taro.navigateBack()
      }, 400)
    } catch {
      onToast(t('businessCardEditor.saveFailed'), { kind: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const templateIndex = Math.max(
    0,
    TEMPLATE_VALUES.indexOf(form.template as (typeof TEMPLATE_VALUES)[number]),
  )
  const templateLabels = [
    t('businessCardEditor.templateMinimal'),
    t('businessCardEditor.templateBusiness'),
    t('businessCardEditor.templateCreative'),
  ]

  return (
    <ThemeRoot>
      <View className="min-h-screen bg-background">
        <View className="flex items-center gap-md px-lg py-md">
          <BackChevron onTap={() => Taro.navigateBack()} label={t('common.back')} />
          <Text className="text-title font-semibold text-foreground">
            {editId ? t('businessCardEditor.editTitle') : t('businessCardEditor.createTitle')}
          </Text>
        </View>

        {loading ? (
          <View className="p-lg">
            <Text className="text-body text-muted-foreground">{t('common.loading')}</Text>
          </View>
        ) : (
          <View className="p-lg flex flex-col gap-md">
            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldName')}
              </Text>
              <FocusInput
                className="h-xl rounded-md border border-line-container px-md text-body bg-card"
                value={form.name}
                placeholder={t('businessCardEditor.fieldNamePlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'name', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldTitle')}
              </Text>
              <FocusInput
                className="h-xl rounded-md border border-line-container px-md text-body bg-card"
                value={form.title}
                placeholder={t('businessCardEditor.fieldTitlePlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'title', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldCompany')}
              </Text>
              <FocusInput
                className="h-xl rounded-md border border-line-container px-md text-body bg-card"
                value={form.company}
                placeholder={t('businessCardEditor.fieldCompanyPlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'company', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldPhone')}
              </Text>
              <FocusInput
                className="h-xl rounded-md border border-line-container px-md text-body bg-card"
                type="number"
                value={form.phone}
                placeholder={t('businessCardEditor.fieldPhonePlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'phone', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldEmail')}
              </Text>
              <FocusInput
                className="h-xl rounded-md border border-line-container px-md text-body bg-card"
                value={form.email}
                placeholder={t('businessCardEditor.fieldEmailPlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'email', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldWechat')}
              </Text>
              <FocusInput
                className="h-xl rounded-md border border-line-container px-md text-body bg-card"
                value={form.wechat}
                placeholder={t('businessCardEditor.fieldWechatPlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'wechat', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldAddress')}
              </Text>
              <FocusInput
                className="h-xl rounded-md border border-line-container px-md text-body bg-card"
                value={form.address}
                placeholder={t('businessCardEditor.fieldAddressPlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'address', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldAvatar')}
              </Text>
              <FocusInput
                className="h-xl rounded-md border border-line-container px-md text-body bg-card"
                value={form.avatar}
                placeholder={t('businessCardEditor.fieldAvatarPlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'avatar', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldBio')}
              </Text>
              <FocusTextarea
                className="h-4xl rounded-md border border-line-container p-md text-body bg-card"
                value={form.intro}
                placeholder={t('businessCardEditor.fieldBioPlaceholder')}
                onInput={(e) => updateFieldValue(setForm, 'intro', e.detail.value)}
              />
            </View>

            <View className="flex flex-col gap-xs">
              <Text className="text-label text-muted-foreground">
                {t('businessCardEditor.fieldTemplate')}
              </Text>
              <FormPicker
                mode="selector"
                range={templateLabels}
                value={templateIndex}
                onChange={(e) =>
                  updateFieldValue(
                    setForm,
                    'template',
                    TEMPLATE_VALUES[Number(e.detail.value)] ?? 'minimal',
                  )
                }
              >
                <View className="h-xl ui-control rounded-md border border-line-container px-md flex items-center text-body bg-card">
                  {templateLabels[templateIndex]}
                </View>
              </FormPicker>
            </View>

            <SharedButton
              size="auto"
              variant="bare"
              hoverClass="opacity-60"
              className="rounded-md bg-cta text-cta-foreground text-title"
              loading={saving}
              disabled={saving}
              onClick={() => void onSave()}
              style={{ height: rpx(80) }}
            >
              {t('businessCardEditor.save')}
            </SharedButton>
          </View>
        )}
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
