#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Subagent 子进程入口 — 由 SubagentWorkerPool.fork() 启动。
 *
 * IPC 协议:
 *   - 父进程 fork 后 send({ type: 'start', subagentId, persona, task, workspacePath, model, maxIterations })
 *   - 子进程每 5s send({ type: 'heartbeat' }) 给父进程
 *   - 子进程调用 runAgent(jsonMode=true) → stdout 输出 NDJSON 事件流(含 complete 事件)
 *   - 子进程 stderr 输出日志
 *   - 退出码:0=completed,1=failed,2=timeout(被父进程 SIGTERM/SIGKILL 时由 Node 设为 null)
 *
 * 做减法:复用现有 runAgent,不重新实现 agent runtime。jsonMode=true 让 runAgent
 * 输出结构化 NDJSON 事件(start/message_delta/tool_call/tool_result/iteration/complete/error),
 * 父进程解析 NDJSON 即可拿到 stopReason/iterations/usage + assistantText。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { runAgent } from '../commands/agent.js';
import { installEgressGuard } from './egress-guard.js';
import { createFollowupQueue } from './followup-queue.js';
import { encodeWorkerLine } from './worker-protocol.js';
import { installNetworkBoundary } from '../sandbox/egress/network-boundary.js';
import type { CapabilityMode, NetworkEgressPolicy, WorkerResourceLimits, SubagentSpawnBudget, PermissionMode } from '@ihui/types';
import type { PermissionRules } from '../tools/permissions.js';

interface StartMessage {
  type: 'start';
  subagentId: string;
  persona: string;
  task: string;
  workspacePath: string;
  model?: string;
  capability?: CapabilityMode;
  maxIterations?: number;
  /** W4-09:父侧解析后的子代理预算 */
  budget?: SubagentSpawnBudget;
  /** W4-09:权限档；inherit/缺席 = 不在子进程里另立权限面 */
  // subagent-permission-exempt: IPC start 消息字段声明;第 237 行 runAgent 调用已同批喂入本字段
  permissionMode?: PermissionMode | 'inherit';
  /** 父会话显式允许/拒绝/询问规则,与档位同批下传 */
  // subagent-permission-exempt: IPC start 消息字段声明;第 238 行 runAgent 调用已同批喂入本字段
  permissions?: PermissionRules;
  /** 网络出站策略(P1-5,调 installEgressGuard 注入 fetch 拦截) */
  networkEgressPolicy?: NetworkEgressPolicy;
  /** 资源限制(P1-3,memoryMb 覆盖 OOM 阈值,cpuCores/cpuSeconds 轮询) */
  resourceLimits?: WorkerResourceLimits;
}

const HEARTBEAT_INTERVAL_MS = 5_000;
const API_BASE_URL = process.env.IHUI_API_URL || 'http://localhost:8803';

/**
 * 主进程在运行中追加的指令（双向消息，2026-11-30）。
 *
 * 消费有**两处**，共用一个队列，天然不会重复注入：
 *   - 轮内实时：runTurn 把 `take` 挂到 runAgent 的 drainInterjections —— 模型每次调用前
 *     先 drain，于是"工具循环跑到一半时主代理补的那句话"，下一次模型调用就能看到，
 *     不必等这一整轮结束（此前只有轮次边界，最坏要等一轮跑完）；
 *   - 轮次边界兜底：一轮 agent 结束后若队列仍有剩余，续跑一次并把上一段结论带进新 prompt
 *     （子代理每次 runTurn 都是新会话，不带结论就只能重头猜）。
 * 队列有界 4 条、超了丢最旧、空指令不收（语义见 followup-queue.ts）。
 */
const followups = createFollowupQueue({
  onConsume: (text) => {
    process.stdout.write(encodeWorkerLine({ type: 'message_delta', text: `\n[followup] ${text}\n` }));
  },
});

/** 追加指令续跑时，上一段结论带进新 prompt 的字符上限（超出带 truncated 标记）。 */
const CARRY_MAX_CHARS = 3000;

interface FollowupMessage {
  type: 'followup';
  text?: string;
}
const API_KEY = process.env.IHUI_API_KEY || '';
let teardownNetworkBoundary: (() => Promise<void>) | null = null;
// P1-3 修复:子进程 RSS 自限阈值(默认 512MB,可被 IPC resourceLimits.memoryMb 覆盖)
// 超限时子进程优雅退出(exit code 3 = self-OOM),比被父进程 SIGKILL 更安全
let selfOomThresholdMb = parseInt(
  process.env.IHUI_SUBAGENT_OOM_MB || '512',
  10,
);
// P1-3 修复:CPU 限制(从 IPC 消息读,POSIX 轮询;Windows 跳过)
let cpuCoresLimit: number | undefined;
let cpuSecondsLimit: number | undefined;
let cumulativeCpuSeconds = 0;
// P1 修复:typeof 守卫(老版本 Node 可能无 process.resourceUsage,降级为 noop 不抛错)
let lastCpuUsage = typeof process.resourceUsage === 'function' ? process.resourceUsage() : null;
let lastCpuCheckAt = Date.now();

