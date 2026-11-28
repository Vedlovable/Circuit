import type Redis from 'ioredis'
import { dateSeed } from '../../shared/seed'
import { generate as blinkGenerate } from '../games/blink/generate'
import { generate as halveGenerate } from '../games/halve/generate'
import { generate as machineGenerate } from '../games/machine/generate'
import { generate as fewerGenerate } from '../games/fewer/generate'
import { generate as unanGenerate } from '../games/unan/generate'
import K from '../redis/keys'

export async function generateDay(date: string, redis: Redis): Promise<void> {
  const seed = dateSeed(date)

  // Try up to 10 seeds (advance by 1 if fairness gate fails)
  for (let attempt = 0; attempt < 10; attempt++) {
    const s = seed + attempt

    const blink = blinkGenerate(s, date)
    const halve = halveGenerate(s, date)
    const machine = machineGenerate(s, date)
    const fewer = fewerGenerate(s, date)
    const unan = unanGenerate(s, date)

    const blinkOk =
      Boolean(blink.serverKey.targetPartId) &&
      blink.publicPayload.parts.some((p) => p.id === blink.serverKey.targetPartId)
    const halveOk =
      halve.serverKey.targetArea > 0 && [2, 3, 4, 5].includes(halve.publicPayload.K)
    const machineValues = Object.values(machine.serverKey.classify)
    const machineOk =
      machine.serverKey.predicateNames.length > 0 &&
      machineValues.includes(true) &&
      machineValues.includes(false)
    const fewerOk =
      fewer.serverKey.correctOrder.length === 8 && fewer.publicPayload.items.length === 8
    const unanOk =
      unan.serverKey.anchorGrid.length === 1024 && unan.publicPayload.word.length > 0

    if (!blinkOk || !halveOk || !machineOk || !fewerOk || !unanOk) continue

    const pipe = redis.pipeline()
    pipe.hset(K.dailyIndex(date), {
      seed: s.toString(),
      dayNumber: computeDayNumber(date).toString(),
      published: 'true',
      publicPayloads: JSON.stringify({
        blink: blink.publicPayload,
        halve: halve.publicPayload,
        machine: machine.publicPayload,
        fewer: fewer.publicPayload,
        unan: unan.publicPayload,
      }),
    })
    pipe.set(K.dailyLeg(date, 'blink'), JSON.stringify(blink.publicPayload))
    pipe.set(K.dailyLeg(date, 'halve'), JSON.stringify(halve.publicPayload))
    pipe.set(K.dailyLeg(date, 'machine'), JSON.stringify(machine.publicPayload))
    pipe.set(K.dailyLeg(date, 'fewer'), JSON.stringify(fewer.publicPayload))
    pipe.set(K.dailyLeg(date, 'unan'), JSON.stringify(unan.publicPayload))

    pipe.set(K.dailyLegKey(date, 'blink'), JSON.stringify(blink.serverKey))
    pipe.set(K.dailyLegKey(date, 'halve'), JSON.stringify(halve.serverKey))
    pipe.set(K.dailyLegKey(date, 'machine'), JSON.stringify(machine.serverKey))
    pipe.set(K.dailyLegKey(date, 'fewer'), JSON.stringify(fewer.serverKey))
    pipe.set(K.dailyLegKey(date, 'unan'), JSON.stringify(unan.serverKey))

    await pipe.exec()
    return
  }

  throw new Error(`Failed to generate day ${date} after 10 attempts`)
}

function computeDayNumber(date: string): number {
  const epoch = new Date('2026-01-01T00:00:00Z')
  const d = new Date(date + 'T00:00:00Z')
  return Math.floor((d.getTime() - epoch.getTime()) / 86400000) + 1
}
