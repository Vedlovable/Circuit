import { useCallback, useState } from 'react'

export type Screen =
  | 'splash'
  | 'gate'
  | 'brief'
  | 'leg'
  | 'result'
  | 'card'
  | 'practice'

export function useRouter(initial: Screen = 'splash') {
  const [screen, setScreen] = useState<Screen>(initial)
  const go = useCallback((next: Screen) => {
    setScreen(next)
  }, [])
  return { screen, go }
}
