// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用户 / 工作区 / 工作流 / 统计模块。
 *
 * 端点(9 个):
 * - GET  /v1/me(当前用户 + 配额)
 * - GET  /v1/projects(项目列表)
 * - GET  /v1/projects/:id/files(项目文件)
 * - GET  /v1/workflows/:id(工作流详情)
 * - POST /v1/workflows/instances(运行工作流)
 * - POST /v1/workflows/agent/run(Agent 工作流)
 * - POST /v1/workflows/n8n/run(n8n 工作流)
 * - GET  /v1/usage(用量统计)
 * - GET  /v1/usage/:vendor(厂商用量)
 */

import type { BaseClient } from './base.js'
import type {
  V1UserInfo,
  V1ProjectsResponse,
  V1ProjectFilesResponse,
  V1WorkflowInfo,
  V1RunWorkflowRequest,
  V1RunWorkflowResponse,
  V1RunAgentWorkflowRequest,
  V1RunN8nWorkflowRequest,
  V1UsageResponse,
  V1VendorUsageResponse,
} from '@ihui/types'

/** Agent 工作流运行响应(透传上游)。 */
export type V1RunAgentWorkflowResponse = Record<string, unknown>

/** n8n 工作流运行响应(透传上游)。 */
export type V1RunN8nWorkflowResponse = Record<string, unknown>

export interface UserModule {
  /** GET /v1/me(当前用户信息 + 配额)。 */
  me(): Promise<V1UserInfo>
  /** GET /v1/projects(项目列表)。 */
  listProjects(): Promise<V1ProjectsResponse>
  /** GET /v1/projects/:id/files(项目文件列表)。 */
  listProjectFiles(projectId: string): Promise<V1ProjectFilesResponse>
  /** GET /v1/workflows/:id(工作流详情)。 */
  getWorkflow(id: string): Promise<V1WorkflowInfo>
  /** POST /v1/workflows/instances(运行工作流)。 */
  runWorkflow(req: V1RunWorkflowRequest): Promise<V1RunWorkflowResponse>
  /** POST /v1/workflows/agent/run(Agent 工作流)。 */
  runAgentWorkflow(req: V1RunAgentWorkflowRequest): Promise<V1RunAgentWorkflowResponse>
  /** POST /v1/workflows/n8n/run(n8n 工作流)。 */
  runN8nWorkflow(req: V1RunN8nWorkflowRequest): Promise<V1RunN8nWorkflowResponse>
  /** GET /v1/usage(用量统计)。 */
  getUsage(): Promise<V1UsageResponse>
  /** GET /v1/usage/:vendor(厂商用量)。 */
  getVendorUsage(vendor: string): Promise<V1VendorUsageResponse>
}

export function createUserModule(client: BaseClient): UserModule {
  return {
    me: () => client.request<V1UserInfo>('GET', '/me'),
    listProjects: () => client.request<V1ProjectsResponse>('GET', '/projects'),
    listProjectFiles: (projectId) =>
      client.request<V1ProjectFilesResponse>(
        'GET',
        `/projects/${encodeURIComponent(projectId)}/files`,
      ),
    getWorkflow: (id) =>
      client.request<V1WorkflowInfo>('GET', `/workflows/${encodeURIComponent(id)}`),
    runWorkflow: (req) =>
      client.request<V1RunWorkflowResponse>('POST', '/workflows/instances', req),
    runAgentWorkflow: (req) =>
      client.request<V1RunAgentWorkflowResponse>('POST', '/workflows/agent/run', req),
    runN8nWorkflow: (req) =>
      client.request<V1RunN8nWorkflowResponse>('POST', '/workflows/n8n/run', req),
    getUsage: () => client.request<V1UsageResponse>('GET', '/usage'),
    getVendorUsage: (vendor) =>
      client.request<V1VendorUsageResponse>('GET', `/usage/${encodeURIComponent(vendor)}`),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
