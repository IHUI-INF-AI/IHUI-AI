// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 服务端是否真的具备发送 HMS Push 的凭据。
 *
 * 未配置服务端华为凭据时,客户端即使拿到 HMS token 也送不到;
 * 此时应回落 FCM,避免把不可达的 token 注成唯一通道。
 */
export interface PushProviderStatus {
  vendor?: {
    huawei?: boolean
  } | null
}

export function shouldUseHuaweiPush(status: PushProviderStatus | null | undefined): boolean {
  return status?.vendor?.huawei === true
}