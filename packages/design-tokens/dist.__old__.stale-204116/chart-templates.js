// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
export const CHART_TEMPLATES = [
    { id: 'gantt', label: '甘特图', scenes: ['planning'], requiredFields: ['label', 'start', 'end'] },
    {
        id: 'sankey',
        label: '桑基图',
        scenes: ['flow'],
        requiredFields: ['source', 'target', 'value'],
    },
    {
        id: 'radar',
        label: '雷达图',
        scenes: ['comparison', 'distribution'],
        requiredFields: ['label', 'value'],
    },
    {
        id: 'heatmap',
        label: '热力图',
        scenes: ['distribution'],
        requiredFields: ['row', 'col', 'value'],
    },
    {
        id: 'funnel',
        label: '漏斗图',
        scenes: ['flow', 'comparison'],
        requiredFields: ['label', 'value'],
    },
    { id: 'timeseries', label: '时序图', scenes: ['trend'], requiredFields: ['t', 'v'] },
    { id: 'treeflow', label: '树流图', scenes: ['hierarchy'], requiredFields: ['label'] },
    {
        id: 'comparison',
        label: '对比卡',
        scenes: ['comparison'],
        requiredFields: ['label', 'a', 'b'],
    },
];
/** id 白名单守卫 */
export function isChartTemplateId(v) {
    return typeof v === 'string' && CHART_TEMPLATES.some((t) => t.id === v);
}
/** 模板 id → 元数据(认不出返回 null,调用方显式降级,不静默兜底;入参 unknown 防御式) */
export function chartTemplateMeta(id) {
    if (!isChartTemplateId(id))
        return null;
    return CHART_TEMPLATES.find((t) => t.id === id) ?? null;
}
/**
 * 解析 chart JSON 载荷(严格守卫,认不出返回 null → 消费方走既有自由 HTML 降级)。
 * 接受形态:{"template": "<白名单 id>", "data": [行...], "title"?: string}
 * - data 必须是非空数组,且**每行**都含该模板的 requiredFields(任一行缺字段即整体拒绝,
 *   避免渲染出一半真一半假的图 —— 图表一半错比全错更危险);
 * - 行内多余字段允许(渲染器只取所需);
 * - 字段值类型由渲染器按需校验(数字缺失的行跳过渲染而非拒绝整体)。
 */
export function parseChartTemplatePayload(raw) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw))
        return null;
    const obj = raw;
    if (!isChartTemplateId(obj['template']))
        return null;
    const meta = chartTemplateMeta(obj['template']);
    if (meta === null)
        return null;
    if (!Array.isArray(obj['data']) || obj['data'].length === 0)
        return null;
    const rows = obj['data'];
    for (const row of rows) {
        if (row === null || typeof row !== 'object' || Array.isArray(row))
            return null;
        const rec = row;
        for (const field of meta.requiredFields) {
            if (!(field in rec))
                return null;
        }
    }
    const title = typeof obj['title'] === 'string' && obj['title'].trim() !== '' ? obj['title'] : undefined;
    return {
        template: obj['template'],
        ...(title !== undefined ? { title } : {}),
        data: rows,
    };
}
/** 便捷入口:JSON 字符串 → 载荷(非 JSON / 解析失败一律 null,不抛) */
export function parseChartTemplateJson(text) {
    const trimmed = text.trim();
    if (!trimmed.startsWith('{'))
        return null;
    try {
        return parseChartTemplatePayload(JSON.parse(trimmed));
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=chart-templates.js.map