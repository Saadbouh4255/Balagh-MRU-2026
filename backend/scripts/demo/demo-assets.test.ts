import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import photos from './photos.json'
import locations from './locations.json'
import frontendCredits from '../../../frontend/src/lib/demo-photo-credits.json'
import { photoCredit } from '../../../frontend/src/lib/demo'

describe('offline demonstration assets', () => {
  it('contains distinct real photographs with source licences and intact optimized JPEGs', () => {
    expect(frontendCredits).toEqual(photos)
    expect(photos.length).toBeGreaterThanOrEqual(14)
    expect(new Set(photos.map(p => p.file)).size).toBe(photos.length)
    for (const photo of photos) {
      const path = resolve('scripts/demo/photos', photo.file)
      const bytes = readFileSync(path)
      expect(bytes.subarray(0, 2).equals(Buffer.from([255, 216]))).toBe(true)
      expect(statSync(path).size).toBeLessThan(5 * 1024 * 1024)
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(photo.sha256)
      expect(photo.width).toBeGreaterThanOrEqual(700)
      expect(photo.height).toBeGreaterThanOrEqual(600)
      expect(photo.width * photo.height).toBeGreaterThan(800_000)
      expect(photo.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
      expect(photo.license).toMatch(/^(CC0|CC BY|Public domain)/)
      expect(photoCredit(`user/demo/balagh-demo-v1/report-${photo.file}`)?.source).toBe(photo.source)
    }
  })
  it('uses only documented OSM area centers rather than invented incident points', () => {
    expect(locations.length).toBe(12)
    expect(new Set(locations.map(l => l.osm)).size).toBe(locations.length)
    expect(locations.every(l => l.osm.match(/^(node|way|relation)\/\d+$/))).toBe(true)
    expect(locations.every(l => l.lat > 15 && l.lat < 22 && l.lng > -18 && l.lng < -13)).toBe(true)
  })
  it('plans 60 fictional reports without needing live credentials or writing to Supabase', () => {
    const output = execFileSync(process.execPath,['scripts/demo/seed.mjs','--plan'],{encoding:'utf8'})
    expect(output).toContain('60 reports / 10 fictional citizens')
    expect(output).toContain('"resolved":18')
    expect(output).toContain('"new":12')
    expect(output).toContain('"comments":137,"votes":281,"follows":169,"notifications":37,"flags":4')
    expect(output).toContain('no database write performed')
  })
})
