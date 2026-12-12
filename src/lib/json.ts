export interface ParseResult {
  ok: boolean
  value?: unknown
  error?: string
  line?: number
  col?: number
}

/** Parse JSON with a friendly error carrying line/col derived from position. */
export function parseJson(text: string): ParseResult {
  const trimmed = text.trim()
  if (!trimmed) return { ok: false, error: 'Empty input' }
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    const lc = msg.match(/line (\d+) column (\d+)/i)
    if (lc) return { ok: false, error: msg, line: Number(lc[1]), col: Number(lc[2]) }
    const pos = posFromMessage(msg) ?? findErrorPos(text)
    const { line, col } = lineColFromPos(text, pos)
    return { ok: false, error: msg, line, col }
  }
}

function posFromMessage(msg: string): number | null {
  const m = msg.match(/position (\d+)/i)
  return m ? Number(m[1]) : null
}

/** Best-effort error position when the engine message omits one. */
function findErrorPos(text: string): number {
  const m = text.match(/[,:]\s*(?=[,}\]])|,(?=\s*[}\]])/)
  if (m && m.index != null) return m.index + m[0].length
  return Math.max(0, text.replace(/\s+$/, '').length - 1)
}

export function lineColFromPos(text: string, pos: number): { line: number; col: number } {
  let line = 1
  let col = 1
  for (let i = 0; i < pos && i < text.length; i++) {
    if (text[i] === '\n') {
      line++
      col = 1
    } else col++
  }
  return { line, col }
}

/** Pretty-print with a given indent (number of spaces or "\t"). */
export function formatJson(value: unknown, indent: number | '\t' = 2): string {
  return JSON.stringify(value, null, indent)
}

/** Minify: no whitespace. */
export function minifyJson(value: unknown): string {
  return JSON.stringify(value)
}

/** Code point order, the same in every browser and locale. */
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** Recursively sort object keys (arrays keep order). Stable, deterministic. */
export function sortKeys(value: unknown, desc = false): unknown {
  if (Array.isArray(value)) return value.map((v) => sortKeys(v, desc))
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      desc ? cmp(b, a) : cmp(a, b),
    )
    const out: Record<string, unknown> = {}
    for (const [k, v] of entries) out[k] = sortKeys(v, desc)
    return out
  }
  return value
}

export interface JsonStats {
  bytes: number
  keys: number
  arrays: number
  objects: number
  maxDepth: number
  nodes: number
}

/** Walk a parsed value and collect structure stats. */
export function jsonStats(value: unknown, byteLen: number): JsonStats {
  let keys = 0
  let arrays = 0
  let objects = 0
  let maxDepth = 0
  let nodes = 0
  const walk = (v: unknown, depth: number) => {
    nodes++
    if (depth > maxDepth) maxDepth = depth
    if (Array.isArray(v)) {
      arrays++
      for (const item of v) walk(item, depth + 1)
    } else if (v && typeof v === 'object') {
      objects++
      for (const [, val] of Object.entries(v as Record<string, unknown>)) {
        keys++
        walk(val, depth + 1)
      }
    }
  }
  walk(value, 0)
  return { bytes: byteLen, keys, arrays, objects, maxDepth, nodes }
}

/** UTF-8 byte length of a string. */
export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length
}

/**
 * Best-effort repair of almost-JSON: strips comments and trailing commas, quotes bare keys and
 * turns single-quoted strings into double-quoted ones. Text inside strings is never touched.
 */
export function repairJson(text: string): string {
  let out = ''
  let i = 0
  const n = text.length
  while (i < n) {
    const ch = text[i]
    if (ch === '"' || ch === "'") {
      let j = i + 1
      let body = ''
      while (j < n && text[j] !== ch) {
        if (text[j] === '\\' && j + 1 < n) {
          body += text[j] + text[j + 1]
          j += 2
        } else {
          body += text[j]
          j++
        }
      }
      if (ch === "'") body = body.replace(/\\'/g, "'").replace(/"/g, '\\"')
      out += '"' + body + '"'
      i = j + 1
    } else if (ch === '/' && text[i + 1] === '/') {
      while (i < n && text[i] !== '\n') i++
    } else if (ch === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2)
      i = end === -1 ? n : end + 2
    } else if (/[-0-9]/.test(ch)) {
      let j = i + 1
      while (j < n && /[0-9.eE+-]/.test(text[j])) j++
      out += text.slice(i, j)
      i = j
    } else if (/[A-Za-z_$]/.test(ch)) {
      let j = i
      while (j < n && /[\w$]/.test(text[j])) j++
      const word = text.slice(i, j)
      let k = j
      while (k < n && /\s/.test(text[k])) k++
      const isKey = text[k] === ':'
      out += isKey || !/^(true|false|null)$/.test(word) ? '"' + word + '"' : word
      i = j
    } else if (ch === '}' || ch === ']') {
      out = out.replace(/,\s*$/, '') + ch
      i++
    } else {
      out += ch
      i++
    }
  }
  return out
}
