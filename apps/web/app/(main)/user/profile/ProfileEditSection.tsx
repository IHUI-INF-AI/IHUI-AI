'use client'

import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { ProfileEditForm } from './ProfileEditForm'
import { profileSchema, type ProfileForm, type ProfileResponse } from './types'

interface SaveResult {
  ok: boolean
  error?: string
}

interface Props {
  profile?: ProfileResponse['user']
  fallbackNickname?: string
  externalError?: string
  onSave: (values: ProfileForm) => Promise<SaveResult>
}

/**
 * 资料编辑表单按需加载层:把 react-hook-form / zod 校验栈从个人中心首屏入口拆出,
 * 头像、统计、账户信息与用量面板先渲染,编辑区随后并行加载,表单行为保持不变。
 */
export function ProfileEditSection({ profile, fallbackNickname, externalError, onSave }: Props) {
  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema as never),
    defaultValues: {
      nickname: profile?.nickname ?? fallbackNickname ?? '',
      email: profile?.email ?? '',
      phone: profile?.phone ?? '',
      bio: profile?.bio ?? '',
      gender: profile?.gender ?? 0,
    },
  })
  const { reset } = form
  const [saved, setSaved] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState('')

  React.useEffect(() => {
    if (!profile) return
    reset({
      nickname: profile.nickname ?? '',
      email: profile.email ?? '',
      phone: profile.phone ?? '',
      bio: profile.bio ?? '',
      gender: profile.gender ?? 0,
    })
  }, [profile, reset])

  const handleSubmit = async (next: ProfileForm) => {
    setSaved(false)
    setErrorMsg('')
    const result = await onSave(next)
    if (result.ok) setSaved(true)
    else setErrorMsg(result.error ?? '')
  }

  return (
    <ProfileEditForm
      form={form}
      onSubmit={handleSubmit}
      isSubmitting={form.formState.isSubmitting}
      saved={saved}
      errorMsg={errorMsg || externalError || ''}
    />
  )
}
