// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MCP OAuth flow 测试 — 覆盖 token exchange + lock dedup + URL 构造。
 *
 * 覆盖点:
 *   1. exchangeCodeForToken:mock fetch,验证请求 body + 响应解析
 *   2. refreshAccessToken:mock fetch,验证 refresh 流程
 *   3. buildFullAuthorizationUrl:state + PKCE + scope 拼接正确
 *   4. acquireLock + releaseLock:跨进程 dedup(PID 存活等待,PID 已死接管)
 *   5. isProcessAlive:当前进程 true,无效 PID false
 *   6. startLocalCallbackServer:mock http 请求触发 code resolve
 *   7. startOAuthFlow 端到端:mock tokenEndpoint + 本地 callback,验证凭证写入
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import http from 'node:http';
import { escapeHtml as sharedEscapeHtml } from '@ihui/shared/artifact/render';
import {
  exchangeCodeForToken,
  refreshAccessToken,
  buildFullAuthorizationUrl,
  acquireLock,
  releaseLock,
  isProcessAlive,
  startLocalCallbackServer,
  startOAuthFlow,
  getOAuthLockPath,
  readLockForTest,
  type OAuthConfig,
} from '../src/tools/mcp-oauth.js';
import { loadMcpCredentials } from '../src/tools/mcp-credentials.js';

/**
 * SSRF 守卫(2026-09-25 H-2 接线)在发请求前会把令牌端点的域名解析成 IP 再判档。
 * `auth.example.com` 在测试环境结构上解析不到 ⇒ 守卫按"解析失败即不安全"拒发,
 * 那是守卫的**正确行为**,不是被测 OAuth 逻辑的缺陷。
 * 因此桩只替换"名字→地址"这一层并返回公网 IP;守卫本体照跑,
 * 换成 127.0.0.1 / 私网段时仍会被拒(见 tests/ssrf-outbound*.test.ts)。
 */
vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => [{ address: '93.184.216.34', family: 4 }]),
}));

// mock child_process:① spawn 防止 openBrowser 真开浏览器;
// ② execFile 是 D146(枚 `07fea59348`)在 `mcp-credentials.ts::runOneEngine` 里新引入的
//    DPAPI 引擎调用 —— 当时 mock 只补了 spawn,于是"完整流程"这条端到端用例自落地起恒红
//    (`No "execFile" export is defined on the "node:child_process" mock`),而它在 HEAD 上
//    红的是**测试自己**,源码侧 `mcp-credentials.ts` 逐字干净(2026-09-29 实测)。
//    这里把 execFile 判成"本机没有可用引擎",让 DPAPI 那一档真实地被试过并失败;
//    机器主密钥档(tier2)是文件实现,不经过 child_process,所以下面断言的是
//    **"写入后必须有不静默的档位宣告"**,而不是"一定落到明文档"。
const cpMocks = vi.hoisted(() => ({
  spawn: vi.fn(() => ({ on: vi.fn(), unref: vi.fn() })),
  execFile: vi.fn(
    (
      _file: string,
      _args: string[],
      _opts: unknown,
      cb: (err: Error | null, stdout: string, stderr: string) => void,
    ) => {
      // 真 execFile 是异步回调;同步回调会让上层"以为引擎秒回",掩盖时序问题
      queueMicrotask(() => cb(new Error('mock: 本机不提供 DPAPI 引擎'), '', 'mock-no-engine'))
      return { stdin: { end: vi.fn() }, kill: vi.fn() }
    },
  ),
}));
vi.mock('node:child_process', () => ({
  spawn: cpMocks.spawn,
  execFile: cpMocks.execFile,
}));

// 共享 mock state:某些测试(如"完整流程")通过 deps 注入 fake startLocalCallbackServer,
// 避免依赖真实端口。无需 mock 整个模块(ESM 下静态绑定,vi.mock 替换 namespace
// 对函数体内引用无效,因此选择依赖注入方式)。

// 全局 fetch mock
const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

function makeOAuthConfig(overrides: Partial<OAuthConfig> = {}): OAuthConfig {
  return {
    authorizationEndpoint: 'https://auth.example.com/authorize',
    tokenEndpoint: 'https://auth.example.com/token',
    clientId: 'test-client-id',
    clientSecret: 'test-secret',
    redirectUri: 'http://localhost:18999/callback',
    scope: ['read', 'write'],
    serverUrl: 'https://mcp.example.com',
    ...overrides,
  };
}

