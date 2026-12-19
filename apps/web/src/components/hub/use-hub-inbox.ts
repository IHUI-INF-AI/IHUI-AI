// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 个人中枢面板的数据层(2026-11-30 立,个人智能体批次 1c)。
//
// 与工单面板同法:react-query 轮询 + 接口一律走 @ihui/api-client,组件里不裸 fetch。
// 三态纪律照旧:读失败但已有旧数据时保留列表,只挂横幅,绝不把"读失败"画成"空"。
//
// 轮询比工单面板慢一档(20s):中枢读的是库里投影后的工作项,不是引擎内存快照,
// 没必要跟引擎同频;人手动提交后会 invalidate,即时性靠动作兜,不靠高频轮询。

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getHubInbox, markHubItemRead, sendHubTurn, syncHubInbox } from '@ihui/api-client'
import type { HubTurnInput, HubTurnResult } from '@ihui/api-client'
import { classifyReadFailure, type ReadFailure } from '@/lib/read-failure'

export const HUB_INBOX_POLL_MS = 20_000

export { httpStatusOf as hubHttpStatus } from '@/lib/read-failure'

export type HubReadFailure = ReadFailure

export function useHubInbox() {
  const query = useQuery({
    queryKey: ['hub', 'inbox'],
    queryFn: getHubInbox,
    refetchInterval: HUB_INBOX_POLL_MS,
    refetchIntervalInBackground: false,
    retry: false,
  })
  const failure = query.error ? classifyReadFailure(query.error) : null
  return { ...query, failure }
}

/** 手动同步:读引擎面板 → 幂等投影。成功后整片 ['hub'] 失效。 */
export function useHubSyncInbox() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => syncHubInbox(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['hub'] })
    },
  })
}

/** 统一入口:一句话交给中枢。成功后收件箱立即刷新。 */
export function useHubTurn() {
  const queryClient = useQueryClient()
  return useMutation<HubTurnResult, unknown, HubTurnInput>({
    mutationFn: (input) => sendHubTurn(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['hub'] })
    },
  })
}

/** 标记已读。只改未读点,不改档位;失败时不改列表(下一次轮询会自洽)。 */
export function useHubMarkRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (itemId: string) => markHubItemRead(itemId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['hub'] })
    },
  })
}
