import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { dateSeed } from '../../src/shared/seed'
import { generate as blinkGenerate } from '../../src/server/games/blink/generate'
import { generate as halveGenerate } from '../../src/server/games/halve/generate'
import { generate as machineGenerate } from '../../src/server/games/machine/generate'
import { generate as fewerGenerate } from '../../src/server/games/fewer/generate'
import { generate as unanGenerate } from '../../src/server/games/unan/generate'

export interface SimResult {
  pass: number
  fail: number
  failures: string[]
}

export function run365Sim(startDate = '2026-01-01', days = 365): SimResult {
  const start = new Date(`${startDate}T00:00:00Z`)
  let pass = 0
  let fail = 0
  const failures: string[] = []

  for (let d = 0; d < days; d++) {
    const date = new Date(start.getTime() + d * 86400000).toISOString().slice(0, 10)
    const seed = dateSeed(date)

    try {
      const blink = blinkGenerate(seed, date)
      const halve = halveGenerate(seed, date)
      const machine = machineGenerate(seed, date)
      const fewer = fewerGenerate(seed, date)
      const unan = unanGenerate(seed, date)

      const machineValues = Object.values(machine.serverKey.classify)
      const checks = [
        blink.serverKey.targetPartId != null &&
          blink.publicPayload.parts.some((p) => p.id === blink.serverKey.targetPartId),
        halve.serverKey.targetArea > 0 && [2, 3, 4, 5].includes(halve.publicPayload.K),
        machine.serverKey.predicateNames.length >= 1,
        machine.serverKey.classify != null &&
          machineValues.includes(true) &&
          machineValues.includes(false),
        fewer.serverKey.correctOrder.length === 8 && fewer.publicPayload.items.length === 8,
        unan.serverKey.anchorGrid.length === 1024 && unan.publicPayload.word.length > 0,
      ]

      if (checks.every(Boolean)) {
        pass++
      } else {
        fail++
        failures.push(
          `${date}: gate failed: ${checks
            .map((c, i) => (c ? '' : `check${i}`))
            .filter(Boolean)
            .join(',')}`,
        )
      }
    } catch (e) {
      fail++
      failures.push(`${date}: threw ${(e as Error).message}`)
    }
  }

  return { pass, fail, failures }
}

const isMain =
  typeof process !== 'undefined' &&
  !process.env.VITEST &&
  Boolean(process.argv[1]) &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href

if (isMain) {
  const { pass, fail, failures } = run365Sim()
  console.log(`\n365-day sim: ${pass}/365 pass, ${fail} fail`)
  if (failures.length > 0) {
    console.log('\nFailures:')
    failures.forEach((f) => console.log(' ', f))
    process.exit(1)
  } else {
    console.log('All 365 days passed the fairness gate ✓')
  }
}