describe('mcp-oauth exchangeCodeForToken', () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it('成功换取 access_token + refresh_token', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'access-123',
        refresh_token: 'refresh-456',
        expires_in: 3600,
        scope: 'read write',
      }),
    });

    const result = await exchangeCodeForToken(makeOAuthConfig(), 'auth-code-abc', 'verifier-xyz');

    expect(fetchMock).toHaveBeenCalledOnce();
    const call = fetchMock.mock.calls[0]!;
    expect(call[0]).toBe('https://auth.example.com/token');
    const opts = call[1] as RequestInit;
    expect(opts.method).toBe('POST');
    const body = opts.body as string;
    expect(body).toContain('grant_type=authorization_code');
    expect(body).toContain('code=auth-code-abc');
    expect(body).toContain('client_id=test-client-id');
    expect(body).toContain('client_secret=test-secret');
    expect(body).toContain('code_verifier=verifier-xyz');

    expect(result.accessToken).toBe('access-123');
    expect(result.refreshToken).toBe('refresh-456');
    expect(result.expiresAt).toBeGreaterThan(Date.now());
    expect(result.scope).toEqual(['read', 'write']);
  });

  it('token endpoint 返回非 2xx → 抛错', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () => 'invalid_grant',
    });

    await expect(
      exchangeCodeForToken(makeOAuthConfig(), 'bad-code'),
    ).rejects.toThrow(/token endpoint 返回 400/);
  });

  it('响应缺少 access_token → 抛错', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ refresh_token: 'r' }),
    });

    await expect(
      exchangeCodeForToken(makeOAuthConfig(), 'code'),
    ).rejects.toThrow('缺少 access_token');
  });

  it('响应含 error 字段 → 抛错', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ error: 'invalid_grant', error_description: 'bad code' }),
    });

    await expect(
      exchangeCodeForToken(makeOAuthConfig(), 'code'),
    ).rejects.toThrow(/invalid_grant/);
  });

  it('scope 为数组时直接使用', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'a',
        scope: ['custom1', 'custom2'],
      }),
    });
    const result = await exchangeCodeForToken(makeOAuthConfig(), 'code');
    expect(result.scope).toEqual(['custom1', 'custom2']);
  });

  it('无 expires_in 时默认 1 小时', async () => {
    const before = Date.now();
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ access_token: 'a' }),
    });
    const result = await exchangeCodeForToken(makeOAuthConfig(), 'code');
    const after = Date.now();
    // 默认 1 小时后过期
    expect(result.expiresAt).toBeGreaterThanOrEqual(before + 3600_000);
    expect(result.expiresAt).toBeLessThanOrEqual(after + 3600_000);
  });
});

describe('mcp-oauth refreshAccessToken', () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it('成功刷新 access_token', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'new-access',
        refresh_token: 'new-refresh',
        expires_in: 7200,
      }),
    });

    const result = await refreshAccessToken(makeOAuthConfig(), 'old-refresh');

    expect(result.accessToken).toBe('new-access');
    expect(result.refreshToken).toBe('new-refresh');
    expect(fetchMock).toHaveBeenCalledOnce();
    const body = (fetchMock.mock.calls[0]![1] as RequestInit).body as string;
    expect(body).toContain('grant_type=refresh_token');
    expect(body).toContain('refresh_token=old-refresh');
  });

  it('服务器不返回新 refresh_token 时沿用旧值', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ access_token: 'new-access' }),
    });

    const result = await refreshAccessToken(makeOAuthConfig(), 'old-refresh');
    expect(result.refreshToken).toBe('old-refresh');
  });

  it('刷新失败抛错', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => 'invalid refresh token',
    });

    await expect(
      refreshAccessToken(makeOAuthConfig(), 'bad-refresh'),
    ).rejects.toThrow(/401/);
  });
});

describe('mcp-oauth buildFullAuthorizationUrl', () => {
  it('拼接 state + PKCE + scope + redirect_uri', () => {
    const url = buildFullAuthorizationUrl(
      makeOAuthConfig(),
      'state-abc',
      'challenge-xyz',
    );
    expect(url).toContain('response_type=code');
    expect(url).toContain('client_id=test-client-id');
    expect(url).toContain('redirect_uri=');
    expect(url).toContain('state=state-abc');
    expect(url).toContain('code_challenge=challenge-xyz');
    expect(url).toContain('code_challenge_method=S256');
    expect(url).toContain('scope=read+write');
  });

  it('authorizationEndpoint 已含 query 时用 & 连接', () => {
    const url = buildFullAuthorizationUrl(
      makeOAuthConfig({ authorizationEndpoint: 'https://auth.example.com/authorize?foo=bar' }),
      'state',
      'challenge',
    );
    expect(url).toContain('?foo=bar&');
    expect(url).toContain('response_type=code');
  });

  it('scope 为空时不拼接 scope 参数', () => {
    const url = buildFullAuthorizationUrl(
      makeOAuthConfig({ scope: [] }),
      'state',
      'challenge',
    );
    expect(url).not.toContain('scope=');
  });
});

