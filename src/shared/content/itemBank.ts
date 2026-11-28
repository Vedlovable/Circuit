export interface MachineItem {
  id: string
  display: string        // shown to the player
  family: 'NUMBER' | 'WORD' | 'EMOJI'
  value: string          // the string the predicate tests against
  // Pre-computed tags — exhaustive for all NUMBER/WORD/EMOJI predicates
  tags: Record<string, boolean>
}

export const MACHINE_ITEMS: MachineItem[] = [
  // NUMBER items — integers 1-999+
  { id: 'n7',    display: '7',    family: 'NUMBER', value: '7',    tags: { is_even: false, is_odd: true,  is_prime: true,  div_by_3: false, div_by_4: false, div_by_5: false, div_by_9: false, digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n12',   display: '12',   family: 'NUMBER', value: '12',   tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: true,  div_by_4: true,  div_by_5: false, div_by_9: false, digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n15',   display: '15',   family: 'NUMBER', value: '15',   tags: { is_even: false, is_odd: true,  is_prime: false, div_by_3: true,  div_by_4: false, div_by_5: true,  div_by_9: false, digit_sum_even: true,  digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n17',   display: '17',   family: 'NUMBER', value: '17',   tags: { is_even: false, is_odd: true,  is_prime: true,  div_by_3: false, div_by_4: false, div_by_5: false, div_by_9: false, digit_sum_even: true,  digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n20',   display: '20',   family: 'NUMBER', value: '20',   tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: false, div_by_4: true,  div_by_5: true,  div_by_9: false, digit_sum_even: true,  digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n27',   display: '27',   family: 'NUMBER', value: '27',   tags: { is_even: false, is_odd: true,  is_prime: false, div_by_3: true,  div_by_4: false, div_by_5: false, div_by_9: true,  digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n36',   display: '36',   family: 'NUMBER', value: '36',   tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: true,  div_by_4: true,  div_by_5: false, div_by_9: true,  digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n45',   display: '45',   family: 'NUMBER', value: '45',   tags: { is_even: false, is_odd: true,  is_prime: false, div_by_3: true,  div_by_4: false, div_by_5: true,  div_by_9: true,  digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n48',   display: '48',   family: 'NUMBER', value: '48',   tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: true,  div_by_4: true,  div_by_5: false, div_by_9: false, digit_sum_even: true,  digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n50',   display: '50',   family: 'NUMBER', value: '50',   tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: false, div_by_4: false, div_by_5: true,  div_by_9: false, digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n64',   display: '64',   family: 'NUMBER', value: '64',   tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: false, div_by_4: true,  div_by_5: false, div_by_9: false, digit_sum_even: true,  digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n81',   display: '81',   family: 'NUMBER', value: '81',   tags: { is_even: false, is_odd: true,  is_prime: false, div_by_3: true,  div_by_4: false, div_by_5: false, div_by_9: true,  digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n100',  display: '100',  family: 'NUMBER', value: '100',  tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: false, div_by_4: true,  div_by_5: true,  div_by_9: false, digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n101',  display: '101',  family: 'NUMBER', value: '101',  tags: { is_even: false, is_odd: true,  is_prime: true,  div_by_3: false, div_by_4: false, div_by_5: false, div_by_9: false, digit_sum_even: true,  digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n125',  display: '125',  family: 'NUMBER', value: '125',  tags: { is_even: false, is_odd: true,  is_prime: false, div_by_3: false, div_by_4: false, div_by_5: true,  div_by_9: false, digit_sum_even: true,  digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n216',  display: '216',  family: 'NUMBER', value: '216',  tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: true,  div_by_4: true,  div_by_5: false, div_by_9: true,  digit_sum_even: false, digit_count_gt3: false, digit_count_lte3: true } },
  { id: 'n1024', display: '1024', family: 'NUMBER', value: '1024', tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: false, div_by_4: true,  div_by_5: false, div_by_9: false, digit_sum_even: false, digit_count_gt3: true,  digit_count_lte3: false } },
  { id: 'n2048', display: '2048', family: 'NUMBER', value: '2048', tags: { is_even: true,  is_odd: false, is_prime: false, div_by_3: false, div_by_4: true,  div_by_5: false, div_by_9: false, digit_sum_even: true,  digit_count_gt3: true,  digit_count_lte3: false } },

  // WORD items
  { id: 'w_apple',  display: 'apple',  family: 'WORD', value: 'apple',  tags: { length_gt5: false, length_lte5: true,  starts_a_m: true,  starts_n_z: false, has_repeated_letter: true,  no_repeated_letter: false, contains_e: true,  contains_vowel_start: true } },
  { id: 'w_zebra',  display: 'zebra',  family: 'WORD', value: 'zebra',  tags: { length_gt5: false, length_lte5: true,  starts_a_m: false, starts_n_z: true,  has_repeated_letter: false, no_repeated_letter: true,  contains_e: true,  contains_vowel_start: false } },
  { id: 'w_orange', display: 'orange', family: 'WORD', value: 'orange', tags: { length_gt5: true,  length_lte5: false, starts_a_m: false, starts_n_z: true,  has_repeated_letter: false, no_repeated_letter: true,  contains_e: true,  contains_vowel_start: true } },
  { id: 'w_mango',  display: 'mango',  family: 'WORD', value: 'mango',  tags: { length_gt5: false, length_lte5: true,  starts_a_m: true,  starts_n_z: false, has_repeated_letter: false, no_repeated_letter: true,  contains_e: false, contains_vowel_start: false } },
  { id: 'w_robot',  display: 'robot',  family: 'WORD', value: 'robot',  tags: { length_gt5: false, length_lte5: true,  starts_a_m: false, starts_n_z: true,  has_repeated_letter: true,  no_repeated_letter: false, contains_e: false, contains_vowel_start: false } },
  { id: 'w_planet', display: 'planet', family: 'WORD', value: 'planet', tags: { length_gt5: true,  length_lte5: false, starts_a_m: false, starts_n_z: true,  has_repeated_letter: false, no_repeated_letter: true,  contains_e: true,  contains_vowel_start: false } },
  { id: 'w_butter', display: 'butter', family: 'WORD', value: 'butter', tags: { length_gt5: true,  length_lte5: false, starts_a_m: true,  starts_n_z: false, has_repeated_letter: true,  no_repeated_letter: false, contains_e: true,  contains_vowel_start: false } },
  { id: 'w_school', display: 'school', family: 'WORD', value: 'school', tags: { length_gt5: true,  length_lte5: false, starts_a_m: false, starts_n_z: true,  has_repeated_letter: true,  no_repeated_letter: false, contains_e: false, contains_vowel_start: false } },
  { id: 'w_moon',   display: 'moon',   family: 'WORD', value: 'moon',   tags: { length_gt5: false, length_lte5: true,  starts_a_m: true,  starts_n_z: false, has_repeated_letter: true,  no_repeated_letter: false, contains_e: false, contains_vowel_start: false } },
  { id: 'w_island', display: 'island', family: 'WORD', value: 'island', tags: { length_gt5: true,  length_lte5: false, starts_a_m: true,  starts_n_z: false, has_repeated_letter: false, no_repeated_letter: true,  contains_e: false, contains_vowel_start: true } },
  { id: 'w_nest',   display: 'nest',   family: 'WORD', value: 'nest',   tags: { length_gt5: false, length_lte5: true,  starts_a_m: false, starts_n_z: true,  has_repeated_letter: false, no_repeated_letter: true,  contains_e: true,  contains_vowel_start: false } },
  { id: 'w_pepper', display: 'pepper', family: 'WORD', value: 'pepper', tags: { length_gt5: true,  length_lte5: false, starts_a_m: false, starts_n_z: true,  has_repeated_letter: true,  no_repeated_letter: false, contains_e: true,  contains_vowel_start: false } },
  { id: 'w_onion',  display: 'onion',  family: 'WORD', value: 'onion',  tags: { length_gt5: false, length_lte5: true,  starts_a_m: false, starts_n_z: true,  has_repeated_letter: true,  no_repeated_letter: false, contains_e: false, contains_vowel_start: true } },
  { id: 'w_tulip',  display: 'tulip',  family: 'WORD', value: 'tulip',  tags: { length_gt5: false, length_lte5: true,  starts_a_m: false, starts_n_z: true,  has_repeated_letter: false, no_repeated_letter: true,  contains_e: false, contains_vowel_start: false } },
  { id: 'w_violet', display: 'violet', family: 'WORD', value: 'violet', tags: { length_gt5: true,  length_lte5: false, starts_a_m: false, starts_n_z: true,  has_repeated_letter: false, no_repeated_letter: true,  contains_e: true,  contains_vowel_start: false } },
  { id: 'w_oak',    display: 'oak',    family: 'WORD', value: 'oak',    tags: { length_gt5: false, length_lte5: true,  starts_a_m: false, starts_n_z: true,  has_repeated_letter: false, no_repeated_letter: true,  contains_e: false, contains_vowel_start: true } },
  { id: 'w_yak',    display: 'yak',    family: 'WORD', value: 'yak',    tags: { length_gt5: false, length_lte5: true,  starts_a_m: false, starts_n_z: true,  has_repeated_letter: false, no_repeated_letter: true,  contains_e: false, contains_vowel_start: false } },

  // EMOJI items — value is the emoji name
  { id: 'e_fire',     display: '🔥',  family: 'EMOJI', value: 'fire',     tags: { name_length_even: true,  name_starts_vowel: false, name_has_repeated: false, name_gt5: false } },
  { id: 'e_anchor',   display: '⚓',  family: 'EMOJI', value: 'anchor',   tags: { name_length_even: true,  name_starts_vowel: true,  name_has_repeated: false, name_gt5: true } },
  { id: 'e_clock',    display: '🕐',  family: 'EMOJI', value: 'clock',    tags: { name_length_even: false, name_starts_vowel: false, name_has_repeated: true,  name_gt5: false } },
  { id: 'e_leaf',     display: '🍃',  family: 'EMOJI', value: 'leaf',     tags: { name_length_even: true,  name_starts_vowel: false, name_has_repeated: false, name_gt5: false } },
  { id: 'e_moon',     display: '🌙',  family: 'EMOJI', value: 'moon',     tags: { name_length_even: true,  name_starts_vowel: false, name_has_repeated: true,  name_gt5: false } },
  { id: 'e_star',     display: '⭐',  family: 'EMOJI', value: 'star',     tags: { name_length_even: true,  name_starts_vowel: false, name_has_repeated: false, name_gt5: false } },
  { id: 'e_ocean',    display: '🌊',  family: 'EMOJI', value: 'ocean',    tags: { name_length_even: false, name_starts_vowel: true,  name_has_repeated: false, name_gt5: false } },
  { id: 'e_pepper',   display: '🌶️', family: 'EMOJI', value: 'pepper',   tags: { name_length_even: true,  name_starts_vowel: false, name_has_repeated: true,  name_gt5: true } },
  { id: 'e_umbrella', display: '☂️',  family: 'EMOJI', value: 'umbrella', tags: { name_length_even: true,  name_starts_vowel: true,  name_has_repeated: true,  name_gt5: true } },
  { id: 'e_volcano',  display: '🌋',  family: 'EMOJI', value: 'volcano',  tags: { name_length_even: false, name_starts_vowel: false, name_has_repeated: true,  name_gt5: true } },
  { id: 'e_aurora',   display: '🌌',  family: 'EMOJI', value: 'aurora',   tags: { name_length_even: true,  name_starts_vowel: true,  name_has_repeated: true,  name_gt5: true } },
  { id: 'e_tornado',  display: '🌪️', family: 'EMOJI', value: 'tornado',  tags: { name_length_even: false, name_starts_vowel: false, name_has_repeated: true,  name_gt5: true } },
  { id: 'e_crab',     display: '🦀',  family: 'EMOJI', value: 'crab',     tags: { name_length_even: true,  name_starts_vowel: false, name_has_repeated: false, name_gt5: false } },
  { id: 'e_eagle',    display: '🦅',  family: 'EMOJI', value: 'eagle',    tags: { name_length_even: false, name_starts_vowel: true,  name_has_repeated: true,  name_gt5: false } },
  { id: 'e_igloo',    display: '🏔️', family: 'EMOJI', value: 'igloo',    tags: { name_length_even: false, name_starts_vowel: true,  name_has_repeated: true,  name_gt5: false } },
]
