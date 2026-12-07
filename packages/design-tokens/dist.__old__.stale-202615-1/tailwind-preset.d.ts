declare const _default: {
    darkMode: string;
    theme: {
        extend: {
            colors: {
                border: string;
                input: string;
                background: string;
                foreground: string;
                primary: {
                    DEFAULT: string;
                    foreground: string;
                };
                cta: {
                    DEFAULT: string;
                    foreground: string;
                };
                secondary: {
                    DEFAULT: string;
                    foreground: string;
                };
                destructive: {
                    DEFAULT: string;
                    foreground: string;
                };
                muted: {
                    DEFAULT: string;
                    foreground: string;
                };
                accent: {
                    DEFAULT: string;
                    foreground: string;
                };
                popover: {
                    DEFAULT: string;
                    foreground: string;
                };
                selection: {
                    DEFAULT: string;
                    foreground: string;
                };
                card: {
                    DEFAULT: string;
                    foreground: string;
                };
                success: {
                    DEFAULT: string;
                    foreground: string;
                };
                warning: {
                    DEFAULT: string;
                    foreground: string;
                };
                info: {
                    DEFAULT: string;
                    foreground: string;
                };
                danger: {
                    DEFAULT: string;
                    foreground: string;
                };
                sidebar: {
                    DEFAULT: string;
                    foreground: string;
                };
                scrim: {
                    DEFAULT: string;
                    foreground: string;
                };
                'brand-accent': {
                    DEFAULT: string;
                    foreground: string;
                };
                stroke: {
                    subtle: string;
                    default: string;
                    strong: string;
                    inverse: string;
                    field: string;
                    focus: string;
                    selected: string;
                    danger: string;
                };
            };
            borderRadius: Record<import("./radius.js").RadiusStep, string>;
            fontSize: Record<string, [string, {
                lineHeight: string;
            }]>;
            boxShadow: {
                'elevation-none': string;
                'elevation-sm': string;
                'elevation-md': string;
                'elevation-lg': string;
                'elevation-xl': string;
            };
        };
    };
    plugins: ((api: {
        addUtilities: (utilities: Record<string, unknown>, variants?: string[]) => void;
        theme: (path: string, defaultValue?: {
            [x: string]: unknown;
        }) => {
            [x: string]: unknown;
        };
    }) => void)[];
};
export default _default;
//# sourceMappingURL=tailwind-preset.d.ts.map