describe('mcp-oauth 跨进程 lock dedup', () => {
  let tmpHome: string;
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(async () => {
    tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), 'ihui-oauth-test-'));
    originalEnv = { ...process.env };
    process.env.IHUI_HOME = tmpHome;
  });

  afterEach(async () => {
    process.env = originalEnv;
    await fs.rm(tmpHome, { recursive: true, force: true });
  });

  it('acquireLock 写入 lock 文件,含 PID + serverUrl', async () => {
    await acquireLock('https://mcp.example.com');
    const lock = await readLockForTest();
    expect(lock).not.toBeNull();
    expect(lock!.pid).toBe(process.pid);
    expect(lock!.serverUrl).toBe('https://mcp.example.com');
    expect(lock!.startedAt).toBeGreaterThan(0);
    await releaseLock();
  });

  it('releaseLock 删除 lock 文件(PID 匹配)', async () => {
    await acquireLock('https://mcp.example.com');
    await releaseLock();
    const lock = await readLockForTest();
    expect(lock).toBeNull();
  });

  it('lock 文件已损坏 → acquireLock 删除并重新获取', async () => {
    const lockPath = getOAuthLockPath();
    await fs.mkdir(path.dirname(lockPath), { recursive: true });
    await fs.writeFile(lockPath, '{not valid json', 'utf-8');
    // 应删除损坏的 lock 并重新获取
    await acquireLock('https://mcp.example.com');
    const lock = await readLockForTest();
    expect(lock).not.toBeNull();
    expect(lock!.pid).toBe(process.pid);
    await releaseLock();
  });

  it('lock 不存在时 releaseLock 不抛错', async () => {
    await expect(releaseLock()).resolves.toBeUndefined();
  });
});

describe('mcp-oauth isProcessAlive', () => {
  it('当前进程 PID 存活', async () => {
    expect(await isProcessAlive(process.pid)).toBe(true);
  });

  it('PID=1 通常存活(POSIX init 进程)', async () => {
    // POSIX:PID 1 是 init/systemd,process.kill(1, 0) 返回 EPERM(存活但无权限)
    // Windows:PID 1 是 System Idle Process,process.kill 行为不确定,跳过断言
    if (process.platform === 'win32') {
      // Windows 上 PID 1 可能 EPERM 或其他错误,只验证不抛错
      const result = await isProcessAlive(1);
      expect(typeof result).toBe('boolean');
    } else {
      expect(await isProcessAlive(1)).toBe(true);
    }
  });

  it('无效 PID(0 或负数)返回 false', async () => {
    expect(await isProcessAlive(0)).toBe(false);
    expect(await isProcessAlive(-1)).toBe(false);
  });

  it('不存在的 PID 返回 false', async () => {
    // 用一个很大的 PID,几乎不可能存在
    expect(await isProcessAlive(999999)).toBe(false);
  });
});

