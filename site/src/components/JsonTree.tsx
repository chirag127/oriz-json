import { Button } from '@chirag127/oriz-shell/ui/button'
import { ChevronRight } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'

interface NodeProps {
  k: string | number | null
  value: unknown
  depth: number
  last: boolean
  defaultOpen: boolean
}

function typeOf(v: unknown): string {
  if (v === null) return 'null'
  if (Array.isArray(v)) return 'array'
  return typeof v
}

function Leaf({ value }: { value: unknown }) {
  const t = typeOf(value)
  const cls =
    t === 'string'
      ? 'tk-string'
      : t === 'number'
        ? 'tk-number'
        : t === 'boolean'
          ? 'tk-bool'
          : 'tk-null'
  const text = t === 'string' ? `"${value}"` : String(value)
  return <span className={cls}>{text}</span>
}

function TreeNode({ k, value, depth, last, defaultOpen }: NodeProps) {
  const t = typeOf(value)
  const branch = t === 'object' || t === 'array'
  const [open, setOpen] = useState(depth < 2 ? true : defaultOpen)
  const entries = branch
    ? t === 'array'
      ? (value as unknown[]).map((v, i) => [i, v] as [number, unknown])
      : Object.entries(value as Record<string, unknown>)
    : []
  const count = entries.length
  const bracket = t === 'array' ? ['[', ']'] : ['{', '}']

  return (
    <div className="tree-node" data-last={last}>
      <div className="tree-row">
        <span className="tree-connector" aria-hidden="true" />
        {branch ? (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-expanded={open}
            aria-label={open ? 'Collapse' : 'Expand'}
            onClick={() => setOpen((o) => !o)}
          >
            <ChevronRight className={`transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
          </Button>
        ) : (
          <span className="inline-block size-6 shrink-0" aria-hidden="true" />
        )}
        {k !== null && <span className="tree-key">{typeof k === 'number' ? k : `"${k}"`}</span>}
        {k !== null && <span className="tk-punct">: </span>}
        {branch ? (
          <span className="tree-bracket">
            <span className="tk-punct">{bracket[0]}</span>
            {!open && (
              <Button variant="secondary" size="xs" className="mx-1" onClick={() => setOpen(true)}>
                {count} {t === 'array' ? 'item' : 'key'}
                {count === 1 ? '' : 's'}
              </Button>
            )}
            {!open && <span className="tk-punct">{bracket[1]}</span>}
          </span>
        ) : (
          <Leaf value={value} />
        )}
      </div>
      {branch && open && (
        <div className="tree-children">
          {entries.map(([ck, cv], i) => (
            <TreeNode
              key={String(ck)}
              k={ck}
              value={cv}
              depth={depth + 1}
              last={i === entries.length - 1}
              defaultOpen={defaultOpen}
            />
          ))}
          <div className="tree-row tree-row--close">
            <span className="inline-block size-6 shrink-0" aria-hidden="true" />
            <span className="tk-punct">{bracket[1]}</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default function JsonTree({ data }: { data: unknown }) {
  const [expandAll, setExpandAll] = useState(false)
  const [nonce, setNonce] = useState(0)
  const onExpand = useCallback((v: boolean) => {
    setExpandAll(v)
    setNonce((n) => n + 1)
  }, [])
  const root = useMemo(() => data, [data])
  return (
    <div className="tree">
      <div className="mb-4 flex gap-2">
        <Button variant="outline" size="sm" onClick={() => onExpand(true)}>
          Expand all
        </Button>
        <Button variant="outline" size="sm" onClick={() => onExpand(false)}>
          Collapse all
        </Button>
      </div>
      <div className="tree-body" key={nonce}>
        <TreeNode k={null} value={root} depth={0} last={true} defaultOpen={expandAll} />
      </div>
    </div>
  )
}
