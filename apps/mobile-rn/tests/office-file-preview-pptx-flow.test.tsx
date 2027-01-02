// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 办公屏 PPTX 加载 / 编辑 / 保存行为回归：
 * 加载走一次 extractPptxEditorSeed 呈现页面与文本，新增空白页后保存走一次 patchPptxEdits，
 * 保存成功后用写回结果重新提取种子并展示新页数。
 */
import { createElement, type ReactNode } from 'react'
import { describe, expect, it, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as FileSystem from 'expo-file-system/legacy'
import { extractDocxEditorSeed } from '@ihui/shared/utils/docx-revision'
import { reviseOfficeDocument } from '@ihui/api-client'
import { extractPptxEditorSeed } from '@ihui/shared/utils/pptx-revision'
import {
  addMindNoteChild,
  createMindNoteDoc,
  serializeMindNote,
} from '@ihui/shared/utils/mindnote-model'
import { createBoardDoc, serializeBoard } from '@ihui/shared/utils/board-model'
import { createBitableDoc, parseBitable, serializeBitable } from '@ihui/shared/utils/bitable-model'
import { OfficeFilePreviewScreen } from '../src/screens/OfficeFilePreviewScreen'

let collabHeartbeatData: {
  seq: number
  peers: Array<{ peerId: string; name: string; sheetName: string | null; ref: string | null }>
  cells: unknown[]
  states?: Record<string, unknown>
} = { seq: 0, peers: [], cells: [], states: {} }

const FIXTURE_PPTX_BASE64 =
  'UEsDBAoAAAAAAI2Un10AAAAAAAAAAAAAAAAEAAAAcHB0L1BLAwQKAAAAAACNlJ9dTfzwCBEBAAARAQAAFAAAAHBwdC9wcmVzZW50YXRpb24ueG1sPHA6cHJlc2VudGF0aW9uIHhtbG5zOnA9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wcmVzZW50YXRpb25tbC8yMDA2L21haW4iIHhtbG5zOnI9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMiPjxwOnNsZElkTHN0PjxwOnNsZElkIGlkPSIyNTYiIHI6aWQ9InJJZDEiLz48L3A6c2xkSWRMc3Q+PHA6c2xkU3ogY3g9IjEyMTkyMDAwIiBjeT0iNjg1ODAwMCIvPjwvcDpwcmVzZW50YXRpb24+UEsDBAoAAAAAAI2Un10AAAAAAAAAAAAAAAAKAAAAcHB0L19yZWxzL1BLAwQKAAAAAACNlJ9dNkmhlekAAADpAAAAHwAAAHBwdC9fcmVscy9wcmVzZW50YXRpb24ueG1sLnJlbHM8UmVsYXRpb25zaGlwcyB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3BhY2thZ2UvMjAwNi9yZWxhdGlvbnNoaXBzIj48UmVsYXRpb25zaGlwIElkPSJySWQxIiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL3NsaWRlIiBUYXJnZXQ9InNsaWRlcy9zbGlkZTEueG1sIi8+PC9SZWxhdGlvbnNoaXBzPlBLAwQKAAAAAACNlJ9dAAAAAAAAAAAAAAAACwAAAHBwdC9zbGlkZXMvUEsDBAoAAAAAAI2Un11fWy0ROAIAADgCAAAVAAAAcHB0L3NsaWRlcy9zbGlkZTEueG1sPHA6c2xkIHhtbG5zOnA9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wcmVzZW50YXRpb25tbC8yMDA2L21haW4iIHhtbG5zOmE9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9kcmF3aW5nbWwvMjAwNi9tYWluIiB4bWxuczpyPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzIj48cDpjU2xkPjxwOnNwVHJlZT48cDpzcD48cDpudlNwUHI+PHA6Y052UHIgaWQ9IjIiIG5hbWU9Iuagh+mimCAxIi8+PHA6Y052U3BQci8+PHA6bnZQci8+PC9wOm52U3BQcj48cDpzcFByPjxhOnhmcm0+PGE6b2ZmIHg9IjAiIHk9IjAiLz48YTpleHQgY3g9IjEyMTkyMDAwIiBjeT0iNjg1ODAwMCIvPjwvYTp4ZnJtPjwvcDpzcFByPjxwOnR4Qm9keT48YTpib2R5UHIvPjxhOmxzdFN0eWxlLz48YTpwPjxhOnI+PGE6clByIGxhbmc9InpoLUNOIiBzej0iMzIwMCIgYj0iMSIvPjxhOnQ+6ZSA5ZSu5qaC6KeIPC9hOnQ+PC9hOnI+PC9hOnA+PC9wOnR4Qm9keT48L3A6c3A+PC9wOnNwVHJlZT48L3A6Y1NsZD48L3A6c2xkPlBLAQIUAAoAAAAAAI2Un10AAAAAAAAAAAAAAAAEAAAAAAAAAAAAEAAAAAAAAABwcHQvUEsBAhQACgAAAAAAjZSfXU388AgRAQAAEQEAABQAAAAAAAAAAAAAAAAAIgAAAHBwdC9wcmVzZW50YXRpb24ueG1sUEsBAhQACgAAAAAAjZSfXQAAAAAAAAAAAAAAAAoAAAAAAAAAAAAQAAAAZQEAAHBwdC9fcmVscy9QSwECFAAKAAAAAACNlJ9dNkmhlekAAADpAAAAHwAAAAAAAAAAAAAAAACNAQAAcHB0L19yZWxzL3ByZXNlbnRhdGlvbi54bWwucmVsc1BLAQIUAAoAAAAAAI2Un10AAAAAAAAAAAAAAAALAAAAAAAAAAAAEAAAALMCAABwcHQvc2xpZGVzL1BLAQIUAAoAAAAAAI2Un11fWy0ROAIAADgCAAAVAAAAAAAAAAAAAAAAANwCAABwcHQvc2xpZGVzL3NsaWRlMS54bWxQSwUGAAAAAAYABgB1AQAARwUAAAAA'

const TWO_SLIDE_PPTX_BASE64 =
  'UEsDBAoAAAAAAJWVn10AAAAAAAAAAAAAAAAEAAAAcHB0L1BLAwQKAAAAAACVlZ9dzY2LajABAAAwAQAAFAAAAHBwdC9wcmVzZW50YXRpb24ueG1sPHA6cHJlc2VudGF0aW9uIHhtbG5zOnA9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wcmVzZW50YXRpb25tbC8yMDA2L21haW4iIHhtbG5zOnI9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMiPjxwOnNsZElkTHN0PjxwOnNsZElkIGlkPSIyNTYiIHI6aWQ9InJJZDEiLz48cDpzbGRJZCBpZD0iMjU3IiByOmlkPSJySWQyIi8+PC9wOnNsZElkTHN0PjxwOnNsZFN6IGN4PSIxMjE5MjAwMCIgY3k9IjY4NTgwMDAiLz48L3A6cHJlc2VudGF0aW9uPlBLAwQKAAAAAACVlZ9dAAAAAAAAAAAAAAAACgAAAHBwdC9fcmVscy9QSwMECgAAAAAAlZWfXYHiUDRuAQAAbgEAAB8AAABwcHQvX3JlbHMvcHJlc2VudGF0aW9uLnhtbC5yZWxzPFJlbGF0aW9uc2hpcHMgeG1sbnM9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wYWNrYWdlLzIwMDYvcmVsYXRpb25zaGlwcyI+PFJlbGF0aW9uc2hpcCBJZD0icklkMSIgVHlwZT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3VtZW50LzIwMDYvcmVsYXRpb25zaGlwcy9zbGlkZSIgVGFyZ2V0PSJzbGlkZXMvc2xpZGUxLnhtbCIvPjxSZWxhdGlvbnNoaXAgSWQ9InJJZDIiIFR5cGU9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMvc2xpZGUiIFRhcmdldD0ic2xpZGVzL3NsaWRlMi54bWwiLz48L1JlbGF0aW9uc2hpcHM+UEsDBAoAAAAAAJWVn10AAAAAAAAAAAAAAAALAAAAcHB0L3NsaWRlcy9QSwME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'

const CHART_PPTX_BASE64 =
  'UEsDBAoAAAAAAEyYn10AAAAAAAAAAAAAAAAEAAAAcHB0L1BLAwQKAAAAAABMmJ9dzY2LajABAAAwAQAAFAAAAHBwdC9wcmVzZW50YXRpb24ueG1sPHA6cHJlc2VudGF0aW9uIHhtbG5zOnA9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wcmVzZW50YXRpb25tbC8yMDA2L21haW4iIHhtbG5zOnI9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMiPjxwOnNsZElkTHN0PjxwOnNsZElkIGlkPSIyNTYiIHI6aWQ9InJJZDEiLz48cDpzbGRJZCBpZD0iMjU3IiByOmlkPSJySWQyIi8+PC9wOnNsZElkTHN0PjxwOnNsZFN6IGN4PSIxMjE5MjAwMCIgY3k9IjY4NTgwMDAiLz48L3A6cHJlc2VudGF0aW9uPlBLAwQKAAAAAABMmJ9dAAAAAAAAAAAAAAAACgAAAHBwdC9fcmVscy9QSwMECgAAAAAATJifXYHiUDRuAQAAbgEAAB8AAABwcHQvX3JlbHMvcHJlc2VudGF0aW9uLnhtbC5yZWxzPFJlbGF0aW9uc2hpcHMgeG1sbnM9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wYWNrYWdlLzIwMDYvcmVsYXRpb25zaGlwcyI+PFJlbGF0aW9uc2hpcCBJZD0icklkMSIgVHlwZT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3VtZW50LzIwMDYvcmVsYXRpb25zaGlwcy9zbGlkZSIgVGFyZ2V0PSJzbGlkZXMvc2xpZGUxLnhtbCIvPjxSZWxhdGlvbnNoaXAgSWQ9InJJZDIiIFR5cGU9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMvc2xpZGUiIFRhcmdldD0ic2xpZGVzL3NsaWRlMi54bWwiLz48L1JlbGF0aW9uc2hpcHM+UEsDBAoAAAAAAEyYn10AAAAAAAAAAAAAAAALAAAAcHB0L3NsaWRlcy9QSwMECgAAAAAATJifXQAAAAAAAAAAAAAAABEAAABwcHQvc2xpZGVzL19yZWxzL1BLAwQKAAAAAABMmJ9dROJXNewAAADsAAAAIAAAAHBwdC9zbGlkZXMvX3JlbHMvc2xpZGUxLnhtbC5yZWxzPFJlbGF0aW9uc2hpcHMgeG1sbnM9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wYWNrYWdlLzIwMDYvcmVsYXRpb25zaGlwcyI+PFJlbGF0aW9uc2hpcCBJZD0icklkMyIgVHlwZT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3VtZW50LzIwMDYvcmVsYXRpb25zaGlwcy9jaGFydCIgVGFyZ2V0PSIuLi9jaGFydHMvY2hhcnQxLnhtbCIvPjwvUmVsYXRpb25zaGlwcz5QSwMECgAAAAAATJifXSv5c7AyBAAAMgQAABUAAABwcHQvc2xpZGVzL3NsaWRlMS54bWw8cDpzbGQgeG1sbnM6cD0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3ByZXNlbnRhdGlvbm1sLzIwMDYvbWFpbiIgeG1sbnM6YT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL2RyYXdpbmdtbC8yMDA2L21haW4iIHhtbG5zOnI9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMiPjxwOmNTbGQ+PHA6c3BUcmVlPjxwOnNwPjxwOm52U3BQcj48cDpjTnZQciBpZD0iMiIgbmFtZT0i5qCH6aKYIDEiLz48cDpjTnZTcFByLz48cDpudlByLz48L3A6bnZTcFByPjxwOnNwUHI+PGE6eGZybT48YTpvZmYgeD0iMCIgeT0iMCIvPjxhOmV4dCBjeD0iMTIxOTIwMDAiIGN5PSI2ODU4MDAwIi8+PC9hOnhmcm0+PC9wOnNwUHI+PHA6dHhCb2R5PjxhOmJvZHlQci8+PGE6bHN0U3R5bGUvPjxhOnA+PGE6cj48YTpyUHIgbGFuZz0iemgtQ04iIHN6PSIzMjAwIiBiPSIxIi8+PGE6dD7plIDllK7mpoLop4g8L2E6dD48L2E6cj48L2E6cD48L3A6dHhCb2R5PjwvcDpzcD48cDpncmFwaGljRnJhbWU+PHA6bnZHcmFwaGljRnJhbWVQcj48cDpjTnZQciBpZD0iMTAiIG5hbWU9IuWto+W6puWbvuihqCIvPjxwOmNOdkdyYXBoaWNGcmFtZVByLz48cDpudlByLz48L3A6bnZHcmFwaGljRnJhbWVQcj48cDp4ZnJtPjxhOm9mZiB4PSIxMDAwMDAwIiB5PSIxODAwMDAwIi8+PGE6ZXh0IGN4PSI3MDAwMDAwIiBjeT0iMzIwMDAwMCIvPjwvcDp4ZnJtPjxhOmdyYXBoaWM+PGE6Z3JhcGhpY0RhdGEgdXJpPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvZHJhd2luZ21sLzIwMDYvY2hhcnQiPjxjOmNoYXJ0IHhtbG5zOmM9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9kcmF3aW5nbWwvMjAwNi9jaGFydCIgeG1sbnM6cj0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL29mZmljZURvY3VtZW50LzIwMDYvcmVsYXRpb25zaGlwcyIgcjppZD0icklkMyIvPjwvYTpncmFwaGljRGF0YT48L2E6Z3JhcGhpYz48L3A6Z3JhcGhpY0ZyYW1lPjwvcDpzcFRyZWU+PC9wOmNTbGQ+PC9wOnNsZD5QSwMECgAAAAAATJifXSv4yGs7AgAAOwIAABUAAABwcHQvc2xpZGVzL3NsaWRlMi54bWw8cDpzbGQgeG1sbnM6cD0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3ByZXNlbnRhdGlvbm1sLzIwMDYvbWFpbiIgeG1sbnM6YT0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL2RyYXdpbmdtbC8yMDA2L21haW4iIHhtbG5zOnI9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMiPjxwOmNTbGQ+PHA6c3BUcmVlPjxwOnNwPjxwOm52U3BQcj48cDpjTnZQciBpZD0iMiIgbmFtZT0i5q2j5paHIDEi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'

const TABLE_PPTX_BASE64 =
  'UEsDBAoAAAAAAN2cn10AAAAAAAAAAAAAAAAEAAAAcHB0L1BLAwQKAAAAAADdnJ9dTfzwCBEBAAARAQAAFAAAAHBwdC9wcmVzZW50YXRpb24ueG1sPHA6cHJlc2VudGF0aW9uIHhtbG5zOnA9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wcmVzZW50YXRpb25tbC8yMDA2L21haW4iIHhtbG5zOnI9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9vZmZpY2VEb2N1bWVudC8yMDA2L3JlbGF0aW9uc2hpcHMiPjxwOnNsZElkTHN0PjxwOnNsZElkIGlkPSIyNTYiIHI6aWQ9InJJZDEiLz48L3A6c2xkSWRMc3Q+PHA6c2xkU3ogY3g9IjEyMTkyMDAwIiBjeT0iNjg1ODAwMCIvPjwvcDpwcmVzZW50YXRpb24+UEsDBAoAAAAAAN2cn10AAAAAAAAAAAAAAAAKAAAAcHB0L19yZWxzL1BLAwQKAAAAAADdnJ9dNkmhlekAAADpAAAAHwAAAHBwdC9fcmVscy9wcmVzZW50YXRpb24ueG1sLnJlbHM8UmVsYXRpb25zaGlwcyB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3BhY2thZ2UvMjAwNi9yZWxhdGlvbnNoaXBzIj48UmVsYXRpb25zaGlwIElkPSJySWQxIiBUeXBlPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzL3NsaWRlIiBUYXJnZXQ9InNsaWRlcy9zbGlkZTEueG1sIi8+PC9SZWxhdGlvbnNoaXBzPlBLAwQKAAAAAADdnJ9dAAAAAAAAAAAAAAAACwAAAHBwdC9zbGlkZXMvUEsDBAoAAAAAAN2cn108Lct5XAYAAFwGAAAVAAAAcHB0L3NsaWRlcy9zbGlkZTEueG1sPHA6c2xkIHhtbG5zOnA9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9wcmVzZW50YXRpb25tbC8yMDA2L21haW4iIHhtbG5zOmE9Imh0dHA6Ly9zY2hlbWFzLm9wZW54bWxmb3JtYXRzLm9yZy9kcmF3aW5nbWwvMjAwNi9tYWluIiB4bWxuczpyPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvb2ZmaWNlRG9jdW1lbnQvMjAwNi9yZWxhdGlvbnNoaXBzIj48cDpjU2xkPjxwOnNwVHJlZT48cDpzcD48cDpudlNwUHI+PHA6Y052UHIgaWQ9IjIiIG5hbWU9Iuagh+mimCAxIi8+PHA6Y052U3BQci8+PHA6bnZQci8+PC9wOm52U3BQcj48cDpzcFByPjxhOnhmcm0+PGE6b2ZmIHg9IjAiIHk9IjAiLz48YTpleHQgY3g9IjEyMTkyMDAwIiBjeT0iNjg1ODAwMCIvPjwvYTp4ZnJtPjwvcDpzcFByPjxwOnR4Qm9keT48YTpib2R5UHIvPjxhOmxzdFN0eWxlLz48YTpwPjxhOnI+PGE6clByIGxhbmc9InpoLUNOIiBzej0iMzIwMCIgYj0iMSIvPjxhOnQ+6ZSA5ZSu5qaC6KeIPC9hOnQ+PC9hOnI+PC9hOnA+PC9wOnR4Qm9keT48L3A6c3A+PHA6Z3JhcGhpY0ZyYW1lPjxwOm52R3JhcGhpY0ZyYW1lUHI+PHA6Y052UHIgaWQ9IjkiIG5hbWU9IumUgOWUruihqCIvPjxwOmNOdkdyYXBoaWNGcmFtZVByLz48cDpudlByLz48L3A6bnZHcmFwaGljRnJhbWVQcj48cDp4ZnJtPjxhOm9mZiB4PSIxMDAwMDAwIiB5PSIyNDAwMDAwIi8+PGE6ZXh0IGN4PSI2MDAwMDAwIiBjeT0iMjAwMDAwMCIvPjwvcDp4ZnJtPjxhOmdyYXBoaWM+PGE6Z3JhcGhpY0RhdGEgdXJpPSJodHRwOi8vc2NoZW1hcy5vcGVueG1sZm9ybWF0cy5vcmcvZHJhd2luZ21sLzIwMDYvdGFibGUiPjxhOnRibD48YTp0YmxQciBmaXJzdFJvdz0iMSIvPjxhOnRibEdyaWQ+PGE6Z3JpZENvbCB3PSIzMDAwMDAwIi8+PGE6Z3JpZENvbCB3PSIzMDAwMDAwIi8+PC9hOnRibEdyaWQ+PGE6dHIgaD0iMTAwMDAwMCI+PGE6dGM+PGE6dHhCb2R5PjxhOmJvZHlQci8+PGE6bHN0U3R5bGUvPjxhOnA+PGE6cj48YTpyUHIgbGFuZz0iemgtQ04iIHN6PSIxNDAwIiBiPSIxIi8+PGE6dD7lraPluqY8L2E6dD48L2E6cj48L2E6cD48L2E6dHhCb2R5PjxhOnRjUHIvPjwvYTp0Yz48YTp0Yz48YTp0eEJvZHk+PGE6Ym9keVByLz48YTpsc3RTdHlsZS8+PGE6cD48YTpyPjxhOnJQciBsYW5nPSJ6aC1DTiIgc3o9IjE0MDAiIGI9IjEiLz48YTp0PumUgOWUruminTwvYTp0PjwvYTpyPjwvYTpwPjwvYTp0eEJvZHk+PGE6dGNQci8+PC9hOnRjPjwvYTp0cj48YTp0ciBoPSIxMDAwMDAwIj48YTp0Yz48YTp0eEJvZHk+PGE6Ym9keVByLz48YTpsc3RTdHlsZS8+PGE6cD48YTpyPjxhOnJQciBsYW5nPSJ6aC1DTiIgc3o9IjE0MDAiLz48YTp0PuS4gOWto+W6pjwvYTp0PjwvYTpyPjwvYTpwPjwvYTp0eEJvZHk+PGE6dGNQci8+PC9hOnRjPjxhOnRjPjxhOnR4Qm9keT48YTpib2R5UHIvPjxhOmxzdFN0eWxlLz48YTpwPjxhOnI+PGE6clByIGxhbmc9InpoLUNOIiBzej0iMTQwMCIvPjxhOnQ+MTIwMDwvYTp0PjwvYTpyPjwvYTpwPjwvYTp0eEJvZHk+PGE6dGNQci8+PC9hOnRjPjwvYTp0cj48L2E6dGJsPjwvYTpncmFwaGljRGF0YT48L2E6Z3JhcGhpYz48L3A6Z3JhcGhpY0ZyYW1lPjwvcDpzcFRyZWU+PC9wOmNTbGQ+PC9wOnNsZD5QSwECFAAKAAAAAADdnJ9dAAAAAAAAAAAAAAAABAAAAAAAAAAAABAAAAAAAAAAcHB0L1BLAQIUAAoAAAAAAN2cn11N/PAIEQEAABEBAAAUAAAAAAAAAAAAAAAAACIAAABwcHQvcHJlc2VudGF0aW9uLnhtbFBLAQIUAAoAAAAAAN2cn10AAAAAAAAAAAAAAAAKAAAAAAAAAAAAEAAAAGUBAABwcHQvX3JlbHMvUEsBAhQACgAAAAAA3ZyfXTZJoZXpAAAA6QAAAB8AAAAAAAAAAAAAAAAAjQEAAHBwdC9fcmVscy9wcmVzZW50YXRpb24ueG1sLnJlbHNQSwECFAAKAAAAAADdnJ9dAAAAAAAAAAAAAAAACwAAAAAAAAAAABAAAACzAgAAcHB0L3NsaWRlcy9QSwECFAAKAAAAAADdnJ9dPC3LeVwGAABcBgAAFQAAAAAAAAAAAAAAAADcAgAAcHB0L3NsaWRlcy9zbGlkZTEueG1sUEsFBgAAAAAGAAYAdQEAAGsJAAAAAA=='

vi.mock('react-native', () => {
  const flatten = (value: unknown): unknown =>
    Array.isArray(value) ? Object.assign({}, ...value.filter(Boolean).map(flatten)) : value
  const make = (tag: string) =>
    function MockComponent(props: {
      children?: ReactNode
      style?: unknown
      contentContainerStyle?: unknown
      onPress?: () => void
      testID?: string
      [key: string]: unknown
    }) {
      const { children, style, contentContainerStyle, onPress, testID, ...rest } = props
      return createElement(
        tag,
        {
          ...rest,
          'data-testid': testID,
          onClick: onPress,
          style: flatten([style, contentContainerStyle]),
        },
        children,
      )
    }
  return {
    View: make('div'),
    Text: make('span'),
    ScrollView: make('div'),
    PanResponder: { create: () => ({ panHandlers: {} }) },
  }
})

vi.mock('lucide-react-native', () => ({
  Check: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  Diamond: () => null,
  Dot: () => null,
  Square: () => null,
  X: () => null,
}))

vi.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  EncodingType: { Base64: 'base64', UTF8: 'utf8' },
  readAsStringAsync: vi.fn(async () => ''),
  writeAsStringAsync: vi.fn(async () => undefined),
  deleteAsync: vi.fn(async () => undefined),
}))

