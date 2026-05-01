import { describe, expect, test } from 'vitest'
import {
  countAll,
  countAllFromRich,
  countCJKChars,
  countWords,
  stripMarkup,
} from '@/domain/countText'

describe('countText', () => {
  test('counts CJK characters individually', () => {
    expect(countCJKChars('中文五個字')).toBe(5)
    expect(countCJKChars('混雜 mixed 文字 text')).toBe(4)
    expect(countCJKChars('')).toBe(0)
    expect(countCJKChars('only english')).toBe(0)
  })

  test('counts English words while ignoring CJK', () => {
    expect(countWords('hello world')).toBe(2)
    expect(countWords('中文五個字')).toBe(0)
    expect(countWords('混雜 mixed 文字 text')).toBe(2)
    expect(countWords("don't break contractions")).toBeGreaterThanOrEqual(2)
  })

  test('countAll returns combined counts', () => {
    const r = countAll('混雜 mixed 文字 text')
    expect(r.cjkChars).toBe(4)
    expect(r.words).toBe(2)
  })

  test('handles Japanese hiragana/katakana and Korean hangul', () => {
    expect(countCJKChars('ひらがな')).toBe(4)
    expect(countCJKChars('カタカナ')).toBe(4)
    expect(countCJKChars('한글')).toBe(2)
  })

  test('stripMarkup removes html and basic markdown', () => {
    expect(stripMarkup('<p>hi <b>there</b></p>')).toBe('hi there')
    expect(stripMarkup('## heading **bold** [link](url)')).toBe(' heading bold link')
  })

  test('countAllFromRich strips html before counting', () => {
    const r = countAllFromRich('<p>中文五個字 and english words</p>')
    expect(r.cjkChars).toBe(5)
    expect(r.words).toBe(3)
  })
})
