// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 常驻 worker 与 REPL worker 共用的控制帧与错误分类源码片段。
 * 这些字符串会被原样嵌入两个 worker 脚本，保持一致以避免行为漂移。
 */
export const PTC_SHARED_EMIT = `function emit(message) {
  if (!send) return
  try {
    send(message)
  } catch (_) {
    // 父进程已经断开;不再制造二次异常。
  }
}`
export const PTC_SHARED_DESCRIBE = `function describe(value) {
  return util.format.apply(util, value)
}`
export const PTC_SHARED_MAKE_ERROR_CLASS = `function makeErrorClass(spec) {
  if (!spec) return Error
  const ErrorClass = class extends Error {
    constructor(message) {
      super(String(message))
      this.name = spec.name
    }
  }
  Object.defineProperty(ErrorClass, 'name', { value: spec.name })
  return ErrorClass
}`
export const PTC_SHARED_DISPATCH_RESULT = `function dispatchResult(message) {
  const pendingCall = pending.get(message.id)
  if (!pendingCall) return
  pending.delete(message.id)
  if (pendingCall.timer) clearTimeout(pendingCall.timer)
  if (message.ok) {
    pendingCall.resolve(message.value)
    return
  }
  const failure = new pendingCall.ErrorClass(String(message.message || 'binding call failed'))
  if (pendingCall.memberProperty) {
    failure[pendingCall.memberProperty] = pendingCall.memberName
  }
  // 行号与绑定名只用于顶层诊断,不改变程序 catch 到的 message;属性不可枚举,
  // 避免程序把内部诊断元数据当成业务字段。
  if (typeof pendingCall.programLine === 'number') {
    Object.defineProperty(failure, '__ihui_ptc_program_line__', {
      value: pendingCall.programLine,
      configurable: true,
    })
  }
  Object.defineProperty(failure, '__ihui_ptc_binding_label__', {
    value: pendingCall.namespace + '.' + pendingCall.memberName,
    configurable: true,
  })
  pendingCall.reject(failure)
}`
export const PTC_SHARED_FINISH_ERROR = `function finishError(kind, message, programLine) {
  const payload = { ok: false, failure: kind, message: String(message) }
  if (typeof programLine === 'number') payload.programLine = programLine
  finish(payload)
}`
export const PTC_SHARED_FORMAT_ERROR = `function formatError(error) {
  if (error && typeof error.message === 'string' && error.message.length > 0) {
    return error.message
  }
  return String(error)
}`
export const PTC_SHARED_BINDING_LABEL = `function bindingLabelFromError(error) {
  if (!error || typeof error !== 'object') return undefined
  const label = error.__ihui_ptc_binding_label__
  return typeof label === 'string' && label.length > 0 ? label : undefined
}`
export const PTC_SHARED_FAILURE_PROGRAM_LINE = `function failureProgramLine(error) {
  const fromStack = programLineFromError(error)
  if (fromStack !== undefined) return fromStack
  if (!error || typeof error !== 'object') return undefined
  const direct = error.__ihui_ptc_program_line__
  return typeof direct === 'number' && Number.isInteger(direct) && direct >= 1
    ? direct
    : undefined
}`
export const PTC_SHARED_FINISH_EXCEPTION = `function finishException(error) {
  const message = formatError(error)
  const programLine = failureProgramLine(error)
  const label = bindingLabelFromError(error)
  const detail = label === undefined ? message : label + ': ' + message
  finishError(
    'exception',
    programLine === undefined ? detail : detail + ' (程序第 ' + programLine + ' 行)',
    programLine,
  )
}`
