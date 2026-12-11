// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// GENERATED FILE — DO NOT EDIT. 由 scripts/gen-i18n-compressed.mjs 生成(pnpm gen:i18n)
// 按需拉取语言包的运行时清单:version = 载荷 gzip+b64 的 sha256(storage 缓存 key 与失效判据),
// bytes = 载荷字节数(下载完整性粗校验)。载荷真相在 generated/remote-locales.gen.ts(离线对账)
// 与 src/assets/remote-locales/<locale>.b64.txt(CDN 部署),三者同批派生、同钉对账。
// IHUI-GEN-PIN-BEGIN
// generator: scripts/gen-i18n-compressed.mjs
// sourceCommit: bd59e91782bb91706770be9e06c031a6ec94fd0e
// inputsSha256: 3a4d9ca6a46bd69186a317a1bc42f1275b2fcdefb9afa6f312adbda33b499ce2
// input: packages/i18n/messages/miniapp-taro/en.json c4f3c63a27d59dab5fa6d437041a1e04b94e455365ce65b97a694b210ecb5868
// input: packages/i18n/messages/miniapp-taro/ja.json ea1f52936b558ff3e1d4657ee35175c5a6cae608144a74910ffd30f455127532
// input: packages/i18n/messages/miniapp-taro/ko.json f706a9b942428b9d24cfc48c0a333f5f696f52954ef69844e1a72c4d1a857efc
// input: packages/i18n/messages/miniapp-taro/zh-TW.json 3aeb68df1861ed84f130cf4d9be7dff16932bbceb0543d68014767c150d3de58
// input: packages/i18n/messages/mobile-rn/en.json 886ad2f70278ebaa3dd3e92fa5106ffe6425099cac7dfb9f9f0c9c8e2e31967d
// input: packages/i18n/messages/mobile-rn/ja.json e892e5ebcf730ac591b9a40100d0ae9536de8c38fc080ae833ce9512e9cf684c
// input: packages/i18n/messages/mobile-rn/ko.json 509a9b5feb4147cf58146922f0669924ee3b9300b062469bb7f83132f20f05c8
// input: packages/i18n/messages/mobile-rn/zh-TW.json b9c9e9078ff110022d9df6995076777b7542de3c31f6387c077f37e0d07e4299
// input: packages/i18n/messages/shared/en.json 57e6a2c4227a09e3d202a8588244be21028e36c0a01d5cf2e31f353cd91c50cf
// input: packages/i18n/messages/shared/ja.json 8a5f4e8442052c5132f8e0e831966c931bffbcda9d17e0f0bac77810b94be3a2
// input: packages/i18n/messages/shared/ko.json 01d041e7fadc3f719e052a6262c57edbc6807ad53d4fb7e9a36017cd39fe766e
// input: packages/i18n/messages/shared/zh-TW.json cd7524fb1d8d019a595704ebdba060b772f2d6556133464789d7c3b81c4a365f
// carried: present
// carriedKeys: en=1754 ja=1754 ko=1754 zh-TW=1754
// generatedAt: 2026-12-11T14:01:41.260Z
// IHUI-GEN-PIN-END
export type RemoteLocale = 'en' | 'ja' | 'ko' | 'zh-TW'
export const REMOTE_LOCALE_MANIFEST: Record<RemoteLocale, { version: string; bytes: number }> = {
  en: { version: '78dfdcca847e1cb320a47a0d6b103500f1c1583856fcbdf808e1a4cc065a645c', bytes: 168792 },
  ja: { version: 'ee7063cd0e7e3a13eceab8b4ac065cf7a19a747178987224c7db0ae7d5525af5', bytes: 196992 },
  ko: { version: '186143db4f2386df4f13af88d6019baa48ebf69d91333f424ffd0774d27bd811', bytes: 187972 },
  'zh-TW': { version: '504f52a47bb5c923a55373339ea448b82ea56049c3a55d95dcb1c7edc81b6d90', bytes: 179764 },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
