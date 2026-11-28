import { useEffect, useRef } from 'react'

export interface TimerProps {
  budgetMs: number
  onExpire: () => void
  active: boolean
}

export function Timer({ budgetMs, onExpire, active }: TimerProps) {
  const onExpireRef = useRef(onExpire)
  onExpireRef.current = onExpire

  useEffect(() => {
    if (!active || budgetMs <= 0) return

    const id = window.setTimeout(() => {
      onExpireRef.current()
    }, budgetMs)

    return () => {
      window.clearTimeout(id)
    }
  }, [active, budgetMs])

  return null
}
