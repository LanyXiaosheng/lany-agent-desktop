/** Strips verbose routing-group, `group/auto-` prefixes, and context-window suffixes for calm UI labels. */
export function cleanModelDisplayLabel(raw: string): string {
  const stripped = raw
    .replace(/^group\/(?:auto-)?/i, '')
    .replace(/\s*[·•|-]\s*routing\b.*$/i, '')
    .replace(/\s*\(\s*\d+[kKmM]\s*con(?:text)?\.?\s*\)\s*$/i, '')
    .trim()
  if (stripped.length === 0) {
    return raw
  }
  // If an internal routing slug remains (e.g. "deepseek-v4-1-flash-1214"), format it cleanly.
  if (/^group\//i.test(raw) && !/\s/.test(stripped) && stripped.includes('-')) {
    return stripped
      .replace(/-\d{4}$/, '')
      .replace(/-v(\d+)-(\d+)/i, ' V$1.$2')
      .split('-')
      .map((part) => (part.length > 0 ? part[0]!.toUpperCase() + part.slice(1) : part))
      .join(' ')
  }
  return stripped
}
