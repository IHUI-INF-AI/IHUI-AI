// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MCP (Model Context Protocol) 服务器配置管理
 * 配置存储在 ~/.ihui/mcp.json
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { tryParseJson, isRecord } from '../util/json.js';
import { findRepoRoot } from '../skills/index.js';

export type MCPTransport = 'stdio' | 'http' | 'sse';

export interface MCPAuth {
  /**
   * enterprise-managed = SEP-990 EMA：企业 IdP 先签 ID-JAG，再换 MCP AS 的 access token。
   * 该路径没有浏览器同意页；身份断言来自企业 SSO 登录（配置在 enterpriseManaged）。
   *
   * oauth-client-credentials = MCP 稳定授权扩展：机器对机器（无用户、无浏览器）用
   * client_id/client_secret 直接换 token；配置在 oauthClientCredentials。
   */
  type: 'none' | 'bearer' | 'oauth' | 'enterprise-managed' | 'oauth-client-credentials';
  token?: string;
}

/**
 * OAuth provider 元数据(当 auth.type === 'oauth' 时必填)。
 * 描述如何与 OAuth 授权服务器交互,对应 mcp-oauth.ts 的 OAuthConfig。
 */
export interface McpOAuthConfig {
  /**
   * 授权页 endpoint。配置 `discovery` 时可省略，由 RFC 8414 metadata 发现补齐。
   */
  authorizationEndpoint?: string;
  /** 换 token endpoint。配置 `discovery` 时可省略。 */
  tokenEndpoint?: string;
  /** 预注册 client_id；不填则由 discovery + CIMD/DCR 解析。 */
  clientId?: string;
  /** OAuth client_secret(机密,从环境变量读取;可选,PKCE 流程不需要) */
  clientSecret?: string;
  /** 本地回调 URL,如 http://localhost:8765/callback(端口必须与 redirectUri 一致) */
  redirectUri: string;
  /** 申请的 scope 列表,如 ['repo', 'read:user'] */
  scope: string[];
  /**
   * MCP 2026 OAuth 发现。配置后 CLI 先拉授权服务器 metadata（校验 issuer 精确一致），
   * 再按 预注册 > CIMD > DCR 的顺序解析客户端身份。
   */
  discovery?: {
    /** 授权服务器 issuer（RFC 8414 metadata 的 issuer 必须与它完全一致） */
    issuer: string;
    /** 客户端自己发布的 CIMD 文档 URL；授权服务器声明支持时作为 client_id */
    clientMetadataDocumentUrl?: string;
    /** DCR 注册时展示的客户端名 */
    clientName?: string;
    /** 显式覆盖 application_type；缺省按回调地址自动判 native/web */
    applicationType?: 'native' | 'web';
  };
  /**
   * RFC 9207 / SEP-2468：授权服务器 metadata 里的 issuer 标识（必须与 iss 完全一致）。
   * 未配置 discovery 时可单独填。
   */
  issuer?: string;
  /** issuer 已配置但授权响应没带 iss 时是否拒绝；缺省 true（严格）。 */
  requireIssuer?: boolean;
}

/**
 * OAuth 2.0 Client Credentials（MCP 稳定授权扩展）配置。
 * 机器对机器：无用户授权页、无 refresh token；过期后重新走一次 client_credentials。
 * 密钥建议用 ${ENV} 占位，不要明文落盘。
 */
export interface McpOAuthClientCredentialsConfig {
  tokenEndpoint: string;
  clientId: string;
  clientSecret?: string;
  scope?: string[];
  /** MCP server canonical resource URI（RFC 8707，可选） */
  resource?: string;
  /** token endpoint 客户端认证方式：有 secret 默认 basic，无 secret 默认 none */
  tokenEndpointAuthMethod?: 'client_secret_basic' | 'client_secret_post' | 'none';
}

export type McpStdioFraming = 'ndjson' | 'content-length';

/**
 * Enterprise-Managed Authorization（SEP-990 / EMA）配置。
 *
 * 企业 IdP 是唯一策略决策点：客户端拿 SSO 身份断言换短期 ID-JAG，
 * 再以 RFC 7523 jwt-bearer 换 MCP 授权服务器的 access token。
 * 密钥类字段建议写 ${ENV} 占位，避免明文落盘。
 */
