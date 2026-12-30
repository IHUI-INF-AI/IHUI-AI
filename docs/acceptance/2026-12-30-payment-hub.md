<!--
  © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
  Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
  [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-->

<!-- ai-super-app-acceptance:v1 -->
# 交付报告：真钱账户支付中枢（链上凭证、渠道统一、智能推荐与渠道开关）

- 日期：2026-12-30
- 任务：现场修复（无 PROJECT_PLAN 编号）
- 变更范围：web（真钱账户页、后台真钱账户优化台、充值说明页公开收款地址 / FAQ、运营大屏业务纵深充值渠道分布、USDT/USDC 多链下单与钱包直付链接、交易哈希补交核对）、api（渠道统一清单、链上渠道开关、充值推荐端点、公开收款地址端点、能力应用支付工具、USDT/USDC 多链链上取证与配置、支付监控指标、交易哈希核对接口）、shared（支付常量、推荐规则、浏览器链接）
- 是否新增用户可见页面或功能：是（真钱账户页新增 USDT/USDC 多链充值记录 / 链上凭证导出 / 智能推荐 / 钱包直付链接 / 倒计时 / 交易哈希核对入账 / ERC20、Polygon、X Layer、BNB Chain 多链 USDC 与 USDT 渠道等）

## 验证证据

- `pnpm turbo typecheck --filter=@ihui/web` → 未跑（共享工作区存在其他会话大量未提交改动，按项目规约不另起 tsc，避免与并发会话冲突）
- `pnpm turbo test --filter=@ihui/...` → 未跑全量（原因同上）；定向测试：apps/api 12 个文件 98/98 通过（其中支付/能力应用 9 个文件 73/73：交易哈希补交接口 7/7、BSC 规格锁 3/3、地址格式 29/29、公开配置 11/11、渠道清单 2/2、交易所适配 3/3、币安协议 7/7、X Layer 区间锁 1/1、能力应用 10/10；模拟盘隔离 15/15；运营大屏 API 回归 2 个文件 10/10）；apps/web 支付与大屏 4 个文件 62/62 通过（钱包直付链接 11/11、CSV 5/5、真钱账户标签 27/27、运营大屏页面 19/19）
- 守门：`node scripts/guardian-runner.mjs --only=<id>` → 未跑（本次仅提交支付相关文件，未触达守门注册面）
- 真实链路：未做真实浏览器截图（需登录态与运行中服务，本轮未启动）；逻辑经 vitest 定向单测、接口集成测试与源码锁验证；线上 API 实测 `public-config` 8/8 渠道 `available=true`、`public-addresses` 8/8 渠道地址与合约就绪

## AI 增量

### 它让 AI 多做了什么

新增 `GET /api/fiat-account/recharge-recommendation` 推荐端点，智能体可据此直接告诉用户当前最优充值渠道与原因；用户端“智能推荐”使用同一份推荐规则，AI 能多做成的具体事是：自动比较已开通渠道与到账特点并给出可执行推荐。

### 用户从哪个入口交给 AI

真钱账户页充值卡片的“智能推荐：XX（原因）· 采用”入口，以及后端推荐 API 供智能体与 AI 助手调用。

### 空态与错误态能否交给 AI

推荐为空时页面如实提示并禁用下单、不推荐不可用渠道；接口错误保留失败原因与重试路径，AI 可依据渠道可用性摘要接手给出替代建议。

### 后端能力是否可被智能体调用

路由 `GET /api/fiat-account/recharge-recommendation`（需登录）返回 recommendation 与 channels（code、name、kind、available），以 API 暴露可被智能体编排调用；能力应用只读工具链新增 `payments.rechargeRecommendation`（只读，不下单）、`payments.recentOnchainOrders`（只读，返回当前用户最近链上充值订单的状态、交易哈希与区块浏览器链接，不含地址）与 `payments.fiatAccountSummary`（只读，返回真钱账户本金/收益/赠金/智汇值余额与兑换、提现门槛），已通过 `apps/api/tests/capability-app-actions.test.ts` 10/10 验证。

### 公开收款地址

`GET /api/payment/usdt/public-addresses` 只回合法收款地址（非法/缺失一律 null，不回显坏值），充值说明页嵌入 `PublicUsdtAddresses` 展示地址、一键复制与区块链浏览器核验链接。

### 多链多币种（USDC Polygon）

新增链上网络 `POLYGON_USDC`（Polygon PoS 原生 USDC，6 位小数）：合约地址收口在 `@ihui/shared/constants/payment` 的 `USDC_CONTRACT_ADDRESSES`；配置读取 `USDC_POLYGON_ADDRESS`、公共节点 `POLYGON_RPC_URL`、确认数 `POLYGON_CONFIRM_MIN`（默认 32）；地址缺失或非法时下单拒单、渠道判定不可用并自动隐藏。下单、链上到账检测、交易哈希取证（RPC 日志/回执）、后台链上渠道开关、智能推荐（法币 → TRC20 → ERC20 → Polygon USDC → X Layer USDT/USDC）、Web 付款面板（EIP-681 chainId=137 钱包直付链接）、区块浏览器链接（polygonscan）、公开收款地址与充值说明页均已打通。

### X Layer（OKX 链）USDT / USDC

新增链上网络 `XLAYER_USDT`、`XLAYER_USDC`（X Layer 主网 chainId 196，OKX 提币到 X Layer 的 USDT 为 USDT0）：合约地址已通过 X Layer 主网 RPC 实测核对（USDT0 `0x779D…3736` 符号 USD₮0、USDC `0x74b7…6d22` 符号 USDC，均 6 位小数；过渡期旧 Wrapped USDT `0x1e4a…d41d` 一并兼容识别）。配置读取 `XLAYER_RPC_URL`、`USDT_XLAYER_ADDRESS`、`USDC_XLAYER_ADDRESS`、`XLAYER_CONFIRM_MIN`（默认 12）；地址或节点未配置时渠道自动隐藏。下单、RPC 到账检测与取证、后台渠道开关、智能推荐、Web 付款面板（EIP-681 chainId=196 钱包直付链接）、OKLink 浏览器链接、公开收款地址与充值说明均已打通；无需海外企业或交易所商户号，用户从币安/欧易提币即可到账。公开可用性端点与渠道清单口径一致（地址合法、后台渠道开关开启且确认节点已配置才 available=true；后台关闭渠道后公开端点同步返回 false，与用户端隐藏、下单拒单同源）；后台链上渠道页新增「链上确认节点未配置」提示，避免开启开关后用户端仍看不到渠道。实测 X Layer 公共节点 eth_getLogs 单次区间上限为 100 块（超出报 -32602），已将 X Layer 两个网络改为 100 块/片、最多 200 片向前扫描并加源码锁测试，避免公共节点下到账检测全失败。

### 与模拟炒币、监控大屏的连通关系

模拟炒币（量化交易大屏 / AI 自动化炒币模拟盘）位于资产页独立标签，使用虚拟 100,000 模拟 USDT 与公共行情，按既有规则与真钱账户、智汇值完全隔离（策略与服务不读取真钱账户表，测试守护隔离）；它不接支付渠道、不使用真钱充值资金，仅入口同属资产页。监控方面，运营大屏的今日已支付订单数/成交额从 orders 表统计，真钱链上充值确认后会把对应 orderType=11 订单更新为 paid，因此会计入总览；本轮另把链上渠道接入支付监控指标：下单成功按渠道记 `recordPaymentAttempt` / `recordPaymentSample(attempt)`，真实确认入账后记 `recordPaymentSuccess` / `recordPaymentAmount` / `recordPaymentSample(success)`，统一渠道码 usdt_trc20/usdt_erc20/usdc_erc20/usdc_polygon/usdt_xlayer/usdc_xlayer/usdt_bsc/usdc_bsc，监控大屏支付面板的按渠道金额、成功率、异常等指标可统计到链上充值（幂等重放不重复计数）。运营大屏总览同时新增「今日充值渠道分布」：按订单表当日已支付订单按 paymentMethod 分组返回各渠道订单数与金额（渠道中文名取统一 PAYMENT_METHOD_LABELS，覆盖微信、支付宝、TRC20/ERC20 USDT、ERC20/Polygon/X Layer/BNB Chain USDC、BNB Chain USDT、X Layer USDT 等），大屏业务纵深面板直接展示各渠道笔数与金额；查询失败/无已支付订单分别显示不可达或暂无订单，不伪装为 0 笔。

### 后台链上渠道汇率可视化编辑

后台真钱账户优化台「链上渠道」页新增汇率编辑输入框与「保存汇率」按钮，运营人员可直接把界面上的当前汇率（1 USDT / USDC 折合人民币）改为新值并提交 `PATCH /api/admin/payment/usdt/config` 的 `rate` 字段，无需手调接口；前端校验必须为大于 0 的有效数字，保存成功后回填最新配置并提示「汇率已保存」，失败回显原因；五语言语言包同步补齐汇率编辑相关文案（简中/繁中/英/日/韩）。

### 用户补交交易哈希核对入口

新增登录用户专用接口 `POST /api/payment/usdt/order/:id/submit-tx` 与真钱账户付款面板「粘贴交易哈希核对入账」入口，用于自动扫描漏单、RPC 短暂故障或订单过期后才付款的补救：先按当前用户校验订单归属，再按网络校验哈希形态（TRON 为 64 位十六进制无 0x；EVM 为 0x + 64 位十六进制），最后由服务端 `confirmUsdtPaymentWithOnChainCheck` 走链上取证的收款地址、金额与确认数校验后才入账，不信任客户端金额；接口限流 10 次/分钟，confirmed 订单幂等返回，非 pending/expired 状态拒绝，过期订单仍走既有 SDB-44 过期补救通道。Web 面板展示核对原因反馈，核对通过后自动刷新真钱账户与充值记录。

### 以太坊主网 USDC（ERC20）

新增链上网络 `ERC20_USDC`（以太坊主网 chainId 1，6 位小数）：合约 `0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48` 经以太坊主网公共节点 `https://ethereum-rpc.publicnode.com` 实测确认符号 USDC、精度 6 位。复用 `ERC20_RPC_URL` 与 `USDC_ERC20_ADDRESS` 配置，确认数阈值 `USDC_ERC20_CONFIRM_MIN` 默认 12；地址或节点未配置时渠道自动隐藏。下单、RPC 到账检测与取证、渠道清单、后台开关与节点就绪提示、智能推荐、Web 付款面板（EIP-681 chainId=1）、Etherscan 链接、CSV 导出、公开收款地址与部署文档均已同步。

### BNB Smart Chain（币安链）USDT / USDC

新增链上网络 `BSC_USDT`、`BSC_USDC`（BNB Smart Chain 主网 chainId 56，BEP20）：合约地址经 BSC 主网公共 RPC `https://bsc-rpc.publicnode.com` 实测核验（USDT `0x55d3…7955`、USDC `0x8AC7…580d`，两者均为 **18 位小数**，与 EVM 其他链的 6 位不同）；为此把代币精度收口为每个网络 spec 的 `decimals` 字段，到账日志匹配与交易取证均按 spec 精度换算（避免 18 位链按 6 位换算导致金额错 1e12 倍被拒），Web 钱包 EIP-681 直付链接也改为通用的精度换算函数（chainId 56，18 位）。配置读取 `BSC_RPC_URL`、`USDT_BSC_ADDRESS`、`USDC_BSC_ADDRESS`、`BSC_CONFIRM_MIN`（默认 15）；实测公共节点按收款地址过滤 topic 时 2000/5000 块区间均可用，扫描按 2000 块/片、40 片。下单、RPC 到账检测与取证、渠道清单、后台渠道开关与节点就绪提示、智能推荐、Web 付款面板、BscScan 浏览器链接、CSV 导出、公开收款地址、部署文档与充值说明均已同步；渠道同样 fail-closed，地址或节点未配置时自动隐藏。同时修正能力应用 `payments.recentOnchainOrders` 与 CSV 导出对 XLAYER_USDC/BSC_USDC 的币种误标为 USDT 的问题。新增规格锁测试 `payment-bsc-spec.test.ts` 钉住 BSC 合约地址、chainId 56、18 位精度与 2000 块/40 片扫描参数，另在能力工具测试中覆盖 Polygon/X Layer/BSC 的 USDC 币种与浏览器链接。

### Base / Arbitrum One 原生 USDC

新增链上网络 `BASE_USDC`、`ARBITRUM_USDC`（均为 6 位小数原生 USDC）：Base chainId 8453，合约 `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`；Arbitrum One chainId 42161，合约 `0xaf88d065e77c8cC2239327C5EDb3A432268e5831`。公共节点 `https://base-rpc.publicnode.com`、`https://arbitrum-one-rpc.publicnode.com` 实测返回区块高度、合约 decimals=6 且按收款地址过滤转账日志可用；配置读取 `USDC_BASE_ADDRESS` + `BASE_RPC_URL`、`USDC_ARBITRUM_ADDRESS` + `ARBITRUM_RPC_URL`，扫描按 2000 块/片、40 片。下单、自动扫描、哈希取证、渠道清单、监控打点、后台开关与环境变量提示、EIP-681 钱包直付链接（chainId 8453 / 42161）、Basescan / Arbiscan 浏览器链接、CSV 导出、公开收款地址与部署文档均已同步；后台线上启用列表已包含全部 10 条链。新增规格与公开可用性两臂测试锁定合约、精度与新渠道启用逻辑。

### Optimism / Avalanche 原生 USDC

新增链上网络 `OPTIMISM_USDC`、`AVALANCHE_USDC`（均为 6 位小数原生 USDC）：Optimism chainId 10，合约 `0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85`；Avalanche C-Chain chainId 43114，合约 `0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E`。公共节点 `https://optimism-rpc.publicnode.com`、`https://avalanche-c-chain-rpc.publicnode.com` 实测区块高度、合约 decimals=6 与按收款地址过滤日志均可用；配置读取 `USDC_OPTIMISM_ADDRESS` + `OPTIMISM_RPC_URL`、`USDC_AVALANCHE_ADDRESS` + `AVALANCHE_RPC_URL`。下单、扫描、取证、渠道清单、监控打点、后台开关与环境变量提示、EIP-681 钱包直付链接（chainId 10 / 43114）、Optimistic Etherscan / Snowtrace 浏览器链接、CSV 导出、公开收款地址、充值帮助页与文档全部同步，后台线上启用列表已包含全部 12 条链。

### 后台人工核对、订单筛选与节点健康检测

后台 USDT 渠道页展示最近链上充值订单，支持按“全部 / 待支付 / 已到账 / 已过期”筛选，订单交易哈希可直接跳转对应区块浏览器；管理员可粘贴用户交易哈希，经二次确认后走与用户端相同的链上取证链路核对入账（不信任客户端金额，已确认订单幂等返回），新增管理员接口 `POST /api/admin/payment/usdt/orders/:id/verify-tx`。另新增 `GET /api/admin/payment/usdt/chain-health` 节点连通性检测：按 RPC 环境变量去重并发调用各 EVM 节点 `eth_blockNumber`，返回配置状态、连通性、区块高度与耗时，后台一键展示；线上实测 11 个 EVM 渠道全部可达。用户付款面板同时提供收款地址浏览器核验链接与“复制全部支付信息”（网络/币种/金额/地址/订单号）。

### 上下文是否贯通

推荐响应携带渠道 code、名称、kind、可用性与原因文本；订单状态接口带订单号与状态，用户可在付款面板复制订单号交给客服，跨页与失败交接上下文完整。

## 收尾结论与剩余边界

代码内可执行项已全部完成并收尾（0 项待开发）。剩余仅以下需要外部条件或验收环境的事项：

1. **币安支付 / 欧易支付真实商户接入（外部阻塞）**：需要企业 KYB 商户号与官方 API 凭据（欧易商户协议文档未公开）；按零成本与合规要求不能代办海外企业或购买壳公司。当前适配层未配置时自动隐藏，币安支付协议签名（HMAC-SHA512 大写十六进制）、请求头、下单/查单请求体与响应解析已收口在 `payment-binance-pay-protocol.ts` 并通过 7 项单测，凭据到位后由适配层接入执行体即可启用。
2. **各链生产环境配置（已在本机部署环境完成并实测生效）**：已把缺失的 EVM 收款地址（复用平台现有 `USDT_ERC20_ADDRESS`）与零成本公共 RPC 写入 `apps/api/.env`：`USDC_ERC20_ADDRESS`、`USDC_POLYGON_ADDRESS` + `POLYGON_RPC_URL=https://polygon-bor-rpc.publicnode.com`、`USDT_XLAYER_ADDRESS` / `USDC_XLAYER_ADDRESS` + `XLAYER_RPC_URL=https://xlayerrpc.okx.com,https://rpc.xlayer.tech`、`USDT_BSC_ADDRESS` / `USDC_BSC_ADDRESS` + `BSC_RPC_URL=https://bsc-rpc.publicnode.com`、`USDC_BASE_ADDRESS` + `BASE_RPC_URL=https://base-rpc.publicnode.com`、`USDC_ARBITRUM_ADDRESS` + `ARBITRUM_RPC_URL=https://arbitrum-one-rpc.publicnode.com`、`USDC_OPTIMISM_ADDRESS` + `OPTIMISM_RPC_URL=https://optimism-rpc.publicnode.com`、`USDC_AVALANCHE_ADDRESS` + `AVALANCHE_RPC_URL=https://avalanche-c-chain-rpc.publicnode.com`，线上后台启用列表已更新为全部 12 条链；部署机直连实测各公共节点均返回区块高度，切流后线上 `GET /api/payment/usdt/public-config` 返回 12 个链上渠道全部 `available=true`，`GET /api/payment/usdt/public-addresses` 的 12 个渠道收款地址与合约地址均已就绪。后续接入其他新链时按同口径配置即可（渠道保持 fail-closed，未配置自动隐藏、下单拒单），阈值可用 `USDT_CONFIRM_TRC20_MIN` / `USDT_CONFIRM_ERC20_MIN` / `USDC_ERC20_CONFIRM_MIN` / `POLYGON_CONFIRM_MIN` / `XLAYER_CONFIRM_MIN` / `BSC_CONFIRM_MIN` 调整，说明见 `docs/monetization/payment-setup-guide.md` 与 `apps/api/.env.example`。
3. **真实浏览器截图验收（验收环境）**：本轮共享工作区未启动登录态服务，未补真实页面截图；已用定向单测、接口集成测试与源码锁覆盖（真实页面视觉确认需在登录环境补充）。
4. **非 EVM 链（如 Solana）**：不在本轮支付中枢范围；如后续新增，需要单独评估 RPC/SPL 代币解析适配，按同一支付渠道/网关框架扩展。

本轮全部改动已按并发腿合并流程推送 gitee 与 github 双远端 main（两远端同 sha）。
<!-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠ -->
