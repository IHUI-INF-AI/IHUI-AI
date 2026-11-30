// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 端侧模型层类型(2026-11-28 立)。
 *
 * 边界:本层只做**入口侧轻活** —— 意图分类、发送前脱敏、断网兜底摘要。
 * 主 agent 循环、工具编排、上下文压缩仍在 ai-service 服务端,不在手机上重写一份
 * (工具面 `api_endpoints_search` / `mcp_server` / 浏览器控制全是服务端能力)。
 */

/** 引擎状态。`unsupported` = 设备/系统不达门槛;`no_model` = 引擎可用但没有模型文件。 */
export type OnDeviceEngineState =
  | 'unsupported'
  | 'no_engine'
  | 'no_model'
  | 'idle'
  | 'loading'
  | 'ready'
  | 'busy'
  | 'error'

/** 意图标签:与 prompt 里要求模型只输出的四个词一一对应。 */
export type OnDeviceIntentLabel = 'none' | 'ui' | 'api' | 'both'

/** 意图信号:与 `@ihui/shared/utils/app-control-intent` 的 AppControlIntent 同形。 */
export interface OnDeviceIntentSignals {
  ui: boolean
  api: boolean
}

export interface OnDeviceIntentVerdict {
  signals: OnDeviceIntentSignals
  /** keyword = 关键词命中(零延迟,主判据);model = 端侧模型补漏;fallback = 无模型可用。 */
  source: 'keyword' | 'model' | 'fallback'
  latencyMs: number
}

export type RedactionKind = 'id_card' | 'bank_card' | 'phone' | 'email'

export interface RedactionHit {
  kind: RedactionKind
  count: number
}

export interface RedactionResult {
  text: string
  hits: RedactionHit[]
  changed: boolean
}

/** 模型规格。新增模型只追加一条,路径与下载源都由这里派生。 */
export interface OnDeviceModelSpec {
  id: string
  displayName: string
  fileName: string
  /** 权重体积估算(仅用于磁盘配额与下载进度预期,不参与校验)。 */
  approxBytes: number
  /** 低于这个内存门槛直接判 unsupported(1.7B Q4_K_M 峰值约 2.2~2.6GB)。 */
  minMemoryGb: number
  maxContextTokens: number
  /** 目前只接 ChatML(Qwen3 / Qwen2.5 同族)。换模板要同时改 buildIntentPrompt。 */
  promptTemplate: 'chatml'
}

export interface OnDeviceGenerateOptions {
  maxTokens?: number
  temperature?: number
  stop?: string[]
  timeoutMs?: number
}

/** 推理引擎抽象。llama.rn 适配器实现它;测试用假引擎注入。 */
export interface OnDeviceEngine {
  readonly id: string
  load(modelPath: string, spec: OnDeviceModelSpec): Promise<void>
  generate(prompt: string, options?: OnDeviceGenerateOptions): Promise<string>
  release(): Promise<void>
  isLoaded(): boolean
}

export interface OnDeviceStatus {
  state: OnDeviceEngineState
  engineId: string | null
  modelId: string
  modelPath: string | null
  modelBytes: number | null
  deviceSupported: boolean
  reason: string | null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
