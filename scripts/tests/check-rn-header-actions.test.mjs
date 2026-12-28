#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 守门 check-rn-header-actions.mjs 的回归锁:动作/标题形态的新旧写法正负例。
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { __test__ as gate } from '../check-rn-header-actions.mjs'

const rulesOf = (src) => gate.lintSource(src, 'fixture.tsx').map((v) => v.rule)

test('顶栏原生 Button/Tappable 与裸图标一律判红', () => {
  assert.deepEqual(
    rulesOf(
      `import { Heart } from 'lucide-react-native'\nconst A=()=> <PageShell.Header><Text>标题</Text><Button onPress={()=>{}} /><Heart size={24} /></PageShell.Header>`,
    ),
    ['R1', 'R2'],
  )
  assert.deepEqual(
    rulesOf(
      `const A=()=> <PageHeader><Tappable onPress={()=>{}}><Text>编辑</Text></Tappable></PageHeader>`,
    ),
    ['R1'],
  )
})

test('自定义 View 包标题文字判 R3,状态徽章与动作组不误报', () => {
  assert.deepEqual(
    rulesOf(
      `const A=()=> <PageShell.Header><View style={styles.titleBox}><Text>标题</Text></View></PageShell.Header>`,
    ),
    ['R3'],
  )
  assert.deepEqual(
    rulesOf(
      `const A=()=> <PageShell.Header><Text>标题</Text><View style={styles.badge}><Text>直播中</Text></View><View style={styles.headerActions}><HeaderIconButton icon={Heart} accessibilityLabel="收藏" onPress={()=>{}} /><CategoryMenu items={[]} selectedId="" onSelect={()=>{}} /></View></PageShell.Header>`,
    ),
    [],
  )
})

test('HeaderIconButton 缺 accessibilityLabel 或带子节点判 R6', () => {
  assert.deepEqual(
    rulesOf(
      `const A=()=> <PageShell.Header><Text>标题</Text><HeaderIconButton icon={Heart} onPress={()=>{}} /></PageShell.Header>`,
    ),
    ['R6'],
  )
  assert.deepEqual(
    rulesOf(
      `const A=()=> <PageShell.Header><Text>标题</Text><HeaderIconButton icon={Heart} accessibilityLabel="收藏" onPress={()=>{}}><Text>收藏</Text></HeaderIconButton></PageShell.Header>`,
    ),
    ['R6'],
  )
})

test('NavBar 旧文字属性与 rightAction 自绘控件判 R4/R5', () => {
  assert.deepEqual(rulesOf(`const A=()=> <NavBar title="标题" rightText="保存" />`), ['R4'])
  assert.deepEqual(
    rulesOf(`const A=()=> <NavBar title="标题" rightAction={<Button onPress={()=>{}} />} />`),
    ['R5'],
  )
})

test('标准写法零违规(HeaderIconButton + PageHeaderTitle + 平铺 Text + NavBar 动作数组)', () => {
  assert.deepEqual(
    rulesOf(
      `import { Heart, Wallet } from 'lucide-react-native'\nconst A=()=> <PageShell.Header><BackChevron onPress={()=>{}} /><PageHeaderTitle icon={Wallet}>钱包</PageHeaderTitle><HeaderIconButton icon={Heart} accessibilityLabel="收藏" onPress={()=>{}} /></PageShell.Header>`,
    ),
    [],
  )
  assert.deepEqual(
    rulesOf(
      `const A=()=> <NavBar title="标题" leftActions={[{icon: Heart, onPress:()=>{}, a11yLabel:'收藏'}]} rightActions={[{icon: Heart, onPress:()=>{}, a11yLabel:'更多'}]} />`,
    ),
    [],
  )
})

test('PageShell 裸 View 顶栏判 R7,自定义包装组件放行', () => {
  assert.deepEqual(
    rulesOf(
      `const A=()=> <PageShell header={<View><Text>标题</Text></View>}><Text>正文</Text></PageShell>`,
    ),
    ['R7'],
  )
  assert.deepEqual(
    rulesOf(
      `const Header=()=> <PageShell.Header><Text>消息</Text></PageShell.Header>\nconst A=()=> <PageShell header={<Header />}><Text>正文</Text></PageShell>`,
    ),
    [],
  )
})
