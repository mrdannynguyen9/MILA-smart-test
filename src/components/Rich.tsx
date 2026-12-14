import type { ReactNode } from 'react'

/** Renders **bold**, __underline__ and [[highlight]] inside plain text. */
export function Rich({ text }: { text: string }) {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|__[^_]+__|\[\[[^\]]+\]\])/g
  let last = 0
  let m: RegExpExecArray | null
  let k = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('**')) out.push(<strong key={k++}>{tok.slice(2, -2)}</strong>)
    else if (tok.startsWith('__')) out.push(<u key={k++}>{tok.slice(2, -2)}</u>)
    else out.push(<mark key={k++}>{tok.slice(2, -2)}</mark>)
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return <>{out}</>
}

/** Paragraphs separated by blank lines; single newlines kept as line breaks. */
export function RichParagraphs({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\s*\n/).map((p, i) => (
        <p key={i} style={{ whiteSpace: 'pre-line' }}>
          <Rich text={p} />
        </p>
      ))}
    </>
  )
}

/** Plain text version for reading aloud. */
export const plain = (text: string) => text.replace(/\*\*|__|\[\[|\]\]/g, '')

/** Inline SVG from trusted, bundled content files. */
export function Svg({ markup, className }: { markup: string; className?: string }) {
  return <div className={`svg ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: markup }} />
}
