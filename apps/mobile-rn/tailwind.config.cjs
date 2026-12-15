// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** @type {import('tailwindcss').Config} */
// 共享 preset(darkMode + 语义色 + borderRadius)抽取自原配置,消除与 miniapp-taro 重复。
// design-tokens 包 type:module → require(esm) 返回 { default: <value> },需取 .default。
const _sharedPreset = require('@ihui/design-tokens/tailwind-preset')
const sharedPreset = _sharedPreset.default || _sharedPreset
const _tokens = require('@ihui/design-tokens')
const SPACING_STEPS = _tokens.SPACING_STEPS || (_tokens.default && _tokens.default.SPACING_STEPS)

// rpx → px 间距基准(对齐历史 Uniapp 750 设计宽,1rpx = 0.5px @375pt)。
// 用法:p-r40 = 20px、m-r20 = 10px、w-r750 = 375px(=屏宽)。仅对与原稿 rpx 数值对齐的场景启用,
// 存量 screen 的 p-4 等默认 tailwind 间距保持不变,逐步审计替换为 r* 类以消除系统性间距漂移。
const _rpxScale = {}
for (let i = 1; i <= 400; i++) {
  _rpxScale['r' + i] = i / 2
}

module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}', '../../packages/ui-native/src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset'), sharedPreset],
  theme: {
    extend: {
      spacing: {
        ..._rpxScale,
        ...SPACING_STEPS,
      },
      colors: {
        // RN 扩展语义色(2026-07-28 立,消除 screen 文件 hex 硬编码)
        // 值源自 global.css --rn-* 变量,暗色模式自动切换
        // accent = 全项目统一强调灰蓝(2026-09-06,对齐 --color-brand-accent;替换原 purple)
        accent: {
          DEFAULT: 'var(--rn-accent)',
          light: 'var(--rn-accent-light)',
          soft: 'var(--rn-accent-soft)',
          50: 'var(--rn-accent-50)',
        },
        // brandAccent:与 design-tokens rnLightTokens.brandAccent 同源(deep = #456f88)。
        // 2026-12-15 补:此前只注册了 accent,Switch 写的 bg-brand-accent-deep 是无效类名,
        // 真机上「开」态只剩白底白滑块,看起来像坏掉的空胶囊。
        brandAccent: {
          light: 'var(--rn-accent-light)',
          DEFAULT: 'var(--rn-accent)',
          deep: 'var(--rn-accent)',
          foreground: '#ffffff',
        },
        tertiary: 'var(--rn-tertiary)',
        danger: {
          DEFAULT: 'var(--rn-danger)',
          light: 'var(--rn-danger-light)',
        },
        success: {
          light: 'var(--rn-success-light)',
          lighter: 'var(--rn-success-lighter)',
        },
        line: 'var(--rn-line)',
      },
    },
  },
  plugins: [],
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
