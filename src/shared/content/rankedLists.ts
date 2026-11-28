export interface RankedItem {
  label: string
  rank: number    // 1 = highest/fastest/tallest/most
  value: number   // real numeric value for comparison
  unit: string
}

export interface RankedList {
  id: string
  topic: string
  orderDirection: 'descending' | 'ascending'  // 1 = highest value or lowest value?
  comparisonTemplate: string  // e.g. "{a} is faster than {b}"
  items: RankedItem[]  // exactly 8, ranks 1-8, no ties
}

export const RANKED_LISTS: RankedList[] = [
  {
    id: 'animal_speeds',
    topic: 'Animals by top speed (fastest first)',
    orderDirection: 'descending',
    comparisonTemplate: '{a} is faster than {b}',
    items: [
      { label: 'cheetah',   rank: 1, value: 112, unit: 'km/h' },
      { label: 'pronghorn', rank: 2, value: 98,  unit: 'km/h' },
      { label: 'springbok', rank: 3, value: 88,  unit: 'km/h' },
      { label: 'lion',      rank: 4, value: 80,  unit: 'km/h' },
      { label: 'greyhound', rank: 5, value: 72,  unit: 'km/h' },
      { label: 'horse',     rank: 6, value: 70,  unit: 'km/h' },
      { label: 'rabbit',    rank: 7, value: 56,  unit: 'km/h' },
      { label: 'human',     rank: 8, value: 45,  unit: 'km/h' },
    ]
  },
  {
    id: 'tallest_structures',
    topic: 'Tallest structures (tallest first)',
    orderDirection: 'descending',
    comparisonTemplate: '{a} is taller than {b}',
    items: [
      { label: 'Burj Khalifa',           rank: 1, value: 828, unit: 'm' },
      { label: 'Shanghai Tower',         rank: 2, value: 632, unit: 'm' },
      { label: 'Makkah Clock Tower',     rank: 3, value: 601, unit: 'm' },
      { label: 'Ping An Finance Centre', rank: 4, value: 599, unit: 'm' },
      { label: 'Lotte World Tower',      rank: 5, value: 555, unit: 'm' },
      { label: 'One World Trade Center', rank: 6, value: 541, unit: 'm' },
      { label: 'Guangzhou CTF Finance',  rank: 7, value: 530, unit: 'm' },
      { label: 'Taipei 101',             rank: 8, value: 508, unit: 'm' },
    ]
  },
  {
    id: 'calorie_counts',
    topic: 'Foods by calories per 100g (most first)',
    orderDirection: 'descending',
    comparisonTemplate: '{a} has more calories per 100g than {b}',
    items: [
      { label: 'butter',         rank: 1, value: 717, unit: 'kcal/100g' },
      { label: 'almonds',        rank: 2, value: 579, unit: 'kcal/100g' },
      { label: 'dark chocolate', rank: 3, value: 546, unit: 'kcal/100g' },
      { label: 'cheddar cheese', rank: 4, value: 403, unit: 'kcal/100g' },
      { label: 'white rice',     rank: 5, value: 365, unit: 'kcal/100g' },
      { label: 'white bread',    rank: 6, value: 265, unit: 'kcal/100g' },
      { label: 'boiled egg',     rank: 7, value: 155, unit: 'kcal/100g' },
      { label: 'apple',          rank: 8, value: 52,  unit: 'kcal/100g' },
    ]
  },
  {
    id: 'boiling_points',
    topic: 'Substances by boiling point (highest first)',
    orderDirection: 'descending',
    comparisonTemplate: '{a} boils at a higher temperature than {b}',
    items: [
      { label: 'iron',            rank: 1, value: 2862, unit: '°C' },
      { label: 'gold',            rank: 2, value: 2856, unit: '°C' },
      { label: 'copper',          rank: 3, value: 2562, unit: '°C' },
      { label: 'silver',          rank: 4, value: 2162, unit: '°C' },
      { label: 'lead',            rank: 5, value: 1749, unit: '°C' },
      { label: 'water',           rank: 6, value: 100,  unit: '°C' },
      { label: 'ethanol',         rank: 7, value: 78.4, unit: '°C' },
      { label: 'liquid nitrogen', rank: 8, value: -196, unit: '°C' },
    ]
  },
  {
    id: 'country_populations',
    topic: 'Countries by population (most first)',
    orderDirection: 'descending',
    comparisonTemplate: '{a} has a larger population than {b}',
    items: [
      { label: 'India',      rank: 1, value: 1428, unit: 'million' },
      { label: 'China',      rank: 2, value: 1412, unit: 'million' },
      { label: 'USA',        rank: 3, value: 335,  unit: 'million' },
      { label: 'Indonesia',  rank: 4, value: 278,  unit: 'million' },
      { label: 'Pakistan',   rank: 5, value: 240,  unit: 'million' },
      { label: 'Nigeria',    rank: 6, value: 223,  unit: 'million' },
      { label: 'Brazil',     rank: 7, value: 216,  unit: 'million' },
      { label: 'Bangladesh', rank: 8, value: 173,  unit: 'million' },
    ]
  },
  {
    id: 'marathon_times',
    topic: 'Marathon world records by time (fastest first)',
    orderDirection: 'ascending',
    comparisonTemplate: '{a} ran the marathon faster than {b}',
    items: [
      { label: 'Kelvin Kiptum (2023)',     rank: 1, value: 7235, unit: 'seconds' },
      { label: 'Eliud Kipchoge (2022)',    rank: 2, value: 7269, unit: 'seconds' },
      { label: 'Kenenisa Bekele (2019)',   rank: 3, value: 7301, unit: 'seconds' },
      { label: 'Haile Gebrselassie (2008)',rank: 4, value: 7439, unit: 'seconds' },
      { label: 'Paul Tergat (2003)',       rank: 5, value: 7495, unit: 'seconds' },
      { label: 'Khalid Khannouchi (2002)', rank: 6, value: 7538, unit: 'seconds' },
      { label: 'Ronaldo da Costa (1998)',  rank: 7, value: 7565, unit: 'seconds' },
      { label: 'Carlos Lopes (1985)',      rank: 8, value: 7632, unit: 'seconds' },
    ]
  },
  {
    id: 'ocean_depths',
    topic: 'Ocean trenches by depth (deepest first)',
    orderDirection: 'descending',
    comparisonTemplate: '{a} is deeper than {b}',
    items: [
      { label: 'Mariana Trench',        rank: 1, value: 11034, unit: 'm' },
      { label: 'Tonga Trench',          rank: 2, value: 10882, unit: 'm' },
      { label: 'Philippine Trench',     rank: 3, value: 10540, unit: 'm' },
      { label: 'Kuril-Kamchatka Trench',rank: 4, value: 10500, unit: 'm' },
      { label: 'Kermadec Trench',       rank: 5, value: 10047, unit: 'm' },
      { label: 'Japan Trench',          rank: 6, value: 9000,  unit: 'm' },
      { label: 'Puerto Rico Trench',    rank: 7, value: 8376,  unit: 'm' },
      { label: 'South Sandwich Trench', rank: 8, value: 8266,  unit: 'm' },
    ]
  },
  {
    id: 'film_budgets',
    topic: 'Films by production budget (most expensive first)',
    orderDirection: 'descending',
    comparisonTemplate: '{a} had a larger production budget than {b}',
    items: [
      { label: 'Star Wars: The Force Awakens',              rank: 1, value: 447, unit: 'million USD' },
      { label: 'Pirates of the Caribbean: On Stranger Tides', rank: 2, value: 379, unit: 'million USD' },
      { label: 'Avengers: Endgame',                         rank: 3, value: 356, unit: 'million USD' },
      { label: 'Avengers: Infinity War',                    rank: 4, value: 316, unit: 'million USD' },
      { label: 'Justice League',                            rank: 5, value: 300, unit: 'million USD' },
      { label: 'Solo: A Star Wars Story',                   rank: 6, value: 275, unit: 'million USD' },
      { label: 'Tangled',                                   rank: 7, value: 260, unit: 'million USD' },
      { label: 'Batman v Superman',                         rank: 8, value: 250, unit: 'million USD' },
    ]
  },
]