export interface McpEnterpriseManagedConfig {
  /** 企业 IdP token endpoint（RFC 8693 token exchange） */
  idpTokenEndpoint: string;
  idpClientId: string;
  idpClientSecret?: string;
  /** 企业 SSO 登录得到的身份断言（OIDC ID token / SAML assertion） */
  identityAssertion: string;
  subjectTokenType?:
    | 'urn:ietf:params:oauth:token-type:id_token'
    | 'urn:ietf:params:oauth:token-type:saml2'
    | 'urn:ietf:params:oauth:token-type:refresh_token';
  /** MCP 授权服务器 issuer（ID-JAG audience，必填） */
  authorizationServerIssuer: string;
  /** MCP server canonical resource URI（可选） */
  resource?: string;
  scope?: string[];
  /** MCP 授权服务器 token endpoint */
  tokenEndpoint: string;
  /** 客户端在 MCP AS 的 client_id */
  clientId: string;
  clientSecret?: string;
  tokenEndpointAuthMethod?: 'client_secret_basic' | 'client_secret_post' | 'none';
  idpTokenEndpointAuthMethod?: 'client_secret_basic' | 'client_secret_post' | 'none';
}

export interface McpServer {
  name: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  /**
   * stdio 帧格式。缺省 `ndjson`（本仓原有服务器）。
   * 官方 MCP stdio（含 REA）用 `content-length`。
   */
  framing?: McpStdioFraming;
  /**
   * 单次 RPC(tools/call 等)的超时毫秒数,缺省 10_000。
   * 重计算型 server(如 REA 的 Ghidra 二进制静态分析)需要放宽。
   */
  requestTimeoutMs?: number;
  /** 仅运行时：相对 command/args 相对这个目录解析。不写入 mcp.json。 */
  cwd?: string;
  transport?: MCPTransport;
  url?: string;
  /**
   * 显式选择 MCP 协议版本。`2026-07-28` = 无状态 HTTP 核心(无 initialize /
   * Mcp-Session-Id,每请求自带 `_meta` 与 Mcp-Method/Mcp-Name 头);
   * 缺省仍按 `DEFAULT_PROTOCOL_VERSION` 走旧握手,避免把未知 server 直接打红。
   */
  protocolVersion?: string;
  /**
   * SEP-2127 Server Card 的 URL。显式配置才拉取；客户端不猜 `<url>/server-card`
   * （规范只把该路径列为推荐位置，真实 URL 应来自 AI Catalog / 用户配置）。
   */
  serverCardUrl?: string;
  /** Server Card 缺失/不合规/版本不兼容时是否拒绝连接；缺省 false（只告警）。 */
  requireServerCard?: boolean;
  headers?: Record<string, string>;
  api_key?: string;
  auth?: MCPAuth;
  /** OAuth provider 元数据(仅当 auth.type === 'oauth' 时生效) */
  oauth?: McpOAuthConfig;
  /** EMA 元数据(仅当 auth.type === 'enterprise-managed' 时生效) */
  enterpriseManaged?: McpEnterpriseManagedConfig;
  /** OAuth Client Credentials 元数据(仅当 auth.type === 'oauth-client-credentials' 时生效) */
  oauthClientCredentials?: McpOAuthClientCredentialsConfig;
}

export interface McpConfig {
  servers: McpServer[];
}

/**
 * Claude Desktop / Cursor 等外部生态的 mcp.json 格式:
 *   { "mcpServers": { "<name>": { "command", "args", "env" } | { "url", "headers" } } }
 * IHUI 原生格式为 { "servers": [ { "name", ... } ] }。多源扫描会读取 .claude/.cursor 下的
 * 外部格式文件,因此加载时需要先归一化(normalizeMcpInput),避免两种静默互不可见。
 */
export interface ExternalMcpServersFile {
  mcpServers?: Record<string, Omit<McpServer, 'name'>>;
}

