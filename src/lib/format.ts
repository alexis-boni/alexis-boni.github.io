export function formatDisplayDate(dateStr?: string): string {
  if (!dateStr) return ''
  const date = new Date(dateStr)
  if (!isNaN(date.getTime())) {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    })
  }
  return dateStr
}

export function formatLongDate(date: Date | string): string {
  const value = date instanceof Date ? date : new Date(date)
  if (isNaN(value.getTime())) return typeof date === 'string' ? date : ''
  return value.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
