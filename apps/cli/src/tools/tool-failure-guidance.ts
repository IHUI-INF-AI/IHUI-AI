// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具失败的可执行建议（第五十五轮）。
 *
 * 参数校验那条路只在 `enforce` 档才拦人，而这一档默认是 shadow —— 绝大多数会话里，
 * 模型看到的失败是**工具自己抛出来的**：`ENOENT: no such file or directory, open 'src/App.tsx'`、
 * `EISDIR: illegal operation on a directory`、`command not found: rg`。
 *
 * 这些消息对工程师够用，对模型不够：它知道"文件不存在"，但不知道该去列目录确认文件名、
 * 还是该怀疑工作区根不对、还是该把路径里的反斜杠改掉。于是它常常**原样重试同一个路径**，
 * 或者在完全无关的目录里再撞一次。
 *
 * 这一层的职责只有一件事：把已知的失败形态翻译成**下一步该做什么**。三条纪律：
 *
 *   ① **只翻译能确证的形态**。认不出就返回 null，一个字都不加 —— 凭空猜测的建议比没有更坏，
 *      它会把模型引向错误的方向，而且会和真实原因冲突。
 *   ② **建议必须指向一个可执行动作**（列目录 / 核对大小写 / 换工作区内路径 / 缩小范围），
 *      不说"请检查你的输入"这类空话。
 *   ③ **原文一个字不改**，建议另起一行。原文里往往带着 errno 与路径，那是排查的唯一线索。
 */

export interface ToolFailureInput {
  toolName: string
  args: Record<string, unknown>
  /** 工具回传的错误文本（可能是 stderr、errno 消息或我们自己的错误码） */
  errorText: string
}

/** 从参数里取第一个看起来像路径的字符串 */
function pathArgOf(args: Record<string, unknown>): string | null {
  for (const key of ['path', 'file_path', 'filePath', 'file', 'target', 'cwd', 'dir']) {
    const value = args[key]
    if (typeof value === 'string' && value.trim() !== '') return value.trim()
  }
  return null
}

function dirOf(p: string): string {
  const normalized = p.replace(/\\/g, '/')
  const index = normalized.lastIndexOf('/')
  return index <= 0 ? '.' : normalized.slice(0, index)
}

/**
 * 一条失败对应的建议。返回 null 表示认不出，不加任何字。
 */
export function guidanceForToolFailure(input: ToolFailureInput): string | null {
  const text = (input.errorText ?? '').toLowerCase()
  if (text === '') return null
  const pathArg = pathArgOf(input.args)

  // 路径不存在：最常见，也最容易靠"列一下父目录"解决
  if (text.includes('enoent') || text.includes('no such file or directory') || text.includes('cannot find the path')) {
    if (pathArg) {
      return `这个路径不存在。先 list_dir 看 ${dirOf(pathArg)} 下到底有什么（注意大小写和扩展名，Windows 上两者都不敏感但模型侧经常写错）。`
    }
    return '目标路径不存在。先用 list_dir 确认工作区里的真实文件名，不要原样重试。'
  }

  // 把目录当文件用
  if (text.includes('eisdir') || text.includes('illegal operation on a directory') || text.includes('is a directory')) {
    return '这是一个目录，不是文件。要看里面的内容用 list_dir / glob，不要用读文件的工具。'
  }

  // 权限
  if (text.includes('eacces') || text.includes('permission denied') || text.includes('access is denied')) {
    return '被系统拒绝访问。确认目标在工作区内、且不是需要管理员权限的位置；必要时换到工作区内的等价文件重试。'
  }

  // 命令不存在
  if (text.includes('command not found') || text.includes('不是内部或外部命令') || text.includes('not recognized as an internal or external command') || text.includes('enoent') && input.toolName.startsWith('spawn')) {
    const command = typeof input.args.command === 'string' ? input.args.command.trim().split(/\s+/)[0] : ''
    return command
      ? `命令 \`${command}\` 在这台机器上找不到。先用 where / which 确认它是否安装，或者换一个等价命令。`
      : '这条命令在这台机器上找不到。先用 where / which 确认它是否安装。'
  }

  // 超时
  if (text.includes('etimedout') || text.includes('timed out') || text.includes('timeout')) {
    return '这次执行超时了。把范围缩小（少读几行、缩小 glob、加上更精确的过滤条件）再试，不要原样重跑。'
  }

  // 内存 / 体积
  if (text.includes('out of memory') || text.includes('eomem') || text.includes('string longer than') || text.includes('invalid string length')) {
    return '这次要处理的内容太大。改用分页读（offset/limit）、再用 grep 缩小范围，或者只读文件的一段。'
  }

  // 编码
  if (text.includes('invalid utf-8') || text.includes('invalid byte sequence')) {
    return '这个文件不是 UTF-8 文本。用二进制方式或跳过它，不要反复按文本读。'
  }

  return null
}

/** 直接渲染成"建议：..."一行（无建议时返回空串，调用方据此决定加不加） */
export function formatFailureGuidance(input: ToolFailureInput): string {
  const guidance = guidanceForToolFailure(input)
  return guidance ? `建议：${guidance}` : ''
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
