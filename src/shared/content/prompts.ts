export interface DrawPrompt {
  word: string
  maxStrokes: 6
  hints?: string  // optional hint for 6-stroke constraint
}

export const DRAW_PROMPTS: DrawPrompt[] = [
  { word: 'bicycle',         maxStrokes: 6, hints: '2 wheels + frame + handlebars + seat + pedals' },
  { word: 'umbrella',        maxStrokes: 6, hints: 'curved handle + pole + dome + 3 ribs' },
  { word: 'house key',       maxStrokes: 6, hints: 'blade + teeth + bow + shoulder' },
  { word: 'octopus',         maxStrokes: 6, hints: 'round head + 5-6 arms (simplify)' },
  { word: 'ladder',          maxStrokes: 6, hints: '2 rails + 4 rungs' },
  { word: 'anchor',          maxStrokes: 6, hints: 'ring + shank + crossbar + flukes' },
  { word: 'cactus',          maxStrokes: 6, hints: 'trunk + 2 arms + 3 spines' },
  { word: 'mushroom',        maxStrokes: 6, hints: 'cap + stem' },
  { word: 'lightning bolt',  maxStrokes: 6, hints: 'zigzag single stroke' },
  { word: 'paper airplane',  maxStrokes: 6, hints: 'nose + wings + tail' },
  { word: 'crown',           maxStrokes: 6, hints: 'band + 3-5 points' },
  { word: 'flower',          maxStrokes: 6, hints: 'center + 5 petals + stem' },
  { word: 'crescent moon',   maxStrokes: 6, hints: 'outer arc + inner arc' },
  { word: 'arrow',           maxStrokes: 6, hints: 'shaft + arrowhead' },
  { word: 'fish',            maxStrokes: 6, hints: 'body + tail + fin + eye' },
  { word: 'pine tree',       maxStrokes: 6, hints: 'trunk + 3 triangle layers' },
  { word: 'envelope',        maxStrokes: 6, hints: 'rectangle + V flap + 2 diagonals' },
  { word: 'glasses',         maxStrokes: 6, hints: '2 circles + nose bridge + 2 temples' },
  { word: 'snowflake',       maxStrokes: 6, hints: '3 crossing lines + 6 tips' },
  { word: 'hot air balloon', maxStrokes: 6, hints: 'oval + basket + 2 ropes + 2 stripes' },
]