/** 心跳定时器:每 5s 向父进程发 heartbeat(携带 RSS,父进程超 heartbeatTimeoutSeconds 标记 dead) */
const heartbeatTimer = setInterval(() => {
  // P1 修复:拆分为两个独立 try-catch,heartbeat 失败不停 CPU 监控,CPU 监控失败不停 heartbeat
  // 1. heartbeat 发送 + RSS 自检(独立 try-catch)
  try {
    if (typeof process.send === 'function') {
      // P1-3 修复:heartbeat 携带 RSS + heapUsed,父进程可监控内存趋势
      const mem = process.memoryUsage();
      process.send({
        type: 'heartbeat',
        rss: mem.rss,
        heapUsed: mem.heapUsed,
      });
      // P1-3 第一层软限制:子进程自检 RSS,超阈值优雅退出
      const rssMb = mem.rss / 1024 / 1024;
      if (rssMb > selfOomThresholdMb) {
        // P0 修复:exit 前双写 stdout(JSON)+ stderr(纯文本),父进程 stderrBuf 保留诊断信息
        process.stdout.write(
          JSON.stringify({
            type: 'error',
            code: 'OOM',
            message: `self OOM: rss=${rssMb.toFixed(0)}MB > threshold=${selfOomThresholdMb}MB`,
            exitCode: 3,
          }) + '\n',
        );
        process.stderr.write('[worker-entry] self-OOM exit 3\n');
        process.exit(3); // 3 = self-OOM 优雅退出
      }
    }
  } catch {
    // IPC 通道已关闭,停止心跳
    clearInterval(heartbeatTimer);
  }
  // 2. CPU 限制轮询(独立 try-catch,不依赖 heartbeat)
  try {
    // P1 修复:去掉 Windows 平台跳过(process.resourceUsage 跨平台可用,只做 typeof 守卫)
    if (
      (cpuCoresLimit || cpuSecondsLimit) &&
      typeof process.resourceUsage === 'function' &&
      lastCpuUsage
    ) {
      const now = Date.now();
      const usage = process.resourceUsage();
      const cpuMicros =
        (usage.userCPUTime - lastCpuUsage.userCPUTime) +
        (usage.systemCPUTime - lastCpuUsage.systemCPUTime);
      const cpuSecs = cpuMicros / 1_000_000;
      const wallSecs = (now - lastCpuCheckAt) / 1000;
      // cpuCores:瞬时 CPU 占比(累计 CPU 时间 / wall 时间)超核心数 → 退出
      if (cpuCoresLimit && wallSecs > 0 && cpuSecs / wallSecs > cpuCoresLimit) {
        process.stdout.write(
          JSON.stringify({
            type: 'error',
            code: 'CPU_LIMIT',
            message: `cpu cores exceeded: ${cpuSecs.toFixed(2)}/${wallSecs.toFixed(2)}s > ${cpuCoresLimit} cores`,
            exitCode: 4,
          }) + '\n',
        );
        process.stderr.write('[worker-entry] CPU limit exit 4\n');
        process.exit(4);
      }
      // cpuSeconds:累计 CPU 时间超限 → 退出
      cumulativeCpuSeconds += cpuSecs;
      if (cpuSecondsLimit && cumulativeCpuSeconds > cpuSecondsLimit) {
        process.stdout.write(
          JSON.stringify({
            type: 'error',
            code: 'CPU_LIMIT',
            message: `cpu seconds exceeded: ${cumulativeCpuSeconds.toFixed(2)}s > ${cpuSecondsLimit}s`,
            exitCode: 4,
          }) + '\n',
        );
        process.stderr.write('[worker-entry] CPU limit exit 4\n');
        process.exit(4);
      }
      lastCpuUsage = usage;
      lastCpuCheckAt = now;
    }
  } catch {
    // CPU 监控异常不影响 heartbeat,静默继续
  }
}, HEARTBEAT_INTERVAL_MS);

// 父进程关闭 IPC 通道(进程被 kill)时优雅退出
process.on('disconnect', () => {
  clearInterval(heartbeatTimer);
  process.stderr.write('[worker-entry] IPC disconnect exit 2\n');
  process.exit(2);
});

// SIGTERM(父进程超时或 shutdown 时发送)→ 退出码 2(timeout)
process.on('SIGTERM', () => {
  clearInterval(heartbeatTimer);
  process.stderr.write('[worker-entry] SIGTERM exit 2\n');
  process.exit(2);
});

