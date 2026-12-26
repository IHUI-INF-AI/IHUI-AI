<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

# CLI 工具指南

> `apps/cli/`(`ihui-cli`)是 IHUI-AI 平台的命令行 AI 编码代理,对标 Claude Code / Codex,提供交互式 REPL、自主多步 Agent、24 源配置导入、subagent 并行协作、skills/plugins 扩展、MCP 工具集成、ACP 协议嵌入等能力,跨平台运行(Windows / macOS / Linux)。

---

## 总览

`ihui` CLI 是一个 TS 编写的 AI 编码代理,定位为"开发者工位上的智能搭档",核心能力:

- **交互式 REPL**:多轮对话 + 工具调用循环,支持 `--json` Headless 模式(CI/CD 友好)
- **自主 Agent**:单条命令驱动多步任务,带权限守卫、检查点、撤销重做
- **24 源配置导入**:从 Claude Code / Codex / Cursor / Windsurf 等 24 个 AI 工具的本地配置一键导入供应商
- **subagent 并行**:fork 子进程真并行,4 种协作拓扑(star / mesh / chain / hierarchical)
- **skills / plugins**:六级目录平面加载 skills + 插件市场 + 工具 / 钩子 / 命令扩展
- **多端嵌入**:ACP 协议嵌入 Zed / VSCode / Cursor;server 模式供手机 / 网页远程驱动

完整源码位于 `apps/cli/src/`(50+ 子目录),测试位于 `apps/cli/tests/`。

- 包结构总览见 [PACKAGES.md](./PACKAGES.md)。
- 多端协同与 8 端定位见 [MULTI_END.md](./MULTI_END.md)。
- 发布流程见 [RELEASE.md](./RELEASE.md)。

### 关键依赖

| 依赖 | 版本 | 用途 |
| --- | --- | --- |
| `commander` | ^12.1.0 | 命令行参数解析 + 子命令 |
| `chalk` | ^5.3.0 | 终端着色 |
| `inquirer` | ^12.3.0 | 交互式提示 |
| `ora` | ^8.1.0 | 加载动画 |
| `ws` | ^8.18.0 | WebSocket(server / remote 模式) |
| `vscode-jsonrpc` / `vscode-languageclient` | ^8.2.1 / ^9.0.1 | ACP / LSP 协议 |
| `@agentclientprotocol/sdk` | ^1.2.1 | Agent Client Protocol |
| `gpt-tokenizer` | ^3.4.0 | token 计数(上下文压缩) |
| `dotenv` | ^16.4.7 | `.env` 加载 |

要求 Node ≥ 20.10.0。

---

## 安装与启动

### 方式一:开发模式(源码运行)

```bash
# 克隆仓库后
pnpm install
pnpm --filter ihui-cli dev          # tsx 直跑源码,无需构建

# 或构建后运行
pnpm --filter ihui-cli build
node apps/cli/dist/index.js
```

### 方式二:npm 全局安装

```bash
npm install -g ihui-cli
ihui --version
```

### 方式三:4 包管理器分发(跨平台)

`deploy/` 下提供 4 套包管理器清单,发布流程见 [RELEASE.md](./RELEASE.md):

| 平台 | 工具 | 清单文件 | 安装命令 |
| --- | --- | --- | --- |
| Windows | winget | `deploy/winget/IHUI.IHUI.yaml` | `winget install IHUI.IHUI` |
| Windows | scoop | `deploy/scoop/ihui.json` | `scoop install ihui` |
| macOS / Linux | Homebrew | `deploy/homebrew/ihui.rb` | `brew tap ihui/ihui && brew install ihui` |
| Linux | Snap | `deploy/snap/snapcraft.yaml` | `sudo snap install ihui --classic` |

> winget 与 scoop 提供 x64 + arm64 双架构;Homebrew 依赖 `node@22`;Snap 基于 `core22` + `node/22/stable`,`confinement: classic`。

### 方式四:预编译二进制(GitHub Release)

