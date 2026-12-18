// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
//
// SearchInput 的「桶优化安全出口」(2026-12-19)
//
// ## 病灶(今夜实测,不是推测)
// 原先 index.ts 里写的是跨包值转出:
//     export { SearchInput } from '@ihui/rn-app/components/SearchInputWeb'
// Next 16 把 `import { SearchInput } from '@ihui/ui-react'` 改写成虚拟桶
// `__barrel_optimize__?names=SearchInput…!=!@ihui/ui-react`,而虚拟桶只照抄本包
// **本地导出表**,看不到跨包转出的名字 ⇒ webpack 告警 `export 'SearchInput' …
// was not found in '__barrel_optimize__…'`,运行时该名字是 undefined,SSR 抛
// `Element type is invalid`(HTTP 仍是 200)。构建期的 LucideBarrelGuard 因此
// 硬红,2026-12-19 02:57–03:00 连续 4 次构建失败、部署环整夜停摆。
//
// ## 处置
// 把跨包值转出改成**本地绑定**(`export const`),名字就落在本包导出表里,
// 虚拟桶能照抄到。实现仍然是 packages/app 里那唯一一份 SearchInput(经
// react-native-web 适配壳渲染),不产生第二套 DOM 实现,作用域零重复;
// 依赖形状与 data-table.tsx / tree-select.tsx 现有的
// `import … from '@ihui/rn-app/components/SearchInputWeb'` 完全一致,不新增依赖类别。
import { SearchInput as SearchInputShell } from '@ihui/rn-app/components/SearchInputWeb'

export type { SearchInputProps } from '@ihui/rn-app/components/SearchInputWeb'

export const SearchInput = SearchInputShell
