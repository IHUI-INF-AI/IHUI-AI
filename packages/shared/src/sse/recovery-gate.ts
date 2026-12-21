// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// G-816031 兼容出口:唯一实现位于 @ihui/api-client 的 recovery-gate.ts,
// 保留原导出路径供既有消费方零迁移;禁止在此重新复制实现。
import {
  RECOVERY_DELIVERY_KINDS,
  RECOVERY_DELIVERY_KIND_LIST,
  RECOVERY_REASON_CODE_DECISIONS,
  RECOVERY_REASON_CODES,
  readDeliveryKind,
  decideSubscriptionFromEnvelope,
  readChunkOrdinal,
  createRecoveryGate,
  formatRecoveryGateLedger,
} from '@ihui/api-client/recovery-gate'
import type {
  RecoveryDeliveryKind,
  RecoverySubscriptionDecision,
  RecoveryReasonCode,
  GateReleaseVerdict,
  GateReleaseReason,
  SubscriptionDecisionVerdict,
  SubscriptionDecisionReason,
  ChunkDispositionKind,
  ChunkDispositionReason,
  GateReleaseDecision,
  SubscriptionDecisionOutcome,
  ChunkDisposition,
  RecoveryGateUndeterminedItem,
  RecoveryGateLedger,
  RecoveryGateSnapshot,
  RecoveryGate,
  DeliveryKindRead,
  ChunkOrdinalRead,
} from '@ihui/api-client/recovery-gate'

export {
  RECOVERY_DELIVERY_KINDS,
  RECOVERY_DELIVERY_KIND_LIST,
  RECOVERY_REASON_CODE_DECISIONS,
  RECOVERY_REASON_CODES,
  readDeliveryKind,
  decideSubscriptionFromEnvelope,
  readChunkOrdinal,
  createRecoveryGate,
  formatRecoveryGateLedger,
}
export type {
  RecoveryDeliveryKind,
  RecoverySubscriptionDecision,
  RecoveryReasonCode,
  GateReleaseVerdict,
  GateReleaseReason,
  SubscriptionDecisionVerdict,
  SubscriptionDecisionReason,
  ChunkDispositionKind,
  ChunkDispositionReason,
  GateReleaseDecision,
  SubscriptionDecisionOutcome,
  ChunkDisposition,
  RecoveryGateUndeterminedItem,
  RecoveryGateLedger,
  RecoveryGateSnapshot,
  RecoveryGate,
  DeliveryKindRead,
  ChunkOrdinalRead,
}
