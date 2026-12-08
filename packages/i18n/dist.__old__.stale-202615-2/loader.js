// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { formatIcu, hasIcuSyntax, setIcuLocale } from './icu.js';
/** 按点分路径查找原始值(支持 string / 对象 / 数组等任意类型) */
export function getValueByPath(obj, path) {
    if (!obj || typeof obj !== 'object')
        return undefined;
    const parts = path.split('.');
    let current = obj;
    for (const part of parts) {
        if (current && typeof current === 'object' && part in current) {
            current = current[part];
        }
        else {
            return undefined;
        }
    }
    return current;
}
function interpolate(text, params, locale) {
    if (hasIcuSyntax(text))
        return formatIcu(text, params, { locale });
    return text
        .replace(/\{\{(\w+)\}\}/g, (_, name) => {
        const v = params[name];
        return v !== undefined ? String(v) : '';
    })
        .replace(/\{(\w+)\}/g, (_, name) => {
        const v = params[name];
        return v !== undefined ? String(v) : '';
    });
}
export function translate(messages, key, options) {
    let value = getValueByPath(messages, key);
    if (value === undefined && options?.fallback) {
        value = getValueByPath(options.fallback, key);
    }
    if (typeof value !== 'string') {
        if (!options?.params)
            return key;
        // 当 key 未找到且有 params 时,对 key 本身做插值(如 t('hello {{name}}', {name:'IHUI'}))
        return interpolate(key, options.params, options.locale);
    }
    if (!options?.params) {
        // 无 params 也走一次 ICU:否则 plural/select 键在非 web 端会把语法原样吐成文案
        return hasIcuSyntax(value) ? formatIcu(value, {}, { locale: options?.locale }) : value;
    }
    return interpolate(value, options.params, options.locale);
}
export function resolveList(messages, key, fallback) {
    const value = getValueByPath(messages, key);
    if (Array.isArray(value)) {
        return value.filter((v) => typeof v === 'string');
    }
    if (fallback) {
        const fb = getValueByPath(fallback, key);
        if (Array.isArray(fb)) {
            return fb.filter((v) => typeof v === 'string');
        }
    }
    return [];
}
export function mergeMessages(base, override) {
    const result = { ...base };
    for (const key of Object.keys(override)) {
        const val = override[key];
        const baseVal = result[key];
        if (val &&
            typeof val === 'object' &&
            !Array.isArray(val) &&
            baseVal &&
            typeof baseVal === 'object' &&
            !Array.isArray(baseVal)) {
            result[key] = mergeMessages(baseVal, val);
        }
        else if (val !== undefined) {
            result[key] = val;
        }
    }
    return result;
}
export function getMessagesForLocale(locale, messages) {
    // BUG-73:选包即登记 ICU 判据语言 —— 非 web 端不往 t() 传 locale,但它们必然
    // 经本函数取当前语言包,这一步就是"在 loader 层按消息包语言兜底透传"的落点。
    // 回落 zh-CN 时登记实际生效的那一门,不登记请求了却未命中的语言。
    // DBG-28:zh-CN 也缺失时兜底空 Messages,保证返回值与标注类型 Messages 一致
    // (原实现返回 undefined,调用方按 Messages 取键即崩)。
    const resolved = messages[locale] ?? messages['zh-CN'] ?? {};
    setIcuLocale(messages[locale] ? locale : 'zh-CN');
    return resolved;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
//# sourceMappingURL=loader.js.map