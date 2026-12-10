import { describe, expect, it } from 'vitest'
import { matchCategory } from './category-safety.mjs'

const roads = {
  id: '13b3ddb0-92e7-4b9a-aa51-aa968e1ba30e',
  name_ar: 'الطرق والحفر',
  name_fr: 'Routes et nids-de-poule',
  is_active: true
}
const planned = { id: 'deterministic-demo-id', name_ar: roads.name_ar, name_fr: roads.name_fr }

describe('demo category matching is non-destructive', () => {
  it('reuses an exact bilingual match and preserves its existing UUID', () => {
    expect(matchCategory([roads], planned)).toBe(roads.id)
  })
  it('returns no match for a genuinely missing category', () => {
    expect(matchCategory([roads], {
      id: 'another-demo-id', name_ar: 'انقطاع المياه', name_fr: 'Approvisionnement en eau'
    })).toBeNull()
  })
  it('refuses a partially matching name instead of creating a duplicate', () => {
    expect(() => matchCategory([roads], {...planned, name_fr:'Roads'})).toThrow(/conflict/)
  })
  it('refuses ambiguous language matches across two existing records', () => {
    expect(() => matchCategory([roads, {
      id:'other', name_ar:'آخر', name_fr:roads.name_fr, is_active:true
    }], planned)).toThrow(/Ambiguous/)
  })
  it('refuses a deterministic ID collision with unrelated data', () => {
    expect(() => matchCategory([roads], {...planned, id: roads.id, name_ar:'أخرى', name_fr:'Autres'}))
      .toThrow(/conflict/)
  })
  it('does not reactivate an inactive existing category', () => {
    expect(() => matchCategory([{...roads, is_active:false}],planned)).toThrow(/inactive/)
  })
})
