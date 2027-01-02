# Smooth（第三方开源源码，随 IHUI-AI 工具区收录）

Smooth 是 Windows 11 的开源外壳（悬浮玻璃任务栏 / 开始菜单 / Alt+Tab / 快捷设置），
Rust 编写、单文件 exe、无需管理员权限。本目录是 IHUI-AI 把 Smooth 作为内置桌面工具
随项目分发的**上游源码原件**，供 `scripts/smooth-tool.mjs` 构建，也供桌面端打包脚本
`scripts/desktop-smooth-bundle.mjs` 取用官方发布件。

## 来源与版本

| 项 | 值 |
|---|---|
| 上游仓库 | https://github.com/fursonek/smooth |
| 版本 | **v0.7.2**（2027-01-01 发布） |
| 标签 | `v0.7.2` → 提交 `ab01cff09f4b0603bb0640538bc5282001fb2d7b` |
| 许可证 | 主程序 `shell`/`core`/`platform`：**GPL-3.0-only**（见 `LICENSE`）；`motion`/`shapes`/`compose`：MIT OR Apache-2.0 |
| 机器可读清单 | `manifest.json`（版本 / 提交 / 各架构发布件大小与 SHA-256 / 下载地址） |

## 收录范围与完整性

- 收录上游 v0.7.2 标签的源码与文档（略去不参与构建的 CI 配置、宣传片工具包与 README 大配图）：
  `crates/`（204 个文件）、`Cargo.toml`、`Cargo.lock`、`README.md`、`CHANGELOG.md`、`CONTRIBUTING.md`、
  `LICENSE`、`docs/`、`rustfmt.toml`、`.cargo/config.toml`、`.gitattributes`、`.gitignore`。
  共 **219 个文件，约 5.58 MB**。
- 未收录（均不参与 Rust 构建）：`.github/`（上游 CI 工作流，3 个文件）；`film/`（上游宣传片制作工具包，
  19 个文件，内含的录制模板 HTML 会被仓库 UI 红线守门判为分割线并拦截推送）；`docs/images/banner.webp`
  （README 横幅配图，3.6 MB，超仓库字节守门单文件 2 MB 上限）。跳过规则写在
  `scripts/smooth-upstream-sync.mjs`，结果记入 `manifest.json` 的 `sourceExcludedDirs` / `sourceExcludedFiles`。
- 完整性：解压后逐文件计算 git blob SHA-1，与 GitHub API 给出的 `v0.7.2` 目录树逐一比对，
  **219 个文件全部一致、0 差异**（该标签目录树共 242 个 blob，另 23 个即上述未收录项）。
- **本地未改动任何一行上游源码**（字节级一致）。项目侧的一键配置逻辑写在
  `scripts/smooth-tool.mjs`，不写进本目录，方便日后整目录替换升级。

## 合规（GPL-3.0）

- 本目录保留上游 `LICENSE`（GPL-3.0）与版权人 `Smooth contributors`，不改名、不冒充自研。
- 本目录与 IHUI-AI 自有代码（Apache-2.0）**分层共存**：自有源码不复制粘贴 GPL 代码；
  一键配置脚本只调用上游 exe 的命令行接口（`--install` / `--quit` / `--restore`）。
- 对外分发 Smooth 二进制时，随附本目录源码即满足 GPL-3.0 的源码提供义务。

## 构建与一键配置

```powershell
# 从本目录源码构建（需要 Rust >= 1.90 与 VS C++ 构建工具；上游 .cargo/config.toml 已静态链接 CRT）
cd tools/smooth
cargo build --release          # 产物 target/release/smooth.exe，约 4.2 MB

# 回到仓库根目录后一键配置 / 启停（详见 scripts/smooth-tool.mjs）
node scripts/smooth-tool.mjs status
node scripts/smooth-tool.mjs enable      # 一键安装并启用 Smooth 任务栏
node scripts/smooth-tool.mjs disable     # 退出 Smooth，自动还原 Windows 原生任务栏
node scripts/smooth-tool.mjs restore     # 异常兜底：强制还原 Windows 任务栏
```

## 升级步骤

1. 用上游新 tag 的源码包整目录替换 `tools/smooth/`（保留本 `VENDOR.md` 并更新版本表）；
2. 更新 `tools/smooth/manifest.json`（版本、提交、发布件大小、SHA-256、下载地址）；
3. `node scripts/smooth-tool.mjs status` 复核，`--json` 会带出新旧版本差异。