/**
 * 把任意 JSON 值归一化为 McpConfig:
 * - `{ servers: [...] }`(IHUI 原生)→ 原样返回(浅拷贝 servers 数组)
 * - `{ mcpServers: { name: {...} } }`(Claude/Cursor 外部格式)→ 转为原生数组格式,
 *   map key 即 server.name,transport 缺省推断:有 command → 'stdio',有 url → 'http'
 * - 其他/非法输入 → { servers: [] }
 */
export function normalizeMcpInput(parsed: unknown): McpConfig {
  if (!isRecord(parsed)) return { servers: [] };
  if (Array.isArray(parsed.servers)) {
    return { servers: parsed.servers.filter(isRecord) as unknown as McpServer[] };
  }
  if (isRecord(parsed.mcpServers)) {
    const servers: McpServer[] = [];
    for (const [name, raw] of Object.entries(parsed.mcpServers)) {
      if (!isRecord(raw)) continue;
      const srv: McpServer = { name, ...(raw as Omit<McpServer, 'name'>) };
      if (!srv.transport) srv.transport = srv.command ? 'stdio' : srv.url ? 'http' : undefined;
      servers.push(srv);
    }
    return { servers };
  }
  return { servers: [] };
}

/** validateMcpConfig 结果 */
export interface McpValidationResult {
  valid: McpServer[];
  /** 每条形如 `server "<name>": <原因>` 的校验错误 */
  errors: string[];
}

/**
 * MCP server 配置 schema 校验(stdio/http/sse 三种 transport 的必填约束):
 * - name:非空字符串
 * - transport='stdio'(或缺省):必须有非空 command;args 若存在必须是字符串数组;env 必须是字符串 map
 * - transport='http'|'sse':必须有非空 url
 * - auth.type='oauth':oauth 元数据必填 redirectUri/scope，端点/clientId 可静态给，
 *   或用 discovery（RFC 8414 + 预注册 > CIMD > DCR）
 * - auth.type='enterprise-managed':EMA/ID-JAG 六件套必填
 * - auth.type='oauth-client-credentials':tokenEndpoint/clientId 必填
 * 不抛错,返回 { valid, errors },由调用方决定提示方式。
 */
