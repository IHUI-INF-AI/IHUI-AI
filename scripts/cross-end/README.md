<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# 三端一致性基线（cross-end baseline）

这套脚本是 2026-12-04 三端（Web / React Native / 小程序）基线截图的唯一可复现入口。截图必须来自真实页面，不允许用临时页冒充。

## 文件

| 文件 | 用途 |
|---|---|
| `serve-static.mjs` | 静态托管 + `/api` 反代，给 RN/H5 静态产物同源后端 |
| `audit-rn-journeys.mjs` | RN Web 十旅程 × 390/768/1440，出 `index.json` |
| `audit-h5-journeys.mjs` | 小程序 Taro H5 十旅程 × 三档，出 `index.json` |
| `run-rn-baseline.mjs` | 登录换票后跑 RN 审计（账号/端口可用环境变量覆盖） |
| `run-h5-baseline.mjs` | 登录换票后跑小程序审计 |
| Web 端 | 仓库根 `scripts/audit-core-journeys.mjs`（Next dev，storageState 登录态） |

## 端口

| 端口 | 用途 |
|---|---|
| 8802 | API（Fastify） |
| 8877 | Web Next dev |
| 8892 | RN 静态产物 |
| 8900 | 小程序 Taro H5 静态产物 |
| 8899 | 不可用（被 Fastify 占用） |

## 复现命令

```powershell
# 1. API + Web
pnpm --filter @ihui/api dev
cd apps/web; $env:IHUI_DEV_PORT=8877; node ../../scripts/dev-with-warmup.mjs

# 2. RN Web 静态产物（必须 --dev，生产导出会白屏）
cd apps/mobile-rn; npx expo export --platform web --dev --output-dir .tmp-web-export
node ../../scripts/cross-end/serve-static.mjs .tmp-web-export 8892 http://127.0.0.1:8802
node ../../scripts/cross-end/run-rn-baseline.mjs

# 3. 小程序 Taro H5
cd apps/miniapp-taro; npx taro build --type h5 --output-root .tmp-h5
node ../../scripts/cross-end/serve-static.mjs .tmp-h5 8900 http://127.0.0.1:8802
node ../../scripts/cross-end/run-h5-baseline.mjs

# 4. Web
node scripts/audit-core-journeys.mjs --base=http://127.0.0.1:8877 --out=... --agent-id=8ce682b4-9d3b-4e3e-b3b5-24420cb58dff
```

## 口径（踩过的坑，别再踩）

1. **Web 登录态**：只拷 cookie 会先打一轮 401 且拍不到学情概览；必须 `context.storageState()` 连 localStorage 一起继承。
2. **RN 宽档**：RN web 有 430px 预览壳，768/1440 必须注入 `#root{max-width:none;width:100%}`，否则拍到的是居中手机卡。
3. **小程序分包**：Taro H5 壳把 `taro_navigation_page` 设为隐藏，截图前补 `display:block`；这只作用于截图上下文，不改产物。
4. **小程序存储形状**：`ihui_token` / `ihui-user-info` 必须写成 `JSON.stringify({data})`，裸值会被判空变游客态。
5. **小程序 i18n**：zh-CN 内联包缺键会显示裸 key；远端包不能覆盖内联包，需要补 `js/app.*.js` 内联字典。
6. **小程序 rpx 浮窗**：`FloatBox` 用内联 rpx 定位，Taro H5 不渲染，H5 截图看不到；必须在微信开发者工具/真机验。
7. **Web dev**：Turbopack 缓存涨到数 GB 会卡 `Compiling /` 并静默退出，清 `apps/web/.next/dev`（纯本地缓存）即可。
8. **同名不同页**：Web `/` 是公开落地页，RN `/` 是第三 Tab 社区首页，小程序 `/pages/index/index` 是 AI 助手入口页（第三 Tab 是 `pages/community/index`）。三端 `home` 不能按同名对齐。

## 噪声口径

WS 401/403（`/ws/ticket`、`/ws/broadcast`、`/ws/notifications`）、`setTabBarStyle:fail`、`ERR_FAILED`、静态 404 属于夹具噪声，脚本单列 `harnessNoise`，不计业务错误。业务 API 错误才算失败。

## 当前已知未闭合（外部阻塞，非代码问题）

- 小程序 `FloatBox` 真机/微信开发者工具未验：本机未安装微信开发者工具，也没有 Android SDK/adb。
- 小程序 H5 只是验证壳，768/1440 是 WebView 布局，不等于微信平板。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
