import { useEffect, useState } from 'react'

type Listener = (message: string) => void

const listeners = new Set<Listener>()
let lastMessage = ''

export function announceToLiveRegion(message: string): void {
  lastMessage = message
  listeners.forEach((listener) => listener(message))
}

export function LiveRegion() {
  const [text, setText] = useState(lastMessage)

  useEffect(() => {
    let rafId = 0
    const handler: Listener = (message) => {
      // Brief clear allows assistive technology to re-announce identical text
      setText('')
      rafId = window.requestAnimationFrame(() => {
        setText(message)
      })
    }
    listeners.add(handler)
    return () => {
      listeners.delete(handler)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  return (
    <div
      className="sr-only"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {text}
    </div>
  )
}
