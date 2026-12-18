// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PTC 程序的 TypeScript 预检。
 *
 * 运行时 worker 仍用 Node 的 strip-only 擦除,保持“不生成运行时代码”的语义;
 * 这里在宿主侧用 TypeScript 编译器做一次 noEmit 类型检查,只把第一个落在
 * 程序体里的诊断映射回 `程序第 N 行`。它不会把 enum/namespace 编译成运行时代码,
 * 这些语法仍由 worker 的 strip-only 拒绝。
 *
 * 绑定声明按 namespace/member 生成 `(args: any) => Promise<any>`,因为宿主
 * 函数的真实参数类型没有跨进程 schema;类型检查只抓程序自身的可判定错误,
 * 不冒充完整 SDK 类型系统。
 */
import ts from 'typescript'

import type { PtcBindingNamespace } from './types.js'

export interface PtcProgramTypeError {
  /** 1-based 程序体行号;无法落到程序体时为 undefined。 */
  programLine?: number
  message: string
}

export function typeCheckProgram(
  program: string,
  bindings: readonly PtcBindingNamespace[],
): PtcProgramTypeError | undefined {
  const declarations = bindings
    .map((namespace) => {
      const members = Object.keys(namespace.functions)
        .filter((name) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name))
        .map((name) => `  ${name}: (args: any) => Promise<any>;`)
        .join('\n')
      return `declare const ${namespace.global}: {\n${members}\n}`
    })
    .join('\n')
  // 预检只加载 ES lib(不要求宿主安装 @types/node),所以把程序实际会用到的
  // 少量宿主全局显式声明出来;这不是完整 Node 类型面,也不把绑定参数强类型化。
  const ambients = [
    'declare const console: { log: (...args: any[]) => void; error: (...args: any[]) => void; warn: (...args: any[]) => void }',
    'declare const process: { env: Record<string, string | undefined>; cwd(): string; exit(code?: number): never }',
    'declare const setTimeout: (fn: (...args: any[]) => void, ms?: number) => any',
    'declare const clearTimeout: (handle: any) => void',
    'declare const Buffer: any',
  ].join('\n')
  const prefix = `${ambients}\n${declarations}${declarations.length > 0 ? '\n' : ''}async function __main__() {\n`
  const source = `${prefix}${program}\n}`
  const programStartLine = prefix.split('\n').length
  const fileName = 'ihui-ptc-program.ts'

  const options: ts.CompilerOptions = {
    noEmit: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2023.d.ts'],
    strict: false,
    noImplicitAny: false,
    skipLibCheck: true,
    types: [],
    allowJs: false,
  }

  const host = ts.createCompilerHost(options, true)
  const defaultGetSourceFile = host.getSourceFile.bind(host)
  const defaultFileExists = host.fileExists.bind(host)
  const defaultReadFile = host.readFile.bind(host)
  host.getSourceFile = (name, languageVersion, onError, shouldCreateNewSourceFile) => {
    if (name === fileName) {
      return ts.createSourceFile(name, source, languageVersion, true, ts.ScriptKind.TS)
    }
    return defaultGetSourceFile(name, languageVersion, onError, shouldCreateNewSourceFile)
  }
  host.fileExists = (name) => name === fileName || defaultFileExists(name)
  host.readFile = (name) => (name === fileName ? source : defaultReadFile(name))

  try {
    const compiled = ts.createProgram([fileName], options, host)
    const diagnostics = ts
      .getPreEmitDiagnostics(compiled)
      .filter((diagnostic) => diagnostic.file?.fileName === fileName)
    const first = diagnostics[0]
    if (first === undefined) return undefined
    const message = ts.flattenDiagnosticMessageText(first.messageText, '\n')
    if (first.start === undefined || first.file === undefined) return { message }
    const position = first.file.getLineAndCharacterOfPosition(first.start)
    const programLine = position.line + 1 - programStartLine + 1
    if (programLine < 1 || programLine > program.split('\n').length) {
      return { message }
    }
    return { programLine, message }
  } catch (error) {
    return {
      message: `TypeScript 预检失败: ${error instanceof Error ? error.message : String(error)}`,
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
