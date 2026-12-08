import type { IcuFormatOptions } from './types.js';
/** 快速判定是否需要走 ICU 解析(不含 ICU 的字符串保持原插值路径,零行为变化) */
export declare function hasIcuSyntax(text: string): boolean;
type Params = Record<string, string | number>;
/** 登记当前运行时语言(端内切语言 / 选包时调用)。空值忽略,不猜默认。 */
export declare function setIcuLocale(locale: string): void;
/** 读取当前 ICU 判据语言(options.locale 缺省时的兜底值)。 */
export declare function getIcuLocale(): string;
export declare function formatIcu(pattern: string, params: Params, options?: IcuFormatOptions): string;
export {};
//# sourceMappingURL=icu.d.ts.map