vi.mock('@/platform/image-picker', () => ({
  MediaTypeOptions: { Images: 'Images' },
  launchImageLibraryAsync: vi.fn(async () => ({ canceled: true, assets: [] })),
}))

const routeParams = vi.hoisted(() => ({ fileId: 'file-1', name: 'demo.pptx' }))
vi.mock('@react-navigation/native', () => ({
  useRoute: () => ({ params: routeParams }),
}))

vi.mock('@ihui/api-client', () => ({
  getBaseUrl: () => 'https://api.test',
  getToken: () => 'token',
  subscribeUserBroadcast: () => ({ close: () => undefined }),
  reviseOfficeDocument: vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      code: 0,
      data: { originalText: '你好世界\n第二段内容', revisedText: '您好，世界！\n第二段内容' },
    }),
  })),
}))

vi.mock('@ihui/ui-native', () => ({
  AppImage: () => null,
  Loading: () => createElement('div', null, 'Loading'),
  Button: (props: { children?: ReactNode; onPress?: () => void; disabled?: boolean }) =>
    createElement(
      'button',
      {
        type: 'button',
        disabled: props.disabled,
        onClick: props.onPress,
      },
      props.children,
    ),
  Input: (props: {
    value?: string
    onChangeText?: (value: string) => void
    onFocus?: () => void
    placeholder?: string
  }) =>
    createElement('input', {
      value: props.value ?? '',
      placeholder: props.placeholder,
      onFocus: props.onFocus,
      onChange: (event: { target: { value: string } }) => props.onChangeText?.(event.target.value),
    }),
}))

