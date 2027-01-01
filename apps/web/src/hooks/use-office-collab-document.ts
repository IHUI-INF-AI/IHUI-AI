'use client'

/**
 * 办公文档字段级实时协同 hook(2026-12-25 立)。
 *
 * 供 Word / PPT 编辑面板复用:面板把自己的编辑态字段(正文 HTML、图片、表格、批注、幻灯片等)
 * 组成 `fields` 传入,远端补丁经 `onRemoteFields` 回写;本地字段变化后自动发送差异顶层字段。
 *
 * 约定:
 *  - `fields` 必须包含可 JSON 序列化的顶层状态;不要放查找框、当前选中项等纯 UI 临时态;
 *  - 首次挂载的字段快照作为基线,不向外发送(避免把打开文件时的原始编辑态灌进房间);
 *  - 首次心跳同步完成前的本地改动不丢,不会被远端旧快照覆盖,`synced` 转真后立即补发;
 *  - 远端补丁写入前同步抬高对应字段基线,避免回声把同一内容再广播一次。
 */
import * as React from 'react'

import type { OfficeCollabScope } from '@ihui/types'

import { useOfficeCollab, type UseOfficeCollabResult } from './use-office-collab'

export interface UseOfficeCollabDocumentOptions {
  fileId?: string
  scope: OfficeCollabScope
  fields: Record<string, unknown>
  onRemoteFields: (fields: Record<string, unknown>) => void
  /** 远端补丁命中本地已改但尚未上报的字段时触发；对应字段保留本地值，不让远端静默覆盖。 */
  onConflict?: (keys: string[]) => void
  getLocation?: () => { sheetName: string; ref: string } | null
}

export interface UseOfficeCollabDocumentResult extends UseOfficeCollabResult {
  scope: OfficeCollabScope
}

function serializeField(value: unknown): string {
  try {
    return JSON.stringify(value) ?? 'undefined'
  } catch {
    return `__unserializable__:${String(value)}`
  }
}

export function useOfficeCollabDocument(
  options: UseOfficeCollabDocumentOptions,
): UseOfficeCollabDocumentResult {
  const { fileId, scope, fields, onRemoteFields, onConflict, getLocation } = options
  const fieldsRef = React.useRef(fields)
  fieldsRef.current = fields
  const onRemoteFieldsRef = React.useRef(onRemoteFields)
  onRemoteFieldsRef.current = onRemoteFields
  const onConflictRef = React.useRef(onConflict)
  onConflictRef.current = onConflict
  const getLocationRef = React.useRef(getLocation)
  getLocationRef.current = getLocation

  const baselineRef = React.useRef<Map<string, string> | null>(null)

  const handleRemoteState = React.useCallback(
    (remoteScope: OfficeCollabScope, patch: Record<string, unknown>) => {
      if (remoteScope !== scope) return
      const keys = Object.keys(patch)
      if (keys.length === 0) return
      const baseline = baselineRef.current
      const localFields = fieldsRef.current
      const accepted: Record<string, unknown> = {}
      const conflicted: string[] = []
      for (const key of keys) {
        // 本地字段已相对基线变化但还没来得及上报(首次同步前或渲染后副作用尚未执行),
        // 保留本地输入,不让远端旧快照盖回;同步建立后由差异上报把本地值补发出去。
        const localDirty =
          baseline !== null &&
          baseline.has(key) &&
          baseline.get(key) !== serializeField(localFields[key])
        if (localDirty) {
          conflicted.push(key)
          continue
        }
        if (baseline) baseline.set(key, serializeField(patch[key]))
        accepted[key] = patch[key]
      }
      if (conflicted.length > 0) onConflictRef.current?.(conflicted)
      if (Object.keys(accepted).length > 0) onRemoteFieldsRef.current(accepted)
    },
    [scope],
  )

  const collab = useOfficeCollab(fileId, {
    getLocation: () => getLocationRef.current?.() ?? null,
    onRemoteState: handleRemoteState,
    onConflict: (remoteScope, keys) => {
      if (remoteScope === scope) onConflictRef.current?.(keys)
    },
  })

  // 切换文件或格式时清空基线,重新以当前内容作为起点。
  React.useEffect(() => {
    baselineRef.current = null
  }, [fileId, scope])

  React.useEffect(() => {
    const next = new Map<string, string>()
    for (const [key, value] of Object.entries(fields)) {
      next.set(key, serializeField(value))
    }
    const baseline = baselineRef.current
    if (!baseline) {
      baselineRef.current = next
      return
    }
    const patch: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(fields)) {
      if (baseline.get(key) !== next.get(key)) patch[key] = value
    }
    // 远端补丁写入后字段与基线一致;这里只会有真正的本地新增差异。
    if (Object.keys(patch).length === 0) {
      baselineRef.current = next
      return
    }
    if (!collab.synced || !fileId) return
    baselineRef.current = next
    collab.sendState(scope, patch)
  }, [fields, collab.synced, collab.sendState, fileId, scope])

  return { ...collab, scope }
}
