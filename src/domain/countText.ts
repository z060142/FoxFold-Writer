// CJK-aware text counting.
// 中文字數對寫作者很重要，但多數工具用 split(' ').length 來算字數，
// 對中文會錯到離譜。這裡分別計：
//   - cjkChars: 純粹的 CJK 字元數（中日韓統一表意文字 + 擴展區）
//   - words: 用 Intl.Segmenter('en', 'word') 取得的 word-like segment
//   - chars: 去除空白後的全部字元（含中英）
//
// 顯示時通常用 "X 字 / Y words" 同時呈現，讓使用者選擇看哪個。

const CJK_REGEX =
  /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u309f\u30a0-\u30ff\uac00-\ud7af]/g

export function countCJKChars(text: string): number {
  if (!text) return 0
  const m = text.match(CJK_REGEX)
  return m ? m.length : 0
}

export function countWords(text: string): number {
  if (!text) return 0

  // 先剝掉 CJK 字元，再用 word segmenter 算英文單字數。
  // 不這樣做的話，Intl.Segmenter 會把「中文五個字」算成 1 word。
  const ascii = text.replace(CJK_REGEX, ' ').trim()
  if (!ascii) return 0

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const seg = new Intl.Segmenter('en', { granularity: 'word' })
      let count = 0
      for (const s of seg.segment(ascii)) {
        if (s.isWordLike) count++
      }
      return count
    } catch {
      // fallthrough to regex
    }
  }
  // Fallback：簡單 split
  return ascii.split(/\s+/).filter(Boolean).length
}

export function countChars(text: string): number {
  if (!text) return 0
  // 去除空白後的字元數
  return Array.from(text.replace(/\s+/g, '')).length
}

export interface TextCounts {
  cjkChars: number
  words: number
  chars: number
}

export function countAll(text: string): TextCounts {
  return {
    cjkChars: countCJKChars(text),
    words: countWords(text),
    chars: countChars(text),
  }
}

// Strip HTML/markdown markers loosely for counting from rich-text content.
export function stripMarkup(text: string): string {
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/[#*_~`>-]+/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
}

export function countAllFromRich(richText: string): TextCounts {
  return countAll(stripMarkup(richText))
}