vi.mock('@ihui/design-tokens', () => {
  const spacing = new Proxy({}, { get: () => 8 })
  return {
    ICON_SIZES: new Proxy({}, { get: () => 18 }),
    rnSpacing: spacing,
    rnSpacingFor: spacing,
    // 办公屏默认先进独立只读预览（PptxSlidePage 用到这两个文档配色常量）
    COLOR_BLACK: '#000000',
    OFFICE_PREVIEW_COLORS: { ink: '#111827', paper: '#FFFFFF' },
  }
})

vi.mock('@ihui/rn-app', () => ({
  EmptyState: () => null,
  SearchInput: () => null,
  getTokens: () => ({
    surface: { onBrand: '#ffffff' },
    text: { primary: '#111111', secondary: '#555555', tertiary: '#888888' },
    danger: { DEFAULT: '#dc2626' },
  }),
}))

vi.mock('../src/share/share-service', () => ({
  useShare: () => vi.fn(async () => 'shared'),
}))

vi.mock('../src/context/ThemeContext', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))

vi.mock('../src/components/NavBar', () => ({ default: () => null }))
vi.mock('../src/components/BottomPops', () => ({ appAlert: vi.fn() }))
vi.mock('../src/components/OfficeFileMembersPanel', () => ({
  OfficeFileMembersPanel: () => null,
}))
vi.mock('../src/components/OfficeFileVersionsPanel', () => ({
  OfficeFileVersionsPanel: () => null,
}))
vi.mock('../src/components/NavChrome', () => ({
  NavChrome: (props: { children?: ReactNode }) => createElement('div', null, props.children),
}))

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  collabHeartbeatData = { seq: 0, peers: [], cells: [], states: {} }
})

