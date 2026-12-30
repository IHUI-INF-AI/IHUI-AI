// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n, t } from '@/i18n'
import { logger } from '@/utils/logger'
import { View, Text } from '@tarojs/components'
import { FocusInput } from '@/components/FocusField'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState, useCallback, useEffect, useRef } from 'react'
import { useUiField } from '@/lib/ui-field-registry'
import { updateUserNickname, getProfile } from '@/api'
import { useAuthReadyGate } from '@/hooks/use-auth-ready-gate'
import ThemeRoot from '@/components/ThemeRoot'
import './nickname.css'
import { onToast } from '@/host/on-toast'
import { Button as SharedButton } from '@ihui/ui-native'

const MIN_LENGTH = 2
const MAX_LENGTH = 20
// 允许:中文 / 字母 / 数字 / 下划线,禁止其他特殊符号
const VALID_REG = /^[\u4e00-\u9fa5A-Za-z0-9_]+$/
const RANDOM_POOL = [
  t('userNickname.r1'),
  t('userNickname.r2'),
  t('userNickname.r3'),
  t('userNickname.r4'),
  t('userNickname.r5'),
  t('userNickname.r6'),
  t('userNickname.r7'),
  t('userNickname.r8'),
  t('userNickname.r9'),
  t('userNickname.r10'),
]

export default function Nickname() {
  const { t } = useI18n()
  const gate = useAuthReadyGate()
  const tt = useCallback((k: string, fb: string) => (t(k) === k ? fb : t(k)), [t])
  const [nickname, setNickname] = useState('')
  const [original, setOriginal] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // 昵称保存成功后的延迟返回定时器:存引用以便卸载时取消,否则用户自行返回会多退一层页面
  const navigateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current)
    },
    [],
  )
  // AI 操控通道(2026-09-21):昵称输入框交出它已绑定的 setter(onInput={onInput} 内部同样 setNickname);
  // 保存按钮不注册,由用户自己点。
  useUiField({
    kind: 'input',
    label: t('user.nickname.newNickname'),
    placeholder: t('user.nickname.nicknamePlaceholder'),
    readValue: () => nickname,
    setValue: setNickname,
  })

  const load = useCallback(async () => {
    try {
      const profile = await getProfile()
      const name = profile.nickname || ''
      setNickname(name)
      setOriginal(name)
    } catch (e) {
      logger.error('user/nickname', t('userNickname.q1'), e)
      onToast(t('common.failed'), { kind: 'error' })
    }
  }, [t])

  useDidShow(() => {
    // G-933 冷启动门控:GET /user/profile(checkAuth)需鉴权,落定前不发
    gate.waitUntilReady(() => {
      void load()
    })
  })

  const onInput = (e: { detail: { value: string } }) => {
    setNickname((e.detail.value || '').slice(0, MAX_LENGTH))
  }

  const fillRandom = () => {
    const pick = RANDOM_POOL[Math.floor(Math.random() * RANDOM_POOL.length)]
    setNickname(pick ?? '')
  }

  const validate = (val: string): string => {
    const v = val.trim()
    if (!v) return tt('user.nickname.enterNickname', '请输入昵称')
    if (v.length < MIN_LENGTH)
      return tt('user.nickname.tooShort', `昵称不能少于${MIN_LENGTH}个字符`)
    if (v.length > MAX_LENGTH)
      return tt('user.nickname.maxLength', `昵称不能超过${MAX_LENGTH}个字符`)
    if (!VALID_REG.test(v)) return tt('user.nickname.invalidChar', '昵称仅支持中英文、数字和下划线')
    if (original && v === original) return tt('user.nickname.sameAsCurrent', '新昵称与当前昵称相同')
    return ''
  }

  async function onSubmit() {
    const err = validate(nickname)
    if (err) {
      onToast(err, { kind: 'info' })
      return
    }
    setSubmitting(true)
    try {
      await updateUserNickname(nickname.trim())
      onToast(t('user.nickname.saveSuccess'), { kind: 'success' })
      navigateTimerRef.current = setTimeout(() => Taro.navigateBack(), 800)
    } catch (e) {
      logger.error('user/nickname', t('userNickname.q2'), e)
      onToast(t('common.failed'), { kind: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  const err = validate(nickname)
  const canSubmit = !err && !submitting

  return (
    <ThemeRoot>
      <View className="nick-page">
        <View className="nick-card">
          <View className="nick-row">
            <Text className="nick-label">{t('user.nickname.current')}</Text>
            <Text className="nick-value">{original || t('user.profile.notSet')}</Text>
          </View>
        </View>

        <View className="nick-card">
          <View className="nick-input-head">
            <Text className="nick-label">{t('user.nickname.newNickname')}</Text>
            <Text className="nick-count">
              {nickname.length}/{MAX_LENGTH}
            </Text>
          </View>
          <FocusInput
            className="nick-input"
            type="text"
            maxlength={MAX_LENGTH}
            placeholder={t('user.nickname.nicknamePlaceholder')}
            placeholderClass="nick-placeholder"
            value={nickname}
            onInput={onInput}
          />
          <SharedButton
            size="auto"
            variant="bare"
            className="nick-random"
            hoverClass="opacity-60"
            onClick={fillRandom}
          >
            <Text className="nick-random-text">
              {tt('user.nickname.randomNickname', '🎲 随机推荐昵称')}
            </Text>
          </SharedButton>
        </View>

        <View className="nick-rules">
          <Text className="nick-rules-title">{tt('user.nickname.rulesTitle', '昵称规则')}</Text>
          <Text className="nick-rules-line">
            • {tt('user.nickname.ruleLength', `${MIN_LENGTH}-${MAX_LENGTH} 个字符`)}
          </Text>
          <Text className="nick-rules-line">
            • {tt('user.nickname.ruleChar', '支持中英文、数字')}
          </Text>
          <Text className="nick-rules-line">
            • {tt('user.nickname.ruleSymbol', '禁止特殊符号')}
          </Text>
        </View>

        <SharedButton
          size="auto"
          variant="bare"
          hoverClass="opacity-60"
          className={`nick-submit${canSubmit ? '' : ' disabled'}`}
          disabled={!canSubmit}
          onClick={onSubmit}
        >
          {submitting ? tt('user.nickname.saving', '保存中…') : t('user.nickname.save')}
        </SharedButton>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
