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

// NativeWind 的间距类与 RN style 共用同一份 SPACING_STEPS:
// 标准 Tailwind 数字键(0.5/1/1.5/2/2.5/3/3.5/4/5/6/8/10/12/16)显式映射到 SPACING_STEPS 对应档,
// 不再落回 Tailwind 自带默认刻度;改 packages/design-tokens/src/spacing.ts 一处,className 与
// StyleSheet 同步变化。存量 className 不写裸任意值(px-[16px] 这类),守门 R12 同批拦截。
const _tokenSpacing = {
  0.5: SPACING_STEPS['2xs'],
  1: SPACING_STEPS.xs,
  1.5: SPACING_STEPS['xs-loose'],
  2: SPACING_STEPS.sm,
  2.5: SPACING_STEPS['sm-loose'],
  3: SPACING_STEPS.md,
  3.5: SPACING_STEPS['md-loose'],
  4: SPACING_STEPS.lg,
  5: SPACING_STEPS.xl,
  6: SPACING_STEPS['2xl'],
  8: SPACING_STEPS['3xl'],
  10: SPACING_STEPS['4xl'],
  12: SPACING_STEPS['5xl'],
  16: SPACING_STEPS['6xl'],
}

module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}', '../../packages/ui-native/src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset'), sharedPreset],
  theme: {
    extend: {
      spacing: {
        ...SPACING_STEPS,
        ..._tokenSpacing,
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
