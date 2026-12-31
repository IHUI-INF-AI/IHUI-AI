'use client'

import * as React from 'react'

/**
 * 编辑面板存在未保存修改时注册浏览器原生离开确认，覆盖刷新、关闭标签页/窗口等快捷操作；
 * 站内退出编辑/关闭查看器的确认由 FileViewerDialog 统一处理。
 */
export function useBeforeUnloadGuard(dirty: boolean): void {
  React.useEffect(() => {
    if (!dirty || typeof window === 'undefined') return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [dirty])
}
