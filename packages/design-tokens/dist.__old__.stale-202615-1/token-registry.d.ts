/**
 * Token 注册表 — design-tokens 单一真相源的元数据层(P3-1.1 立,2026-08-01)。
 *
 * 作用:
 * - 枚举所有 design token 的名称 + 类型 + 默认值,供 TS 代码类型安全引用
 * - 提供 validateTokenConsistency / listMissingTokens 工具函数,供守门脚本 + CI 使用
 * - 与 tokens.css 互为校验:tokens.css 是值的真相源,本文件是名称 + 类型的真相源
 *
 * 修改 token 流程(强制):
 * 1. 改 packages/design-tokens/src/styles/tokens.css(值的真相源)
 * 2. 同步更新本文件 TOKEN_REGISTRY(名称 + 类型 + 默认值)
 * 3. 跑 pnpm check:design-tokens 验证三端一致
 *
 * Token 单一真相源 - 修改此处后跑 pnpm check:design-tokens 验证三端一致
 */
/** Token 语义类别,对应 CSS 变量前缀族。 */
export type TokenType = 'color' | 'radius' | 'font' | 'animation' | 'breakpoint' | 'z-index' | 'shadow' | 'chart' | 'opacity' | 'layout' | 'easing' | 'duration' | 'gradient' | 'vcenter' | 'semantic';
/** 单个 token 元数据条目。 */
export interface TokenEntry {
    /** CSS 变量名,如 '--color-primary' */
    readonly name: string;
    /** token 类别 */
    readonly type: TokenType;
    /** 默认值(亮色 / @theme 块中的值) */
    readonly defaultValue: string;
    /** 可选说明 */
    readonly description?: string;
}
/** token 一致性校验结果。 */
export interface ConsistencyResult {
    /** 是否完全一致(RN 是 CSS 的值匹配子集 + 无缺失) */
    readonly consistent: boolean;
    /** RN 中存在但 CSS 真相源中缺失的 token 名(RN 超集 = 错误) */
    readonly missingInCss: ReadonlyArray<string>;
    /** 双端都存在但值不一致的 token */
    readonly valueMismatches: ReadonlyArray<{
        readonly name: string;
        readonly cssValue: string;
        readonly rnValue: string;
    }>;
}
/**
 * TOKEN_REGISTRY — design token 单一真相源注册表。
 *
 * 键 = CSS 变量名,值 = TokenEntry(类型 + 默认值)。
 * 默认值取自 tokens.css @theme 块(亮色),暗色覆盖值见 tokens.css .dark 块。
 */
export declare const TOKEN_REGISTRY: Readonly<Record<string, TokenEntry>>;
/** 注册表中所有 token 名称列表(按定义顺序)。 */
export declare const TOKEN_NAMES: ReadonlyArray<string>;
/** 注册表中 token 总数。 */
export declare const TOKEN_COUNT: number;
/**
 * 从 CSS 文本中提取所有变量声明(去注释)。
 * @param content CSS 文本
 * @returns Map<变量名, 值>
 */
export declare function extractCssVars(content: string): Map<string, string>;
/**
 * 列出 CSS 内容中缺失的注册表 token。
 *
 * 用途:守门脚本校验目标端 CSS 是否遗漏了应定义的 token。
 * 注意:部分 token(web 独占的 breakpoint / font / animation 等)在 RN / miniapp-taro
 * 中缺失是正常的,调用方应按端过滤结果。
 *
 * @param cssContent 目标端 CSS 文本
 * @returns 缺失的 token 名称列表(按注册表顺序)
 */
export declare function listMissingTokens(cssContent: string): string[];
/**
 * 校验 web CSS 真相源与 RN CSS 副本的 token 一致性。
 *
 * 校验逻辑:
 * 1. RN 中存在的 token 必须在 CSS 真相源中也存在(RN 是子集)
 * 2. 双端都存在的 token 值必须严格一致
 *
 * @param cssContent web tokens.css 内容(真相源)
 * @param rnContent mobile-rn/global.css 内容(副本)
 * @returns 一致性校验结果
 */
export declare function validateTokenConsistency(cssContent: string, rnContent: string): ConsistencyResult;
//# sourceMappingURL=token-registry.d.ts.map