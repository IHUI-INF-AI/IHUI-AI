// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具调用的「资源指纹」（2026-11-30）——DAG 调度器的唯一输入。
 *
 * 立因：读写分离闸只有两个档位（读/写），一次 `write_file a.ts` 会把同批
 * `edit_file b.ts` 也串起来；而 `edit a.ts` 与 `read a.ts` 之间的真依赖反倒是
 * 隐式的、靠全屏障兜的。资源指纹把"顺序"从工具名细化到**同一份资源**：
 *   - 写 a 与写 b 可并行（不同文件互不相干）；
 *   - 写 a 之后的读 a 必须等（否则模型读到半截）；
 *   - 纯读之间一律并行（读不改状态）。
 *
 * 边界（明写）：这是**保守映射**，不是沙箱级审计。认不出的工具一律"无资源"，
 * 因为把它当全局写会让整批退化成串行，收益为零；命令/Docker/git/浏览器这类
 * 真的会改仓库或外部状态的，统一记全局屏障键 `*`，与一切资源相交。
 */

/** 全局屏障键：与任何资源键相交（宁可串行，不可错序）。 */
export const GLOBAL_RESOURCE_KEY = '*';

/** 路径型参数键（按优先级取第一个字符串值）。 */
const PATH_ARG_KEYS = [
  'path',
  'file_path',
  'filePath',
  'target',
  'target_path',
  'targetPath',
  'file',
] as const;

/** 只读文件类工具：路径即读资源。 */
const READ_FILE_TOOLS = new Set([
  'read_file',
  'read_many_files',
  'view_file',
  'glob',
  'grep',
  'search_files',
  'list_directory',
  'list_dir',
  'ls',
  'file_info',
  'stat_file',
]);

/** 写文件类工具：路径即写资源。 */
const WRITE_FILE_TOOLS = new Set([
  'write_file',
  'edit_file',
  'multi_edit',
  'apply_patch',
  'delete_file',
  'move_file',
  'copy_file',
  'create_directory',
  'mkdir',
]);

/** 前缀族：命令 / 版本库 / 浏览器 —— 全局屏障。 */
const GLOBAL_PREFIXES = ['run_command', 'bash', 'shell', 'docker_', 'git_', 'browser_', 'npm_', 'pnpm_', 'yarn_'];

export interface CallResources {
  /** 本调用会读取的资源键 */
  readonly read: readonly string[];
  /** 本调用会改写的资源键（写后使同资源的既有读取失效） */
  readonly write: readonly string[];
}

/** 从入参里取路径；取不到返回 undefined（由调用方决定降级档位）。 */
function pickPath(args: Record<string, unknown> | undefined): string | undefined {
  if (args === undefined) return undefined;
  for (const key of PATH_ARG_KEYS) {
    const value = args[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
  }
  return undefined;
}

/**
 * 判定一次工具调用的资源指纹。
 *
 * @param call 至少含 name；arguments 为模型给出的原始入参
 */
export function classifyCallResources(call: {
  readonly name: string;
  readonly arguments?: Record<string, unknown>;
}): CallResources {
  const name = call.name;
  const path = pickPath(call.arguments);

  if (READ_FILE_TOOLS.has(name)) {
    // 读工具拿不到路径（如 grep 只给 pattern）：按"可能扫全库"处理 ⇒ 全局读。
    return { read: [path ?? GLOBAL_RESOURCE_KEY], write: [] };
  }
  if (WRITE_FILE_TOOLS.has(name)) {
    // 写工具拿不到路径 ⇒ 不知道改哪，按全局写处理（最保守）。
    return { read: [], write: [path ?? GLOBAL_RESOURCE_KEY] };
  }
  for (const prefix of GLOBAL_PREFIXES) {
    if (name === prefix || name.startsWith(prefix)) {
      return { read: [], write: [GLOBAL_RESOURCE_KEY] };
    }
  }
  // 其余（todo_write / ask_user_question / web_fetch / memory / dispatch_subagent …）
  // 不碰文件同一资源，记"无资源"，允许与任何调用并行。
  return { read: [], write: [] };
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
