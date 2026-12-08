// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 构建期 Node 钩子（入仓版）：让 Expo SDK 57 的配置求值能在 Node ≥22 上跑通。
//
// 背景：SDK 57 的 expo 包对外入口是 `src/Expo.ts`（包内 build/ 只有 .d.ts，没有 JS），
// 而 Node ≥22.18 默认开启类型剥离、又禁止对 node_modules 下文件剥离 ⇒
//   ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING
// 于是 Gradle 里 `:expo-constants:createExpoConfig` 这类用原生 node 跑的
// 任务在本地必然失败（CI/EAS 用各自的解析器，不受影响）。
//
// 这里做两件事：
//   1. 注册 .ts/.tsx 的 require 扩展，用仓库 .pnpm 里已有的 @babel/core +
//      preset-typescript + plugin-transform-modules-commonjs 就地编译成 CJS；
//   2. 对非 Metro 打包进程注册 ESM loader（扩展名补齐 + node_modules 下 TS 的 ESM 剥离）。
// Metro 打包进程(cli.js bundle)绝不注册 loader —— --loader 钩子会随 worker 线程复制，
// 在多 worker 下会以 0xC0000409 崩溃，而打包本身不需要它。
//
// 用法：NODE_OPTIONS="--require <repo>/scripts/expo-node-hooks/ts-require-hook.cjs"
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

if (typeof global.__DEV__ === 'undefined') global.__DEV__ = true

const REPO_ROOT = path.resolve(__dirname, '..', '..')
const PNPM = path.join(REPO_ROOT, 'node_modules', '.pnpm')

/** 在 pnpm 虚拟存储里按包名找真实目录(@babel/preset-typescript 这种 scoped 名也支持)。 */
function findPackageDir(fullName) {
  let storeEntries
  try {
    storeEntries = fs.readdirSync(PNPM)
  } catch {
    return null
  }
  const segments = fullName.split('/')
  for (const entry of storeEntries) {
    const candidate = path.join(PNPM, entry, 'node_modules', ...segments)
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate
  }
  return null
}

function resolveMain(fullName) {
  const dir = findPackageDir(fullName)
  if (!dir) throw new Error(`[expo-node-hooks] 在 pnpm 存储里找不到 ${fullName}`)
  return require.resolve(dir)
}

const babel = require(resolveMain('@babel/core'))
const presetTypescript = resolveMain('@babel/preset-typescript')
const pluginCommonJs = resolveMain('@babel/plugin-transform-modules-commonjs')

function compileTs(module, filename) {
  const source = fs.readFileSync(filename, 'utf8')
  const result = babel.transformSync(source, {
    filename,
    babelrc: false,
    configFile: false,
    sourceMaps: 'inline',
    presets: [
      [
        presetTypescript,
        {
          isTSX: filename.endsWith('.tsx'),
          allExtensions: true,
          allowDeclareFields: true,
          onlyRemoveTypeImports: false,
        },
      ],
    ],
    plugins: [[pluginCommonJs, {}]],
  })
  module._compile(result.code, filename)
}

require.extensions['.ts'] = compileTs
require.extensions['.tsx'] = compileTs

const invocation = process.argv.join(' ')
const isMetroBundle = /cli\.js/i.test(invocation) && /bundle/i.test(invocation)
// pnpm 自己的 CLI 进程也不注册 loader:pnpm 11 会探测工作区根的 .pnpmfile.mjs,
// 该文件不存在本是"静默忽略";一旦挂上 ESM loader,缺失就从可忽略变成
// `Error during pnpmfile execution ... Cannot find module`,把 install/run 全部挡死
// (2026-11-28 实测:仅当 NODE_OPTIONS 带本钩子时必现)。
const isPnpmCli = /[\\/]pnpm[\\/](?:dist|bin)[\\/]/i.test(process.argv[1] || '')
if (!isMetroBundle && !isPnpmCli) {
  try {
    require('node:module').register(pathToFileURL(path.join(__dirname, 'esm-resolve.mjs')).href)
  } catch (error) {
    console.warn('[expo-node-hooks] ESM loader 注册失败:', error && error.message)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