describe('mcp-oauth startLocalCallbackServer', () => {
  it('收到合法 code + state 时 resolve', async () => {
    const port = 19001;
    const state = 'test-state-123';
    const handle = startLocalCallbackServer(port, state, 5000);

    // 发起 http 请求模拟 OAuth provider 回调
    setTimeout(() => {
      const req = http.get(
        `http://localhost:${port}/callback?code=test-code&state=${state}`,
        () => {
          // 消费响应
        },
      );
      req.on('error', () => {
        // 忽略
      });
    }, 50);

    const code = await handle.waitForCode;
    expect(code).toBe('test-code');
  });

  it('state 不匹配时不 resolve,继续等待', async () => {
    const port = 19002;
    const state = 'correct-state';
    const handle = startLocalCallbackServer(port, state, 1000);

    // 发送错误 state 的请求
    setTimeout(() => {
      http.get(
        `http://localhost:${port}/callback?code=bad-code&state=wrong-state`,
        () => {},
      ).on('error', () => {});
    }, 50);

    // 应超时(因为 state 不匹配,server 不会 resolve)
    await expect(handle.waitForCode).rejects.toThrow(/超时/);
    handle.close();
  });

  it('iss 与预期授权服务器一致时放行（RFC 9207）', async () => {
    const port = 19007;
    const state = 'iss-ok';
    const handle = startLocalCallbackServer(port, state, 5000, 'https://auth.example.com');
    setTimeout(() => {
      http.get(
        `http://localhost:${port}/callback?code=ok-code&state=${state}&iss=${encodeURIComponent('https://auth.example.com')}`,
        () => {},
      ).on('error', () => {});
    }, 50);
    await expect(handle.waitForCode).resolves.toBe('ok-code');
  });

  it('iss 不匹配时拒绝，不拿 code 去换 token', async () => {
    const port = 19008;
    const state = 'iss-bad';
    const handle = startLocalCallbackServer(port, state, 5000, 'https://auth.example.com');
    setTimeout(() => {
      http.get(
        `http://localhost:${port}/callback?code=evil-code&state=${state}&iss=${encodeURIComponent('https://evil.example.com')}`,
        () => {},
      ).on('error', () => {});
    }, 50);
    await expect(handle.waitForCode).rejects.toThrow(/iss 不匹配/);
  });

  it('配置了 issuer 但响应缺 iss：严格档拒绝，显式放宽才放行', async () => {
    const strictPort = 19009;
    const strict = startLocalCallbackServer(strictPort, 'strict', 5000, 'https://auth.example.com');
    setTimeout(() => {
      http.get(`http://localhost:${strictPort}/callback?code=c&state=strict`, () => {}).on('error', () => {});
    }, 50);
    await expect(strict.waitForCode).rejects.toThrow(/缺少 iss/);

    const loosePort = 19010;
    const loose = startLocalCallbackServer(loosePort, 'loose', 5000, 'https://auth.example.com', false);
    setTimeout(() => {
      http.get(`http://localhost:${loosePort}/callback?code=c&state=loose`, () => {}).on('error', () => {});
    }, 50);
    await expect(loose.waitForCode).resolves.toBe('c');
  });

  it('收到 error 参数时 reject', async () => {
    const port = 19003;
    const state = 'test-state';
    const handle = startLocalCallbackServer(port, state, 5000);

    setTimeout(() => {
      http.get(
        `http://localhost:${port}/callback?error=access_denied`,
        () => {},
      ).on('error', () => {});
    }, 50);

    await expect(handle.waitForCode).rejects.toThrow(/access_denied/);
  });

  it('失败页把 error 逐字转义(共享 escapeHtml 产出字节不变)', async () => {
    const port = 19006;
    const state = 'test-state';
    const handle = startLocalCallbackServer(port, state, 5000);

    const rejection = expect(handle.waitForCode).rejects.toThrow(/OAuth 授权失败/);
    const body = await new Promise<string>((resolve, reject) => {
      setTimeout(() => {
        http
          .get(
            `http://localhost:${port}/callback?error=${encodeURIComponent('\'"<>&x')}`,
            (res) => {
              let data = '';
              res.on('data', (chunk) => {
                data += chunk;
              });
              res.on('end', () => resolve(data));
            },
          )
          .on('error', reject);
      }, 50);
    });

    // 改前/改后都走同一套五字符转义(顺序 & < > " '),产出 HTML 必须逐字节一致。
    expect(body.startsWith('<!doctype html>')).toBe(true);
    expect(body).toContain('data-ihui-fonts="v1"');
    expect(body).toContain('OAuth 失败: &#39;&quot;&lt;&gt;&amp;x');
    await rejection;
  });

  it('共享 escapeHtml 与本地基线五字符链逐字节等价(黄金样本冻结)', () => {
    // 本地基线 = mcp-oauth.ts / sso.ts 改前私有实现(逐字搬运,不作"更正确"改写):
    const localBaseline = (s: string): string =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const samples = [
      '',
      'plain text',
      `&<>"'`,
      `'"<>&x`,
      `<a href="x">&amp;</a>`,
      `it's a "test" & <tag>`,
      '中文与 emoji 😀 <>&',
      '\n\t\r',
      `&&&<<<>>>"""'''`,
    ];
    for (const s of samples) expect(sharedEscapeHtml(s)).toBe(localBaseline(s));
    expect(sharedEscapeHtml(`'"<>&x`)).toBe('&#39;&quot;&lt;&gt;&amp;x');
  });

  it('超时未收到 code 时 reject', async () => {
    const port = 19004;
    const handle = startLocalCallbackServer(port, 'state', 200);
    await expect(handle.waitForCode).rejects.toThrow(/超时/);
  });

  it('close 关闭 server 后端口可重用', async () => {
    const port = 19005;
    const handle1 = startLocalCallbackServer(port, 'state1', 1000);
    handle1.close();
    // 等待端口释放
    await new Promise((r) => setTimeout(r, 100));

    const handle2 = startLocalCallbackServer(port, 'state2', 1000);
    // 不抛错说明端口可用
    expect(handle2).toBeDefined();
    handle2.close();
  });
});

