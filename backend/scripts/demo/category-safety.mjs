/** Refuse ambiguous multilingual matches rather than duplicating or mislinking categories. */
export function matchCategory(existing, planned) {
  const matches = existing.filter(row =>
    row.id === planned.id ||
    row.name_ar === planned.name_ar ||
    row.name_fr === planned.name_fr)
  if (matches.length > 1)
    throw new Error(`Ambiguous existing categories for ${planned.name_fr}; review the database before seeding`)
  if (!matches.length) return null
  const row = matches[0]
  if (row.name_ar !== planned.name_ar || row.name_fr !== planned.name_fr)
    throw new Error(`Category names or deterministic ID conflict for ${planned.name_fr}; refusing to overwrite or duplicate`)
  if (!row.is_active)
    throw new Error(`Category ${planned.name_fr} is inactive; do not reactivate user data automatically`)
  return row.id
}