/** 办公屏默认先进入独立只读预览；既有编辑流程回归先点「编辑」切回编辑态。 */
async function renderOfficeScreenInEditMode(): Promise<void> {
  render(createElement(OfficeFilePreviewScreen))
  await screen.findByTestId('office-readonly-preview')
  fireEvent.click(await screen.findByText('编辑'))
}

describe('OfficeFilePreviewScreen PPTX 共享引擎流程', () => {
  it('加载只读 seed，新增空白页后单次保存并刷新出新页', async () => {
    const originalBytes = base64ToUint8Array(FIXTURE_PPTX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()

    expect(await screen.findByText('演示文稿 · 1 页')).toBeTruthy()
    expect(screen.getByText(/销售概览/)).toBeTruthy()
    expect(screen.getByText('第 1 页')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByText('＋ 新增空白页'))
    expect(screen.getByText('已标记新增 1 页空白幻灯片（保存后生效）')).toBeTruthy()
    expect(screen.getByText('有未保存修改')).toBeTruthy()

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain('/api/workspace/files/file-1/versions')
    expect(await screen.findByText('已保存为新版本')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('第 2 页')).toBeTruthy())
  })

  it('移动页后保存，写回结果按新顺序生成', async () => {
    const originalBytes = base64ToUint8Array(TWO_SLIDE_PPTX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()

    expect(await screen.findByText('演示文稿 · 2 页')).toBeTruthy()
    expect(screen.getAllByText('第 1 页')).toHaveLength(1)
    expect(screen.getAllByText('第 2 页')).toHaveLength(1)

    fireEvent.click(screen.getByText('下移'))
    expect(screen.getByText('有未保存修改')).toBeTruthy()

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const encoded = writeCall?.[1]
    expect(typeof encoded).toBe('string')
    const savedBytes = base64ToUint8Array(String(encoded))
    const savedBuffer = savedBytes.buffer.slice(
      savedBytes.byteOffset,
      savedBytes.byteOffset + savedBytes.byteLength,
    ) as ArrayBuffer
    const savedSeed = await extractPptxEditorSeed(savedBuffer)
    expect(savedSeed.reason).toBeUndefined()
    expect(savedSeed.slides).toHaveLength(2)
    expect(savedSeed.slides[0]?.blocks.map((block) => block.text)).toEqual(['第二页内容'])
    expect(savedSeed.slides[1]?.blocks.map((block) => block.text)).toEqual(['旧标题', '旧正文'])
  })

  it('隐藏页、演讲者备注与复制页一并保存到写回结果', async () => {
    const originalBytes = base64ToUint8Array(TWO_SLIDE_PPTX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()

    expect(await screen.findByText('演示文稿 · 2 页')).toBeTruthy()
    fireEvent.click(screen.getAllByText('隐藏此页')[0]!)
    const notesInput = screen.getAllByPlaceholderText('输入本页演讲者备注，可换行')[0]!
    fireEvent.change(notesInput, { target: { value: '第一页备注' } })
    fireEvent.click(screen.getAllByText('复制此页')[0]!)
    expect(screen.getByText('有未保存修改')).toBeTruthy()

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const encoded = writeCall?.[1]
    expect(typeof encoded).toBe('string')
    const savedBytes = base64ToUint8Array(String(encoded))
    const savedBuffer = savedBytes.buffer.slice(
      savedBytes.byteOffset,
      savedBytes.byteOffset + savedBytes.byteLength,
    ) as ArrayBuffer
    const savedSeed = await extractPptxEditorSeed(savedBuffer)
    expect(savedSeed.reason).toBeUndefined()
    expect(savedSeed.slides).toHaveLength(3)
    expect(savedSeed.slides[0]?.hidden).toBe(true)
    expect(savedSeed.slides[0]?.notesText).toBe('第一页备注')
    expect(savedSeed.slides[0]?.blocks.map((block) => block.text)).toEqual(['旧标题', '旧正文'])
    expect(savedSeed.slides[2]?.blocks.map((block) => block.text)).toEqual(['旧标题', '旧正文'])
  })

  it('移动含图表页后保存，图表对象增改应跟随原页', async () => {
    const originalBytes = base64ToUint8Array(CHART_PPTX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()

    expect(await screen.findByText('演示文稿 · 2 页')).toBeTruthy()
    expect(screen.getByText(/图表 1 · 柱形图/)).toBeTruthy()
    fireEvent.click(screen.getByText('切换类型'))
    fireEvent.click(screen.getAllByText('＋图表')[0]!)
    expect(screen.getByText('图表对象调整待保存：2 项')).toBeTruthy()

    fireEvent.click(screen.getByText('下移'))
    expect(screen.getByText('有未保存修改')).toBeTruthy()

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const encoded = writeCall?.[1]
    expect(typeof encoded).toBe('string')
    const savedBytes = base64ToUint8Array(String(encoded))
    const savedBuffer = savedBytes.buffer.slice(
      savedBytes.byteOffset,
      savedBytes.byteOffset + savedBytes.byteLength,
    ) as ArrayBuffer
    const savedSeed = await extractPptxEditorSeed(savedBuffer)
    expect(savedSeed.reason).toBeUndefined()
    expect(savedSeed.slides).toHaveLength(2)
    expect(savedSeed.slides[0]?.blocks.map((block) => block.text)).toEqual(['第二页内容'])
    expect(savedSeed.slides[1]?.blocks.map((block) => block.text)).toEqual(['销售概览'])
    const charts = savedSeed.slides[1]?.charts ?? []
    expect(charts).toHaveLength(2)
    expect(charts.some((chart) => chart.data.chartType === 'line')).toBe(true)
    expect(
      charts.some((chart) => chart.data.chartType === 'bar' && chart.data.title === '新图表'),
    ).toBe(true)
  })

  it('编辑文本并调整字号与颜色后保存到写回结果', async () => {
    const originalBytes = base64ToUint8Array(TWO_SLIDE_PPTX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()

    expect(await screen.findByText('演示文稿 · 2 页')).toBeTruthy()
    const titleInput = screen.getAllByPlaceholderText('文本 1')[0]!
    fireEvent.change(titleInput, { target: { value: '新标题' } })
    fireEvent.click(screen.getAllByText('字号+')[0]!)
    fireEvent.click(screen.getAllByText('默认字色')[0]!)
    expect(screen.getByText('字号 34')).toBeTruthy()
    expect(screen.getByText('红字')).toBeTruthy()

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const encoded = writeCall?.[1]
    expect(typeof encoded).toBe('string')
    const savedBytes = base64ToUint8Array(String(encoded))
    const savedBuffer = savedBytes.buffer.slice(
      savedBytes.byteOffset,
      savedBytes.byteOffset + savedBytes.byteLength,
    ) as ArrayBuffer
    const savedSeed = await extractPptxEditorSeed(savedBuffer)
    expect(savedSeed.reason).toBeUndefined()
    expect(savedSeed.slides[0]?.blocks[0]?.text).toBe('新标题')
    expect(savedSeed.slides[0]?.blocks[0]?.richRuns?.[0]?.explicit.fontSizePt).toBe(34)
    expect(savedSeed.slides[0]?.blocks[0]?.richRuns?.[0]?.explicit.color).toBe('FF0000')
  })

  it('删除表格行同时编辑单元格，保存后编辑应保留在原单元格', async () => {
    const originalBytes = base64ToUint8Array(TABLE_PPTX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()

    expect(await screen.findByText('演示文稿 · 1 页')).toBeTruthy()
    expect(screen.getByText(/表格 1 · 2 行 × 2 列/)).toBeTruthy()
    fireEvent.click(screen.getAllByText('删除本行')[0]!)
    expect(screen.getByText('行列调整待保存：删行')).toBeTruthy()
    const secondRowFirstCol = screen.getByPlaceholderText('第 2 行第 1 列')
    fireEvent.change(secondRowFirstCol, { target: { value: '一季度新' } })

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const encoded = writeCall?.[1]
    expect(typeof encoded).toBe('string')
    const savedBytes = base64ToUint8Array(String(encoded))
    const savedBuffer = savedBytes.buffer.slice(
      savedBytes.byteOffset,
      savedBytes.byteOffset + savedBytes.byteLength,
    ) as ArrayBuffer
    const savedSeed = await extractPptxEditorSeed(savedBuffer)
    expect(savedSeed.reason).toBeUndefined()
    const savedTable = savedSeed.slides[0]?.tables[0]
    expect(savedTable?.cells).toHaveLength(2)
    expect(savedTable?.cells.find((cell) => cell.row === 0 && cell.col === 0)?.text).toBe(
      '一季度新',
    )
    expect(savedTable?.cells.find((cell) => cell.row === 0 && cell.col === 1)?.text).toBe('1200')
  })

  it('形状位置、填充与片段格式随页移动写回原页', async () => {
    const originalBytes = base64ToUint8Array(TWO_SLIDE_PPTX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()

    expect(await screen.findByText('演示文稿 · 2 页')).toBeTruthy()
    fireEvent.focus(screen.getAllByPlaceholderText('文本 1')[0]!)
    expect(screen.getByText(/形状 1 位置/)).toBeTruthy()
    fireEvent.click(screen.getAllByText('斜体')[0]!)
    fireEvent.click(screen.getByText('右移'))
    fireEvent.click(screen.getByText('填充 默认'))
    fireEvent.click(screen.getAllByText('下移')[0]!)
    expect(screen.getByText('有未保存修改')).toBeTruthy()

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const encoded = writeCall?.[1]
    expect(typeof encoded).toBe('string')
    const savedBytes = base64ToUint8Array(String(encoded))
    const savedBuffer = savedBytes.buffer.slice(
      savedBytes.byteOffset,
      savedBytes.byteOffset + savedBytes.byteLength,
    ) as ArrayBuffer
    const savedSeed = await extractPptxEditorSeed(savedBuffer)
    expect(savedSeed.reason).toBeUndefined()
    expect(savedSeed.slides[0]?.blocks.map((block) => block.text)).toEqual(['第二页内容'])
    const movedTitle = savedSeed.slides[1]?.blocks[0]
    expect(movedTitle?.text).toBe('旧标题')
    expect(movedTitle?.box.x).toBeGreaterThan(0)
    expect(movedTitle?.fill).toBe('#FF0000')
    expect(movedTitle?.richRuns?.[0]?.explicit.italic).toBe(true)
  })

  it('调整页面尺寸与切换效果后保存并刷新读取结果', async () => {
    const originalBytes = base64ToUint8Array(FIXTURE_PPTX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()

    expect(await screen.findByText('演示文稿 · 1 页')).toBeTruthy()
    fireEvent.click(screen.getByText('4:3 标准'))
    fireEvent.click(screen.getByText('切换效果'))
    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const encoded = writeCall?.[1]
    expect(typeof encoded).toBe('string')
    const savedBytes = base64ToUint8Array(String(encoded))
    const savedBuffer = savedBytes.buffer.slice(
      savedBytes.byteOffset,
      savedBytes.byteOffset + savedBytes.byteLength,
    ) as ArrayBuffer
    const savedSeed = await extractPptxEditorSeed(savedBuffer)
    expect(savedSeed.reason).toBeUndefined()
    expect(savedSeed.cx).toBe(9144000)
    expect(savedSeed.cy).toBe(6858000)
    expect(savedSeed.slides[0]?.transition?.effect).not.toBeNull()
  })
})

describe('OfficeFilePreviewScreen 思维笔记本地撤销重做', () => {
  it('修改节点后撤销回到原文、重做回到改后文本，保存写出重做后的内容', async () => {
    routeParams.name = '项目大纲.imind'
    let doc = createMindNoteDoc('项目大纲')
    doc = addMindNoteChild(doc, doc.root.id, '第一项')
    const fixture = serializeMindNote(doc)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      return { ok: true, status: 200, text: async () => fixture }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    render(createElement(OfficeFilePreviewScreen))
    const inputs = await screen.findAllByPlaceholderText('输入节点内容')
    expect(inputs).toHaveLength(2)
    fireEvent.change(inputs[1]!, { target: { value: '改后的第一项' } })
    expect((screen.getAllByPlaceholderText('输入节点内容')[1] as HTMLInputElement).value).toBe(
      '改后的第一项',
    )

    fireEvent.click(screen.getByText('撤销'))
    expect((screen.getAllByPlaceholderText('输入节点内容')[1] as HTMLInputElement).value).toBe(
      '第一项',
    )

    fireEvent.click(screen.getByText('重做'))
    expect((screen.getAllByPlaceholderText('输入节点内容')[1] as HTMLInputElement).value).toBe(
      '改后的第一项',
    )

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('已保存为新版本')).toBeTruthy()
    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    expect(String(writeCall?.[1])).toContain('改后的第一项')
  })
})

describe('OfficeFilePreviewScreen 画板本地撤销重做', () => {
  it('修改画板名称后撤销/重做生效，保存写出重做后的名称', async () => {
    routeParams.name = '验收画板.iboard'
    const fixture = serializeBoard(createBoardDoc('验收画板'))
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      return { ok: true, status: 200, text: async () => fixture }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    render(createElement(OfficeFilePreviewScreen))
    const nameInput = (await screen.findByPlaceholderText('画板名称')) as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: '改后的画板' } })
    expect((screen.getByPlaceholderText('画板名称') as HTMLInputElement).value).toBe('改后的画板')

    fireEvent.click(screen.getByText('撤销'))
    expect((screen.getByPlaceholderText('画板名称') as HTMLInputElement).value).toBe('验收画板')

    fireEvent.click(screen.getByText('重做'))
    expect((screen.getByPlaceholderText('画板名称') as HTMLInputElement).value).toBe('改后的画板')

    fireEvent.click(screen.getByText('保存'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('已保存为新版本')).toBeTruthy()
    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    expect(String(writeCall?.[1])).toContain('改后的画板')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('OfficeFilePreviewScreen 办公文档实时协同', () => {
  it('思维笔记接入协同房间：心跳返回远端状态后应用远端文档并显示在线人数', async () => {
    routeParams.name = '协同大纲.imind'
    let local = createMindNoteDoc('协同大纲')
    local = addMindNoteChild(local, local.root.id, '本地节点')
    let remote = createMindNoteDoc('协同大纲')
    remote = addMindNoteChild(remote, remote.root.id, '远端节点')
    const fixture = serializeMindNote(local)
    collabHeartbeatData = {
      seq: 1,
      peers: [
        { peerId: 'peer-self', name: '我', sheetName: null, ref: null },
        { peerId: 'peer-2', name: '小王', sheetName: null, ref: null },
      ],
      cells: [],
      states: { imind: { document: remote } },
    }
    const fetchMock = vi.fn(async (input: unknown, _init?: { method?: string }) => {
      const url = String(input)
      if (url.includes('/versions') || url.includes('/members')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      return { ok: true, status: 200, text: async () => fixture }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: collabHeartbeatData }),
          })
        : fetchMock(input, init),
    )

    render(createElement(OfficeFilePreviewScreen))
    expect(await screen.findAllByPlaceholderText('输入节点内容')).toHaveLength(2)
    await waitFor(() => {
      const values = screen
        .getAllByPlaceholderText('输入节点内容')
        .map((element) => (element as HTMLInputElement).value)
      expect(values).toContain('远端节点')
    })
    const status = await screen.findByTestId('office-collab-status')
    expect(status.textContent).toContain('2 人在线协同')
  })
})

describe('OfficeFilePreviewScreen 多维表格字段配置', () => {
  it('把文本字段改为多选、编辑/新增选项并保存写回新版本', async () => {
    routeParams.name = '字段配置.ibase'
    const fixture = serializeBitable(createBitableDoc('字段配置'))
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      return { ok: true, status: 200, text: async () => fixture }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: collabHeartbeatData }),
          })
        : fetchMock(input, init),
    )

    render(createElement(OfficeFilePreviewScreen))
    expect(await screen.findByDisplayValue('负责人')).toBeTruthy()
    // 默认字段顺序：任务名称(0) 状态(1) 负责人(2) 截止日期(3) 已完成(4)
    fireEvent.click(screen.getAllByText('设置')[2]!)
    expect(await screen.findByText('字段设置「负责人」')).toBeTruthy()
    fireEvent.click(screen.getByText('多选'))
    expect(await screen.findByDisplayValue('选项一')).toBeTruthy()
    fireEvent.change(screen.getByDisplayValue('选项一'), { target: { value: '甲方' } })
    fireEvent.click(screen.getByText('＋ 添加选项'))
    fireEvent.change(screen.getByDisplayValue('选项3'), { target: { value: '乙方' } })
    fireEvent.click(screen.getByText('保存选项'))
    fireEvent.click(screen.getByText('保存'))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('已保存为新版本')).toBeTruthy()
    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const saved = parseBitable(String(writeCall?.[1]))
    const field = saved.tables[0]?.fields.find((item) => item.name === '负责人')
    expect(field?.type).toBe('multi_select')
    expect(field?.options).toEqual(['甲方', '选项二', '乙方'])
  })
})

