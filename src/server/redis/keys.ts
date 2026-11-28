// All Redis key functions — pure string functions, no side effects

const K = {
  dailyIndex:       (date: string)              => `daily:${date}:index`,
  dailyLeg:         (date: string, leg: string) => `daily:${date}:${leg}`,
  dailyLegKey:      (date: string, leg: string) => `daily:${date}:${leg}:key`,
  run:              (date: string, user: string)=> `run:${date}:${user}`,
  runlock:          (date: string, user: string)=> `runlock:${date}:${user}`,
  score:            (date: string)              => `score:${date}`,
  crowdBlink:       (date: string)              => `crowd:blink:${date}`,
  crowdMachine:     (date: string)              => `crowd:machine:${date}`,
  crowdFewerPairs:  (date: string)              => `crowd:fewer:${date}:pairs`,
  crowdUnanStrokes: (date: string)              => `crowd:unan:${date}:strokes`,
  crowdUnanAgg:     (date: string)              => `crowd:unan:${date}:agg`,
  usage:            (date: string, user: string)=> `usage:${date}:${user}`,
} as const

export default K
