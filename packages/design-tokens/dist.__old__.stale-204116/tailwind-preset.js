// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * Tailwind v3 共享 preset — mobile-rn / miniapp-taro 两端复用。
 *
 * 设计约束:
 * - 仅适用于 Tailwind v3(v3 preset 语法);web 端用 Tailwind v4 @theme,不走此 preset。
 * - 语义色映射到 CSS 变量 var(--color-*),实际值由 tokens.css 同步到各端 :root/.dark。
 * - 圆角档位由 ./radius.js 单表提供(RADIUS_REM),与 web tokens.css 的 --radius-* 逐档同值;
 *   类名语义按 web(Tailwind v4)对齐:xs=2px / md=6px / lg=8px / xl=12px / 2xl=16px
 *   (2026-11-26 删除 4px 档,原 sm 全部并入 md,禁止再写 rounded-sm)。
 *   改档位一律改 ./radius.js,不得在本文件或任何端内再抄一份。
 *
 * 消费方式:
 * - CommonJS(require): `const _p = require('@ihui/design-tokens/tailwind-preset'); const p = _p.default || _p`
 * - ESM(import):        `import preset from '@ihui/design-tokens/tailwind-preset'`
 *
 * @type {import('tailwindcss').Config}
 */
import { RADIUS_REM } from './radius.js';
import alphaCompatPlugin from './tailwind-alpha-plugin.js';
import { TYPE_STEPS } from './typography.js';
/**
 * Tailwind 标准字号类 → token 档位名。
 *
 * 为什么从 typography.TYPE_STEPS 派生而不是再抄一份数字:RN / 小程序走 Tailwind v3,
 * `text-sm` 这类标准类默认吃 Tailwind 自带的 rem 值,既不跟 token,也不跟外观缩放。
 * 字号与行高的唯一真相源是 typography.ts;本文件只做类名→档位映射,由 TYPE_STEPS
 * 现算 px 值。不能在这里 import `node:fs` 读 tokens.css —— design-tokens 包的
 * tsconfig 不声明 node 类型,构建会因缺 `node:fs`/`URL`/`import.meta.url` 判红。
 */
const TEXT_CLASS_TO_TOKEN = {
    xs: 'label',
    sm: 'body',
    base: 'title',
    lg: 'subtitle',
    xl: 'heading',
    '2xl': 'display',
    '3xl': 'displayLg',
    '4xl': 'heroSm',
    '5xl': 'hero',
    '6xl': 'heroLg',
};
/**
 * 项目档名本身也注册成字号类(`text-label`/`text-body`…),让 RN 壳与小程序壳能写同一个字面量。
 * 2026-12-02 立:小程序 P2 把组件映射表改成项目档后,`gen-ui-mirror` 判两端绑定块不一致;
 * 标准类别名(text-sm→--text-body)虽同值,但两端引擎不同源,必须让项目档名在 RN 也可生成。
 */
