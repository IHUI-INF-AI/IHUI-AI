// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * 生成式 UI 规格生成的流式传输口。
 *
 * 为什么在共享层留一个返回原始 Response 的函数：
 * - SSE 要拿到 response.body 的逐段 reader，`fetchApi` 只解析 JSON，做不到；
 * - 端内页面不得裸 fetch（守门 73），所以裸 fetch 必须收敛到 @ihui/api-client 这个唯一通道。
 */
import { getToken } from '../client.js'

export async function openGenUiSpecStream(
  prompt: string,
  signal?: AbortSignal,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  return fetch('/api/gen-ui/generate-spec/stream', {
    method: 'POST',
    headers,
    body: JSON.stringify({ prompt }),
    credentials: 'include',
    signal,
  })
}