describe('OfficeFilePreviewScreen Word AI 修订', () => {
  const DOCX_BASE64 =
    'UEsDBAoAAAAAAHAqIl5Rl+gEFAEAABQBAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbDxUeXBlcyB4bWxucz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3BhY2thZ2UvMjAwNi9jb250ZW50LXR5cGVzIj48RGVmYXVsdCBFeHRlbnNpb249InhtbCIgQ29udGVudFR5cGU9ImFwcGxpY2F0aW9uL3htbCIvPjxPdmVycmlkZSBQYXJ0TmFtZT0iL3dvcmQvZG9jdW1lbnQueG1sIiBDb250ZW50VHlwZT0iYXBwbGljYXRpb24vdm5kLm9wZW54bWxmb3JtYXRzLW9mZmljZWRvY3VtZW50LndvcmRwcm9jZXNzaW5nbWwuZG9jdW1lbnQubWFpbit4bWwiLz48L1R5cGVzPlBLAwQKAAAAAABwKiJeAAAAAAAAAAAAAAAABQAAAHdvcmQvUEsDBAoAAAAAAHAqIl5m5KP/OwEAADsBAAARAAAAd29yZC9kb2N1bWVudC54bWw8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCIgc3RhbmRhbG9uZT0ieWVzIj8+PHc6ZG9jdW1lbnQgeG1sbnM6dz0iaHR0cDovL3NjaGVtYXMub3BlbnhtbGZvcm1hdHMub3JnL3dvcmRwcm9jZXNzaW5nbWwvMjAwNi9tYWluIj48dzpib2R5Pjx3OnA+PHc6cj48dzp0PuS9oOWlveS4lueVjDwvdzp0PjwvdzpyPjwvdzpwPjx3OnA+PHc6cj48dzp0PuesrOS6jOauteWGheWuuTwvdzp0PjwvdzpyPjwvdzpwPjx3OnNlY3RQcj48dzpwZ1N6IHc6dz0iMTE5MDYiIHc6aD0iMTY4MzgiLz48L3c6c2VjdFByPjwvdzpib2R5Pjwvdzpkb2N1bWVudD5QSwECFAAKAAAAAABwKiJeUZfoBBQBAAAUAQAAEwAAAAAAAAAAAAAAAAAAAAAAW0NvbnRlbnRfVHlwZXNdLnhtbFBLAQIUAAoAAAAAAHAqIl4AAAAAAAAAAAAAAAAFAAAAAAAAAAAAEAAAAEUBAAB3b3JkL1BLAQIUAAoAAAAAAHAqIl5m5KP/OwEAADsBAAARAAAAAAAAAAAAAAAAAGgBAAB3b3JkL2RvY3VtZW50LnhtbFBLBQYAAAAAAwADALMAAADSAgAAAAA='

  it('整篇发起修订、逐处接受后应用到文档，并沿保存链路写回新版本', async () => {
    routeParams.name = '修订测试.docx'
    const originalBytes = base64ToUint8Array(DOCX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()
    expect(await screen.findByDisplayValue('你好世界')).toBeTruthy()
    fireEvent.click(screen.getByText('AI 修订'))
    expect(await screen.findByText('AI 修订 · 整篇文档')).toBeTruthy()
    fireEvent.click(screen.getByText('开始修订'))
    expect(await screen.findByText('共 1 处修改')).toBeTruthy()
    expect(screen.getByText('您好，世界！')).toBeTruthy()
    fireEvent.click(screen.getByText('应用修订'))
    expect(await screen.findByDisplayValue('您好，世界！')).toBeTruthy()
    expect(screen.getByDisplayValue('第二段内容')).toBeTruthy()

    fireEvent.click(screen.getByText('保存'))
    expect(await screen.findByText('已保存为新版本')).toBeTruthy()
    const writeCall = vi.mocked(FileSystem.writeAsStringAsync).mock.calls.at(-1)
    const savedBytes = base64ToUint8Array(String(writeCall?.[1]))
    const seed = await extractDocxEditorSeed(savedBytes)
    expect(seed.paragraphs).toEqual(expect.arrayContaining(['您好，世界！', '第二段内容']))
  })

  it('按段发起修订只回写选中段落，其余段落保持不变', async () => {
    routeParams.name = '修订测试.docx'
    vi.mocked(reviseOfficeDocument).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        code: 0,
        data: { originalText: '第二段内容', revisedText: '第二段已润色' },
      }),
    } as unknown as Response)
    const originalBytes = base64ToUint8Array(DOCX_BASE64)
    const fetchMock = vi.fn(async (input: unknown, init?: { method?: string }) => {
      const url = String(input)
      if (init?.method === 'POST' && url.includes('/versions')) {
        return { ok: true, status: 200, json: async () => ({}) }
      }
      const copy = originalBytes.slice()
      return { ok: true, status: 200, arrayBuffer: async () => copy.buffer }
    })
    vi.stubGlobal('fetch', (input: unknown, init?: { method?: string }) =>
      String(input).includes('/collab/')
        ? Promise.resolve({
            ok: true,
            status: 200,
            json: async () =>
              String(input).includes('/heartbeat')
                ? { success: true, data: collabHeartbeatData }
                : { success: true },
          })
        : fetchMock(input, init),
    )

    await renderOfficeScreenInEditMode()
    expect(await screen.findByDisplayValue('你好世界')).toBeTruthy()
    fireEvent.click(screen.getAllByText('AI 修订本段')[1]!)
    expect(await screen.findByText('AI 修订 · 第 2 段')).toBeTruthy()
    fireEvent.click(screen.getByText('开始修订'))
    expect(await screen.findByText('共 1 处修改')).toBeTruthy()
    expect(screen.getByText('第二段已润色')).toBeTruthy()
    fireEvent.click(screen.getByText('应用修订'))
    expect(await screen.findByDisplayValue('第二段已润色')).toBeTruthy()
    expect(screen.getByDisplayValue('你好世界')).toBeTruthy()
  })
})
