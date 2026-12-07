export type Locale = 'zh-CN' | 'en' | 'ja' | 'ko' | 'zh-TW';
export declare const SUPPORTED_LOCALES: Locale[];
export declare const DEFAULT_LOCALE: Locale;
export type Messages = Record<string, unknown>;
export type LocaleMessages = Record<Locale, Messages>;
export declare function isLocale(value: string): value is Locale;
export interface IcuFormatOptions {
    /** BCP 47 locale,决定 plural 类别与 number 分组;默认 zh-CN */
    locale?: string;
}
//# sourceMappingURL=types.d.ts.map