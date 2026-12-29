// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 侧边栏快捷区文字色单一真相源回归锁(2026-12-11 立)
 *
 * 病象(用户反馈):「新建对话这个按钮文字为啥跟其他的文字色不一致」
 * —— 新建任务按钮写死 text-foreground(正文主色),而 AI总管 / 插件市场 / 自动化 / 产物
 * 四枚与下方导航项都是 text-muted-foreground(次级灰);整列只有它常驻最深一档,
 * 读起来像「一直处于选中态」。
 *
 * 本锁只读源码文本,不 import 常量模块:
 * ① 样式单源文件里,展开态默认只能是次级灰,且默认态不得出现无前缀 text-foreground;
 * ② 折叠态与展开态同口径(折叠条上也不能偷偷用主色);
 * ③ active 反色锁定,hover 必须保持反色 —— 否则悬停从 cta-foreground 跌回主色,
 *    在反色底上就是「看不见的字」;
 * ④ 接线锁:五枚入口(含新建任务)全部走同一组常量,组件里不得再出现手写第二套颜色。
 *
 * 为什么读源码而不 import:多文件同跑时 vitest 的模块图会命中旧 transform,
 * 常量在运行时可能读到 undefined(2026-12-11 实测);source lock 与执行顺序无关。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const NAV_STYLES_SRC = readFileSync(join(HERE, '..', '..', '..', 'lib', 'nav-styles.ts'), 'utf8')
const QUICK_ACTIONS_SRC = readFileSync(join(HERE, '..', 'SidebarQuickActions.tsx'), 'utf8')

/** 从源码里取某个导出常量的右值文本(常量之间以空行分隔,模板字面量也吃得下) */
function readConstSource(name: string): string {
  const match = NAV_STYLES_SRC.match(
    new RegExp(`(?:export )?const ${name} =\\s*([\\s\\S]*?)\\r?\\n\\r?\\n`),
  )
  const body = match?.[1]
  if (body === undefined) throw new Error(`nav-styles.ts 里找不到常量 ${name}`)
  return body
}

