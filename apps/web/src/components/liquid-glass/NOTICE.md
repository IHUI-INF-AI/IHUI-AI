# Liquid Glass UI

这套控件是原样抄进 Web 端的第三方源码，不是本仓自研。

- 作者：Bilal Abdullah Gürşen
- 许可：MIT（全文见同目录 `LICENSE`）
- 来源：https://github.com/bilalgursen/liquid-glass
- 安装登记：https://liquidglass.onemorethink.dev/r/liquid-glass.json
- 依赖（固定版本，不使用 `@latest`）：`@ui-sdk/core@0.1.0-beta.13`、`@ui-sdk/react@0.1.0-beta.13`
- 着色器常量、弹簧参数、圆角类名均未改。外观只通过组件 props 和 className 使用。

`glass-wave-model.ts` 与 `glass-wave-renderer.ts` 文件头保留 Distortion Waves 0.1.0（Jakub Antalik，MIT）的版权声明。这两份文件按上游要求连同声明一起原样保留。

唯一一处本仓注释：`glass-search.tsx` 文件头的 `button-exempt-file`。它只让 Web 按钮单一源守门认得「这是官方玻璃按钮，不是另一套 `@ihui/ui-react` Button」，不改外观。

只能用于 Web。React Native 与小程序没有这套「把页面 DOM 画进纹理再交给 WebGL2 折射」的运行时，不能把同一份源码当成已经复刻。