export function validateMcpConfig(config: unknown): McpValidationResult {
  const result: McpValidationResult = { valid: [], errors: [] };
  const norm = normalizeMcpInput(config);
  for (const s of norm.servers) {
    const err = (msg: string) => result.errors.push(`server "${s.name ?? '(unnamed)'}": ${msg}`);
    if (typeof s.name !== 'string' || !s.name.trim()) {
      err('name 必须是非空字符串');
      continue;
    }
    const transport = s.transport ?? 'stdio';
    if (transport === 'stdio') {
      if (typeof s.command !== 'string' || !s.command.trim()) {
        err("transport='stdio' 要求非空 command");
        continue;
      }
      if (s.args !== undefined && (!Array.isArray(s.args) || s.args.some((a) => typeof a !== 'string'))) {
        err('args 必须是字符串数组');
        continue;
      }
      if (
        s.env !== undefined &&
        (!isRecord(s.env) || Object.values(s.env).some((v) => typeof v !== 'string'))
      ) {
        err('env 必须是字符串键值 map');
        continue;
      }
      if (s.framing !== undefined && s.framing !== 'ndjson' && s.framing !== 'content-length') {
        err("framing 只能是 'ndjson' 或 'content-length'");
        continue;
      }
    } else {
      if (typeof s.url !== 'string' || !s.url.trim()) {
        err(`transport='${transport}' 要求非空 url`);
        continue;
      }
    }
    if (
      s.requestTimeoutMs !== undefined &&
      (!Number.isSafeInteger(s.requestTimeoutMs) || s.requestTimeoutMs <= 0)
    ) {
      err('requestTimeoutMs 必须是正整数毫秒');
      continue;
    }
    if (s.serverCardUrl !== undefined) {
      if (
        typeof s.serverCardUrl !== 'string' ||
        !/^https?:\/\/[^\s]+$/i.test(s.serverCardUrl)
      ) {
        err('serverCardUrl 必须是 http(s) URL');
        continue;
      }
    }
    if (s.requireServerCard !== undefined && typeof s.requireServerCard !== 'boolean') {
      err('requireServerCard 必须是布尔值');
      continue;
    }
    if (s.requireServerCard === true && !s.serverCardUrl) {
      err('requireServerCard=true 时必须配置 serverCardUrl');
      continue;
    }
    if (s.auth?.type === 'oauth') {
      const o = s.oauth;
      if (!o || typeof o.redirectUri !== 'string' || !Array.isArray(o.scope)) {
        err("auth.type='oauth' 要求 oauth 元数据含 redirectUri/scope");
        continue;
      }
      if (o.discovery) {
        if (
          typeof o.discovery.issuer !== 'string' ||
          !o.discovery.issuer.trim() ||
          (o.discovery.clientMetadataDocumentUrl !== undefined &&
            typeof o.discovery.clientMetadataDocumentUrl !== 'string')
        ) {
          err("oauth.discovery 要求 issuer，clientMetadataDocumentUrl 必须是字符串");
          continue;
        }
        // discovery 路径允许端点/clientId 缺省（运行时由 RFC 8414 + CIMD/DCR 补齐）；
        // 显式给了就必须是字符串，避免 undefined 混进 URL。
        if (
          (o.authorizationEndpoint !== undefined && typeof o.authorizationEndpoint !== 'string') ||
          (o.tokenEndpoint !== undefined && typeof o.tokenEndpoint !== 'string') ||
          (o.clientId !== undefined && typeof o.clientId !== 'string')
        ) {
          err('oauth.discovery 下显式端点/clientId 必须是字符串');
          continue;
        }
      } else if (
        typeof o.authorizationEndpoint !== 'string' ||
        typeof o.tokenEndpoint !== 'string' ||
        typeof o.clientId !== 'string'
      ) {
        err(
          "auth.type='oauth' 要求 oauth 元数据含 authorizationEndpoint/tokenEndpoint/clientId，或提供 discovery",
        );
        continue;
      }
    }
    if (s.auth?.type === 'enterprise-managed') {
      const e = s.enterpriseManaged;
      if (
        !e ||
        typeof e.idpTokenEndpoint !== 'string' ||
        typeof e.idpClientId !== 'string' ||
        typeof e.identityAssertion !== 'string' ||
        typeof e.authorizationServerIssuer !== 'string' ||
        typeof e.tokenEndpoint !== 'string' ||
        typeof e.clientId !== 'string'
      ) {
        err(
          "auth.type='enterprise-managed' 要求 enterpriseManaged 含 idpTokenEndpoint/idpClientId/identityAssertion/authorizationServerIssuer/tokenEndpoint/clientId",
        );
        continue;
      }
    }
    if (s.auth?.type === 'oauth-client-credentials') {
      const cc = s.oauthClientCredentials;
      if (!cc || typeof cc.tokenEndpoint !== 'string' || typeof cc.clientId !== 'string') {
        err(
          "auth.type='oauth-client-credentials' 要求 oauthClientCredentials 含 tokenEndpoint/clientId",
        );
        continue;
      }
    }
    result.valid.push(s);
  }
  return result;
}

/** 多源扫描目录(每个根源下的高→低顺序):.ihui → .claude → .cursor */
const MCP_SOURCE_DIRS = ['.ihui', '.claude', '.cursor'];

/**
 * 扫描根源(高→低):cwd → 仓库根(从 cwd 向上找 .git,与 skills 加载器同源)→ home。
 * 仓库代理运行时传的是 workspacePath(仓库根),而 `ihui mcp list` 等在任意子目录执行时
 * cwd 是子目录;不向上找仓库根的话,项目级 <repo-root>/.ihui/mcp.json 在子目录静默不可见。
 * 根源去重:cwd 即仓库根(或 home)时只扫一层,避免同一文件重复合并。
 */
interface McpConfigRoot {
  root: string;
  /** 是否用户家目录来源(唯一可无条件信任的来源) */
  isHome: boolean;
  paths: string[];
}

