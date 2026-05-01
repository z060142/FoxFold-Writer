import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'
import { resetDB } from '@/db/dexie'

afterEach(() => {
  // Reset the singleton DB. fake-indexeddb keeps state between tests within
  // the same module unless we clear; tests that need isolation call
  // `await clearAll()` explicitly.
  resetDB()
})
