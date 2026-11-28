import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { applyTheme, getInitialTheme, getSystemTheme } from '../theme'

describe('Theme management', () => {
  const originalWindow = globalThis.window
  const originalDocument = globalThis.document
  const originalLocalStorage = globalThis.localStorage

  beforeEach(() => {
    const storage: Record<string, string> = {}
    globalThis.localStorage = {
      getItem: (key: string) => storage[key] ?? null,
      setItem: (key: string, val: string) => {
        storage[key] = val
      },
      removeItem: (key: string) => {
        delete storage[key]
      },
      clear: () => {},
      key: () => null,
      length: 0
    }

    const docAttrs: Record<string, string> = {}
    globalThis.document = {
      documentElement: {
        setAttribute: (attr: string, val: string) => {
          docAttrs[attr] = val
        },
        getAttribute: (attr: string) => docAttrs[attr] ?? null
      } as unknown as HTMLElement
    } as unknown as Document

    globalThis.window = {
      matchMedia: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('dark'),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
      }))
    } as unknown as Window & typeof globalThis
  })

  afterEach(() => {
    globalThis.window = originalWindow
    globalThis.document = originalDocument
    globalThis.localStorage = originalLocalStorage
  })

  it('detects system theme when no stored preference exists', () => {
    expect(getSystemTheme()).toBe('dark')
    expect(getInitialTheme()).toBe('dark')
  })

  it('respects stored light preference over system theme', () => {
    localStorage.setItem('the_circuit_theme', 'light')
    expect(getInitialTheme()).toBe('light')
  })

  it('respects stored dark preference', () => {
    localStorage.setItem('the_circuit_theme', 'dark')
    expect(getInitialTheme()).toBe('dark')
  })

  it('sets data-theme attribute on documentElement', () => {
    applyTheme('dark')
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')

    applyTheme('light')
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
  })
})
