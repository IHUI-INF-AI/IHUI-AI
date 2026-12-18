// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
//
// SearchInput 的包内深出口（唯一实现在 packages/app/src/components/SearchInput.tsx，
// Web/扩展侧经 packages/app/src/components/SearchInputWeb.tsx 适配壳）。
//
// ## 为什么需要这个文件
// Next 16 的 optimizePackageImports 会把「从包根 @ihui/ui-react 导入某个名字」改写成虚拟桶
// `__barrel_optimize__?names=X!=!@ihui/ui-react`。今夜实测（原始告警原文）：
//     export 'SearchInput' (imported as 'SearchInput') was not found in
//     '__barrel_optimize__?names=SearchInput!=!@ihui/ui-react' (module has no exports)
// 已实证的排除项：SWC 桶导出表里确实有这个名字、该虚拟桶从未经过 next-barrel-loader、
// 从 optimizePackageImports 摘掉本包无效、本地声明组件/别名/去 'use client' 均无效。
// 因此改为绕开桶改写：消费方一律从深路径 `@ihui/ui-react/search-input` 导入，
// 该子路径由 packages/ui-react/package.json 的 exports 显式声明，不进入任何桶改写。
//
// ## 纪律
// 本文件只做纯转出，零组件、零样式、零逻辑 —— 按单一实现门（S1）纯转出壳放行，
// 不算第二实现。需要改行为请改 packages/app 里的唯一实现。
export { SearchInput } from '@ihui/rn-app/components/SearchInputWeb'
export type { SearchInputProps } from '@ihui/rn-app/components/SearchInputWeb'
