/** 下拉刷新统一入口:先置刷新态,再异步触发加载(错误由 load 自身处理)。 */
export function makeRefreshHandler(setRefreshing: (value: boolean) => void, load: () => unknown): () => void {
  return () => {
    setRefreshing(true)
    void load()
  }
}
