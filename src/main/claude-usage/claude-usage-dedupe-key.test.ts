import { appendFile, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildClaudeUsageDedupeKey } from './claude-usage-dedupe-key'
import { readClaudeUsageScanFile } from './transcript-record-parser'

describe('buildClaudeUsageDedupeKey', () => {
  it('prefers the message and request ids, then the uuid', () => {
    expect(buildClaudeUsageDedupeKey({ message: { id: ' m ' }, requestId: 'r' })).toBe('m:r')
    expect(buildClaudeUsageDedupeKey({ message: { id: 'm' }, uuid: 'u' })).toBe('msg:m')
    expect(buildClaudeUsageDedupeKey({ requestId: 'r', uuid: 'u' })).toBe('uuid:u')
    expect(buildClaudeUsageDedupeKey({ message: null })).toBeNull()
  })

  it.each([42, true, {}, ['id'], null])('treats the id %j as missing', (id) => {
    expect(buildClaudeUsageDedupeKey({ message: { id }, uuid: 'u' })).toBe('uuid:u')
    expect(buildClaudeUsageDedupeKey({ message: { id: 'm' }, requestId: id })).toBe('msg:m')
    expect(buildClaudeUsageDedupeKey({ uuid: id })).toBeNull()
  })
})

describe('readClaudeUsageScanFile', () => {
  let directory: string
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'orca-claude-usage-ids-'))
  })
  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  const row = (id: unknown, inputTokens: number) =>
    `${JSON.stringify({
      type: 'assistant',
      sessionId: 'demo',
      timestamp: '2026-12-21T12:00:00.000Z',
      message: { id, model: 'claude-sonnet-4-6', usage: { input_tokens: inputTokens } }
    })}\n`

  it('reads the rows around one whose id is not a string', async () => {
    const file = join(directory, 'demo.jsonl')
    await writeFile(file, row('a', 10) + row(42, 20))
    await appendFile(file, row('c', 30) + row('c', 30))

    const { turns } = await readClaudeUsageScanFile(file)

    expect(turns.map((turn) => [turn.dedupeKey, turn.inputTokens])).toEqual([
      ['msg:a', 10],
      [null, 20],
      ['msg:c', 30]
    ])
  })
})