/** 去掉模板字面量/字符串字面量的引号后再切词,否则首尾 token 会粘着 ` 或 ' */
const tokens = (value: string): string[] =>
  value.replace(/['"`]/g, ' ').split(/\s+/).filter(Boolean)

describe('侧边栏快捷区:文字色单一真相源', () => {
  it('① 展开态默认是次级灰,不再写死正文主色', () => {
    const classTokens = tokens(readConstSource('SIDEBAR_QUICK_ITEM_CLASS'))
    expect(classTokens).toContain('text-muted-foreground')
    expect(classTokens).toContain('hover:text-foreground')
    // 无前缀 text-foreground = 常驻最深一档,就是用户看到的病象
    expect(classTokens).not.toContain('text-foreground')
  })

  it('② 折叠态与展开态同口径', () => {
    const classTokens = tokens(readConstSource('SIDEBAR_QUICK_ICON_CLASS'))
    expect(classTokens).toContain('text-muted-foreground')
    expect(classTokens).toContain('hover:text-foreground')
    expect(classTokens).not.toContain('text-foreground')
  })

  it('③ active 反色锁定,hover 不跌回主色', () => {
    for (const name of ['SIDEBAR_QUICK_ITEM_ACTIVE_CLASS', 'SIDEBAR_QUICK_ICON_ACTIVE_CLASS']) {
      const classTokens = tokens(readConstSource(name))
      expect(classTokens, name).toContain('text-cta-foreground')
      expect(classTokens, name).toContain('hover:text-cta-foreground')
    }
  })

  it('④ 接线锁:五枚入口(含新建任务)全部走同一组常量', () => {
    // 展开态五枚(master / new-task / plugins / automation / artifacts)
    expect(
      QUICK_ACTIONS_SRC.match(/SIDEBAR_QUICK_ITEM_CLASS/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(5)
    // 折叠态五枚
    expect(
      QUICK_ACTIONS_SRC.match(/SIDEBAR_QUICK_ICON_CLASS/g)?.length ?? 0,
    ).toBeGreaterThanOrEqual(5)

    // 新建任务不得回到「几何常量 + 手写颜色」的老路
    expect(QUICK_ACTIONS_SRC).not.toContain('BTN_NEW_CONVERSATION_CLASS')
    expect(QUICK_ACTIONS_SRC).not.toContain("'text-foreground hover:bg-sidebar-item-hover-bg'")
    expect(QUICK_ACTIONS_SRC).not.toContain(
      'text-muted-foreground hover:bg-sidebar-item-hover-bg hover:text-foreground',
    )
  })

  it('⑤ 几何必须左对齐:不被共享 Button 基座的 justify-center 带偏(2026-12-29 线上复发)', () => {
    // 病象:裸 button 被收编成 <Button variant="bare" size="auto"> 后,基座自带 justify-center,
    // 而几何常量没写 justify-start ⇒ 图标+文字被当成一组居中,「新建任务」整行右移缩进。
    for (const name of ['BTN_NEW_CONVERSATION_CLASS', 'NAV_ITEM_BASE_CLASS']) {
      const classTokens = tokens(readConstSource(name))
      expect(classTokens, name).toContain('justify-start')
    }
  })

  it('⑦ 五个入口统一走共享 Button 基座:跳转项用 asChild 保留真实 Link(2026-12-30 根治)', () => {
    // 病象:此前只有「AI总管 / 新建任务」走共享 Button,插件市场/自动化/产物展开态是裸 Link,
    // 于是 Button 基座改一次只影响一半入口(justify-center / [&_svg]:size-4 两次线上复发都源于此)。
    // 统一后:动作型直接 <Button>,跳转型 <Button asChild><Link/></Button>;
    // 展开态五枚 + 折叠态五枚都过同一份 buttonVariants 基座。
    const buttonOpenCount = QUICK_ACTIONS_SRC.match(/<Button\b/g)?.length ?? 0
    expect(buttonOpenCount).toBeGreaterThanOrEqual(10)
    const asChildCount = QUICK_ACTIONS_SRC.match(/\basChild\b/g)?.length ?? 0
    expect(asChildCount).toBeGreaterThanOrEqual(6)
  })

  it('⑥ 图标尺寸与同列导航项一致:覆盖共享 Button 基座的 [&_svg]:size-4(2026-12-30 线上复发)', () => {
    // 病象:<Button variant="bare"> 基座带 [&_svg]:size-4(16px),把调用点 h-5 w-5(20px)
    // 压小;同列 Link 型导航项不受基座影响仍是 20px ⇒「新建任务 / AI总管」图标小一圈、
    // 文字起点比下方入口左 4px。几何常量必须写 [&_svg]:size-5 覆盖(经 tailwind-merge 验证
    // 后写的 size-5 会删掉基座 size-4)。
    const classTokens = tokens(readConstSource('BTN_NEW_CONVERSATION_CLASS'))
    expect(classTokens).toContain('[&_svg]:size-5')
  })

  it('⑧ 新建任务加号实际绘制范围与同列图标一致:不再用原生 14×14 的 Plus(2026-12-30 线上再次反馈)', () => {
    // 病象:盒子虽已 20×20,但 Lucide Plus 原生路径只占画布 5–19(14×14),实际墨迹约 11.7px,
    // 同列其他图标实际绘制范围 16~20px,肉眼仍明显小一圈。
    // 统一改为 3–21 的 18×18 加号,盒子/描边/文字起点不变。
    expect(QUICK_ACTIONS_SRC).toContain('function NewTaskPlusIcon')
    expect(QUICK_ACTIONS_SRC).toContain('d="M3 12h18"')
    expect(QUICK_ACTIONS_SRC).toContain('d="M12 3v18"')
    expect(QUICK_ACTIONS_SRC).not.toMatch(/import\s*\{[^}]*\bPlus\b[^}]*\}\s*from\s*'lucide-react'/)
    expect(QUICK_ACTIONS_SRC.match(/<NewTaskPlusIcon\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
  })
})
