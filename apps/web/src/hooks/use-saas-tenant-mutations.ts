// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * P1-2.2: SaaS 租户管理 — React Query 变更钩子
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common'

import {
  adminBackupTenant,
  adminCreateTenant,
  adminDeleteBackup,
  adminDeleteTenant,
  adminPauseTenant,
  adminRestoreTenant,
  adminResumeTenant,
} from '@ihui/api-client'

import type {
  BackupDeleteResult,
  TenantActionResult,
  TenantCreateResult,
  TenantForm,
  TenantRestoreBody,
} from '@ihui/api-client'

const SAAS_QUERY_KEYS = ['admin', 'saas'] as const

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: SAAS_QUERY_KEYS })
}

export function useCreateTenant(): UseMutationResult<TenantCreateResult, Error, TenantForm> {
  const qc = useQueryClient()
  const t = useTranslations('saasTenants')
  return useMutation<TenantCreateResult, Error, TenantForm>({
    mutationFn: async (body) => {
      const r = await adminCreateTenant(body)
      if (!r.success) throw new Error(r.error)
      return r.data as TenantCreateResult
    },
    onSuccess: (data) => {
      toast.success(t('created', { slug: data.slug }))
      invalidateAll(qc)
    },
    onError: (e) => toast.error(t('createFailed', { message: toUserFriendlyMessage(e) })),
  })
}

export function usePauseTenant(): UseMutationResult<TenantActionResult, Error, string> {
  const qc = useQueryClient()
  const t = useTranslations('saasTenants')
  return useMutation<TenantActionResult, Error, string>({
    mutationFn: async (slug) => {
      const r = await adminPauseTenant(slug)
      if (!r.success) throw new Error(r.error)
      return r.data as TenantActionResult
    },
    onSuccess: (data) => {
      toast.success(t('paused', { slug: data.slug }))
      invalidateAll(qc)
    },
    onError: (e) => toast.error(t('pauseFailed', { message: toUserFriendlyMessage(e) })),
  })
}

export function useResumeTenant(): UseMutationResult<TenantActionResult, Error, string> {
  const qc = useQueryClient()
  const t = useTranslations('saasTenants')
  return useMutation<TenantActionResult, Error, string>({
    mutationFn: async (slug) => {
      const r = await adminResumeTenant(slug)
      if (!r.success) throw new Error(r.error)
      return r.data as TenantActionResult
    },
    onSuccess: (data) => {
      toast.success(t('resumed', { slug: data.slug }))
      invalidateAll(qc)
    },
    onError: (e) => toast.error(t('resumeFailed', { message: toUserFriendlyMessage(e) })),
  })
}

export function useBackupTenant(): UseMutationResult<TenantActionResult, Error, string> {
  const qc = useQueryClient()
  const t = useTranslations('saasTenants')
  return useMutation<TenantActionResult, Error, string>({
    mutationFn: async (slug) => {
      const r = await adminBackupTenant(slug)
      if (!r.success) throw new Error(r.error)
      return r.data as TenantActionResult
    },
    onSuccess: (data) => {
      toast.success(t('backupCreated', { slug: data.slug }))
      invalidateAll(qc)
    },
    onError: (e) => toast.error(t('backupFailed', { message: toUserFriendlyMessage(e) })),
  })
}

export function useRestoreTenant(): UseMutationResult<
  TenantActionResult,
  Error,
  { slug: string; body?: TenantRestoreBody }
> {
  const qc = useQueryClient()
  const t = useTranslations('saasTenants')
  return useMutation<TenantActionResult, Error, { slug: string; body?: TenantRestoreBody }>({
    mutationFn: async ({ slug, body }) => {
      const r = await adminRestoreTenant(slug, body)
      if (!r.success) throw new Error(r.error)
      return r.data as TenantActionResult
    },
    onSuccess: (data) => {
      toast.success(t('restored', { slug: data.slug }))
      invalidateAll(qc)
    },
    onError: (e) => toast.error(t('restoreFailed', { message: toUserFriendlyMessage(e) })),
  })
}

export function useDeleteTenant(): UseMutationResult<TenantActionResult, Error, string> {
  const qc = useQueryClient()
  const t = useTranslations('saasTenants')
  return useMutation<TenantActionResult, Error, string>({
    mutationFn: async (slug) => {
      const r = await adminDeleteTenant(slug)
      if (!r.success) throw new Error(r.error)
      return r.data as TenantActionResult
    },
    onSuccess: (data) => {
      toast.success(t('deleted', { slug: data.slug }))
      invalidateAll(qc)
    },
    onError: (e) => toast.error(t('deleteFailed', { message: toUserFriendlyMessage(e) })),
  })
}

/** P1-2.2b: 删除指定备份 */
export function useDeleteBackup(): UseMutationResult<
  BackupDeleteResult,
  Error,
  { slug: string; timestamp: string }
> {
  const qc = useQueryClient()
  const t = useTranslations('saasTenants')
  return useMutation<BackupDeleteResult, Error, { slug: string; timestamp: string }>({
    mutationFn: async ({ slug, timestamp }) => {
      const r = await adminDeleteBackup(slug, timestamp)
      if (!r.success) throw new Error(r.error)
      return r.data as BackupDeleteResult
    },
    onSuccess: (data) => {
      toast.success(t('backupDeleted', { timestamp: data.timestamp }))
      // 仅失效备份列表缓存,避免刷新整个租户数据
      qc.invalidateQueries({
        queryKey: ['admin', 'saas', 'tenants', 'backups', data.slug],
      })
    },
    onError: (e) => toast.error(t('backupDeleteFailed', { message: toUserFriendlyMessage(e) })),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