describe('mcp-oauth startOAuthFlow 端到端', () => {
  let tmpHome: string;
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(async () => {
    tmpHome = await fs.mkdtemp(path.join(os.tmpdir(), 'ihui-oauth-e2e-'));
    originalEnv = { ...process.env };
    process.env.IHUI_HOME = tmpHome;
    fetchMock.mockReset();
  });

  afterEach(async () => {
    process.env = originalEnv;
    await fs.rm(tmpHome, { recursive: true, force: true });
  });

  it('完整流程:lock → callback → token exchange → 凭证写入 → lock 释放', async () => {
    // 历史问题:此测试原本硬编码 19010 端口,在 vitest 并发/CI 环境下会 EADDRINUSE 失败。
    // 修复:通过 deps.startLocalCallbackServer 注入 fake 实现,waitForCode 直接 resolve 测试 code,
    // 完全绕过本地端口依赖。生产代码调用 startOAuthFlow 时不传 deps,行为完全不变。
    const codeFromTest = 'e2e-code';
    const fakeCallbackImpl: typeof startLocalCallbackServer = (
      _port,
      expectedState,
      _timeoutMs,
    ) => {
      let settled = false;
      const waitForCode = new Promise<string>((resolve, reject) => {
        const t = setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('mocked OAuth 回调超时'));
          }
        }, 3000);
        setTimeout(() => {
          if (settled) return;
          settled = true;
          clearTimeout(t);
          if (!expectedState) {
            reject(new Error('expectedState empty'));
          } else {
            resolve(codeFromTest);
          }
        }, 30);
      });
      const close = (): void => {
        settled = true;
      };
      return { waitForCode, close, actualPort: _port || 0 };
    };

    const config = makeOAuthConfig({
      redirectUri: 'http://localhost:0/callback',
    });

    // mock token endpoint 响应
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'e2e-access',
        refresh_token: 'e2e-refresh',
        expires_in: 3600,
        scope: 'read write',
      }),
    });

    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    // 三档里任何一档都不许静默(`reportStoreState` 是本票唯一的档位出口),所以三个出口都要收;
    // 只收 console.warn 会把"加密档"(info)误判成"什么都没喊"。
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // 启动 OAuth flow,显式注入 fake callback(避免真实 listen 端口)
    const result = await startOAuthFlow(config, 0, {
      startLocalCallbackServer: fakeCallbackImpl,
    });

    const announced = [infoSpy, warnSpy, errSpy]
      .flatMap((s) => s.mock.calls.map((c) => String(c[0])))
      .join('\n');
    infoSpy.mockRestore();
    warnSpy.mockRestore();
    errSpy.mockRestore();

    expect(result.accessToken).toBe('e2e-access');
    expect(result.refreshToken).toBe('e2e-refresh');

    // 验证凭证已写入 mcp-credentials.json
    const creds = await loadMcpCredentials();
    expect(creds['https://mcp.example.com']).toBeDefined();
    const storedCred = creds['https://mcp.example.com'];
    if (storedCred === undefined) throw new Error('未写入 mcp 凭证');
    expect(storedCred.accessToken).toBe('e2e-access');

    // DPAPI 那一档必须**真的被试过**(而不是因为 mock 缺导出而整段跳过):
    // 有人把 runOneEngine 换掉或删掉时,这条是唯一的报警器。
    // 非 Windows 上 OS 档按设计未取证不启用(probeOsTier 早退),execFile 不会被调用。
    if (process.platform === 'win32') {
      expect(cpMocks.execFile).toHaveBeenCalled();
    }
    // 写入后必须有不静默的档位宣告(§5e"失败必须响")。
    expect(announced).toMatch(/🔐|⚠️|❌/);
    // 而宣告"存的是明文 / 解不开"的那两档,必须带原因 —— 只喊一句不含原因的警告不算可见。
    if (/⚠️|❌/.test(announced)) {
      expect(announced).toMatch(/reason=\S/);
    }

    // 验证 lock 已释放
    const lock = await readLockForTest();
    expect(lock).toBeNull();
  }, 15000);
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
