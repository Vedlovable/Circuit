export type AnomalyCategory =
  | 'impossible_count'      // wrong number of something (fork with 2 tines, 13-hour clock)
  | 'impossible_pairing'    // wrong object for context (snow shovel in summer garden)
  | 'physics_violation'     // shadow wrong direction, liquid pouring up
  | 'proportion_break'      // teacup as tall as a kettle
  | 'duplicated_part'       // exact copy of another part

export interface BlinkPart {
  id: string              // unique within scene, e.g. "fork"
  label: string           // human label for the part
  // If this is the anomaly part:
  isAnomaly?: true
  anomalyCategory?: AnomalyCategory
  anomalyDescription?: string  // "has 2 tines instead of 3-4"
  // For SVG rendering — simple shapes:
  shape: 'rect' | 'circle' | 'poly' | 'text'
  x: number; y: number    // 0-100 coordinate space (percentage of canvas)
  w?: number; h?: number  // for rect
  r?: number              // for circle
  points?: string         // for poly, SVG points format in 0-100 space
  fill: string            // CSS color token name e.g. "var(--c-ink)"
  // Plausibility — false means "clearly not ambiguous as an anomaly"
  adjacentPlausibility: false  // MUST be false for all parts — this enforces the fairness constraint
  // For anomaly parts: the deviated value
  anomalyParam?: { key: string; value: number; normalValue: number }
}

export interface BlinkScene {
  id: string
  template: 'kitchen_shelf' | 'desk' | 'garden' | 'bathroom_shelf' | 'picnic' | 'workshop'
  description: string    // e.g. "A kitchen shelf with common utensils"
  parts: BlinkPart[]     // exactly 8-12 parts, exactly 1 isAnomaly:true
  anomalyPartId: string  // matches the part with isAnomaly:true
}

