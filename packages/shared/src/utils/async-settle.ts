/** 仅当请求序号仍为当前批时落结果,避免旧请求覆盖新状态。 */
export function settleIfCurrent<T>(
  currentSeq: number,
  seq: number,
  next: T | null,
  err: string,
  setData: (next: T | null) => void,
  setError: (err: string) => void,
  setLoading: (loading: boolean) => void,
): void {
  if (currentSeq !== seq) return
  setData(next)
  setError(err)
  setLoading(false)
}
