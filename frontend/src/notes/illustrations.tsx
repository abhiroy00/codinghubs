import type { ReactNode } from 'react'

/**
 * Original, generated cover art for notes. Each note gets a small technical diagram chosen from its title (a join
 * gets a join diagram, a perceptron gets a network, a "vs" note gets a side-by-side), labelled with the note's own
 * words and coloured by its chapter. Decorative: the note's title and text carry the meaning.
 */

type Palette = { main: string; strong: string; soft: string; ink: string }
// Coding Hub blues, yellow and cyan on a navy panel.
const PALETTES: Palette[] = [
  { main: '#60A5FA', strong: '#2563EB', soft: '#1E3A8A', ink: '#0A1A3A' },
  { main: '#F4C542', strong: '#D9A514', soft: '#5C4A0E', ink: '#2A2205' },
  { main: '#22D3EE', strong: '#0EA5C6', soft: '#155E75', ink: '#062B36' },
  { main: '#93C5FD', strong: '#3B82F6', soft: '#1E40AF', ink: '#0A1A3A' },
]

type Draw = (p: Palette, rand: () => number, words: string[], title: string) => ReactNode

const W = 240
const H = 132
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

function seeded(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

const STOP = new Set('a an the of and or in on to for with vs versus what is are how why your you its it explained complete guide overview introduction basics practical python sql html learning machine deep using use from into by at as'.split(' '))
/** Up to three short, lowercase words from a title, for diagram labels. */
function labelWords(title: string) {
  const words = [...new Set(title.replace(/\(.*?\)|[—–:?!,.'"’]/g, ' ').split(/[\s/&+-]+/).map(word => word.toLowerCase()).filter(word => word.length > 1 && !STOP.has(word)))]
  // Whole words that fit a diagram box read better than clipped ones, so short words go first.
  const fitting = [...words.filter(word => word.length <= 11), ...words.filter(word => word.length > 11).map(word => word.slice(0, 10) + '…')]
  return (fitting.length ? fitting : ['concept']).slice(0, 3)
}

const Label = ({ x, y, fill, children, size = 8, anchor = 'middle' }: { x: number; y: number; fill: string; children: ReactNode; size?: number; anchor?: 'middle' | 'start' }) =>
  <text x={x} y={y} fill={fill} fontSize={size} fontFamily={MONO} textAnchor={anchor} dominantBaseline="middle">{children}</text>
const Arrow = ({ x1, y1, x2, y2, color }: { x1: number; y1: number; x2: number; y2: number; color: string }) => {
  const angle = Math.atan2(y2 - y1, x2 - x1)
  const head = (side: number) => `${x2 - 6 * Math.cos(angle + side)},${y2 - 6 * Math.sin(angle + side)}`
  return <g stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round"><path d={`M${x1} ${y1}L${x2} ${y2}`} /><path d={`M${head(0.5)}L${x2} ${y2}L${head(-0.5)}`} /></g>
}
const Box = ({ x, y, w, h, p, filled, label }: { x: number; y: number; w: number; h: number; p: Palette; filled?: boolean; label?: string }) => <g>
  <rect x={x} y={y} width={w} height={h} rx="5" fill={filled ? p.main : 'none'} stroke={filled ? 'none' : p.main} strokeWidth="1.5" />
  {label && <Label x={x + w / 2} y={y + h / 2 + 0.5} fill={filled ? p.ink : p.main}>{label}</Label>}
</g>

const flow: Draw = (p, _r, w) => {
  // One word is the step in the middle; with two, the second is where it leads.
  const [first, middle, last] = w.length === 1 ? ['input', w[0], 'output'] : w.length === 2 ? [w[0], w[1], 'result'] : w
  return <>
    <Box x={10} y={50} w={64} h={32} p={p} label={first} />
    <Arrow x1={77} y1={66} x2={86} y2={66} color={p.main} />
    <Box x={88} y={46} w={64} h={40} p={p} filled label={middle} />
    <Arrow x1={155} y1={66} x2={164} y2={66} color={p.main} />
    <Box x={166} y={50} w={64} h={32} p={p} label={last} />
    <rect x={88} y={96} width={64} height={4} rx="2" fill={p.soft} />
  </>
}

const layers: Draw = (p, _r, w) => <>
  {[0, 1, 2].map(i => <g key={i}>
    <rect x={30 + i * 15} y={24 + (2 - i) * 30} width={180 - i * 30} height={22} rx="5" fill={[p.soft, p.strong, p.main][i]} />
    <Label x={120} y={35 + (2 - i) * 30} fill={i === 2 ? p.ink : '#E8F0FF'}>{w[2 - i] ?? ['app', 'model', 'infra'][i]}</Label>
  </g>)}
</>

const tokens: Draw = (p, r, w) => {
  let x = 22
  const chips = Array.from({ length: 5 }, (_, i) => { const width = 26 + Math.round(r() * 14); const chip = { x, width, i }; x += width + 6; return chip })
  return <>
    {chips.map(c => <g key={c.i}><rect x={c.x} y={34} width={c.width} height={18} rx="4" fill={c.i % 2 ? 'none' : p.main} stroke={p.main} strokeWidth="1.3" />
      <Label x={c.x + c.width / 2} y={43.5} fill={c.i % 2 ? p.main : p.ink} size={7}>{(w[c.i % w.length] ?? 'tok').slice(0, 4)}</Label></g>)}
    {chips.map(c => <Arrow key={c.i} x1={c.x + c.width / 2} y1={57} x2={c.x + c.width / 2} y2={76} color={p.soft} />)}
    {chips.map(c => <Label key={c.i} x={c.x + c.width / 2} y={90} fill={p.main} size={8}>{100 + Math.round(r() * 899)}</Label>)}
  </>
}

// The operation a linear-algebra note is about, drawn between its operands.
const MATRIX_OPS: [RegExp, string, boolean][] = [[/transpose/i, 'ᵀ', true], [/inverse/i, '⁻¹', true], [/determinant/i, 'det', true], [/norm/i, '‖·‖', true],
  [/eigen/i, 'λ', true], [/addition|sum/i, '+', false], [/dot/i, '·', false], [/broadcast/i, '⇢', false]]
const matrix: Draw = (p, r, w, title) => {
  const [, op, unary] = MATRIX_OPS.find(([pattern]) => pattern.test(title)) ?? [/x/, '×', false]
  const cells = (x: number, rows: number, cols: number, key: string) => Array.from({ length: rows * cols }, (_, i) =>
    <rect key={`${key}-${i}`} x={x + (i % cols) * 15} y={24 + Math.floor(i / cols) * 15} width={12} height={12} rx="3" fill={r() > 0.62 ? p.main : p.soft} />)
  return <>
    {cells(26, 4, 4, 'a')}
    <Label x={unary ? 122 : 104} y={53} fill={p.main} size={op.length > 1 ? 11 : 16}>{op}</Label>
    {unary ? cells(156, 4, 4, 'c') : <>{cells(120, 4, unary ? 1 : 2, 'b')}<Label x={166} y={53} fill={p.main} size={14}>=</Label>{cells(182, 4, 2, 'c')}</>}
    <rect x={92} y={98} width={56} height={18} rx="9" fill={p.main} /><Label x={120} y={107.5} fill={p.ink} size={7.5}>{w[0]}</Label>
  </>
}

const network: Draw = (p, r) => {
  const columns = [[40, 3], [100, 4], [160, 4], [210, 2]].map(([x, n]) => Array.from({ length: n }, (_, i) => ({ x, y: 66 + (i - (n - 1) / 2) * 24 })))
  return <>
    {columns.slice(1).map((col, c) => col.map((to, j) => columns[c].map((from, i) =>
      <path key={`${c}-${i}-${j}`} d={`M${from.x} ${from.y}L${to.x} ${to.y}`} stroke={r() > 0.7 ? p.main : p.soft} strokeWidth="1" />)))}
    {columns.flat().map((n, i) => <circle key={i} cx={n.x} cy={n.y} r="7" fill={i % 5 === 1 ? p.main : '#0A1A3A'} stroke={p.main} strokeWidth="1.6" />)}
  </>
}

const agent: Draw = (p, _r, w) => <>
  <rect x={30} y={46} width={46} height={38} rx="9" fill={p.main} />
  <circle cx={45} cy={63} r="4" fill={p.ink} /><circle cx={61} cy={63} r="4" fill={p.ink} />
  <path d="M53 46V36" stroke={p.main} strokeWidth="2" /><circle cx={53} cy={34} r="3" fill={p.main} />
  {[0, 1, 2].map(i => <g key={i}><path d={`M80 65C110 65 110 ${30 + i * 35} 140 ${30 + i * 35}`} stroke={p.soft} strokeWidth="1.6" fill="none" />
    <Box x={142} y={20 + i * 35} w={74} h={20} p={p} filled={i === 1} label={w[i] ?? ['search', 'tool', 'memory'][i]} /></g>)}
</>

const loop: Draw = (p, _r, w) => {
  const nodes = [0, 1, 2, 3].map(i => ({ x: 120 + 52 * Math.cos(-Math.PI / 2 + i * Math.PI / 2), y: 66 + 40 * Math.sin(-Math.PI / 2 + i * Math.PI / 2), i }))
  return <>
    <ellipse cx={120} cy={66} rx={52} ry={40} fill="none" stroke={p.soft} strokeWidth="2" strokeDasharray="4 4" />
    {nodes.map(n => <g key={n.i}><rect x={n.x - 24} y={n.y - 9} width={48} height={18} rx="9" fill={n.i === 0 ? p.main : '#0A1A3A'} stroke={p.main} strokeWidth="1.4" />
      <Label x={n.x} y={n.y + 0.5} fill={n.i === 0 ? p.ink : p.main} size={7}>{w[n.i] ?? `step ${n.i + 1}`}</Label></g>)}
    <path d="M150 34l8 -2l-2 8" stroke={p.main} strokeWidth="1.6" fill="none" />
  </>
}

const table: Draw = (p, r, w, title) => {
  // SQL notes lead with their keyword (WHERE, LIKE, CREATE…), and a different row lights up on each card.
  const term = /sql|select|join|query/i.test(title) ? (title.match(/[A-Z]{2,}(?: [A-Z]{2,})*/g)?.find(word => word !== 'SQL') ?? w[0].toUpperCase()) : w[0]
  const lit = Math.floor(r() * 4)
  return <>
    <rect x={36} y={10} width={Math.min(150, 24 + term.length * 6)} height={18} rx="5" fill={p.main} /><Label x={46} y={19.5} fill={p.ink} size={8} anchor="start">{term}</Label>
    <rect x={36} y={34} width={168} height={14} rx="4" fill={p.strong} />
    {[0, 1, 2].map(c => <rect key={c} x={44 + c * 56} y={39} width={24} height={4} rx="2" fill="#E8F0FF" opacity=".8" />)}
    {[0, 1, 2, 3].map(row => <g key={row}>
      <rect x={36} y={52 + row * 17} width={168} height={14} rx="3" fill={row === lit ? p.soft : 'none'} stroke={p.soft} />
      {[0, 1, 2].map(c => <rect key={c} x={44 + c * 56} y={56.5 + row * 17} width={16 + r() * 26} height={5} rx="2.5" fill={row === lit ? p.main : p.strong} opacity={row === lit ? 1 : 0.6} />)}
    </g>)}
  </>
}

const chart: Draw = (p, r, _w, title) => {
  const descending = /loss|gradient|descent|optimi|learning rate|decay|calculus|derivative/i.test(title)
  return <>
    <path d="M30 20V104H216" stroke={p.soft} strokeWidth="1.6" fill="none" />
    {descending
      ? <><path d={`M36 30C70 ${40 + r() * 10} 90 88 130 92S200 96 212 97`} stroke={p.main} strokeWidth="2.4" fill="none" />
        <circle cx={130} cy={92} r="4.5" fill={p.main} /><path d="M112 70L128 88" stroke={p.strong} strokeWidth="1.6" strokeDasharray="3 3" /></>
      : Array.from({ length: 7 }, (_, i) => { const h = 18 + Math.round(r() * 66); return <rect key={i} x={40 + i * 24} y={104 - h} width={15} height={h} rx="2" fill={i === 4 ? p.main : p.strong} opacity={i === 4 ? 1 : 0.65} /> })}
  </>
}

const cluster: Draw = (p, r) => <>
  {[[70, 50], [160, 44], [118, 96]].map(([cx, cy], k) => <g key={k}>
    <circle cx={cx} cy={cy} r="24" fill="none" stroke={p.soft} strokeDasharray="3 3" />
    {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={cx + (r() - 0.5) * 30} cy={cy + (r() - 0.5) * 30} r="3.5" fill={k === 1 ? p.main : p.strong} />)}
  </g>)}
  <circle cx={200} cy={92} r="6" fill="none" stroke={p.main} strokeWidth="2" /><path d="M195 88L174 58" stroke={p.main} strokeWidth="1.4" strokeDasharray="2 3" />
</>

const tree: Draw = (p, _r, w) => {
  const leaves = [40, 90, 150, 200]
  return <>
    <path d="M120 38V50M70 50H175M70 50V66M175 50V66M70 82V94M175 82V94M40 94H90M150 94H200M40 94V100M90 94V100M150 94V100M200 94V100" stroke={p.soft} strokeWidth="1.6" fill="none" />
    <Box x={88} y={18} w={64} h={20} p={p} filled label={w[0]} />
    <Box x={44} y={66} w={52} h={16} p={p} label={w[1] ?? 'left'} /><Box x={149} y={66} w={52} h={16} p={p} label={w[2] ?? 'right'} />
    {leaves.map((x, i) => <circle key={x} cx={x} cy={106} r="6" fill={i === 2 ? p.main : 'none'} stroke={p.main} strokeWidth="1.4" />)}
  </>
}

const image: Draw = (p, r) => <>
  <rect x={26} y={26} width={92} height={74} rx="6" fill={p.soft} />
  <path d="M30 96L58 62L76 82L90 70L114 96Z" fill={p.strong} /><circle cx={96} cy={44} r="8" fill={p.main} />
  <Arrow x1={126} y1={63} x2={146} y2={63} color={p.main} />
  {Array.from({ length: 9 }, (_, i) => <rect key={i} x={154 + (i % 3) * 20} y={36 + Math.floor(i / 3) * 20} width={16} height={16} rx="3" fill={r() > 0.5 ? p.main : 'none'} stroke={p.main} strokeWidth="1.2" />)}
</>

const shield: Draw = (p, _r, w, title) => {
  const blocked = /injection|attack|risk|hallucinat|bias|limitation/i.test(title)
  return <>
    <Box x={18} y={50} w={50} h={30} p={p} label={w[0]} />
    <Arrow x1={72} y1={65} x2={94} y2={65} color={p.soft} />
    <path d="M120 28L146 38V62C146 82 134 96 120 102C106 96 94 82 94 62V38Z" fill={p.main} />
    <path d={blocked ? 'M111 56L129 74M129 56L111 74' : 'M110 65L117 72L131 56'} stroke={p.ink} strokeWidth="3.2" fill="none" strokeLinecap="round" />
    <Arrow x1={150} y1={65} x2={172} y2={65} color={p.soft} />
    <Box x={175} y={50} w={50} h={30} p={p} label={w[1] ?? 'safe'} />
  </>
}

const doc: Draw = (p, r, w) => <>
  <rect x={34} y={20} width={86} height={92} rx="6" fill="none" stroke={p.main} strokeWidth="1.5" />
  {Array.from({ length: 6 }, (_, i) => <rect key={i} x={44} y={32 + i * 12} width={30 + r() * 36} height={5} rx="2.5" fill={i === 0 ? p.main : p.soft} />)}
  <rect x={134} y={34} width={84} height={26} rx="8" fill={p.main} /><Label x={176} y={47.5} fill={p.ink}>{w[0]}</Label>
  <rect x={146} y={70} width={72} height={22} rx="8" fill="none" stroke={p.main} strokeWidth="1.4" /><Label x={182} y={81.5} fill={p.main}>{w[1] ?? 'reply'}</Label>
</>

const code: Draw = (p, r, w) => <>
  <rect x={24} y={18} width={192} height={96} rx="7" fill="#0A1A3A" stroke={p.soft} />
  {[0, 1, 2].map(i => <circle key={i} cx={36 + i * 9} cy={29} r="2.6" fill={p.soft} />)}
  <rect x={36} y={44} width={12 + w[0].length * 5} height={13} rx="3" fill={p.main} /><Label x={42} y={51} fill={p.ink} size={7.5} anchor="start">{w[0]}</Label>
  <rect x={54 + w[0].length * 5} y={48} width={50 + r() * 40} height={5} rx="2.5" fill={p.strong} />
  {[0, 1, 2].map(i => <rect key={i} x={50} y={66 + i * 13} width={40 + r() * 90} height={5} rx="2.5" fill={i === 1 ? p.main : p.soft} />)}
</>

const compare: Draw = (p, _r, _w, title) => {
  const [left, right] = title.split(/\s+vs\.?\s+|\s+versus\s+/i).map(part => labelWords(part)[0])
  return <>
    <rect x={20} y={28} width={86} height={76} rx="8" fill="none" stroke={p.main} strokeWidth="1.5" />
    <rect x={134} y={28} width={86} height={76} rx="8" fill={p.main} />
    <Label x={63} y={44} fill={p.main}>{left ?? 'this'}</Label><Label x={177} y={44} fill={p.ink}>{right ?? 'that'}</Label>
    {[0, 1, 2].map(i => <g key={i}><rect x={32} y={58 + i * 13} width={62 - i * 12} height={5} rx="2.5" fill={p.soft} /><rect x={146} y={58 + i * 13} width={50 + i * 6} height={5} rx="2.5" fill={p.ink} opacity=".55" /></g>)}
    <circle cx={120} cy={66} r="11" fill="#0A1A3A" stroke={p.main} /><Label x={120} y={66.5} fill={p.main} size={7}>vs</Label>
  </>
}

const venn: Draw = (p, _r, _w, title) => {
  const kind = /inner/i.test(title) ? 'inner' : /left/i.test(title) ? 'left' : /right/i.test(title) ? 'right' : /full|outer|union/i.test(title) ? 'full' : 'inner'
  const fill = (side: string) => kind === 'full' || kind === side ? p.main : 'none'
  return <>
    <defs><clipPath id="nt-venn-a"><circle cx={96} cy={66} r="38" /></clipPath></defs>
    <circle cx={96} cy={66} r="38" fill={fill('left')} fillOpacity=".85" stroke={p.main} strokeWidth="1.6" />
    <circle cx={144} cy={66} r="38" fill={fill('right')} fillOpacity=".85" stroke={p.main} strokeWidth="1.6" />
    <circle cx={144} cy={66} r="38" fill={p.main} clipPath="url(#nt-venn-a)" />
    <Label x={78} y={66} fill={kind === 'left' || kind === 'full' ? p.ink : p.main} size={10}>A</Label>
    <Label x={162} y={66} fill={kind === 'right' || kind === 'full' ? p.ink : p.main} size={10}>B</Label>
  </>
}

const RULES: [RegExp, Draw][] = [
  [/\bvs\.?\b|versus/i, compare],
  [/\bjoin/i, venn],
  [/secur|injection|risk|privacy|attack|safety|alignment|\bbias|ethic|hallucinat|limitation/i, shield],
  [/agent|chatbot|\btool|assistant|autonom|function calling|mcp/i, agent],
  [/token|chunk|\bstring|regex|character/i, tokens],
  [/matri|tensor|vector space|eigen|linear algebra|dot product|transpose|determinant|\barray|broadcast|numpy|scalar/i, matrix],
  [/neuron|perceptron|neural|network|layer|backprop|attention|transformer|lstm|\brnn|\bgru|mlp|encoder|decoder|activation/i, network],
  [/loop|cycle|iterat|epoch|lifecycle|workflow|feedback|reinforcement|training/i, loop],
  [/cluster|k-means|unsupervised|embedding|similar|nearest|vector search|dimension|pca|anomal/i, cluster],
  [/distribut|probab|statist|\bmean\b|median|\bmode\b|variance|deviation|metric|accuracy|precision|recall|\bloss|score|curve|gradient|optimi|regression|histogram|plot|matplotlib|seaborn|calculus|derivative|entropy|expect|likelihood|bayes|evaluat/i, chart],
  [/\btable|\bsql|select|insert|update|delete|database|dataframe|pandas|dictionar|\bdict|schema|column|\brow|csv|data load|null|order by|where|group by|limit|alias|case statement/i, table],
  [/tree|hierarch|nested|\bdom\b|forest|decision|boost/i, tree],
  [/image|vision|cnn|convolution|pixel|picture|\bimg|diffusion|\bgan|video|figure|multimodal|pooling/i, image],
  [/prompt|document|comment|paragraph|heading|quote|bold|italic|underline|blockquote|caption|text|emphasis|strong|mark|description/i, doc],
  [/architect|stack|component|structure|layered|system|pipeline|framework|rag/i, layers],
  [/function|\bdef\b|class|oop|object|method|variable|operator|syntax|if else|exception|\bfile|module|code|\btag|element|attribute|\blink|anchor|form|input|set in|list in|tuple|data type/i, code],
]

// Titles that match no rule still get varied art rather than one repeated diagram.
const GENERAL: Draw[] = [flow, layers, doc, cluster, flow, chart]
function pickMotif(title: string, seed: string): Draw {
  return RULES.find(([pattern]) => pattern.test(title))?.[1] ?? GENERAL[Math.floor(seeded(seed + ':art')() * GENERAL.length)]
}

/** The cover diagram for a note; `tone` is usually its chapter number so a chapter shares a colour. */
export function NoteArt({ title, seed, tone, className }: { title: string; seed: string; tone: number; className?: string }) {
  const palette = PALETTES[((tone % PALETTES.length) + PALETTES.length) % PALETTES.length]
  const draw = pickMotif(title, seed)
  return <svg className={className} viewBox={`0 0 ${W} ${H}`} role="presentation" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
    {draw(palette, seeded(seed), labelWords(title), title)}
  </svg>
}
