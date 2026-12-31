import { useCallback, useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  OFFICE_PREVIEW_ZOOM_DEFAULT,
  clampOfficePreviewZoom,
  normalizeOfficePreviewZoom,
  officePreviewZoomStorageKey,
  type OfficePreviewZoomKind,
} from '@ihui/shared/utils/office-preview-zoom'

export interface OfficePreviewZoomController {
  readonly zoom: number
  readonly setZoom: (value: number | ((current: number) => number)) => void
  /** 当前文件的缩放记忆已读完（读完前不写回，避免把默认 100% 覆盖掉上次记住的比例）。 */
  readonly hydrated: boolean
}

/**
 * 只读预览缩放状态 + 按文件记忆（AsyncStorage，键与 Web localStorage 同一份规则）。
 * 缩放一律走共享 clamp（40%–200%、两位小数）；组件卸载/切换文件后回读该文件上次记住的比例。
 */
export function useOfficePreviewZoom(
  kind: OfficePreviewZoomKind,
  fileKey: string,
): OfficePreviewZoomController {
  const storageKey = officePreviewZoomStorageKey(kind, fileKey)
  const [zoom, setZoomState] = useState(OFFICE_PREVIEW_ZOOM_DEFAULT)
  const [hydratedKey, setHydratedKey] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setHydratedKey(null)
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        if (cancelled) return
        setZoomState(normalizeOfficePreviewZoom(raw))
        setHydratedKey(storageKey)
      })
      .catch(() => {
        if (cancelled) return
        setZoomState(OFFICE_PREVIEW_ZOOM_DEFAULT)
        setHydratedKey(storageKey)
      })
    return () => {
      cancelled = true
    }
  }, [storageKey])

  useEffect(() => {
    if (hydratedKey !== storageKey) return
    AsyncStorage.setItem(storageKey, String(zoom)).catch(() => {
      /* 存储不可用时只丢记忆，不影响本次缩放 */
    })
  }, [zoom, hydratedKey, storageKey])

  const setZoom = useCallback((value: number | ((current: number) => number)) => {
    setZoomState((current) =>
      clampOfficePreviewZoom(typeof value === 'function' ? value(current) : value),
    )
  }, [])

  return { zoom, setZoom, hydrated: hydratedKey === storageKey }
}