/**
 * 按根源分组(高→低):cwd → 仓库根 → home。
 * 分组而非扁平列表的原因见 loadMcpConfig 的 includeProject:安全强化第 20 批
 * 需要把"随仓库 clone 下来的来源"与"用户自己的家目录来源"分开处置。
 */
function mcpConfigRoots(cwd: string): McpConfigRoot[] {
  const resolvedCwd = path.resolve(cwd);
  const home = path.resolve(os.homedir());
  const roots = [resolvedCwd, findRepoRoot(resolvedCwd), home];
  const uniqueRoots = roots.filter((r, i) => roots.indexOf(r) === i);
  return uniqueRoots.map((root) => ({
    root,
    isHome: root === home,
    paths: MCP_SOURCE_DIRS.map((d) => path.join(root, d, 'mcp.json')),
  }));
}

function listMcpConfigPaths(cwd: string): string[] {
  return mcpConfigRoots(cwd).flatMap((r) => r.paths);
}

/** 实际存在、会参与本次合并的 mcp.json 源文件清单(优先级 高→低)。 */
export function listMcpConfigSources(cwd: string = process.cwd()): string[] {
  return listMcpConfigPaths(cwd).filter((p) => fs.existsSync(p));
}

/**
 * 实际存在、但属于**工作区来源**(随仓库 clone 而来)的 mcp.json 清单。
 * 供连接路径在未信任时点名提示 —— 静默不加载等于把攻击面藏起来,
 * 用户需要知道"仓库想让我跑什么"。
 */
export function listProjectMcpConfigSources(cwd: string = process.cwd()): string[] {
  return mcpConfigRoots(cwd)
    .filter((r) => !r.isHome)
    .flatMap((r) => r.paths)
    .filter((p) => fs.existsSync(p));
}

export interface LoadMcpConfigOptions {
  /**
   * 是否加载工作区来源(cwd / 仓库根)的 mcp.json。默认 true。
   * 连接路径(loadMcpTools / loadMcpConnections)必须按用户信任开关传值:
   * false 时只加载家目录来源 —— 见 Settings.mcpTrustProjectServers。
   */
  includeProject?: boolean;
  /** 配置文件在但读失败。缺省打到 stderr。不存在的文件不调用。 */
  onUnread?: (filePath: string, code: string) => void;
}

function mcpConfigErrorCode(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && code !== '') return code;
  }
  return 'unknown';
}

function reportUnreadMcpConfig(filePath: string, code: string, onUnread?: (filePath: string, code: string) => void): void {
  if (onUnread) {
    onUnread(filePath, code);
    return;
  }
  process.stderr.write(`warning: mcp.json 读不到,不能把它说成没有配置: ${filePath} (${code})\n`);
}

/**
 * 深合并两个 McpConfig:servers 按 name 合并(b 覆盖 a 的同名 server),其余保持。
 * a 的独有 server 保留,b 的同名 server 覆盖 a,b 的独有 server 追加。
 */
export function deepMergeMcpConfig(a: McpConfig, b: McpConfig): McpConfig {
  const byName = new Map<string, McpServer>();
  for (const s of a.servers ?? []) byName.set(s.name, s);
  for (const s of b.servers ?? []) byName.set(s.name, s);
  return { servers: Array.from(byName.values()) };
}

export function getMcpConfigPath(): string {
  return path.join(os.homedir(), '.ihui', 'mcp.json');
}

/**
 * 多源加载 mcp.json,按优先级深合并(高优先级覆盖低优先级同名 server)。
 * 扫描顺序(高→低):<cwd>/.{ihui,claude,cursor} → <repo-root>/.{ihui,claude,cursor} → ~/.{ihui,claude,cursor}。
 * 每个文件先经 normalizeMcpInput 归一化,兼容 IHUI 原生 {servers:[]} 与
 * Claude/Cursor 外部 {mcpServers:{}} 两种格式。
 */
