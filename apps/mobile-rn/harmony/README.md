# 智汇AI 鸿蒙适配工程

第一阶段（2026-11-30 起）：**可安装的 ArkTS WebView 壳**。

## 现状

- 工程根：`apps/mobile-rn/harmony`
- 包名：`zh.ai.sq.harmony`（正式上架前需在 AGC 建对应鸿蒙应用并改成审核通过的 bundleName）
- 页面：`entry/src/main/ets/pages/Index.ets` 加载 `https://www.aizhs.top`
- 权限：仅 `ohos.permission.INTERNET`
- 构建：需要 DevEco Studio / hvigor（本机当前未安装，`node scripts/harmony-build.mjs --json` 会点名缺工具链）

## 为什么先做 WebView 壳

现有 RN 工程直接迁 RNOH 需要重编原生依赖（相机、文件、推送、微信支付等），在第一阶段先锁定：
1. HarmonyOS 工程结构、包名、图标、网络权限；
2. 页面可达性与安全区；
3. AGC 鸿蒙应用/签名链路的落点。

## 下一阶段（RNOH）

1. 在 `apps/mobile-rn/package.json` 接入 `react-native-harmony` / `@rnoh` 运行时；
2. 用 RNOH 容器替换 `pages/Index.ets`，复用 `src/` 业务代码；
3. 按 `src/platform/*` 的适配点补 ArkTS 桥（推送、文件、相机、深链）；
4. 产出 `.hap` 后登记 `app_versions` 的 `harmony` 平台。

## 验证

```powershell
node scripts/harmony-build.mjs --json
```

当前预期：产物工程配置为 found；RNOH 运行时、DevEco/hvigor、签名材料、商店端点仍为 missing，需按脚本的 owner 表补齐。
