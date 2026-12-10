// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// GENERATED FILE — DO NOT EDIT. 由 scripts/gen-i18n-compressed.mjs 生成(pnpm gen:i18n)
// 按需拉取语言包的运行时清单:version = 载荷 gzip+b64 的 sha256(storage 缓存 key 与失效判据),
// bytes = 载荷字节数(下载完整性粗校验)。载荷真相在 generated/remote-locales.gen.ts(离线对账)
// 与 src/assets/remote-locales/<locale>.b64.txt(CDN 部署),三者同批派生、同钉对账。
// IHUI-GEN-PIN-BEGIN
// generator: scripts/gen-i18n-compressed.mjs
// sourceCommit: 31e2401843b768b28a3ca84d65d4fba1b5de411a
// inputsSha256: ae40cf08712f80f6a4a78816867a4782b121ba9875cecd22b4c6b20d8a885ef1
// input: packages/i18n/messages/miniapp-taro/en.json 16ff1d091184e52e358022f610b61b0bed45efd97ce5fe768d8e2d38590fee4c
// input: packages/i18n/messages/miniapp-taro/ja.json c50041203aed6d03892f1d00d16febb040095f9267f802f1cbe1d9db98878024
// input: packages/i18n/messages/miniapp-taro/ko.json d7c6fc93e82739547741a9dd287622d422f50903c1921f7118a66367055933c3
// input: packages/i18n/messages/miniapp-taro/zh-TW.json 0a3585eee13618aff38ebf7211790e3a34b50b1407b3451c225618b81b2a7900
// input: packages/i18n/messages/mobile-rn/en.json 304261edc2414815ee16f6214b722c8d5a93bd027ba727a3277d0fef462f4468
// input: packages/i18n/messages/mobile-rn/ja.json 29b3aabfe2ed680da2fbe5e7244de4b4a1c24c377bbf7f957edcc1f76858aaa5
// input: packages/i18n/messages/mobile-rn/ko.json 3b938d2e1d4fcf724dc2ddf0b3165efc813f82cb81f98ad0ec17f2bc69152558
// input: packages/i18n/messages/mobile-rn/zh-TW.json 5b26b5cd408252723d6b90395d63ca24b6cf5d208b70b00f8a9bf79dd301ccc1
// input: packages/i18n/messages/shared/en.json 57e6a2c4227a09e3d202a8588244be21028e36c0a01d5cf2e31f353cd91c50cf
// input: packages/i18n/messages/shared/ja.json 8a5f4e8442052c5132f8e0e831966c931bffbcda9d17e0f0bac77810b94be3a2
// input: packages/i18n/messages/shared/ko.json 01d041e7fadc3f719e052a6262c57edbc6807ad53d4fb7e9a36017cd39fe766e
// input: packages/i18n/messages/shared/zh-TW.json cd7524fb1d8d019a595704ebdba060b772f2d6556133464789d7c3b81c4a365f
// carried: present
// carriedKeys: en=1725 ja=1725 ko=1725 zh-TW=1725
// generatedAt: 2026-12-10T08:30:33.744Z
// IHUI-GEN-PIN-END
export type RemoteLocale = 'en' | 'ja' | 'ko' | 'zh-TW'
export const REMOTE_LOCALE_MANIFEST: Record<RemoteLocale, { version: string; bytes: number }> = {
  en: { version: '8eac6a15c57e2523b09cbc23253012427f429c1ce1ed3321edf0925c89be2359', bytes: 167840 },
  ja: { version: 'd9c9b0efab798b0ef6ba4c0f525cb291561b7130a66208a8f0a63b9c42ebcb94', bytes: 195804 },
  ko: { version: '82a1b6443c1b7984f5432047f6c9ab7128f278dede17aa586fa742c96929bfa4', bytes: 186916 },
  'zh-TW': { version: '42f4ef769075a00070c144d757df6d59190c4319a4c0df84f59880fcdb487552', bytes: 178708 },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
