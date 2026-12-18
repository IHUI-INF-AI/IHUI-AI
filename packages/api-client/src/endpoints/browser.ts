// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览器降级 API 端点(2026-07-22 立,P1 WorkPanel iframe 降级)
 *
 * 用于:
 *  - 前端 iframe 加载失败 → 探测是否可嵌入(/probe)
 *  - 不可嵌入 → 调截图 API 获取 base64(/screenshot)
 */

import type { ApiResult } from '@ihui/types'

import { fetchApi, fetchWithAuthRefresh } from '../client.js'

/** 截图请求(契约与 @ihui/types ScreenshotRequest 一致) */
export interface ScreenshotRequest {
  url: string
  width?: number
  height?: number
  fullPage?: boolean
  waitUntil?: 'none' | 'dom' | 'load' | 'networkidle'
  timeout?: number
}

/** 截图响应(契约与 @ihui/types ScreenshotResponse 一致) */
export interface ScreenshotResponse {
  /** base64 编码的 PNG 截图(不含 data: 前缀) */
  screenshot: string
  /** 页面标题 */
  title: string
  /** 最终 URL(可能因重定向变化) */
  url: string
  /** 是否可 iframe 嵌入(true=可以,false=需要用截图模式) */
  canEmbed: boolean
  /** 截图时间戳 */
  capturedAt: number
}

/** URL 嵌入探测响应 */
export interface ProbeEmbedResponse {
  url: string
  canEmbed: boolean
}

/**
 * 对指定 URL 截图(经 api 层转发到 ai-service Playwright)。
 * 用于 iframe 加载失败时的降级展示。
 */
export async function takeScreenshot(
  req: ScreenshotRequest,
): Promise<ApiResult<ScreenshotResponse>> {
  return fetchApi<ScreenshotResponse>('/api/browser/screenshot', {
    method: 'POST',
    body: JSON.stringify(req),
  })
}

/**
 * 探测 URL 是否可 iframe 嵌入(检查 X-Frame-Options / CSP frame-ancestors)。
 * 用于 iframe 加载前预判是否需要直接走截图模式。
 */
export async function probeEmbed(url: string): Promise<ApiResult<ProbeEmbedResponse>> {
  return fetchApi<ProbeEmbedResponse>('/api/browser/probe', {
    method: 'POST',
    body: JSON.stringify({ url }),
  })
}

/**
 * 构建"同源嵌入代理"iframe URL(2026-09-02 立,WorkPanel 真实内嵌)。
 * 相对路径即可:web dev/prod-server 均有 /api/* → 8802 的同源转发,
 * 避免硬编码端口导致部署环境(反代/隧道)下失效。
 */
export function buildEmbedProxyUrl(targetUrl: string): string {
  return `/api/embed-proxy/raw?url=${encodeURIComponent(targetUrl)}`
}

/**
 * PIP 会话状态/截图/检查点/MJPEG 走的是会话级 `pipToken`(不是登录 access token)。
 * 因此用 `fetchWithAuthRefresh` 的“调用方自带 Authorization 即尊重”分支,并把 URL 收在
 * api-client 内 —— 端内不再出现直连后端的 fetch 字面量,换传输层时只改这里。
 */
export function getBrowserSessionState(sessionId: string, pipToken: string): Promise<Response> {
  return fetchWithAuthRefresh(`/api/browser/sessions/${encodeURIComponent(sessionId)}/state`, {
    headers: { Authorization: `Bearer ${pipToken}` },
    cache: 'no-store',
  })
}

export function getBrowserSessionScreenshot(
  sessionId: string,
  pipToken: string,
): Promise<Response> {
  return fetchWithAuthRefresh(`/api/browser/sessions/${encodeURIComponent(sessionId)}/screenshot`, {
    headers: { Authorization: `Bearer ${pipToken}` },
    cache: 'no-store',
  })
}

export function getBrowserSessionMjpeg(
  sessionId: string,
  pipToken: string,
  options: { fps?: number; signal?: AbortSignal } = {},
): Promise<Response> {
  const fpsQuery = options.fps && options.fps >= 1 && options.fps <= 30 ? `&fps=${options.fps}` : ''
  return fetchWithAuthRefresh(
    `/api/browser/sessions/${encodeURIComponent(sessionId)}/mjpeg?token=${encodeURIComponent(pipToken)}${fpsQuery}`,
    {
      headers: { Authorization: `Bearer ${pipToken}` },
      cache: 'no-store',
      signal: options.signal,
    },
  )
}

export function resumeBrowserSessionCheckpoint(
  sessionId: string,
  pipToken: string,
  checkpointId: string,
): Promise<Response> {
  return fetchWithAuthRefresh(`/api/browser/sessions/${encodeURIComponent(sessionId)}/checkpoint`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${pipToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'resume', checkpoint_id: checkpointId }),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