process.on('message', async (msg: StartMessage | FollowupMessage) => {
  // 双向消息（2026-11-30）：父进程可在运行中追加指令；只入队，消费时机由 runTurn 决定
  // （轮内 drainInterjections 实时注入 + 轮次边界兜底续跑）。
  if (msg.type === 'followup') {
    const text = typeof msg.text === 'string' ? msg.text.trim() : '';
    if (text !== '') {
      const pushed = followups.push(text);
      // 超限丢最旧不静默：父进程能从 stderr 看见"你这句话把先前那句挤掉了"
      if (pushed.dropped !== null) {
        process.stderr.write(`[worker-entry] followup 队列超限(${followups.limit})，丢弃最旧: ${pushed.dropped}\n`);
      }
    }
    return;
  }
  if (msg.type !== 'start') return;
  const { subagentId, persona, task, workspacePath, model, maxIterations, budget, permissionMode, permissions } = msg;

  // P1-3 修复:用 IPC 传入的 memoryMb 覆盖默认 OOM 阈值(替代硬编码 SELF_OOM_THRESHOLD_MB)
  // P2 修复:负数 limit 值校验,< 0 记 warning 并视为 undefined(不启用该限制)
  if (msg.resourceLimits?.memoryMb) {
    if (msg.resourceLimits.memoryMb > 0) {
      selfOomThresholdMb = msg.resourceLimits.memoryMb;
    } else {
      process.stderr.write(`[worker-entry] invalid memoryMb=${msg.resourceLimits.memoryMb} (negative), skipping\n`);
    }
  }
  // P1-3 修复:读取 CPU 限制并重置轮询基线(从任务起点计)
  if (msg.resourceLimits?.cpuCores) {
    if (msg.resourceLimits.cpuCores > 0) {
      cpuCoresLimit = msg.resourceLimits.cpuCores;
    } else {
      process.stderr.write(`[worker-entry] invalid cpuCores=${msg.resourceLimits.cpuCores} (negative), skipping\n`);
    }
  }
  if (msg.resourceLimits?.cpuSeconds) {
    if (msg.resourceLimits.cpuSeconds > 0) {
      cpuSecondsLimit = msg.resourceLimits.cpuSeconds;
    } else {
      process.stderr.write(`[worker-entry] invalid cpuSeconds=${msg.resourceLimits.cpuSeconds} (negative), skipping\n`);
    }
  }
  if (cpuCoresLimit || cpuSecondsLimit) {
    lastCpuUsage = typeof process.resourceUsage === 'function' ? process.resourceUsage() : null;
    lastCpuCheckAt = Date.now();
    cumulativeCpuSeconds = 0;
  }

  // P0 安全:安装网络出站拦截器(在 runAgent 前注入,对齐 ai-service network_guard)
  // 进程退出时 monkey-patch 随之销毁;B4-07 的双引擎需要显式拆除。
  if (msg.networkEgressPolicy) {
    installEgressGuard(msg.networkEgressPolicy);
    try {
      const boundary = await installNetworkBoundary(msg.networkEgressPolicy);
      teardownNetworkBoundary = boundary.uninstall;
    } catch (err) {
      const message = errorMessage(err);
      process.stdout.write(
        encodeWorkerLine({ type: 'error', code: 'EGRESS_BOUNDARY_UNAVAILABLE', message }),
      );
      process.stderr.write(`[worker-entry] 网络边界装配失败: ${message}\n`);
      process.exit(1);
    }
  }

  // B3-08:启动回执进主通道,父进程可据此区分「已起任务」与「未起任务」。
  process.stdout.write(encodeWorkerLine({ type: 'ready', pid: process.pid }));

  let budgetExceeded: string | undefined;
  try {
    // W4-09:子进程是预算的最终执行面。maxToolCalls 在每次工具调用**前**由信号中止，
    // maxTokens 在采样结果回来后复核；两者都不靠父进程隔空猜子进程内部计数。
    let toolCalls = 0;
    const budgetAbort = new AbortController();
    const effectiveMaxIterations =
      budget?.maxTurns === undefined
        ? maxIterations ?? 25
        : Math.min(maxIterations ?? 25, budget.maxTurns);
    // 双向消息（2026-11-30）：每次工具调用向父进程上报结构化进度（工具名 + 第几次），
    // 父进程据此把任务板从 "running" 更新成"跑到哪一步"。IPC 断开不影响执行（try 住）。
    const runTurn = (prompt: string) =>
      runAgent({
        prompt,
        persona,
        modelId: model ?? 'default',
        workspacePath,
        apiUrl: API_BASE_URL,
        apiKey: API_KEY || undefined,
        maxIterations: effectiveMaxIterations,
        jsonMode: true,
        allowDangerous: false,
        signal: budgetAbort.signal,
        ...(permissionMode === undefined || permissionMode === 'inherit'
          ? {}
          : { permissionMode }),
        ...(permissions !== undefined ? { permissions } : {}),
        onToolCall: (name: string) => {
          toolCalls += 1;
          try {
            process.send?.({ type: 'progress', tool: name, call: toolCalls, at: Date.now() });
          } catch {
            // IPC 已断：进度丢了不影响任务本身
          }
          if (budget?.maxToolCalls !== undefined && toolCalls > budget.maxToolCalls) {
            budgetExceeded = `tool-calls: ${toolCalls}/${budget.maxToolCalls}`;
            // 抛错发生在**工具执行前**（runToolLoop 先 await onToolCall 再派发），
            // 因此不会先多跑一次再中止；catch 会把它翻成预算终态。
            throw new Error(`子 agent 预算耗尽(${budgetExceeded})`);
          }
        },
        // 轮内实时插话（2026-11-30）：把追加指令挂到 runAgent 已有的 interjection 排水口。
        // runAgent 在每次模型调用前 drain 一次（agent.ts 的 drainAndAppendInterjections），
        // 因此主代理在工具循环中途补的指令，**下一次模型调用**就能进上下文，而不是等整轮跑完。
        // take 与轮次边界的 while 共用同一个队列，天然不会重复注入。
        drainInterjections: () => {
          const text = followups.take();
          if (text === null) return [];
          return [{ type: 'text' as const, text: `[来自主代理的追加指令]\n${text}` }];
        },
      });

    let result = await runTurn(task);

    // 追加指令（主 → 子）：轮内已由 drainInterjections 实时消费；这里只兜底**剩余**的。
    // 每轮把上一段的结论带进新 prompt（runTurn 每次都是新会话，不带上下文就只能重头猜）。
    while (followups.size > 0) {
      const followup = followups.take();
      if (followup === null) break;
      const rawCarry = result.assistantText.trim();
      // 结论带进新 prompt 时有界（3k 字符）+ 显式 truncated 位：截断不静默，
      // 子代理自己能看见"上一段只给了摘要"。
      const carryTruncated = rawCarry.length > CARRY_MAX_CHARS;
      const carry = carryTruncated
        ? `${rawCarry.slice(0, CARRY_MAX_CHARS)}…[truncated:true 原长 ${rawCarry.length}]`
        : rawCarry;
      const carryBlock = carry === '' ? '' : `\n\n[上一段已完成的结论]\n${carry}`;
      result = await runTurn(`${task}\n\n[追加指令]\n${followup}${carryBlock}`);
    }

    clearInterval(heartbeatTimer);

    const totalTokens = result.usage?.totalTokens;
    if (
      budget?.maxTokens !== undefined &&
      typeof totalTokens === 'number' &&
      totalTokens > budget.maxTokens
    ) {
      budgetExceeded = `tokens: ${totalTokens}/${budget.maxTokens}`;
    }
    if (budgetExceeded !== undefined) {
      // complete 事件已由 runAgent 写出；预算终态另发 error 并以 1 退出，
      // 父进程按既有 exit-code 归因判 failed，不把越预算当成完成。
      process.stdout.write(
        encodeWorkerLine({
          type: 'error',
          code: 'SUBAGENT_BUDGET_EXCEEDED',
          message: `子 agent 预算耗尽(${budgetExceeded})`,
        }),
      );
      process.stderr.write(`[worker-entry] subagent ${subagentId} budget exhausted: ${budgetExceeded}\n`);
    }

    // runAgent(jsonMode=true) 已将 NDJSON 事件流写入 stdout(含 complete 事件)
    // 父进程解析 NDJSON 即可拿到 stopReason/iterations/usage + message_delta 拼接的 assistantText
    const exitCode = result.stopReason === 'error' || budgetExceeded !== undefined ? 1 : 0;
    process.stdout.write(encodeWorkerLine({ type: 'exit', exitCode }));
    if (teardownNetworkBoundary) {
      const close = teardownNetworkBoundary;
      teardownNetworkBoundary = null;
      await close();
    }
    process.exit(exitCode);
  } catch (err) {
    clearInterval(heartbeatTimer);
    const errMsg = errorMessage(err);
    // 错误事件写入 stdout(NDJSON 格式),供父进程解析
    process.stdout.write(
      JSON.stringify({
        type: 'error',
        ...(budgetExceeded === undefined
          ? {}
          : { code: 'SUBAGENT_BUDGET_EXCEEDED' }),
        message: budgetExceeded === undefined ? errMsg : `子 agent 预算耗尽(${budgetExceeded})`,
        subagentId,
      }) + '\n',
    );
    process.stderr.write(`[worker-entry] subagent ${subagentId} failed: ${errMsg}\n`);
    if (teardownNetworkBoundary) {
      const close = teardownNetworkBoundary;
      teardownNetworkBoundary = null;
      await close();
    }
    process.exit(1);
  }
});
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
