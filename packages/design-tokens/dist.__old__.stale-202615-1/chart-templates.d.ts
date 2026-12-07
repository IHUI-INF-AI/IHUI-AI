/**
 * D46(2026-09-23 立,G-57):对话内受控图表模板注册表 —— 模板白名单唯一真源。
 *
 * 遵循统一工程规范
 * 结构化数据(chart JSON)命中本注册表时走**受控模板渲染**(design-tokens 驱动、明暗同源、
 * 圆角/字体规范内建),自由 HTML 保持既有 iframe 降级路径不变。
 *
 * 色值一律取自 ./chart-colors.ts(与 tokens.css --chart-1..8 互为镜像的同源调色板),
 * 本文件不定义任何新颜色 —— 8 端 token 同源判据由这一点保证。
 */
/** 模板 id 白名单(8 种,与台账 D46 列举一一对应) */
export type ChartTemplateId = 'gantt' | 'sankey' | 'radar' | 'heatmap' | 'funnel' | 'timeseries' | 'treeflow' | 'comparison';
/** 场景分类(scenes):消费方可按对话场景推荐/过滤模板 */
export type ChartTemplateScene = 'planning' | 'flow' | 'distribution' | 'hierarchy' | 'comparison' | 'trend';
export interface ChartTemplateMeta {
    id: ChartTemplateId;
    /** 模板中文名(界面展示用) */
    label: string;
    /** 适用场景(可多选) */
    scenes: readonly ChartTemplateScene[];
    /** 每行数据的必填字段(渲染前校验用,字段名与解析契约一致) */
    requiredFields: readonly string[];
}
export declare const CHART_TEMPLATES: readonly ChartTemplateMeta[];
/** id 白名单守卫 */
export declare function isChartTemplateId(v: unknown): v is ChartTemplateId;
/** 模板 id → 元数据(认不出返回 null,调用方显式降级,不静默兜底;入参 unknown 防御式) */
export declare function chartTemplateMeta(id: unknown): ChartTemplateMeta | null;
/** 解析后的受控图表载荷(渲染器输入契约) */
export interface ChartTemplatePayload {
    template: ChartTemplateId;
    /** 可选标题(缺省由消费方展示文件名) */
    title?: string;
    /** 行数据(各 kind 的字段契约见 CHART_TEMPLATES.requiredFields) */
    data: readonly Record<string, unknown>[];
}
/**
 * 解析 chart JSON 载荷(严格守卫,认不出返回 null → 消费方走既有自由 HTML 降级)。
 * 接受形态:{"template": "<白名单 id>", "data": [行...], "title"?: string}
 * - data 必须是非空数组,且**每行**都含该模板的 requiredFields(任一行缺字段即整体拒绝,
 *   避免渲染出一半真一半假的图 —— 图表一半错比全错更危险);
 * - 行内多余字段允许(渲染器只取所需);
 * - 字段值类型由渲染器按需校验(数字缺失的行跳过渲染而非拒绝整体)。
 */
export declare function parseChartTemplatePayload(raw: unknown): ChartTemplatePayload | null;
/** 便捷入口:JSON 字符串 → 载荷(非 JSON / 解析失败一律 null,不抛) */
export declare function parseChartTemplateJson(text: string): ChartTemplatePayload | null;
//# sourceMappingURL=chart-templates.d.ts.map