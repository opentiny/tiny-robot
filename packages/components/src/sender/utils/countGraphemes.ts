import {
  countGraphemes as countGraphemesFallback,
  graphemeSegments,
} from 'unicode-segmenter/grapheme'

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

export function countGraphemes(text: string): number {
  if (!text) return 0

  if (graphemeSegmenter) {
    let count = 0

    for (const _segment of graphemeSegmenter.segment(text)) {
      count++
    }

    return count
  }

  return countGraphemesFallback(text)
}

/**
 * 获取文本首/尾字形簇的 UTF-16 code unit 长度。
 *
 * ProseMirror 的文档位置按 UTF-16 code unit 计数，而 emoji 等字符可能由
 * 多个 code unit 组成（代理对、变体选择符、ZWJ 序列、国旗等）。当需要根据
 * 光标位置删除单个字符时，不能直接用 `pos - 1` / `pos + 1`，否则会删掉
 * 半个字形簇，产生乱码并且需要按多次删除键。
 *
 * @param text 目标文本节点内容
 * @param fromEnd true 取最后一个字形簇（Backspace），false 取第一个（Delete）
 * @returns 字形簇长度（code unit 数），文本为空时返回 0
 */
export function getGraphemeLengthAt(text: string | null | undefined, fromEnd: boolean): number {
  if (!text) return 0

  if (graphemeSegmenter) {
    const lengths: number[] = []
    for (const { segment } of graphemeSegmenter.segment(text)) {
      lengths.push(segment.length)
    }
    if (lengths.length > 0) return fromEnd ? lengths[lengths.length - 1] : lengths[0]
  }

  // unicode-segmenter 的降级路径：可正确处理代理对与 ZWJ 序列
  let first = ''
  let last = ''
  for (const { segment } of graphemeSegments(text)) {
    if (!first) first = segment
    last = segment
  }
  if (first) return fromEnd ? last.length : first.length

  // 最终兜底：至少按 code point 切分，避免拆开代理对
  const points = [...text]
  return fromEnd ? points[points.length - 1].length : points[0].length
}
