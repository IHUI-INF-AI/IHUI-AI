import type { QueryClient } from '@tanstack/react-query'
import { LIBRARY_QUERY_KEY } from './agent-library-types'

/** 构造技能/子代理库保存后的刷新处理器：通知父级保存并让库查询失效重取。 */
export function makeLibraryRefreshHandler(qc: QueryClient, onSaved: () => void): () => void {
  return () => {
    onSaved()
    void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
  }
}