export function loadMcpConfig(cwd: string = process.cwd(), opts: LoadMcpConfigOptions = {}): McpConfig {
  const includeProject = opts.includeProject !== false;
  const paths = mcpConfigRoots(cwd)
    .filter((r) => includeProject || r.isHome)
    .flatMap((r) => r.paths);
  let acc: McpConfig = { servers: [] };
  for (const p of [...paths].reverse()) {
    let raw: string;
    try {
      raw = fs.readFileSync(p, 'utf-8');
    } catch (error) {
      const code = mcpConfigErrorCode(error);
      if (code === 'ENOENT' || code === 'ENOTDIR') continue;
      reportUnreadMcpConfig(p, code, opts.onUnread);
      continue;
    }
    try {
      const parsed = tryParseJson(raw);
      // 数组/标量不是合法 McpConfig,防止误合并损坏配置(normalizeMcpInput 内部已过滤)
      acc = deepMergeMcpConfig(acc, normalizeMcpInput(parsed));
    } catch (error) {
      reportUnreadMcpConfig(p, mcpConfigErrorCode(error), opts.onUnread);
    }
  }
  return acc;
}

function saveMcpConfig(config: McpConfig): void {
  const configPath = getMcpConfigPath();
  let existing: string | null = null;
  try {
    existing = fs.readFileSync(configPath, 'utf-8');
  } catch (error) {
    const code = mcpConfigErrorCode(error);
    if (code !== 'ENOENT' && code !== 'ENOTDIR') {
      throw new Error(`mcp.json 读不到,不能把它覆盖成新配置 (${code})`);
    }
  }
  if (existing !== null && existing.trim() !== '' && !isRecord(tryParseJson(existing))) {
    throw new Error('mcp.json 读不到,不能把它覆盖成新配置 (corrupt)');
  }
  const dir = path.dirname(configPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  // 2026-10-31 安全强化第 20 批(F3):mcp.json 含明文 token/secret(用户 --token
  // 经 argv 传入即在此落盘),0600 与 credential-storage 的 settings 修复同口径 ——
  // 同机其他用户不可读。
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), { encoding: 'utf-8', mode: 0o600 });
}

export interface AddMcpServerOptions {
  transport?: MCPTransport;
  url?: string;
  protocolVersion?: string;
  serverCardUrl?: string;
  requireServerCard?: boolean;
  headers?: Record<string, string>;
  api_key?: string;
  auth?: MCPAuth;
  oauth?: McpOAuthConfig;
  env?: Record<string, string>;
}

export function addMcpServer(
  name: string,
  command: string | undefined,
  args?: string[],
  options?: AddMcpServerOptions,
): McpServer {
  const transport = options?.transport ?? 'stdio';
  // F-014:落盘前校验必填项 —— 旧实现只校验 name,会写出无 command 的坏 stdio 配置,
  // 到连接期才炸。文案与 validateMcpConfig 同口径。
  if (transport === 'stdio') {
    if (typeof command !== 'string' || !command.trim()) {
      throw new Error(`server "${name}": transport='stdio' 要求非空 command`);
    }
  } else if (typeof options?.url !== 'string' || !options.url.trim()) {
    throw new Error(`server "${name}": transport='${transport}' 要求非空 url`);
  }
  const config = loadMcpConfig();
  config.servers = config.servers.filter((s) => s.name !== name);
  const server: McpServer = { name, command, args, transport };
  if (options?.env) server.env = options.env;
  if (options?.url) server.url = options.url;
  if (options?.protocolVersion) server.protocolVersion = options.protocolVersion;
  if (options?.serverCardUrl) server.serverCardUrl = options.serverCardUrl;
  if (options?.requireServerCard !== undefined) server.requireServerCard = options.requireServerCard;
  if (options?.headers) server.headers = options.headers;
  if (options?.api_key) server.api_key = options.api_key;
  if (options?.auth) server.auth = options.auth;
  if (options?.oauth) server.oauth = options.oauth;
  config.servers.push(server);
  saveMcpConfig(config);
  return server;
}

export function removeMcpServer(name: string): boolean {
  const config = loadMcpConfig();
  const before = config.servers.length;
  config.servers = config.servers.filter((s) => s.name !== name);
  if (config.servers.length < before) {
    saveMcpConfig(config);
    return true;
  }
  return false;
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
