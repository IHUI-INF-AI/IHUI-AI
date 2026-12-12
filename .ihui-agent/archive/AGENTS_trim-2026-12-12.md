<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  本文件是 AGENTS.md 体积预算(96,000 字节)的归档落点:整段逐字移入,判据与内容一字未改。
  移出原因只有一个 —— 这些是"取证叙述"(历史事故/实测读数),不是活约束;
  AGENTS.md 逐字注入每一轮对话,叙述性内容留在正文会挤掉真正要读的规则。
  原位保留一句指针注记。引自 AGENTS.md 的段落在下方按原行顺序逐字复刻。
-->
# AGENTS.md 体积归档 · 2026-12-12

## 一、来自「作用域」段(原 §0 前言后的 `> 作用域:` 引用块)

> 旧值在这里写死过 `G:/IHUI-AI`,而同一行下一条就要求"不得把本文当本机事实" —— 这处自相矛盾的代价在 2026-11-05 被量到:自主派发环 68 份会话转录里 19 份按 `G:/` 拼路径,检索因此全空、整班零写盘。

## 二、来自 §0 第 17 条「宿主系统不可污染铁律」(2026-12-01 机主定案)

> **代价先例(2026-12-01)**:凌晨为搭 Windows 26H2 实验环境创建 40GB 虚拟硬盘并写入 VHD 引导项与恢复入口,机主当天无法开工,清理与回滚耗掉整整一天。

## 三、来自 §0 第 12 条「多 agent 并发复用同一套 dev server」的实测读数(2026-11-21 机主实测)

> 本机 i7-12700F/64GB,实测开 8 个「各自拉整套 dev 环境(next dev turbopack + tsc --noEmit + tsx watch + uvicorn)」的 agent 对话即卡死(单 web turbopack 缓存 5970MB、CPU 空闲基线 60-70%)。

## 四、来自 §4「RN 端 UI 单源」的二十四档逐条枚举(2026-12-12 移出)

> ActivityIndicator / Modal / activeOpacity / TextInput / 屏内自建空态 / 可替代的裸 Pressable / 语义色字面量 / 裸 RefreshControl / 远程图无失败兜底 / 裸 KeyboardAvoidingView / console / 静态取屏高 / 时间字符串本地手拼 / 文件体积本地手算 / 分转元本地手算 / 原生 Switch / useColorScheme 直取 / Linking.openURL / Share.share / TouchableOpacity / 写剪贴板 / 相册权限 / 手写分页状态机 / Linking.openSettings

**注**:这一族的逐档出口与行内豁免名的**现行真相源**是 `README.md` 的 `check-rn-ui-single-source.mjs` 那一段(判据现读),不在本归档件。归档此处只为留一份"当初移出去的是什么"的可追溯副本。
