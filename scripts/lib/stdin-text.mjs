/** 从可读流（默认标准输入）完整读取 UTF-8 文本；调用方负责空输入和 JSON 校验。 */
export async function readUtf8Stdin(stream = process.stdin) {
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}
