// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Stub for @ihui/types - vitest mock
// Real package has "main": "./src/index.ts" with `typeof` type syntax that esbuild can't parse.
//
// 但 @ihui/api-client 的 src 里有 **按值**(非 type-only)导入,本替身若只留类型桩就会在
// 调用点炸成 "xxx is not a function"(D147:transport.ts:19 取 withTraceparentHeader /
// readTraceIdFromResponse;client.ts:34 取 GOAL_WIRE_STATUSES)。
// 处置与本仓既有口径一致(vitest.config.ts 对 '@ihui/api-client' 替身的"不删、只转发",
// 以及 '@ihui/types/permission-mode' 直指真源码):**转传真源,不抄第二份实现** ——
// 抄一份就等于给"两处算同一件事必漂移"那一型开门。下面两条是纯转发,桩里自己写的那些
// 名字仍按原样保留(消费面对它们有桩语义依赖)。
// 2026-12-30:「跟随系统语言」的标签解析/偏好校验按值从 @ihui/types 取;
// 同条纪律转传真源,漏转发会让 RN i18n 在模块求值期拿到 undefined。
export * from '../../../../packages/types/src/locale.js'
export * from '../../../../packages/types/src/traceparent.js'
export * from '../../../../packages/types/src/agent-runtime.js'
// G-815963(2026-10-01):enum-coerce(coerceKnownOr/narrowKnown)同上转传真源。共享
// PaymentScreen 的 resolvePaymentOrderStatus **按值**取 coerceKnownOr,本替身漏转发 ⇒
// payment.test.tsx 9 条用例在 renderItem 内炸 "coerceKnownOr is not a function",
// 订单列表永远渲染不出来(错误/空态用例却绿,极具迷惑性)。同条纪律:不抄第二份实现。
export * from '../../../../packages/types/src/enum-coerce.js'
// 票 B02(2026-10-26):chat-sync-contract 同上转传真源。共享层
// `packages/shared/src/chat/chat-sync-store.ts` 在**模块顶层**按值取
// CHAT_SYNC_EVENT_NAMES / CHAT_SYNC_PROTOCOL_VERSION(第 46 行的 CHAT_FRAME_TYPES 数组),
// 而 `@ihui/shared/chat` 的 barrel 第 126 行把该文件导出了出去 ⇒ 凡经本别名取 @ihui/types
// 而本桩没这个名字的,拿到的都是 undefined,顶层求值当场炸
// `TypeError: Cannot read properties of undefined (reading 'MESSAGE_CREATED')`。
// 真包根 barrel(packages/types/src/index.ts:216)本就 `export * from './chat-sync-contract.js'`,
// 所以这是**测试替身欠导出**,不是产品缺陷 —— Metro 侧走真包,线上不受影响。
// 后果不是报错而是静默:实测本端 `vitest run` 出现 18 枚套件在收集期失败、
// 账面 "Tests no tests",覆盖存在而实际为零(守门 114 点名的那一枚只是其中一格)。
// 同条纪律(见本文件头):转传真源,不抄第二份实现 —— 抄一份就是给"两处算同一件事必漂移"开门。
export * from '../../../../packages/types/src/chat-sync-contract.js'
// 票71 chat-sync 帧族(2026-10-26):本替身漏转发 chat-sync-contract ⇒ 消费方按值取
// CHAT_SYNC_EVENT_NAMES 拿到 undefined ⇒ packages/shared/src/chat/chat-sync-store.ts 的
// **顶层 const** CHAT_FRAME_TYPES 在**模块求值期**就炸 "Cannot read properties of undefined
// (reading 'MESSAGE_CREATED')" ⇒ 凡经 @ihui/shared/chat barrel(@ihui/shared/chat 别名直指
// 真实 packages/shared/src/chat/index.ts,见 vitest.config.ts)的套件**一条断言都没跑**
// (实测 18 个 RN 文件收集期失败、0 test)。同条纪律:转传真源,不抄第二份实现。
// 本模块零 import(纯判据内核),转发无副作用。
// user-broadcast 同批补齐(2026-10-26):它按值提供 parseUserBroadcastFrame
// (api-client/src/broadcast-client.ts 取用)与 isMcpConnectionState / isNewerThan
// (shared/src/chat/user-broadcast-store.ts 取用)。漏转发 ⇒ 这两处调用点炸
// "xxx is not a function"(与上一条同型的第二格,同 enum-coerce 那次的形态)。
// 本模块只 import ./chat-sync-contract.js,零平台依赖。
export * from '../../../../packages/types/src/user-broadcast.js'
// 2026-12-21:跨端业务词表(教学/直播/团队与账号池/签到平台)按值从 @ihui/types 取,
// 同条纪律转传真源;漏转发会让消费测试在模块求值期拿到 undefined。
export * from '../../../../packages/types/src/edu-team-live.js'
export * from '../../../../packages/types/src/relay-providers.js'
export * from '../../../../packages/types/src/form-vocabularies.js'
export * from '../../../../packages/types/src/notification.js'
// 2026-12-21:跨端动作/登录页签/名片模板词表按值从 @ihui/types 取,同样转传真源。
export * from '../../../../packages/types/src/agent-control.js'
export * from '../../../../packages/types/src/app-account.js'
export * from '../../../../packages/types/src/phone-area-codes.js'
export const API_KEY_PERMISSIONS = {} as const
export const PILLARS = [] as const
export const PILLAR_EVENT_TYPES = [] as const
export type ApiKeyPermission = string
export type Pillar = string
export type PillarEventType = string

// ─── Device fingerprint ───────────────────────────────────────────────────────
export interface DeviceFingerprintInput {
  userAgent?: string
  screen?: { width: number; height: number; colorDepth: number }
  timezone?: string
  language?: string
  platform?: string
  canvas?: string
  webgl?: string
  hardwareConcurrency?: number
  deviceMemory?: number
}
export interface DeviceFingerprintResult {
  fingerprint: string
  source: DeviceFingerprintInput
  collectedAt: number
}
export interface DeviceFingerprintCollector {
  get: () => Promise<DeviceFingerprintResult>
  refresh: () => Promise<DeviceFingerprintResult>
}
export function createDeviceFingerprintCollector(impl: {
  collect: () => DeviceFingerprintInput | Promise<DeviceFingerprintInput>
}): DeviceFingerprintCollector {
  // 真身会把采集到的输入原样回显在 `source` 上;替身此前把它写死成 `{}`,于是"采集器到底喂了
  // 几个字段"这件事在端内测试面上**不可见** —— 而那正是 v1 退化指纹(只喂 platform)能在
  // RN 端长期存活的形态。这里只回显输入、不模拟摘要(fingerprint 仍是固定值),
  // 所以任何依赖 'mock-fp' 字面量的既有用例逐字不受影响。
  const collect = async (): Promise<DeviceFingerprintInput> => await impl.collect()
  return {
    async get() {
      return { fingerprint: 'mock-fp', source: await collect(), collectedAt: Date.now() }
    },
    async refresh() {
      return { fingerprint: 'mock-fp', source: await collect(), collectedAt: Date.now() }
    },
  }
}
export const nullDeviceFingerprintCollector: DeviceFingerprintCollector = {
  async get() {
    return { fingerprint: '', source: {}, collectedAt: 0 }
  },
  async refresh() {
    return { fingerprint: '', source: {}, collectedAt: 0 }
  },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 键值容器守卫直连真实源码:共享 record-guard 经 @ihui/types 转出,替身缺项会让调用方拿到 undefined。
export { isRecord, asRecord } from '../../../../packages/types/src/record-guard'
