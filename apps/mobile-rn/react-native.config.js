// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * RN 自动链接的显式补充(2026-12-14 立)。
 *
 * 病灶:本仓用 pnpm 的符号链接布局,`@shopify/react-native-skia` 落在
 * `node_modules/.pnpm/...` 深层、顶层只留软链。RN CLI / expo-autolinking 扫
 * `node_modules` 时把软链目录跳过,于是 `npx expo-modules-autolinking
 * react-native-config` 里根本没有 skia —— 原生包编不进 Skia,
 * JS 侧 `import` 直接抛错,整个 App 起不来。
 *
 * 这里按 RN CLI 官方支持的 `dependencies` 显式登记,让 autolinking 按真实路径
 * 取到 android 工程。仅登记这一个包,其余仍走自动扫描,不改变既有链接结果。
 */
module.exports = {
  dependencies: {
    '@shopify/react-native-skia': {
      root: require.resolve('@shopify/react-native-skia/package.json').replace(/[\\/]package\.json$/, ''),
    },
  },
}