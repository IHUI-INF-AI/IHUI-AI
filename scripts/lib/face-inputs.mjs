import { readFaceInputsOf } from './face-reader.mjs'

/** 构造各门共用的取材输入读取器；依赖以回调注入，避免模块顶层读取未初始化常量。 */
export function makeReadFaceInputs(inputRels, getRequiredRels, getFaceText) {
  return (repoRoot, face) =>
    readFaceInputsOf(repoRoot, face, {
      rels: inputRels(),
      requiredRels: getRequiredRels(),
      faceText: getFaceText(),
    })
}
