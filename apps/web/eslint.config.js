// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import nextConfig from '@ihui/eslint-config/next'
import jsxA11y from 'eslint-plugin-jsx-a11y'
// 2026-09-04 (main) 页面留白防回归:本地插件(规则实现见 eslint-rules/main-page-padding.js)
import mainPagePadding from './eslint-rules/main-page-padding.js'

// 2026-12-20 李总定规:Web 页面必须 Web 原生组件渲染,禁止 import RN 共享屏/RN 基础包。
// 存量债务登记在 scripts/data/web-native-screen-debt.json,只减不增;新文件/迁移后的文件由本规则直接拦截。
const webNativeScreenDebt = JSON.parse(
  fs.readFileSync(new URL('../../scripts/data/web-native-screen-debt.json', import.meta.url), 'utf8'),
)
const webNativeLegacyIgnores = Object.keys(webNativeScreenDebt.entries ?? {}).map((p) =>
  p.replace(/^apps\/web\//, ''),
)

export default [
  ...nextConfig,
  {
    ignores: [
      // A 席 2026-11-08 根治 ESLint RC=124:.ihui-agent/tmp/ 存着 HEAD 整仓副本
      // (实测 18G / 52317 文件 / 29802 个 ts|js),而 nextConfig 展开的
      // files: ['**/*.{ts,tsx,js,jsx,mjs,cjs}'] 会把它们全收进 FileEnumerator。
      // 旧写法 '.ihui-agent/**' 缺 '**/' 前缀,flat config 全局 ignores 下不能对该
      // 目录做剪枝 ⇒ 全量与单文件 eslint 都卡在巨型树枚举(超时 124)。
      // 只排除非源码临时副本,不改任何判据、不降低规则强度。
      '**/.ihui-agent/**',
      '.next/**',
      // 2026-09-14 加:.next-* 覆盖 e2e 隔离栈(.next-e2e)/静态导出(.next-static)/
      // 全量验证隔离构建(.next-h12,IHUI_BUILD_DIST)等产物目录,
      // 否则编译产物(编译后 var 等)被 lint 误报为真实错误污染 lint 门禁
      '.next-*/**',
      // 2026-11-19 加:`.next.bak-deploy` 这类"点后缀"备份目录既不被 `.next/**`
      // 也不被 `.next-*/**` 命中(后者要求紧跟连字符) ⇒ 整仓编译 chunk 被当源码扫,
      // 单次 lint 报出 20 万条伪错误、真缺陷全被淹没。`.next*` 覆盖全部前缀族,
      // 这些目录同为构建/回滚产物,不属源码面。
      '.next*/**',
      // 2026-09-14 加:.rollback 是部署回滚产物目录(含编译 chunk),同属产物非源码
      '.rollback/**',
      'out/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'e2e/**',
      'public/**',
      'scripts/**',
      'next-env.d.ts',
      // 2026-07-30 加:.ihui-agent/** 是项目内临时目录(已 gitignore),
      // 此前未在 eslint ignores 中,导致 .ihui-agent/tmp/ 里的临时脚本被 lint 误报
      // 污染真实 lint 报告。AGENTS.md §15 卫生规则要求临时文件必须项目内 .ihui-agent/tmp/,
      // 故这里统一加 ignore 让 eslint 跳过。
      '.ihui-agent/**',
      'tmp/**',
    ],
  },
  {
    files: ['src/**/*.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Program',
          message: '.js files are not allowed in src/. Use .ts or .tsx instead.',
        },
      ],
    },
  },
  {
    files: ['**/*.{tsx,jsx}'],
    plugins: { 'jsx-a11y': jsxA11y },
    rules: {
      ...jsxA11y.configs.recommended.rules,
      // 这三个是 forwardRef 到原生 input/textarea/select 的基座,label 包裹或
      // htmlFor+id 关联即算关联;否则标签换成自定义组件后本规则会误报未关联。
      'jsx-a11y/label-has-associated-control': [
        'error',
        { controlComponents: ['Input', 'Textarea', 'NativeSelect'] },
      ],
    },
  },
  {
    files: ['src/components/media/ThreeDViewer.tsx'],
    rules: {
      'react/no-unknown-property': 'off',
    },
  },
  {
    // 管理后台表格广泛展示用户/服务端上传的图片(URL 动态、尺寸不可控),
    // Next/Image 强制 width/height 难以适配;统一关闭此规则
    files: ['app/(main)/admin/**/*.{tsx,jsx}'],
    rules: {
      '@next/next/no-img-element': 'off',
    },
  },
  {
    files: ['src/components/sidebar.tsx'],
    rules: {
      '@next/next/no-img-element': 'off',
    },
  },
  {
    // 2026-09-04 (main) 页面留白防回归(见 eslint-rules/main-page-padding.js):
    // MainShell <main> 无 padding,page.tsx 根元素必须自带水平留白。
    // error 级——治理后全站应零违规;任何新裸奔页在 lint 阶段即被拦截。
    files: ['app/(main)/**/page.tsx'],
    plugins: { 'ihui-main-padding': mainPagePadding },
    rules: { 'ihui-main-padding/main-page-root-padding': 'error' },
  },
  {
    // 2026-12-20 李总定规:Web 端只允许 Web 原生组件渲染,禁止 RN 共享屏/RN 基础包。
    // 历史债务文件已列入 ignores(只减不增,由 check-web-native-screen-policy.mjs 按差值棘轮复核)。
    files: ['app/**/*.{ts,tsx,js,jsx}', 'src/**/*.{ts,tsx,js,jsx}'],
    ignores: webNativeLegacyIgnores,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@ihui/rn-app',
              message: 'Web 端禁止经 react-native-web 渲染 RN 共享屏,请改用 @ihui/ui-react / Web 原生组件',
            },
            {
              name: '@ihui/ui-native',
              message: 'Web 端禁止直接引用 RN UI 原生包,请改用 @ihui/ui-react / Web 原生组件',
            },
            {
              name: 'react-native',
              message: 'Web 端禁止引用 react-native,页面必须使用 Web 原生实现',
            },
            {
              name: 'react-native-web',
              message: 'Web 端禁止经 react-native-web 转出 RN 界面,页面必须使用 Web 原生实现',
            },
          ],
          patterns: [
            {
              group: ['@ihui/rn-app/*'],
              message: 'Web 端禁止经 react-native-web 渲染 RN 共享屏,请改用 @ihui/ui-react / Web 原生组件',
            },
            {
              group: ['@ihui/ui-native/*'],
              message: 'Web 端禁止直接引用 RN UI 原生包,请改用 @ihui/ui-react / Web 原生组件',
            },
            {
              group: ['react-native/*'],
              message: 'Web 端禁止引用 react-native,页面必须使用 Web 原生实现',
            },
          ],
        },
      ],
    },
  },
]
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
