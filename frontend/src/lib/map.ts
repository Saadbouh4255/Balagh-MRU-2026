import type { Report } from '../types'

export type Coordinates = [latitude: number, longitude: number]

/** Geographic validity only; no invented service-area boundary is imposed. */
export function validCoordinates(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

/** A precise, language-neutral fallback when no verified address is available. */
export function coordinateLabel(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
}

export function mappedReports(reports: Report[]): (Report & { latitude: number; longitude: number })[] {
  return reports.filter((report): report is Report & { latitude: number; longitude: number } =>
    typeof report.latitude === 'number' && typeof report.longitude === 'number' &&
    validCoordinates(report.latitude, report.longitude))
}
