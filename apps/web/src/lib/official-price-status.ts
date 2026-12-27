import type { OfficialPriceStatus } from '@ihui/shared/constants/official-price-status'

/**
 * 官方价状态码 → 国际化文案键(2026-12-27 立)。
 * 状态码单一真相源在 @ihui/shared/constants/official-price-status,
 * 文案键在 packages/i18n 的 admin.relayModels 与 models.relay 两个命名空间下同名。
 */
export const OFFICIAL_PRICE_STATUS_I18N: Record<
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
