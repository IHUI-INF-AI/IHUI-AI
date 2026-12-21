/** 等待指定毫秒数（脚本层单源）。 */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