`release-cli.yml` workflow 在 `cli-v*` tag 推送时构建 6 个二进制包(linux/macos/windows × x64/arm64),从 [GitHub Releases](https://github.com/IHUI-INF-AI/IHUI-AI/releases) 下载解压即可。

---

## 命令体系

`ihui` 基于 commander 构建,主命令带全局选项,子命令按功能分组。

### 全局选项

| 选项 | 说明 | 默认值 |
| --- | --- | --- |
| `-m, --model <id>` | 模型 ID | `default` |
| `-w, --workspace <path>` | 工作区路径 | `process.cwd()` |
| `--max-iterations <n>` | 最大工具循环次数 | `25` |
| `--max-turns <n>` | `--max-iterations` 别名(对齐 OpenAI o1/o3 术语) | — |
| `--api-url <url>` | 后端 API 地址 | `http://localhost:8803` 或 `IHUI_API_URL` |
| `--api-key <key>` | API 密钥(建议用 `IHUI_API_KEY` 环境变量) | — |
| `--resume <session-id>` | 恢复指定会话 | — |
| `--continue` | 继续最近会话 | — |
| `--json` | Headless 模式:输出 NDJSON 事件流(非 TTY 自动启用) | — |
| `--output-format <fmt>` | 输出格式:`text\|json\|markdown\|yaml` | `text` |
| `--mcp` | 启用 MCP 工具(从 `~/.ihui/mcp.json` 加载) | — |
| `--allow-dangerous` | 允许危险工具自动执行(默认拒绝) | — |
| `--plan` | 强制 Agent 先输出任务规划再执行 | — |
| `--temperature <n>` | LLM 温度(0-2) | — |
| `--max-tokens <n>` | 最大生成 token 数 | — |
| `--locale <l>` | 界面语言:`zh-CN\|en\|ja\|ko\|zh-TW` | `IHUI_LOCALE` 或 settings |
| `-f, --prompt-file <path>` | 从文件读取 prompt(支持超长 PRD) | — |
| `--tools <list>` | 工具白名单(逗号分隔) | — |
| `--disallowed-tools <list>` | 工具黑名单(逗号分隔) | — |
| `--permission-mode <m>` | 权限模式:`default\|acceptEdits\|bypassPermissions\|plan\|manual` | `default` |
| `--no-update-check` | 禁用启动时版本检查(默认每 24h 检查 npm) | — |

### 主命令与子命令

| 命令 | 说明 | 实现文件 |
| --- | --- | --- |
| `ihui [prompt]` | 省略 prompt → 进入交互式 REPL;有 prompt → 直接执行任务并退出 | `commands/repl.ts` + `commands/agent.ts` |
| `ihui chat` | 进入多轮对话模式(REPL 别名) | `commands/repl.ts` |
| `ihui agent [task]` | Agent 模式:自主多步执行(支持 `--json` + `--prompt-file`) | `commands/agent.ts` |
| `ihui init` | 在当前目录创建 `AGENTS.md` 模板 | `commands/template.ts` |
| `ihui sessions` | 列出历史会话 | `commands/session.ts` |
| `ihui mcp list/add/remove` | MCP 服务器管理(stdio / http / sse) | `commands/mcp-config.ts` |
| `ihui capabilities` | 列出工具 / 钩子 / slash 命令能力 | `commands/capabilities.ts` |
| `ihui checkpoint` | 检查点管理(快照 / 回滚) | `commands/checkpoint.ts` |
| `ihui hooks` / `ihui hooks-auto` | 钩子管理 + 自动发现 5 目录 hooks | `commands/hooks.ts` + `hooks-auto.ts` |
| `ihui import sources/parse/commit/history` | 24 源配置导入 | `commands/import.ts` |
| `ihui subagent-parallel` | 并行 fork N 个子 agent | `commands/subagent-parallel.ts` |
| `ihui skills list/show` | 查看 / 列出已加载 skills | `skills/index.ts` |
| `ihui settings init/path` | 管理 `~/.ihui/settings.json` | `commands/settings.ts` |
| `ihui acp` | 启动 ACP server,供编辑器嵌入 | `acp/server.ts` |
| `ihui serve` | 启动 Agent 内核 HTTP/WS server(端口 8841),支持远程驱动 | `commands/serve.ts` + `server/index.ts` |
| `ihui connect <url>` | 作为 TUI client 连接远程 Agent server 的 WebSocket | `commands/connect.ts` + `client/index.ts` |
| `ihui undo [steps]` / `ihui redo [steps]` | 多步回滚 / 重做文件改动 | `commands/undo-redo.ts` |

---

## 24 源配置导入

`ihui import` 子命令从本地其他 AI 工具的配置文件导入供应商到 IHUI 账号,避免重复填写 baseUrl / apiKey。配置定义在 `apps/cli/src/commands/import.ts`,24 个合法 `source` 值:

| Source | 对应工具 | 解析的本地配置 | providerCode 示例 |
| --- | --- | --- | --- |
| `cc-switch` | cc-switch | `~/.cc-switch/config.json` | claude / openai |
| `codex++` | codex++ | `~/.codex-plus/config.toml` | openai |
| `claude-cli` | Claude CLI | `~/.claude/settings.json` | anthropic |
| `codex-cli` | OpenAI Codex CLI | `~/.codex/auth.json` + `~/.codex/config.toml` | openai |
| `gemini-cli` | Gemini CLI | `~/.gemini/settings.json` | google |
| `hermes` | Hermes | `~/.hermes/config.json` | custom |
| `env-file` | 通用 `.env` | `.env` / `.env.local` | (从 ENV 推断) |
| `cursor` | Cursor | `~/.cursor/config.json` | openai / anthropic |
| `windsurf` | Windsurf | `~/.windsurf/config.json` | openai |
| `cline` | Cline | `~/.cline/config.json` | openai |
| `aider` | Aider | `~/.aider.conf.yml` | openai |
| `ide` / `ide-work` | 自研 AI IDE(配置导入) | `~/.ihui-agent/config.json` | anthropic |
| `qoder` / `qoder-work` | Qoder(个人 / 工作区) | `~/.qoder/config.json` | openai |
| `codex-desktop` | Codex Desktop | `%APPDATA%/Codex/config.json` | openai |
| `claude-code-desktop` | Claude Code Desktop | `%APPDATA%/Claude/config.json` | anthropic |
| `github-copilot` | GitHub Copilot | `~/.config/gh-copilot/config.json` | github |
| `amazon-q` | Amazon Q | `~/.amazonq/config.json` | amazon |
| `continue` | Continue | `~/.continue/config.json` | openai |
| `tabnine` | Tabnine | `~/.tabnine/config.json` | tabnine |
| `cody` | Sourcegraph Cody | `~/.cody/config.json` | sourcegraph |
| `zed` | Zed | `~/.zed/settings.json` | openai / anthropic |
| `antigravity` | Antigravity | `~/.antigravity/config.json` | google |

> 设计要点:解析在**服务端**完成(`/api/user/cli-import/parse-file`),CLI 端不引入 `sql.js` / `smol-toml` 等重依赖;apiKey 等敏感字段仅在服务端处理,CLI 端只显示脱敏后的 preview。

### 导入策略

| 策略 | 说明 |
| --- | --- |
| `skip`(默认) | 同名供应商已存在则跳过 |
| `overwrite` | 同名供应商覆盖更新 |
| `clone` | 克隆为新供应商(追加后缀) |

### 调用示例

```bash
# 列出支持的导入来源
ihui import sources

# 解析本地文件并预览(不落库)
ihui import parse cursor ~/.cursor/config.json

# 解析 + 落库(默认 skip 策略)
ihui import commit cursor ~/.cursor/config.json

# 覆盖策略
ihui import commit cursor ~/.cursor/config.json --strategy overwrite

# 查询导入历史(最近 50 条)
ihui import history
```

---

## subagent 并行协作

`ihui subagent-parallel` 通过 `child_process.fork` 真并行 spawn N 个子 agent,核心实现在 `apps/cli/src/commands/subagent-collab.ts`。

### 4 种协作拓扑

| 拓扑 | 路由模式 | 适用场景 |
| --- | --- | --- |
| `star`(默认) | 主 agent 中转,所有消息经主 agent 分发 | 集中调度、强一致性 |
| `mesh` | 对等全连接,subagent 之间直接通信 | 高并发去中心化协作 |
| `chain` | 链式 handoff,A 输出传给 B,B 传给 C | 流水线式任务(调研→编码→审查) |
| `hierarchical` | 树状,按角色组长分发 | 大型任务分层委派 |

### 核心机制

| 机制 | 说明 |
| --- | --- |
| 共享黑板(blackboard) | 所有 peer 读写同一份 `Map` 状态,支持 `watch(key, handler)` 订阅变更 |
| 消息总线 | 内存 `EventTarget`(Node.js 内置),不走网络 |
| 冲突仲裁 | 多 peer 改同一文件时按策略仲裁:`last-write-wins` / `merge` / `voting` / `escalate` |
| 隔离模式 | `none`(共享工作区)/ `worktree`(git worktree 隔离,避免冲突) |
| 执行器 | `SubagentPeer.executeTask` 接受外部注入的 executor(默认 stub,主 agent 注入真实 LLM executor) |

### 5 种 persona

| Persona | 职责 |
| --- | --- |
| `researcher` | 调研、信息收集 |
| `coder` | 编码实现 |
| `reviewer` | 代码审查 |
| `planner` | 任务分解、规划 |
| `general` | 通用助手 |

### 自定义 Markdown 子智能体（`.ihui/agents/*.md`）

在 `~/.ihui/agents/`（用户级）或 `<工作区>/.ihui/agents/`（工作区级）放置 Markdown 文件即可新增子智能体角色，工作区同名文件覆盖用户级，内置 5 个角色不可被同名覆盖。`dispatch_subagent` 与 `spawn_parallel` 的 `persona` 枚举会自动追加这些角色，未指定 `model` / `max-iterations` 时使用角色默认值。

```markdown
---
name: security-reviewer
description: 安全审查专家（什么时候该派它）
model: auto
tools: [read_file, grep, glob]
blocked-tools: [write_file, run_command]
max-iterations: 8
---
你是一名安全审查专家……
```

`name` 与 `description` 必填，正文即系统提示词；`tools` / `blocked-tools` 为行内数组，`max-iterations` 取 1–100 的整数。未知顶层键只产生告警、不拦截；坏文件不会阻塞其他角色加载。

### 调用示例

```bash
# star 拓扑:1 个 coder + 1 个 reviewer 并行
ihui subagent-parallel \
  --persona coder --task "重构 auth 模块" \
  --persona reviewer --task "审查 auth 改动"

# chain 拓扑:调研 → 编码 → 审查 流水线
ihui subagent-parallel \
  --persona researcher --task "调研 LangGraph API" \
  --persona coder --task "实现工作流" \
  --persona reviewer --task "审查实现" \
  --topology chain

# worktree 隔离 + 8 并发
ihui subagent-parallel \
  --persona coder --task "修 bug #1" \
  --persona coder --task "修 bug #2" \
  --persona coder --task "修 bug #3" \
  --isolation worktree --max-workers 8 \
  --json
```

> `--persona` 与 `--task` 必须成对出现(数量匹配);`--max-workers` 控制并发上限(默认 4);`--timeout` 单任务超时秒数(默认 300)。

---

## skills 系统

`apps/cli/src/skills/index.ts` + `sync.ts` 实现 skills 平面加载机制,灵感来自 Claude Code / Cursor 的 skills。

### 六级目录扫描(优先级从高到低)

| 优先级 | 目录 | 说明 |
| --- | --- | --- |
| 1(最高) | `<cwd>/.ihui/skills/*.md` | 项目本地 |
| 2 | `<cwd>/.agents/skills/*.md` | 通用 agent 社区 |
| 3 | `<cwd>/.claude/skills/*.md` | Claude Code 兼容 |
| 4 | `<cwd>/.cursor/skills/*.md` | Cursor 兼容 |
| 5 | `<repo-root>/.ihui/skills/*.md` | 仓库根(从 cwd 向上找到 `.git` 止) |
| 6(最低) | `~/.ihui/skills/*.md` | 用户全局 |

同名 skill 高优先级覆盖低优先级。只扫描 flat `*.md` 文件(不递归子目录),文件名 stem → slash 命令名。

### Skill 文件 frontmatter

```markdown
---
name: refactor-helper          # 可选,覆盖文件名 stem
description: 一句话描述          # 可选
allowed-tools: [read_file, grep]  # 可选,工具白名单
tools: [write_file]            # 等价于 allowed-tools(行业兼容字段)
model: gpt-4o                  # 可选,模型覆盖
tags: [coding, review]         # 可选,分类标签
---
<skill 正文,注入 system prompt>
```

### 加载后行为

- skill 名注册为 slash 命令(`/skill <name>` 展示内容)
- 所有 skill 内容合并注入 system prompt 的"项目上下文"段(按优先级去重)

### 调用示例

```bash
# 列出已加载 skills
ihui skills list

# 查看指定 skill
ihui skills show refactor-helper
```

---

## plugins 系统

`apps/cli/src/plugins/` 提供插件加载、注册、市场安装能力:

| 文件 | 职责 |
| --- | --- |
| `loader.ts` | 加载插件目录,校验 manifest |
| `registry.ts` | `PluginRegistry` 注册 / 注销插件,管理 setup / teardown 生命周期 |
| `paths.ts` | 插件搜索路径解析 |
| `cache.ts` | 插件缓存(避免重复加载) |
| `marketplace.ts` | 插件市场元数据查询 |
| `installer.ts` | 从市场安装插件 |
| `types.ts` | `PluginManifest` / `PluginDefinition` / `PluginContext` 类型契约 |

### 插件扩展点

| 扩展类型 | 注入位置 |
| --- | --- |
| `toolExtensions` | 合并到 Agent 主循环的工具列表 |
| `hookExtensions` | 合并到 hooks 系统 |
| `commandExtensions` | 合并到 slash-registry |
| `TurnContributor` | 每轮对话前贡献上下文 |

### 加载流程

```typescript
import { loadPlugins, loadPluginsWithDiagnostics, PluginRegistry } from './plugins/index.js'

// 需要知道"哪些清单被跳过了、为什么"时走诊断出口(每份被跳过的清单恰好一条 diagnostic:
// 稳定 code + file + severity);同名多份 ⇒ 两份都不装载,各点名对方路径。
const { plugins: defs, diagnostics } = loadPluginsWithDiagnostics({ pluginsDir: './plugins' })
for (const d of diagnostics) {
  const report = d.severity === 'error' ? console.error : console.warn
  // related 段不可省:歧义弃权(G-684)的"对方那一份"只住在 relatedFiles 结构化字段里
  const related = d.relatedFiles?.length ? ` | related: ${d.relatedFiles.join(', ')}` : ''
  report(`  [plugin:${d.code}] ${d.file}${d.pluginName ? ` (${d.pluginName})` : ''} — ${d.message}${related}`)
}
// loadPlugins() 仍是旧的数组契约(等价于 loadPluginsWithDiagnostics().plugins,丢弃 diagnostics)
const registry = new PluginRegistry()
registry.registerAll(defs)
await registry.runSetups()
const tools = registry.getToolExtensions()
// 退出时
await registry.runTeardowns()
```

> **G-728**:agent 的真实装载点(`src/commands/agent.ts` 的 `setupAgentTools`)已从数组薄封装
> `loadPlugins()` 改走上面的诊断出口,并经 `reportPluginDiagnostics(defs 判据之前)` 按 severity
> 逐条派发(`error` ⇒ `console.error`,即"有清单没被装载";`warning` ⇒ `console.warn`,即"装载了但有内容被忽略")。
> 派发不依赖是否装上任何插件——全部清单都坏时同样逐条点名到日志(`--silent` 时抑制人读输出)。

---

## 其他核心子系统

### plan 系统(`src/plan/`)

| 文件 | 职责 |
| --- | --- |
| `machine.ts` | 任务规划状态机(待规划 → 规划中 → 待确认 → 执行中 → 完成 / 失败) |
| `types.ts` | PlanStep / PlanState 类型契约 |
| `index.ts` | 入口 re-export |

`--plan` flag 强制 Agent 先输出任务规划(plan 块)再执行工具,适合长任务。

### memory 系统(`src/memory/`)

| 文件 | 职责 |
| --- | --- |
| `chunker.ts` | 长文本分块(适配 embedding 窗口) |
| `embedding.ts` | 向量化调用 |
| `hybrid-search.ts` | 混合检索(向量相似度 + 关键词 BM25) |
| `query-expansion.ts` | 查询扩展(同义词 / 子查询) |
| `index.ts` | 入口 |

为 Agent 提供跨会话记忆能力。

### voice 语音(`src/voice/`)

| 文件 | 职责 |
| --- | --- |
| `language.ts` | 多语言识别(zh / en / ja / ko 等) |
| `index.ts` | 语音输入 / 输出集成 |

### mermaid 图表(`src/mermaid/`)

`index.ts` 提供流程图 / 时序图 / 架构图生成能力,Agent 可调用生成可视化图表描述。

### sandbox 沙箱(`src/sandbox/`)

`index.ts` 提供代码执行隔离环境,运行不可信代码片段时限制文件系统 / 网络访问。

### sessions 会话(`src/sessions/`)

| 文件 | 职责 |
| --- | --- |
| `index.ts` | 会话创建 / 列表 / 加载 / 持久化 |
| `state-store.ts` | 会话状态存储(JSON 文件) |
| `session-tree.ts` | 本地会话树：开分支 / 切换 / 摘要提示词 / 树与历史一致性校验 |
| `types.ts` | ChatMessage / Session 类型 |

会话持久化到 `~/.ihui/sessions/`,支持 `--resume` / `--continue` 恢复。本地会话树会随旧会话文件与 sessions 状态一并保存，`--resume`、`--continue`、`/sessions resume` 恢复后保留旁支并可继续切换；树与激活支线历史不一致时自动回退按线性历史重建。

REPL 内 `/tree` 命令族（与既有 `/fork` 截断拷贝、`/branch` 服务端分叉互不影响）：

| 命令 | 说明 |
| --- | --- |
| `/tree list` | 列出各支线、消息数与当前激活标记 |
| `/tree new <序号> <名字>` | 在当前分支的第 N 条消息处开新支线 |
| `/tree switch <名字或 id> [--summarize]` | 切换激活支线，当前历史投影为对应路径；带 `--summarize` 时先摘要离开支线的独有消息并追加到目标支线，失败/空摘要则不切换、不改树 |
| `/tree merge [支线名]` | 把指定支线折叠为摘要，追加回主线 |

REPL 内 `/export [markdown|html|json]`（默认 `markdown`）会先同步当前会话与树落盘，再复用既有 `ShareManager` 导出离线快照并返回本地地址、防篡改 hash 与大小；非法格式直接拒绝且不创建文件。`/clone` 则把当前激活分支历史与完整会话树复制为新会话文件，当前会话保持不变。`/name <名称>` 为当前会话设置有辨识度的名称（最多 80 字符），`/name` 回显当前名称；名称随会话与退出状态落盘并在 `/sessions` 列表中显示，恢复会话后保留。`/new` 会先保存当前会话（含历史、会话树、名称与状态快照），再在 REPL 内切到一份全新的空会话，旧会话可随时通过 `/sessions resume` 恢复；当前有任务运行时拒绝切换。`/copy` 会复用既有跨平台剪贴板实现，把最后一条 assistant 回复写入系统剪贴板；无回复、写入失败或内容超出单次上限被截断时均明确提示。

第六轮 Pi 对齐能力：`/thinking [minimal|low|medium|high|xhigh|max|ultra|default]` 查看或切换当前模型思考档位，并透传给 `streamChat` 的 `reasoningEffort`；`/compact [自定义要求]` 在启用 `compactionV2` 时把自定义要求追加到压缩摘要提示词并跳过预压缩缓存，未启用时明确拒绝；`!<命令>` 通过既有 `/bash` 执行并优先写入会话历史（超长输出截断提示），`!!<命令>` 仅执行不写入历史，任务运行中拒绝；`/reload` 使下一条消息自动重建 AGENTS.md、skills、memory 与 plugins（自定义命令本就实时读取）；`/session` 汇总当前会话名称、ID、工作区、模型、消息数、上下文用量与思考档位；`/resume [id]` 复用 `/sessions` 列出或恢复历史会话。

自定义命令（`~/.ihui/commands/*.md` 与项目级 `<workspace>/.ihui/commands/*.md`，同名时项目级覆盖用户级）的正文占位符除 `$ARGUMENTS`、`$1..$n` 外，还支持 Pi 风格模板表达式：`${1:-默认值}`（缺参走默认值，不报缺参）、`${@}`、`${@:-默认值}`、`${@:N}`、`${@:N:L}`（按位置参数切片）。替换仍走单遍扫描，参数或默认值里写出的 `$1` 不会被二次展开。

### tui 终端 UI(`src/tui/`)

| 文件 | 职责 |
| --- | --- |
| `fuzzy-file.ts` | 模糊文件查找(fzf 风格) |
| `image-input.ts` | 图片输入(粘贴 / 拖拽) |
| `mode-manager.ts` | 模式切换(plan / manual / auto) |
| `prompt-builder.ts` | prompt 构建 |
| `prompt-enhancer.ts` | prompt 增强 |

### ACP 协议(`src/acp/server.ts`)

启动 Agent Client Protocol server,供 Zed / VSCode / Cursor 等编辑器通过 JSON-RPC 嵌入 IHUI Agent。

```bash
ihui acp
# 编辑器侧通过 stdio 启动该命令，按 ACP JSON-RPC 协议与 Agent 通信
```

### server 模式(`src/server/`)

| 文件 | 职责 |
| --- | --- |
| `agent-core.ts` | Agent 内核(本机跑内核,手机 / 网页 / 其他端连接控制) |
| `http-server.ts` | HTTP server(`POST /message` SSE / `GET /sessions` / `GET /health`) |
| `ws-bridge.ts` | WebSocket 桥(`/ws` 实时双向) |
| `index.ts` | 入口 |

```bash
ihui serve --port 7788 --host 127.0.0.1
# 鉴权两条通道:IHUI_AGENT_TOKEN(共享 Bearer)或服务端 API Key 透传,详见「机器凭据接入」
# 两条都未配置则无鉴权,仅本地开发
```

### SDK 嵌入（`@ihui/agent-sdk`，仓库内包，非公开 npm 包）

外部 Node/TypeScript 程序可以不经过 REPL，直接以 SDK 方式驱动 ACP 子进程：`query()` 返回异步生成器，逐条产出 `AgentEvent`（`message` / `tool_call` / `tool_update` 等），结束时返回 `QueryResult`（会话 ID、停止原因、退出码）。

```ts
import { query } from '@ihui/agent-sdk';

const run = query({
  cwd: process.cwd(),
  prompt: '解释 README 的启动步骤',
  // 可按需传入 canUseTool 处理工具审批（这里示例为全部放行）
  canUseTool: async () => ({ behavior: 'allow' }),
});

let step = await run.next();
while (!step.done) {
  if (step.value.type === 'message') process.stdout.write(step.value.text);
  step = await run.next();
}
const result = step.value;
console.log(`\nstop=${result.stopReason} exit=${result.exitCode}`);
```

> 说明：该包在仓库内为 `private`（`packages/agent-sdk`），仓库内脚本可通过 workspace 依赖引用；仓库外使用请走 `ihui acp` 协议或 `ihui serve` HTTP/WS 服务。

### 配置文件(`src/config/`)

| 文件 | 职责 |
| --- | --- |
| `cli.ts` | CLI flag 解析 |
| `credentials.ts` | 机器凭据 vs 人凭据:分类 / 脱敏 / 出站头 / 入站鉴权 / errorCode 归一 |
| `defaults.ts` | 默认值 |
| `env.ts` | 环境变量加载(`IHUI_*`) |
| `merge.ts` | 合并优先级:CLI flag > 环境变量 > `~/.ihui/settings.json` > defaults |
| `index.ts` | 入口 `resolveEffectiveConfig` |

### 其他辅助模块

| 模块 | 文件 | 职责 |
| --- | --- | --- |
| 主题 / 高亮 | `highlight.ts` | 代码高亮 |
| 提示队列 | `prompt-queue.ts` | 多 prompt 排队 |
| 提醒 | `reminders.ts` | 定时提醒 |
| redact 脱敏 | `redact.ts` | 日志 / 输出敏感字段脱敏 |
| 紧凑压缩 v2 | `compaction-v2.ts` | 上下文压缩(超长对话) |
| 崩溃处理 | `crash-handler.ts` | 全局未捕获异常兜底 |
| 升级器 | `updater.ts` | 启动时检查 npm 新版本(每 24h) |
| doom-loop 检测 | `doom-loop-detector.ts` | 检测 Agent 死循环 |
| interjection | `interjection.ts` | 用户中途打断注入 |
| 审计 | `audit.ts` | 操作审计日志查询 |
| 取消注册 | `cancel-registry.ts` | AbortController 管理 |
| 流式 chunk | `stream-chunk.ts` | 流式响应 chunk 解析 |

---

## 机器凭据接入(CLI / ACP / serve)

CLI 历史上只认「人凭据」(登录拿到的 JWT)。本节补齐「机器凭据」(服务端签发的 API Key),
让 CI/CD、其他 Agent、后端服务能以机器身份驱动 `ihui serve` / ACP / `ihui run`,
而不是借用某个人的登录态。判定与脱敏逻辑集中在 `src/config/credentials.ts`(单一来源)。

### 两类凭据的差别

| 维度 | 人凭据(JWT) | 机器凭据(API Key) |
| --- | --- | --- |
| 形态 | `eyJhbGciOi…`(三段 base64url) | `ihui_` 前缀 + 24 位 hex |
| 获取方式 | `ihui login` / SSO 授权 | 服务端开发者中心签发 |
| 本地续期 | access 过期自动用 `refreshToken` 换新 | **不续期**(无 `exp` / refresh 语义) |
| 出站请求头 | `Authorization: Bearer <jwt>` | `Authorization: Bearer ihui_xxx` + `X-Api-Secret: sk_xxx`，**或**单凭据组合形态 `Authorization: Bearer ihui_xxx.sk_xxx` |
| 权限模型 | 用户角色 / 会员等级 | 能力目录 scope(与 `packages/types/generated/capabilities.json` 同源) |
| 存放位置 | `settings.json` 的 `apiKey` | 同一 `apiKey` 字段,由 `credentialKind` 判别 |

> **单凭据组合形态（2026-10-23 起）**
> API Key 是双因子：`ihui_<24hex>` 定行、`sk_<32hex>` 是 secret（库内只存哈希）。
> 大多数 OpenAI 兼容客户端只有一个 "API Key" 输入框，填不进 `X-Api-Secret`，
> 因此支持把两者用 `.` 拼成一串：`ihui_xxx.sk_xxx`，粘进 Key 框即可。
> 创建/重置 Key 的响应里 `credential` 字段直接给出这一串。
>
> **不要只填 `sk_xxx`**：secret 是哈希存储、无法反查所在行，单填 secret 必然鉴权失败
> （而且会被 CSRF 钩子以"凭据未验真"拒绝，返回 403 而非 401，容易误判成别的问题）。

### settings.json 的凭据字段

```jsonc
{
  // 历史上 ihui login 会把人的 JWT 复制进 apiKey,因此该字段两种凭据都可能出现
  "apiKey": "ihui_0123456789abcdef0123456789abcdef",
  // 可选:auto(默认)/ api_key / jwt
  //   auto = 按值前缀推断 ⇒ 旧 settings.json 无需任何迁移即可正确判定
  "credentialKind": "auto",
  // 机器凭据的配套 secret(出站以 X-Api-Secret 携带);人凭据不需要
  "apiSecret": "sk_xxx",
  // ihui serve 的入站鉴权配置(可选)
  "serve": {
    "machineKeys": [
      { "key": "ihui_0123…", "secret": "sk_0123…", "scopes": ["chat:write", "chat:read"] }
    ],
    "requireApiSecret": true
  }
}
```

兼容性保证:`credentialKind` / `apiSecret` / `serve` 全部可选,老文件读出即等价
`credentialKind: 'auto'`;`resolveEffectiveConfig()` 的既有字段与优先级(CLI flag >
settings.json > env > 默认)不变。`token-manager.ts` 在 `apiKey` 为 `ihui_` 前缀时
**跳过续期**,且落盘守卫拒绝用新 JWT 覆盖机器凭据(按前缀判定,比声明更硬)。

### 配置方式(优先级:CLI flag > settings.json > env)

| 用途 | CLI flag | settings.json | 环境变量 |
| --- | --- | --- | --- |
| 机器凭据本体 | `--api-key` | `apiKey` | `IHUI_API_KEY` |
| 配套 secret | `--api-secret` | `apiSecret` | `IHUI_API_SECRET` |
| 强制声明种类 | `--credential-kind` | `credentialKind` | `IHUI_CREDENTIAL_KIND` |
| serve 放行清单 | `--machine-key`(可重复) | `serve.machineKeys` | `IHUI_SERVE_MACHINE_KEYS` |
| serve 共享 token | `--token` | — | `IHUI_AGENT_TOKEN` |
| 过渡期放宽 | `--allow-secretless-machine-keys` | `serve.requireApiSecret: false` | `IHUI_SERVE_REQUIRE_API_SECRET=false` |

`IHUI_SERVE_MACHINE_KEYS` / `--machine-key` 的条目格式(多条用 `;` 分隔):

```
ihui_xxxxxx=sk_yyyyyy=chat:write,chat:read;ihui_zzzzzz=sk_wwwwww=chat:read
#             ↑ scope 名自带冒号,故字段用 = 分隔而非 :
```

`--allow-secretless-machine-keys` / `serve.requireApiSecret: false` /
`IHUI_SERVE_REQUIRE_API_SECRET=false` 是同一个开关,同时放宽出站预检与入站校验两个方向
(两者同源于服务端 `API_KEY_REQUIRE_SECRET`)——服务端过渡期放宽时,本机一起放宽才自洽。

`ihui run` / `ihui acp` 等命令的出站路径无需额外配置:`src/index.ts` 的 `preAction`
会装载 `installOutboundCredentialHeaders()`,命中「机器凭据 + 已配 secret + 目标属于本机
`apiUrl`」时自动补 `X-Api-Secret`;第三方主机不受影响,人凭据(JWT)完全 passthrough。

### ihui serve 入站鉴权(两条通道,任一命中即放行)

| 端点 | 机器凭据所需 scope |
| --- | --- |
| `GET /health` | 仅需凭据有效(存活探针) |
| `POST /message`(SSE) | `chat:write` |
| `GET /sessions` | `chat:read` |
| `POST /sessions/:id/resume` | `chat:read` |
| `WS /ws` | `chat:write` |

```bash
ihui serve --port 8841 --token "$IHUI_AGENT_TOKEN" \
  --machine-key "ihui_0123456789abcdef0123456789abcdef=sk_0123456789abcdef01234567=chat:write,chat:read"

# 机器 client 调用
curl -N http://127.0.0.1:8841/message \
  -H "Authorization: Bearer ihui_0123456789abcdef0123456789abcdef" \
  -H "X-Api-Secret: sk_0123456789abcdef01234567" \
  -H "Content-Type: application/json" \
  -d '{"text":"列出当前目录的文件"}'
```

两条通道都未配置时保持「无鉴权」语义(既有本地开发行为不变)。WS 侧继续兼容
`?token=` query(握手头优先),拒绝时先回一帧 `{type:'error', errorCode, message}`
再以 `4001`/`4003` 关闭,机器 client 能直接判别原因而不必只看关闭码。

出站凭据与入站凭据刻意分离:serve 主机的对 api 调用始终用**本机解析出的凭据**,
不接受「把 caller 的 key 转发给 api」——那会把 serve 变成任意 key 的开放代理。

### 错误码(agent 可判别)

凭据缺失 / scope 不足不再是"只有一段人读消息"。HTTP 响应体在既有
`{ code, message, data }` 之外追加 `errorCode`(+ `requiredScope`);SSE 的
`event: error` 与 WS 的错误帧同样携带 `errorCode`;`ihui serve --json` 的 NDJSON
生命周期事件同理。退出码沿用既有语义,不因本节的错误码而改变。

| `errorCode` | 触发条件 | HTTP | NDJSON 事件 |
| --- | --- | --- | --- |
| `CREDENTIAL_MISSING` | 未提供任何凭据 | 401 | `warning` / `error` |
| `CREDENTIAL_INVALID` | 凭据不被接受(token / secret 不匹配) | 401 | — |
| `SECRET_REQUIRED` | 机器凭据未携带 `X-Api-Secret` | 401 | `warning`(启动预检)/ 响应体 |
| `SCOPE_REQUIRED` | 凭据缺少该端点所需 scope | 403 | 响应体 / SSE / WS |
| `M2M_FORBIDDEN` | 该能力不对机器凭据开放(platform 域 / 未登记) | 403 | 响应体 / SSE / WS |
| `RATE_BACKEND_UNAVAILABLE` | 服务端限流后端不可用(fail-close) | 503 | SSE / WS(由上游错误归一化) |

`classifyAuthError()` 负责把上游错误(`errorCode` 字段 / HTTP status + 消息文本)
归一化成上表之一;与鉴权无关的错误返回 `undefined`,不硬塞 `errorCode`。

### 预检与脱敏

```bash
ihui serve --check-credential --json
# {"type":"credential-check","ok":false,"kind":"api_key","errorCode":"SECRET_REQUIRED",
#  "message":"机器凭据(ihui_ API Key)缺少 X-Api-Secret:请设置 IHUI_API_SECRET 或 --api-secret",
#  "maskedToken":"ihui_0***ef (len=37)"}
# 退出码:0 = 凭据可用,1 = 不可用(沿用既有 0/1/2/130 语义)
```

卫生纪律:`token` / `secret` 明文**永不**进入日志、`--json` 输出或 HTTP 响应体,
统一由 `maskSecret()` 输出「前 6 位 + `***` + 后 2 位 + 长度」形态
(例:`sk_012***67 (len=27)`);长度不足 9 的短值整体遮蔽。能力闸(`setCapabilityGate`)
由 `ihui serve` 启动时从 `@ihui/types` 动态装载注入,未注入时本地只判 `SCOPE_REQUIRED`,
`M2M_FORBIDDEN` 交由服务端权威判定。回归测试见 `apps/cli/tests/machine-credentials.test.ts`。

---

## 测试

`apps/cli/tests/` 覆盖核心子系统的单元 + 集成测试,按 13 个主要类别组织(vitest):

| 类别 | 代表测试文件 | 覆盖点 |
| --- | --- | --- |
| context | `context.test.ts` / `context-command.test.ts` | 上下文构建 / 命令注入 |
| git | `git.test.ts` | git 工具封装 |
| hunks | `hunks.test.ts` / `hunk-tracker.test.ts` / `hunk-tracker-integration.test.ts` | diff hunk 跟踪 |
| mcp-sse | `mcp-sse.test.ts` / `mcp-managed-client.test.ts` / `mcp-acp-transport.test.ts` | MCP SSE 传输 / 托管客户端 / ACP 传输 |
| memory | `memory.test.ts` / `memory-hybrid-search.test.ts` / `memory-search-integration.test.ts` | 记忆 / 混合检索 / 集成 |
| mermaid | `mermaid.test.ts` | 流程图生成 |
| plugins | `plugins.test.ts` / `plugins-integration.test.ts` / `plugin-marketplace.test.ts` | 插件加载 / 集成 / 市场 |
| redact | `redact.test.ts` | 脱敏 |
| repair | `repair.test.ts` | 自动修复 |
| skills | `skills.test.ts` | skills 加载 |
| tools | `tools.test.ts` / `builtins.test.ts` / `permissions.test.ts` | 工具 / 内置工具 / 权限 |
| updater | `updater.test.ts` | 升级检查 |
| voice | `voice.test.ts` | 语音 |

> 此外还有 `subagent-*.test.ts`(并行协作)、`plan-machine*.test.ts`(规划状态机)、`sessions.test.ts`(会话)、`sandbox-profile.test.ts`(沙箱)等细分测试。运行:`pnpm --filter ihui-cli test`。

---

## 调用示例

### 启动 CLI(交互式 REPL)

```bash
ihui
# 或指定模型 + 工作区
ihui --model gpt-4o --workspace /path/to/project
```

### 直接执行任务(Headless)

```bash
ihui "修复 src/auth/login.ts 中的 token 刷新 bug"
# JSON 输出(管道处理)
ihui agent "重构数据库层" --json --output-format markdown
# 从文件读取超长 prompt
ihui agent --prompt-file ./prd.md --plan
```

### 导入配置

```bash
ihui import commit cursor ~/.cursor/config.json --strategy overwrite
```

### 跑 subagent 并行

```bash
ihui subagent-parallel \
  --persona researcher --task "调研竞品" \
  --persona coder --task "实现 MVP" \
  --persona reviewer --task "审查代码" \
  --topology chain --isolation worktree --json
```

### 用 skill

```bash
# 先在某目录创建 skill 文件
mkdir -p .ihui/skills
cat > .ihui/skills/refactor-helper.md << 'EOF'
---
description: 重构助手,优先保持向后兼容
---
重构时遵循:1) 不改公共 API 签名 2) 补充测试 3) 更新文档
EOF

# 列出已加载
ihui skills list
# 在 REPL 中用 /skill refactor-helper 调用
```

### 生成 mermaid 图表

```bash
ihui agent "用 mermaid 画出用户登录流程的时序图" --model gpt-4o
```

---

## 最优下一步建议

- 首次使用先跑 `ihui settings init` 生成 `~/.ihui/settings.json` 模板,配置默认 `apiKey` / `apiUrl` / `model`,避免每次传 flag。
- CI/CD 场景用 `--json` + `--output-format` 拿结构化输出,便于解析。
- 多 agent 协作任务用 `--isolation worktree` 避免文件冲突,见 [DEVELOPMENT.md](./DEVELOPMENT.md) 的 git worktree 工作流。
- MCP 工具集成见 [API_REFERENCE.md](./API_REFERENCE.md) 的 `/v1/tools` 段落与 `~/.ihui/mcp.json` 配置。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