const PROJECT_TEXT_CLASS_TO_TOKEN = {
    label: 'label',
    body: 'body',
    title: 'title',
    subtitle: 'subtitle',
    heading: 'heading',
    display: 'display',
    'display-lg': 'displayLg',
};
function readTokenTypeScale() {
    const out = {};
    for (const [className, step] of Object.entries({ ...TEXT_CLASS_TO_TOKEN, ...PROJECT_TEXT_CLASS_TO_TOKEN })) {
        const token = TYPE_STEPS[step];
        if (!token) {
            throw new Error(`[tailwind-preset] typography.ts 缺档位 ${step}`);
        }
        out[className] = [`${token.size}px`, { lineHeight: `${token.lineHeight}px` }];
    }
    return out;
}
const TYPE_SCALE = readTokenTypeScale();
export default {
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                border: 'var(--color-border)',
                input: 'var(--color-input)',
                background: 'var(--color-background)',
                foreground: 'var(--color-foreground)',
                primary: {
                    DEFAULT: 'var(--color-primary)',
                    foreground: 'var(--color-primary-foreground)',
                },
                /* 品牌实底档(2026-09-24 立)。miniapp-taro / mobile-rn 走 Tailwind **v3**,
                 * 色值来自这份 JS theme 而**不是** tokens.css 的 @theme —— 只在 CSS 侧落
                 * `--color-cta` 的话,这两端写 `bg-cta` 会**静默生成不出任何规则**(类名在、样式无,
                 * 不报错也不红)。这里补映射,值仍指同一个 CSS 变量 ⇒ 单一源头不变。
                 * 与 `--color-*` 的对应关系由守门 check-cross-end-tokens 的镜像测试钉住。 */
                cta: {
                    DEFAULT: 'var(--color-cta)',
                    foreground: 'var(--color-cta-foreground)',
                },
                secondary: {
                    DEFAULT: 'var(--color-secondary)',
                    foreground: 'var(--color-secondary-foreground)',
                },
                destructive: {
                    DEFAULT: 'var(--color-destructive)',
                    foreground: 'var(--color-destructive-foreground)',
                },
                muted: {
                    DEFAULT: 'var(--color-muted)',
                    foreground: 'var(--color-muted-foreground)',
                },
                accent: {
                    DEFAULT: 'var(--color-accent)',
                    foreground: 'var(--color-accent-foreground)',
                },
                popover: {
                    DEFAULT: 'var(--color-popover)',
                    foreground: 'var(--color-popover-foreground)',
                },
                /* 选中态档(2026-09-30 用户定稿,登录页分段控件三端收口)。v3 端(miniapp-taro / mobile-rn)
                 * 的色值来自这份 JS theme 而不是 tokens.css 的 @theme —— 只在 CSS 侧落 --color-selection 的话,
                 * 这两端写 bg-selection 会静默产出零条规则(与上面 cta 那档同一条理由)。
                 * 「tokens.css @theme 里凡 X + X-foreground 成对的色档,preset 必须有对应键」这条不变量
                 * 无条件成立,不留豁免表。 */
                selection: {
                    DEFAULT: 'var(--color-selection)',
                    foreground: 'var(--color-selection-foreground)',
                },
                card: {
                    DEFAULT: 'var(--color-card)',
                    foreground: 'var(--color-card-foreground)',
                },
                success: {
                    DEFAULT: 'var(--color-success)',
                    foreground: 'var(--color-success-foreground)',
                },
                warning: {
                    DEFAULT: 'var(--color-warning)',
                    foreground: 'var(--color-warning-foreground)',
                },
                info: {
                    DEFAULT: 'var(--color-info)',
                    foreground: 'var(--color-info-foreground)',
                },
                /* 以下四档此前只在 tokens.css 有、preset 没有 —— 因为 v3 端(miniapp-taro / mobile-rn)
                 * 当时**一处都没用到**,所以不是 bug 而是缺口没被触发。补齐是为了让
                 * "tokens.css @theme 里凡 X + X-foreground 成对的色档,preset 必须有对应键"
                 * 这条不变量可以**无条件成立**(不留豁免表 = 没有会腐烂的清单)。
                 * 由 scripts/tests/check-cross-end-tokens.test.mjs 钉死。 */
                danger: {
                    DEFAULT: 'var(--color-danger)',
                    foreground: 'var(--color-danger-foreground)',
                },
                sidebar: {
                    DEFAULT: 'var(--color-sidebar)',
                    foreground: 'var(--color-sidebar-foreground)',
                },
                scrim: {
                    DEFAULT: 'var(--color-scrim)',
                    foreground: 'var(--color-scrim-foreground)',
                },
                'brand-accent': {
                    DEFAULT: 'var(--color-brand-accent)',
                    foreground: 'var(--color-brand-accent-foreground)',
                },
                /* 容器描边角色层(2026-11-15 立):v3 两端(miniapp-taro / mobile-rn)写
                 * border-stroke-* / ring-stroke-* 时必须有对应键,否则静默生成不出规则。
                 * 值统一指向 tokens.css 的角色变量,单一源头不变。 */
                stroke: {
                    subtle: 'var(--color-stroke-subtle)',
                    default: 'var(--color-stroke-default)',
                    strong: 'var(--color-stroke-strong)',
                    inverse: 'var(--color-stroke-inverse)',
                    field: 'var(--color-stroke-field)',
                    focus: 'var(--color-stroke-focus)',
                    selected: 'var(--color-stroke-selected)',
                    danger: 'var(--color-stroke-danger)',
                },
            },
            borderRadius: RADIUS_REM,
            /* 标准字号类(text-xs…text-6xl)在 RN / 小程序两端也走 token 档位:
             * 值从 tokens.css 的 --text-<step> 读,数字唯一源仍是 typography.ts 的 TYPE_STEPS。
             * 这会替换 Tailwind v3 的默认 rem 值,但名义档位与设计档逐位同值,视觉不跳变。 */
            fontSize: TYPE_SCALE,
            /* 阴影档位(2026-11-12 立):v3 两端(miniapp-taro / mobile-rn)此前**没有** boxShadow 映射,
             * 端内写 `shadow-elevation-*` 会静默生成零条规则(类名在、样式无)。取值统一指向
             * `--shadow-elevation-*`(源 packages/design-tokens/src/elevation.ts 的 ELEVATION_CSS,
             * 经 scripts/sync-css-tokens.mjs 派生到各端 :root)。Tailwind 默认档
             * (shadow-sm/md/lg/xl)不由本文件删除,只由守门 scripts/check-shadow-single-source.mjs
             * 禁止本仓源码使用 —— 删表会让第三方组件残留的旧类名静默失样式,那是更坏的失败态。 */
            boxShadow: {
                'elevation-none': 'var(--shadow-elevation-none)',
                'elevation-sm': 'var(--shadow-elevation-sm)',
                'elevation-md': 'var(--shadow-elevation-md)',
                'elevation-lg': 'var(--shadow-elevation-lg)',
                'elevation-xl': 'var(--shadow-elevation-xl)',
            },
        },
    },
    /* alpha 兼容插件(2026-09-25 立):v3 无法从 `var(--color-*)` 解析通道 ⇒ `/NN` 透明度形态
     * 在这两端静默产出零条规则。插件**只用 addUtilities 追加选择器**,不改动上面任何一档的
     * 既有取值 ⇒ 对已生成的样式表是纯增量(实测 REMOVED 0 / MUTATED 0)。
     * 挂在 preset 上而不是端内 config 上:miniapp 与 mobile-rn 共用这一份,不留第二个装车点。 */
    plugins: [alphaCompatPlugin],
};
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
//# sourceMappingURL=tailwind-preset.js.map