import { extractString } from '../../shared/text/trimmed-string'

/**
 * One key per Claude response, shared by Stats & Usage and the session scanner so both count it once.
 * Ids come from decoded JSON of unknown shape: one that is not a string counts as missing.
 */
export function buildClaudeUsageDedupeKey(parsed: {
  uuid?: unknown
  requestId?: unknown
  message?: { id?: unknown } | null
}): string | null {
  const messageId = extractString(parsed.message?.id)
  const requestId = extractString(parsed.requestId)
  if (messageId && requestId) {
    return `${messageId}:${requestId}`
  }
  if (messageId) {
    return `msg:${messageId}`
  }
  const uuid = extractString(parsed.uuid)
  if (uuid) {
    return `uuid:${uuid}`
  }
  return null
}
