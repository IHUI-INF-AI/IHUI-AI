// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AppSpec 渲染上下文：编辑态/公开态、权限、数据区共用。

'use client'

import * as React from 'react'
import type {
  GenAppApiCollection,
  GenAppApiRecord,
  GenAppAsset,
  GenAppDetail,
  GenAppMode,
} from './types'
import {
  createRecord,
  getGenAppAssetUrl,
  getPublicGenAppAssetUrl,
  listExternalRequests,
  listPublicRecords,
  listRecords,
  proxyExternal,
  requestExternal,
  reviewRecord,
  submitPublicRecord,
  updateOwnRecord as updateOwnRecordApi,
  updatePublicRecord,
  uploadGenAppAsset,
} from './client'

export interface GenAppRenderContextValue {
  app: GenAppDetail
  mode: GenAppMode
  role: 'owner' | 'data_manager' | 'visitor'
  canManage: boolean
  collections: GenAppApiCollection[]
  collectionMap: Map<string, GenAppApiCollection>
  reloadKey: number
  refresh: () => void
  listCollectionRecords: (
    collectionKey: string,
    options?: { status?: string; page?: number; pageSize?: number },
  ) => Promise<{ items: GenAppApiRecord[]; total: number; canManage: boolean }>
  submitCollectionRecord: (
    collectionKey: string,
    data: Record<string, unknown>,
  ) => Promise<GenAppApiRecord>
  updateOwnRecord: (
    collectionKey: string,
    recordId: string,
    data: Record<string, unknown>,
  ) => Promise<GenAppApiRecord>
  reviewCollectionRecord: (
    recordId: string,
    input: { status: 'approved' | 'rejected' | 'pending' | 'cancelled'; reason?: string },
  ) => Promise<GenAppApiRecord>
  requestExternalFetch: (input: {
    blockId: string
    url: string
    method?: string
    body?: string
    contentType?: string
  }) => Promise<{ status: number; contentType: string; body: string }>
  uploadAsset: (file: File) => Promise<GenAppAsset>
  resolveAssetUrl: (assetId: string) => Promise<string>
}

const GenAppRenderContext = React.createContext<GenAppRenderContextValue | null>(null)

export function useGenAppRender(): GenAppRenderContextValue {
  const ctx = React.useContext(GenAppRenderContext)
  if (!ctx) throw new Error('useGenAppRender 必须在 GenAppRenderProvider 内使用')
  return ctx
}

