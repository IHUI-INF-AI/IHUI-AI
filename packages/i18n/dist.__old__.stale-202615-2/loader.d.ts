import type { Locale, Messages } from './types.js';
/** 按点分路径查找原始值(支持 string / 对象 / 数组等任意类型) */
export declare function getValueByPath(obj: unknown, path: string): unknown;
export interface TranslateOptions {
    fallback?: Messages;
    params?: Record<string, string | number>;
    /** ICU plural/number 所依 locale;缺省为运行时 ICU 语言(由消息包语言登记,见 getMessagesForLocale) */
    locale?: string;
}
export declare function translate(messages: Messages, key: string, options?: TranslateOptions): string;
export declare function resolveList(messages: Messages, key: string, fallback?: Messages): string[];
export declare function mergeMessages(base: Messages, override: Messages): Messages;
export declare function getMessagesForLocale(locale: Locale, messages: Record<Locale, Messages>): Messages;
//# sourceMappingURL=loader.d.ts.map