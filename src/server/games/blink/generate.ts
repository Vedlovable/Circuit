import { mulberry32 } from '../../../shared/seed'
import { BLINK_SCENES, BlinkPart, BlinkScene } from '../../../shared/content/blinkParts'

export interface BlinkPublicPayload {
  sceneId: string
  template: BlinkScene['template']
  parts: Array<Omit<BlinkPart, 'isAnomaly' | 'anomalyCategory' | 'anomalyDescription'>>
}

export interface BlinkServerKey {
  targetPartId: string
  scores: { tap1: 100; tap2: 70; tap3: 45; miss: 15 }
  explanation: string
}

export function generate(
  seed: number,
  _date: string,
): { publicPayload: BlinkPublicPayload; serverKey: BlinkServerKey } {
  const rng = mulberry32(seed)
  const scene = BLINK_SCENES[Math.floor(rng() * BLINK_SCENES.length)]

  const anomalyPart = scene.parts.find((p) => p.isAnomaly)
  if (!anomalyPart) {
    throw new Error(`Blink scene ${scene.id} has no anomaly part`)
  }

  // Strip anomaly reveal fields from public payload; anomalyParam is kept for rendering
  const publicParts = scene.parts.map(
    ({ isAnomaly: _isAnomaly, anomalyCategory: _cat, anomalyDescription: _desc, ...rest }) => rest,
  )

  return {
    publicPayload: {
      sceneId: scene.id,
      template: scene.template,
      parts: publicParts,
    },
    serverKey: {
      targetPartId: anomalyPart.id,
      scores: { tap1: 100, tap2: 70, tap3: 45, miss: 15 },
      explanation: anomalyPart.anomalyDescription ?? 'Something is off about this part.',
    },
  }
}
