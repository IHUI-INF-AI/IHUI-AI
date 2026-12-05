// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// GENERATED FILE — DO NOT EDIT. 由 scripts/gen-i18n-compressed.mjs 生成(pnpm gen:i18n)
// 按需拉取语言包的运行时清单:version = 载荷 gzip+b64 的 sha256(storage 缓存 key 与失效判据),
// bytes = 载荷字节数(下载完整性粗校验)。载荷真相在 generated/remote-locales.gen.ts(离线对账)
// 与 src/assets/remote-locales/<locale>.b64.txt(CDN 部署),三者同批派生、同钉对账。
// IHUI-GEN-PIN-BEGIN
// generator: scripts/gen-i18n-compressed.mjs
// sourceCommit: 83b605ba8d168afc47adfcb2cce4fce50f49f3d7
// inputsSha256: 0abc8e2658ffc995855be5762849d15d46b34d7a065844117952aae5373c5923
// input: packages/i18n/messages/miniapp-taro/en.json 5c40c7ff8df0d7254463307dd9eada41c3af8858379978f5f8a31933db32f465
// input: packages/i18n/messages/miniapp-taro/ja.json 1cba69854893317c96da405f8bfa83afaca3f5e08748a04c7c34cca336561fcc
// input: packages/i18n/messages/miniapp-taro/ko.json 49254ac35e243fc7e8d6c8c2d83ce49fa94202c98abd5475d0e950833bc4e443
// input: packages/i18n/messages/miniapp-taro/zh-TW.json 2b9b5c903e2bb64c3d8f64a73c06a683be851855c802086fde94af9c9985f3f8
// input: packages/i18n/messages/mobile-rn/en.json bbf6ab51ad91dff2fcb640f28d7f818e344b341b3cb4cb730cfc9cde09e0a3d3
// input: packages/i18n/messages/mobile-rn/ja.json 7ae55a49e544eb0576b3955ca4d762a61eb4adec9b7f3c997a12b2c7e478022f
// input: packages/i18n/messages/mobile-rn/ko.json 7613847fa2c675455d47c227e4ea25c9fa3d7a9c56e48a975961a3e3cff94fa9
// input: packages/i18n/messages/mobile-rn/zh-TW.json 246760d1a36c025de84d4a075b3fb3e96545ff051bdae86f6bb03d0b898ce982
// input: packages/i18n/messages/shared/en.json 247d46bbcb476a0a1c3d4c41194403cf12f8b8e256ea34bc811928f5b487ae1a
// input: packages/i18n/messages/shared/ja.json a679de54d38e041b54f5c601f21974e6448f3601e1905455ba2fc1470416a233
// input: packages/i18n/messages/shared/ko.json 18116a37cb89feb58055099c2f67f795303aa30c417ce8d0d3caf4d37ea2c68c
// input: packages/i18n/messages/shared/zh-TW.json c405ce8579c5cafddd217ef9892e78af2522822d7bb2eb2a88d59cb8881961a3
// carried: present
// carriedKeys: en=1762 ja=1762 ko=1762 zh-TW=1762
// generatedAt: 2026-12-05T09:34:57.758Z
// IHUI-GEN-PIN-END
export type RemoteLocale = 'en' | 'ja' | 'ko' | 'zh-TW'
export const REMOTE_LOCALE_MANIFEST: Record<RemoteLocale, { version: string; bytes: number }> = {
  en: { version: '8a9ab5f32e9bef847c7038ec8515739628a36d0ca23f1041951d508b9ced9056', bytes: 162664 },
  ja: { version: 'b8c3c232a79e4c04dfe6549ce5d29bb80dae76c4b849451924d3f4891ea46304', bytes: 189576 },
  ko: { version: '4d6825c066169a3c1558725faf4872daba3ea3f060be374089537d106357f4b0', bytes: 181008 },
  'zh-TW': { version: '57056d0b60cfeac018b581932001ed541b01aa71b32f40d639a0b1f6e4e51725', bytes: 172936 },
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