export const BLINK_SCENES: BlinkScene[] = [
  // Kitchen shelf
  {
    id: 'kitchen_01',
    template: 'kitchen_shelf',
    description: 'A kitchen shelf with utensils and containers',
    anomalyPartId: 'fork',
    parts: [
      { id: 'plate', label: 'Round plate', shape: 'circle', x: 50, y: 60, r: 15, fill: 'var(--c-base-alt)', adjacentPlausibility: false },
      { id: 'cup', label: 'Mug', shape: 'rect', x: 20, y: 50, w: 10, h: 14, fill: 'var(--c-base-alt)', adjacentPlausibility: false },
      { id: 'spoon', label: 'Spoon', shape: 'poly', x: 35, y: 45, points: '0,0 2,0 2,20 1,22 0,20', fill: 'var(--c-ink)', adjacentPlausibility: false },
      {
        id: 'fork', label: 'Fork', shape: 'poly', x: 40, y: 45,
        points: '0,0 1,0 1,8 0.5,10 0,8 0,0', fill: 'var(--c-ink)',
        adjacentPlausibility: false,
        isAnomaly: true,
        anomalyCategory: 'impossible_count',
        anomalyDescription: 'This fork has only 2 tines. Forks have 3 or 4 tines.',
        anomalyParam: { key: 'tineCount', value: 2, normalValue: 4 }
      },
      { id: 'knife', label: 'Knife', shape: 'poly', x: 45, y: 45, points: '0,0 2,0 2,18 1,22 0,18', fill: 'var(--c-ink)', adjacentPlausibility: false },
      { id: 'jar', label: 'Glass jar', shape: 'rect', x: 65, y: 48, w: 8, h: 16, fill: 'var(--c-halve)', adjacentPlausibility: false },
      { id: 'bowl', label: 'Bowl', shape: 'poly', x: 75, y: 65, points: '0,10 20,10 18,0 2,0', fill: 'var(--c-base-alt)', adjacentPlausibility: false },
      { id: 'shelf_board', label: 'Shelf board', shape: 'rect', x: 0, y: 72, w: 100, h: 4, fill: 'var(--c-ink-muted)', adjacentPlausibility: false },
    ]
  },
  // Desk scene
  {
    id: 'desk_01',
    template: 'desk',
    description: 'A tidy desk with office items',
    anomalyPartId: 'clock',
    parts: [
      { id: 'laptop', label: 'Laptop', shape: 'rect', x: 20, y: 40, w: 30, h: 20, fill: 'var(--c-ink)', adjacentPlausibility: false },
      { id: 'notebook', label: 'Notebook', shape: 'rect', x: 55, y: 50, w: 15, h: 20, fill: 'var(--c-base-alt)', adjacentPlausibility: false },
      { id: 'pen', label: 'Pen', shape: 'poly', x: 72, y: 48, points: '0,0 1.5,0 1.5,20 0.75,22 0,20', fill: 'var(--c-machine)', adjacentPlausibility: false },
      {
        id: 'clock', label: 'Wall clock', shape: 'circle', x: 85, y: 25, r: 10, fill: 'var(--c-base)',
        adjacentPlausibility: false,
        isAnomaly: true,
        anomalyCategory: 'impossible_count',
        anomalyDescription: 'This clock has 13 hour numerals. Clocks have 12.',
        anomalyParam: { key: 'numeralCount', value: 13, normalValue: 12 }
      },
      { id: 'coffee_mug', label: 'Coffee mug', shape: 'rect', x: 10, y: 55, w: 8, h: 10, fill: 'var(--c-fewer)', adjacentPlausibility: false },
      { id: 'stapler', label: 'Stapler', shape: 'rect', x: 55, y: 70, w: 12, h: 5, fill: 'var(--c-ink-muted)', adjacentPlausibility: false },
      { id: 'mouse', label: 'Computer mouse', shape: 'poly', x: 55, y: 60, points: '0,5 5,0 10,0 10,10 5,12 0,10', fill: 'var(--c-ink)', adjacentPlausibility: false },
      { id: 'desk_surface', label: 'Desk surface', shape: 'rect', x: 0, y: 68, w: 100, h: 32, fill: 'var(--c-base-alt)', adjacentPlausibility: false },
    ]
  },
  // Garden scene
  {
    id: 'garden_01',
    template: 'garden',
    description: 'A blooming summer garden with tools',
    anomalyPartId: 'snow_shovel',
    parts: [
      { id: 'rose_bush', label: 'Rose bush in bloom', shape: 'circle', x: 20, y: 50, r: 12, fill: 'var(--c-unan)', adjacentPlausibility: false },
      { id: 'sunflower', label: 'Sunflower', shape: 'circle', x: 50, y: 35, r: 8, fill: 'var(--c-blink)', adjacentPlausibility: false },
      { id: 'watering_can', label: 'Watering can', shape: 'poly', x: 70, y: 55, points: '0,15 12,15 12,0 10,0 10,12 2,12 2,0 0,0', fill: 'var(--c-halve)', adjacentPlausibility: false },
      {
        id: 'snow_shovel', label: 'Snow shovel', shape: 'poly', x: 82, y: 30, points: '2,0 2,30 0,32 6,32 4,30 4,0',
        fill: 'var(--c-ink)',
        adjacentPlausibility: false,
        isAnomaly: true,
        anomalyCategory: 'impossible_pairing',
        anomalyDescription: 'A snow shovel in a blooming summer garden. Snow shovels are for winter.',
      },
      { id: 'garden_hose', label: 'Garden hose', shape: 'poly', x: 10, y: 70, points: '0,5 30,5 30,8 0,8', fill: 'var(--c-halve)', adjacentPlausibility: false },
      { id: 'trowel', label: 'Garden trowel', shape: 'poly', x: 60, y: 65, points: '0,0 3,0 3,15 1.5,18 0,15', fill: 'var(--c-ink-muted)', adjacentPlausibility: false },
      { id: 'grass', label: 'Grass', shape: 'rect', x: 0, y: 75, w: 100, h: 25, fill: 'var(--c-halve)', adjacentPlausibility: false },
      { id: 'butterfly', label: 'Butterfly', shape: 'poly', x: 35, y: 40, points: '5,5 0,0 5,8 10,0 5,5 5,8 0,12 5,10 10,12', fill: 'var(--c-unan)', adjacentPlausibility: false },
    ]
  },
  // Bathroom shelf scene
  {
    id: 'bathroom_01',
    template: 'bathroom_shelf',
    description: 'A bathroom shelf with toiletries',
    anomalyPartId: 'stool',
    parts: [
      { id: 'toothbrush', label: 'Toothbrush', shape: 'poly', x: 25, y: 40, points: '0,0 2,0 2,18 1,20 0,18', fill: 'var(--c-machine)', adjacentPlausibility: false },
      { id: 'toothpaste', label: 'Toothpaste tube', shape: 'rect', x: 30, y: 50, w: 10, h: 6, fill: 'var(--c-halve)', adjacentPlausibility: false },
      { id: 'soap_bar', label: 'Bar of soap', shape: 'rect', x: 50, y: 52, w: 10, h: 6, fill: 'var(--c-base)', adjacentPlausibility: false },
      { id: 'razor', label: 'Razor', shape: 'poly', x: 65, y: 42, points: '0,0 3,0 3,15 1.5,18 0,15', fill: 'var(--c-ink)', adjacentPlausibility: false },
      { id: 'shampoo', label: 'Shampoo bottle', shape: 'rect', x: 75, y: 42, w: 7, h: 18, fill: 'var(--c-unan)', adjacentPlausibility: false },
      {
        id: 'stool', label: 'Four-legged stool', shape: 'poly', x: 10, y: 60, points: '0,10 20,10 18,25 15,25 15,12 5,12 5,25 2,25',
        fill: 'var(--c-base-alt)',
        adjacentPlausibility: false,
        isAnomaly: true,
        anomalyCategory: 'impossible_count',
        anomalyDescription: 'This stool has 5 legs. Stools have 3 or 4 legs.',
        anomalyParam: { key: 'legCount', value: 5, normalValue: 4 }
      },
      { id: 'mirror', label: 'Mirror', shape: 'rect', x: 35, y: 10, w: 30, h: 25, fill: 'var(--c-base)', adjacentPlausibility: false },
      { id: 'shelf_board', label: 'Shelf', shape: 'rect', x: 0, y: 60, w: 100, h: 3, fill: 'var(--c-ink-muted)', adjacentPlausibility: false },
    ]
  },
  // Picnic scene
  {
    id: 'picnic_01',
    template: 'picnic',
    description: 'A picnic spread on a sunny day',
    anomalyPartId: 'shadow',
    parts: [
      { id: 'blanket', label: 'Picnic blanket', shape: 'poly', x: 10, y: 55, points: '0,0 80,0 85,15 -5,15', fill: 'var(--c-fewer)', adjacentPlausibility: false },
      { id: 'basket', label: 'Wicker basket', shape: 'poly', x: 20, y: 42, points: '0,15 20,15 18,0 2,0', fill: 'var(--c-blink)', adjacentPlausibility: false },
      { id: 'apple', label: 'Apple', shape: 'circle', x: 40, y: 56, r: 5, fill: 'var(--c-fewer)', adjacentPlausibility: false },
      { id: 'sandwich', label: 'Sandwich', shape: 'rect', x: 55, y: 54, w: 12, h: 7, fill: 'var(--c-blink)', adjacentPlausibility: false },
      { id: 'juice_bottle', label: 'Juice bottle', shape: 'rect', x: 72, y: 48, w: 6, h: 14, fill: 'var(--c-unan)', adjacentPlausibility: false },
      {
        id: 'shadow', label: 'Tree shadow', shape: 'poly', x: 30, y: 60, points: '0,0 -20,20 -15,20 5,5',
        fill: 'var(--c-ink-muted)',
        adjacentPlausibility: false,
        isAnomaly: true,
        anomalyCategory: 'physics_violation',
        anomalyDescription: 'The shadow points toward the sun rather than away from it.',
      },
      { id: 'sun', label: 'Sun', shape: 'circle', x: 85, y: 15, r: 8, fill: 'var(--c-blink)', adjacentPlausibility: false },
      { id: 'grass_bg', label: 'Grass', shape: 'rect', x: 0, y: 68, w: 100, h: 32, fill: 'var(--c-halve)', adjacentPlausibility: false },
    ]
  },
  // Workshop scene
  {
    id: 'workshop_01',
    template: 'workshop',
    description: 'A workshop bench with tools',
    anomalyPartId: 'teacup',
    parts: [
      { id: 'hammer', label: 'Hammer', shape: 'poly', x: 20, y: 40, points: '1,0 3,0 3,5 6,5 6,8 3,8 3,20 1,20', fill: 'var(--c-ink)', adjacentPlausibility: false },
      { id: 'screwdriver', label: 'Screwdriver', shape: 'poly', x: 35, y: 38, points: '0.5,0 1.5,0 1.5,16 1,18 0.5,16', fill: 'var(--c-ink-muted)', adjacentPlausibility: false },
      { id: 'wrench', label: 'Wrench', shape: 'poly', x: 50, y: 42, points: '0,2 2,0 4,0 4,16 2,18 0,16', fill: 'var(--c-ink)', adjacentPlausibility: false },
      { id: 'nails_box', label: 'Box of nails', shape: 'rect', x: 65, y: 55, w: 12, h: 8, fill: 'var(--c-base-alt)', adjacentPlausibility: false },
      { id: 'saw', label: 'Hand saw', shape: 'poly', x: 10, y: 55, points: '0,3 25,3 25,5 0,5 0,3', fill: 'var(--c-ink)', adjacentPlausibility: false },
      {
        id: 'teacup', label: 'Teacup', shape: 'poly', x: 78, y: 30, points: '0,15 12,15 10,0 2,0',
        fill: 'var(--c-unan)',
        adjacentPlausibility: false,
        isAnomaly: true,
        anomalyCategory: 'proportion_break',
        anomalyDescription: 'The teacup is as tall as the kettle beside it. Teacups are much smaller than kettles.',
      },
      { id: 'kettle', label: 'Electric kettle', shape: 'rect', x: 78, y: 45, w: 12, h: 15, fill: 'var(--c-base-alt)', adjacentPlausibility: false },
      { id: 'bench', label: 'Workbench surface', shape: 'rect', x: 0, y: 65, w: 100, h: 5, fill: 'var(--c-base-alt)', adjacentPlausibility: false },
    ]
  },
]
