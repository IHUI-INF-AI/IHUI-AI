// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
//
// SearchInput 的「桶优化安全出口」(2026-12-19)
//
// ## 病灶(今夜实测,不是推测)
// 原先 index.ts 写的是跨包值转出:
//     export { SearchInput } from '@ihui/rn-app/components/SearchInputWeb'
// Next 16 的 optimizePackageImports 会把 `import { SearchInput } from '@ihui/ui-react'`
// 改写成虚拟桶 `__barrel_optimize__?names=SearchInput…!=!@ihui/ui-react`,虚拟桶只认
// 本包**本地声明**的导出名,认不出「别名到别的包」的绑定 ⇒ webpack 告警
// `export 'SearchInput' … was not found`,运行时 undefined、SSR 抛 Element type is invalid;
// 构建期 LucideBarrelGuard 硬红,2026-12-19 02:57–03:00 连红 4 次、部署环整夜停摆。
//
// ## 处置(两次实证后的定稿)
// ① 只把跨包转出换成 `export const X = Y`(纯别名)**仍然红** —— 别名不算本地声明;
// ② 因此这里落成**本地声明的组件**:forwardRef 包装壳,名字来自本地函数表达式,
//    虚拟桶能照抄到;实现仍然只有 packages/app 里那唯一一份 SearchInput
//    (经 react-native-web 适配壳渲染),样式与行为零分叉、零第二套实现。
'use client'

import { forwardRef } from 'react'
import {
  SearchInput as SearchInputShell,
  type SearchInputProps,
} from '@ihui/rn-app/components/SearchInputWeb'

export type { SearchInputProps }

/** 全项目唯一搜索框的 Web 出口:本地声明 + 透传 props/ref,保证桶优化能解析到名字。 */
export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(props, ref) {
  return <SearchInputShell {...props} ref={ref} />
})