export function GenAppRenderProvider({
  app,
  mode,
  role,
  collections,
  children,
}: {
  app: GenAppDetail
  mode: GenAppMode
  role: 'owner' | 'data_manager' | 'visitor'
  collections: GenAppApiCollection[]
  children: React.ReactNode
}) {
  const [reloadKey, setReloadKey] = React.useState(0)
  const collectionMap = React.useMemo(
    () => new Map(collections.map((collection) => [collection.key, collection])),
    [collections],
  )
  const canManage = mode === 'edit' || role === 'owner' || role === 'data_manager'

  const refresh = React.useCallback(() => setReloadKey((key) => key + 1), [])

  const listCollectionRecords = React.useCallback(
    async (
      collectionKey: string,
      options: { status?: string; page?: number; pageSize?: number } = {},
    ) => {
      if (mode === 'edit') {
        const result = await listRecords(app.id, {
          collection: collectionKey,
          ...options,
        })
        return {
          items: result.items,
          total: result.total,
          canManage: result.canManage ?? canManage,
        }
      }
      if (role === 'owner' || role === 'data_manager') {
        // 管理方在公开页也走编辑态接口，才能看到全部记录与做审核。
        const result = await listRecords(app.id, { collection: collectionKey, ...options })
        return { items: result.items, total: result.total, canManage: true }
      }
      const result = await listPublicRecords(app.shortCode, collectionKey, options)
      return { items: result.items, total: result.total, canManage: false }
    },
    [app.id, app.shortCode, canManage, mode, role],
  )

  const submitCollectionRecord = React.useCallback(
    async (collectionKey: string, data: Record<string, unknown>) => {
      if (mode === 'edit') {
        return createRecord(app.id, { collection: collectionKey, data })
      }
      return submitPublicRecord(app.shortCode, collectionKey, data)
    },
    [app.id, app.shortCode, mode],
  )

  const updateOwnRecord = React.useCallback(
    async (collectionKey: string, recordId: string, data: Record<string, unknown>) => {
      if (mode === 'edit') {
        return updateOwnRecordApi(app.id, recordId, data)
      }
      return updatePublicRecord(app.shortCode, collectionKey, recordId, data)
    },
    [app.id, app.shortCode, mode],
  )

  const reviewCollectionRecord = React.useCallback(
    async (
      recordId: string,
      input: { status: 'approved' | 'rejected' | 'pending' | 'cancelled'; reason?: string },
    ) => {
      return reviewRecord(app.id, recordId, input)
    },
    [app.id],
  )

  const requestExternalFetch = React.useCallback(
    async (input: {
      blockId: string
      url: string
      method?: string
      body?: string
      contentType?: string
    }) => {
      // 当前公开页访客没有管理方权限，发起请求会被 API 拒绝；这里先给出明确文案，
      // 避免把 404 当成“网络错误”吞掉。编辑态 owner/data_manager 才能走确认链路。
      if (mode !== 'edit' && role === 'visitor') {
        throw new Error('公开页访客不能直接发起外网请求，请由应用管理方在编辑态使用')
      }
      const created = await requestExternal(app.id, {
        blockId: input.blockId,
        url: input.url,
        method: input.method ?? 'GET',
      })
      const deadline = Date.now() + 45_000
      while (Date.now() < deadline) {
        await new Promise((resolve) => window.setTimeout(resolve, 1200))
        const requests = await listExternalRequests(app.id)
        const current = requests.find((item) => item.id === created.id)
        if (current?.status === 'rejected') throw new Error('管理方拒绝了这次外网请求')
        if (current?.status === 'approved') {
          return proxyExternal(app.id, created.id, {
            url: input.url,
            method: input.method ?? 'GET',
            body: input.body,
          })
        }
      }
      throw new Error('管理方未在时限内确认，外网请求已自动拒绝')
    },
    [app.id, mode, role],
  )

  const uploadAsset = React.useCallback(
    async (file: File) => {
      const visitorAllowed = mode === 'public' && role === 'visitor' && app.status === 'published'
      if (!canManage && !visitorAllowed) throw new Error('当前页面不允许上传文件')
      return uploadGenAppAsset(app.id, file)
    },
    [app.id, app.status, canManage, mode, role],
  )

  const resolveAssetUrl = React.useCallback(
    async (assetId: string) => {
      const result =
        mode === 'edit' || role === 'owner' || role === 'data_manager'
          ? await getGenAppAssetUrl(app.id, assetId)
          : await getPublicGenAppAssetUrl(app.shortCode, assetId)
      return result.url
    },
    [app.id, app.shortCode, mode, role],
  )

  const value = React.useMemo<GenAppRenderContextValue>(
    () => ({
      app,
      mode,
      role,
      canManage,
      collections,
      collectionMap,
      reloadKey,
      refresh,
      listCollectionRecords,
      submitCollectionRecord,
      updateOwnRecord,
      reviewCollectionRecord,
      requestExternalFetch,
      uploadAsset,
      resolveAssetUrl,
    }),
    [
      app,
      mode,
      role,
      canManage,
      collections,
      collectionMap,
      reloadKey,
      refresh,
      listCollectionRecords,
      submitCollectionRecord,
      updateOwnRecord,
      reviewCollectionRecord,
      requestExternalFetch,
      uploadAsset,
      resolveAssetUrl,
    ],
  )

  return <GenAppRenderContext.Provider value={value}>{children}</GenAppRenderContext.Provider>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
