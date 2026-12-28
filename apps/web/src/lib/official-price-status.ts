import type { OfficialPriceStatus } from '@ihui/shared/constants/official-price-status'

/**
 * 官方价状态码 → 国际化文案键(2026-12-27 立)。
 * 状态码单一真相源在 @ihui/shared/constants/official-price-status,
 * 文案键在 packages/i18n 的 admin.relayModels 与 models.relay 两个命名空间下同名:
 * - 公开模型页使用 models 命名空间,键需带 relay. 前缀;
 * - 后台管理页使用 admin.relayModels 命名空间,键为裸键。
 * 两套完整键都写成静态字符串,避免拼接键被 i18n 静态守门误判。
 */
export const OFFICIAL_PRICE_STATUS_I18N: Record<
  OfficialPriceStatus,
  { label: string; desc: string }
> = {
  verified: { label: 'relay.officialStatusVerified', desc: 'relay.officialStatusVerifiedDesc' },
  non_token_billing: {
    label: 'relay.officialStatusNonTokenBilling',
    desc: 'relay.officialStatusNonTokenBillingDesc',
  },
  dynamic_or_free: {
    label: 'relay.officialStatusDynamicOrFree',
    desc: 'relay.officialStatusDynamicOrFreeDesc',
  },
  specialized_capability: {
    label: 'relay.officialStatusSpecializedCapability',
    desc: 'relay.officialStatusSpecializedCapabilityDesc',
  },
  batch_no_official_price: {
    label: 'relay.officialStatusBatchNoOfficialPrice',
    desc: 'relay.officialStatusBatchNoOfficialPriceDesc',
  },
  retired_or_unlisted: {
    label: 'relay.officialStatusRetiredOrUnlisted',
    desc: 'relay.officialStatusRetiredOrUnlistedDesc',
  },
  open_weight: { label: 'relay.officialStatusOpenWeight', desc: 'relay.officialStatusOpenWeightDesc' },
  proprietary_unpublished: {
    label: 'relay.officialStatusProprietaryUnpublished',
    desc: 'relay.officialStatusProprietaryUnpublishedDesc',
  },
  pending_verification: {
    label: 'relay.officialStatusPendingVerification',
    desc: 'relay.officialStatusPendingVerificationDesc',
  },
}

/** 后台管理页(admin.relayModels 命名空间)专用文案键,与公开页同一组状态与语义。 */
export const OFFICIAL_PRICE_STATUS_ADMIN_I18N: Record<
  OfficialPriceStatus,
  { label: string; desc: string }
> = {
  verified: { label: 'officialStatusVerified', desc: 'officialStatusVerifiedDesc' },
  non_token_billing: {
    label: 'officialStatusNonTokenBilling',
    desc: 'officialStatusNonTokenBillingDesc',
  },
  dynamic_or_free: {
    label: 'officialStatusDynamicOrFree',
    desc: 'officialStatusDynamicOrFreeDesc',
  },
  specialized_capability: {
    label: 'officialStatusSpecializedCapability',
    desc: 'officialStatusSpecializedCapabilityDesc',
  },
  batch_no_official_price: {
    label: 'officialStatusBatchNoOfficialPrice',
    desc: 'officialStatusBatchNoOfficialPriceDesc',
  },
  retired_or_unlisted: {
    label: 'officialStatusRetiredOrUnlisted',
    desc: 'officialStatusRetiredOrUnlistedDesc',
  },
  open_weight: { label: 'officialStatusOpenWeight', desc: 'officialStatusOpenWeightDesc' },
  proprietary_unpublished: {
    label: 'officialStatusProprietaryUnpublished',
    desc: 'officialStatusProprietaryUnpublishedDesc',
  },
  pending_verification: {
    label: 'officialStatusPendingVerification',
    desc: 'officialStatusPendingVerificationDesc',
  },
}