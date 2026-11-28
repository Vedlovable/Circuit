export type PredicateFamily = 'SHAPE' | 'EMOJI' | 'NUMBER' | 'WORD'

export interface Predicate {
  family: PredicateFamily
  name: string
  description: string  // shown in the Rule Card in-app
  // The test function — takes the item's string representation
  test: (value: string) => boolean
}

// All legal predicates — exhaustive list, nothing outside this grammar ships
export const ALL_PREDICATES: Predicate[] = [
  // NUMBER family
  { family: 'NUMBER', name: 'is_even', description: 'is an even number', test: v => parseInt(v, 10) % 2 === 0 },
  { family: 'NUMBER', name: 'is_odd', description: 'is an odd number', test: v => parseInt(v, 10) % 2 !== 0 },
  { family: 'NUMBER', name: 'is_prime', description: 'is a prime number', test: v => { const n = parseInt(v, 10); if (n < 2) return false; for (let i = 2; i <= Math.sqrt(n); i++) if (n % i === 0) return false; return true; } },
  { family: 'NUMBER', name: 'div_by_3', description: 'is divisible by 3', test: v => parseInt(v, 10) % 3 === 0 },
  { family: 'NUMBER', name: 'div_by_4', description: 'is divisible by 4', test: v => parseInt(v, 10) % 4 === 0 },
  { family: 'NUMBER', name: 'div_by_5', description: 'is divisible by 5', test: v => parseInt(v, 10) % 5 === 0 },
  { family: 'NUMBER', name: 'div_by_9', description: 'is divisible by 9', test: v => parseInt(v, 10) % 9 === 0 },
  { family: 'NUMBER', name: 'digit_sum_even', description: 'has an even digit sum', test: v => v.replace(/\D/g, '').split('').reduce((a, d) => a + parseInt(d, 10), 0) % 2 === 0 },
  { family: 'NUMBER', name: 'digit_count_gt3', description: 'has more than 3 digits', test: v => v.replace(/\D/g, '').length > 3 },
  { family: 'NUMBER', name: 'digit_count_lte3', description: 'has 3 or fewer digits', test: v => v.replace(/\D/g, '').length <= 3 },

  // WORD family
  { family: 'WORD', name: 'length_gt5', description: 'has more than 5 letters', test: v => v.length > 5 },
  { family: 'WORD', name: 'length_lte5', description: 'has 5 or fewer letters', test: v => v.length <= 5 },
  { family: 'WORD', name: 'starts_a_m', description: 'starts with A through M', test: v => v.toLowerCase() >= 'a' && v.toLowerCase() < 'n' },
  { family: 'WORD', name: 'starts_n_z', description: 'starts with N through Z', test: v => v.toLowerCase() >= 'n' },
  { family: 'WORD', name: 'has_repeated_letter', description: 'contains a repeated letter', test: v => { const s = v.toLowerCase(); return new Set(s).size < s.length; } },
  { family: 'WORD', name: 'no_repeated_letter', description: 'has no repeated letters', test: v => { const s = v.toLowerCase(); return new Set(s).size === s.length; } },
  { family: 'WORD', name: 'contains_e', description: "contains the letter 'e'", test: v => v.toLowerCase().includes('e') },
  { family: 'WORD', name: 'contains_vowel_start', description: 'starts with a vowel', test: v => 'aeiou'.includes(v[0].toLowerCase()) },

  // EMOJI family (applied to the emoji's name/description)
  { family: 'EMOJI', name: 'name_length_even', description: 'emoji name has an even number of letters', test: v => v.replace(/[^a-z]/gi, '').length % 2 === 0 },
  { family: 'EMOJI', name: 'name_starts_vowel', description: 'emoji name starts with a vowel', test: v => 'aeiou'.includes(v[0].toLowerCase()) },
  { family: 'EMOJI', name: 'name_has_repeated', description: 'emoji name has a repeated letter', test: v => { const s = v.toLowerCase().replace(/[^a-z]/g, ''); return new Set(s).size < s.length; } },
  { family: 'EMOJI', name: 'name_gt5', description: 'emoji name has more than 5 letters', test: v => v.replace(/[^a-z]/gi, '').length > 5 },
]

export const RULE_FAMILIES: PredicateFamily[] = ['SHAPE', 'EMOJI', 'NUMBER', 'WORD']
