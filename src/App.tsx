import { useCallback, useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import type { Session } from '@supabase/supabase-js'
import { supabase, runScan } from './supabase'
import { confetti, downloadIcs, itemsToExtracted, sampleResult, shareToWhatsApp, openWhatsApp } from './extras'
import type { Child, Item, ScanResult, Extracted } from './supabase'

type FamilyLink = { owner_id: string; member_id: string; owner_email: string; member_email: string }
type Invite = { id: string; owner_id: string; owner_email: string; invitee_email: string }
const COLOURS = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#2ec4b6', '#4361ee', '#9b5de5', '#f15bb5']
const EMOJIS = ['🚀', '🦄', '⚽', '🎨', '🦖', '🐼', '🌈', '🎸', '📚', '🦊']
const PENDING = 'satchel_pending_scan'

const fmtDay = (d: string) => new Date(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const fmtTime = (d: string) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const hasTime = (d: string) => d.includes('T') && !/T00:00(:00)?(\.000)?(Z|[+-]00:?00)?$/.test(d)
const kindIcon = { event: '🎉', task: '📝', reminder: '⏰' }

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])
  if (!ready) return <div className="splash">🎒</div>
  return session ? <Dashboard session={session} /> : <Landing />
}

/* ---------------- Landing ---------------- */
const TICKER = ['📢 REMINDER!!!', '👕 Is it non-uniform tomorrow??', '💷 £1 for the PTA pls', '🚀 SPACE DAY!', '🎈 RSVP by Friday!!', '📚 Homework due Wednesday', '🥜 NO NUTS PLEASE', '🧁 Bakes in by 8:45', '📝 Trip form + £14', '🎄 Jumper day?? Which day??']

function QrPanel() {
  const [src, setSrc] = useState('')
  const url = window.location.origin
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: '#241b4b', light: '#ffffff' } }).then(setSrc) }, [url])
  if (!src) return null
  return (
    <div className="qr">
      <b>📱 Scan to try it on your phone!</b>
      <img src={src} alt={`QR code for ${url}`} />
      <small>{url.replace(/^https?:\/\//, '')}</small>
    </div>
  )
}

function Landing() {
  const [showAuth, setShowAuth] = useState<null | 'signup' | 'login'>(null)
  const big = new URLSearchParams(location.search).has('big') // presentation mode: open /?big
  return (
    <div className={`landing ${big ? 'bigscreen' : ''}`}>
      {big && <QrPanel />}
      <FloatingStuff />
      <div className="ticker" aria-hidden><div>{[...TICKER, ...TICKER, ...TICKER].map((t, i) => <span key={i}>{t}</span>)}</div></div>
      <nav className="nav">
        <div className="logo">🎒 Satchel</div>
        <div className="navlinks"><a href="#how">How it works</a><a href="#features">Features</a><a href="#faq">FAQ</a></div>
        <div>
          <button className="btn ghost" onClick={() => setShowAuth('login')}>Log in</button>
          <button className="btn" onClick={() => setShowAuth('signup')}>Sign up free</button>
        </div>
      </nav>
      <header className="hero">
        <span className="badge b1">99+</span><span className="badge b2">@everyone</span><span className="badge b3">📌 Pinned: SPACE DAY!!</span>
        <div className="free">FREE!<small>no card</small></div>
        <div className="tagline">The school organiser for the busy parent</div>
        <h1>From <span className="chaos">142 unread</span> school messages to <span className="calm">one calm calendar.</span></h1>
        <p className="sub">Screenshot the class WhatsApp. Satchel finds the <b>party invites</b>, <b>homework</b>, <b>non-uniform days</b> and <b>Space Day</b> and puts them all in one place. 🚀</p>
        <Demo onSignup={() => setShowAuth('signup')} />
        <Counter />
      </header>
      <section className="ba">
        <h2>Before Satchel… <span>and after 😌</span></h2>
        <div className="ba-grid">
          <div className="phone chaos-phone">
            <div className="ph-head">Year 3 Oak Class 🍂 <em>142 unread</em></div>
            <div className="bub b-a"><b>Becky</b>REMINDER!!! Space Day NEXT FRIDAY 🚀</div>
            <div className="bub b-b"><b>Sam</b>is it non-uniform?? 😅</div>
            <div className="bub b-a"><b>Hannah</b>RSVP for Ella's party by Fri 🎈🎈</div>
            <div className="bub b-c"><b>Priya</b>wait which Monday?? 😭</div>
            <div className="bub b-b"><b>Mrs O</b>trip form + £14 by Mon!!</div>
            <div className="bub b-c"><b>Becky</b>NO NUTS. also jumper day. also cake sale 🧁</div>
            <span className="badge b4">99+</span>
          </div>
          <div className="arrow">➜</div>
          <div className="phone calm-phone">
            <div className="ph-head">Satchel 🎒 <em>All sorted</em></div>
            {[['Mon 14', '📝 Trip form + £14', '#ff4d6d'], ['Wed 16', '🎄 Jumper day', '#2ec4b6'], ['Thu 17', '🧁 Cake sale 3:15', '#ff9f1c'], ['Fri 18', '🚀 SPACE DAY', '#4361ee'], ['Sat 19', "🎈 Ella's party", '#9b5de5']].map(([d, t, c]) => (
              <div className="mini" key={t} style={{ background: c }}><b>{d}</b>{t}</div>
            ))}
            <div className="relax">😌 Breathe out.</div>
          </div>
        </div>
      </section>
      <section className="what" id="what">
        <h2>So… what <span>is</span> Satchel?</h2>
        <p className="lead">Satchel is a <b>free school organiser for busy parents</b>. Schools, teachers and class WhatsApp groups send a constant stream of dates, deadlines and "please bring…" messages. Satchel <b>reads them for you</b> and turns them into <b>one shared, colour-coded calendar</b>, so nothing gets missed.</p>
      </section>

      <section className="how" id="how">
        <h2>How it works</h2>
        <div className="how-grid">
          {[
            ['1', '👧', 'Add your kids', 'Give each child a name, colour and emoji, so you can see at a glance whose event is whose.', '#ff9f1c'],
            ['2', '📸', 'Screenshot or paste', "Screenshot the class WhatsApp group, or paste in a school email or newsletter. No accounts to connect.", '#ff4d6d'],
            ['3', '✨', 'Satchel reads it', 'AI finds every event, deadline, payment and "bring this", and works out the real dates ("next Friday" becomes 18 Dec).', '#9b5de5'],
            ['4', '📅', 'Check and go', 'Look over the list, add it all in one tap, and it lands in your calendar, ready to share, export or WhatsApp.', '#2ec4b6'],
          ].map(([n, ico, t, d, c]) => (
            <div className="how-card" key={n} style={{ background: c }}>
              <span className="num">{n}</span><span className="how-ico">{ico}</span>
              <b>{t}</b><p>{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="feat" id="features">
        <h2>Everything in the box</h2>
        <div className="feat-grid">
          {[
            ['🎨', 'One colour per child', 'Every event is colour-coded, so the whole week reads at a glance.'],
            ['🧠', 'Understands messy messages', 'REMINDER!!!, "this coming Monday", "bakes in by 8:45". It handles the chaos.'],
            ['📝', 'Events, tasks and reminders', 'Trip forms, £1 for the PTA, homework due and reading records, not just party invites.'],
            ['🗓️', 'Month and week views', 'Drag an event to another day, or add your own with a tap.'],
            ['👨‍👩‍👧', 'Share with family', 'Invite a partner or grandparent. You both see and edit the same calendar.'],
            ['📆', 'Google and Apple Calendar', 'Export everything to the calendar you already use, in one tap.'],
            ['💬', 'WhatsApp your partner', "Send the week's list to your other half without retyping a thing."],
            ['🔒', 'Private by design', 'Screenshots are read, then forgotten. Only you and the family you invite can see your calendar.'],
          ].map(([ico, t, d]) => <div className="feat-card" key={t}><span>{ico}</span><b>{t}</b><p>{d}</p></div>)}
        </div>
      </section>

      <section className="faq" id="faq">
        <h2>Questions parents ask</h2>
        {[
          ['Does Satchel connect to my WhatsApp or email?', "No, and it never needs to. You screenshot the chat or paste the email, and Satchel reads just that. Nothing is connected, so nothing is read that you didn't choose to share."],
          ['How accurate is it?', "Very good, but it's AI, so give the list a quick look before you add it. It flags things that don't add up (like an event after the last day of term), and you can move or delete anything."],
          ['What happens to my screenshots?', "They're sent to an AI to be read, and Satchel never saves the image. What's kept is the list of events it found, in your account."],
          ['Can my partner see it too?', 'Yes. Invite them by email from your Account page. Once they accept, you both see and edit the same children and calendar.'],
          ['Does it cost anything?', "Satchel is free while it's in early access. No card needed."],
          ['Does it work on my phone?', "Yes. It runs in your phone's browser, so there's nothing to install."],
        ].map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>

      <section className="finalcta">
        <h2>Ready to breathe out? 😌</h2>
        <p>Try the sample chat above, or sign up and scan your own. It takes about a minute.</p>
        <button className="btn big" onClick={() => setShowAuth('signup')}>Sign up free 🎒</button>
      </section>
      <footer>Made with 💛 for parents who are one more "Reminder!!!" from a breakdown.</footer>
      {showAuth && <AuthModal mode={showAuth} onClose={() => setShowAuth(null)} />}
    </div>
  )
}

function FloatingStuff() {
  const items = ['📚', '🎈', '💌', '✏️', '🚀', '🪐', '🎒', '🧮', '🎂', '🖍️', '⭐', '📏', '🛸', '🎉', '🍎', '🔬', '🌈', '📓']
  return (
    <div className="floaters" aria-hidden>
      {items.map((e, i) => (
        <span key={i} style={{ left: `${(i * 5.7 + 2) % 96}%`, animationDelay: `${-i * 1.3}s`, animationDuration: `${8 + (i % 5) * 2}s`, fontSize: `${30 + (i % 4) * 16}px` }}>{e}</span>
      ))}
    </div>
  )
}

function Counter() {
  const [c, setC] = useState<{ scans: number; items: number } | null>(null)
  const [n, setN] = useState(0)
  useEffect(() => { supabase.from('scan_counter').select('scans,items').single().then(({ data }) => { if (data) setC(data as { scans: number; items: number }) }) }, [])
  useEffect(() => {
    if (!c) return
    const t0 = performance.now(); let raf = 0
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 1400); setN(Math.round(c.items * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [c])
  if (!c || c.scans < 1) return null
  return <div className="counter">🎉 <b>{n.toLocaleString('en-GB')}</b> school things untangled in <b>{c.scans.toLocaleString('en-GB')}</b> {c.scans === 1 ? 'scan' : 'scans'} so far</div>
}

const LOADING_LINES = [
  ['🏊', 'Wading through 142 unread messages…'],
  ['📢', 'Decoding "REMINDER!!!" in capital letters…'],
  ['📅', 'Working out which Monday they actually mean…'],
  ['💷', 'Hunting down the £1 PTA donation…'],
  ['🥜', 'Checking for nuts (the allergy kind)…'],
  ['🎈', 'Counting party invites you forgot to RSVP to…'],
  ['👕', 'Ironing out non-uniform day…'],
  ['🚀', 'Preparing Space Day for launch…'],
  ['🧁', 'Labelling the cake sale allergens…'],
  ['☕', 'Nearly there. Go put the kettle on.'],
]

function Loader({ fast }: { fast?: boolean }) {
  const [t, setT] = useState(0)
  useEffect(() => { const id = setInterval(() => setT(x => x + 1), 200); return () => clearInterval(id) }, [])
  const secs = t / 5
  const pct = fast ? Math.min(98, secs * 28) : 94 * (1 - Math.exp(-secs / 9))
  const [emoji, line] = LOADING_LINES[Math.floor(secs / (fast ? 0.9 : 2.2)) % LOADING_LINES.length]
  return (
    <div className="loader" role="status" aria-live="polite">
      <div className="loader-emoji" key={emoji}>{emoji}</div>
      <p className="loader-line" key={line}>{line}</p>
      <div className="bar"><div className="fill" style={{ width: `${pct}%` }}><span className="rocket">🚀</span></div></div>
      <small>{Math.round(pct)}% untangled</small>
    </div>
  )
}

const byDate = (a: Extracted, b: Extracted) =>
  (a.starts_at ? new Date(a.starts_at).getTime() : Infinity) - (b.starts_at ? new Date(b.starts_at).getTime() : Infinity)

function ResultActions({ items }: { items: Extracted[] }) {
  const dated = items.filter(i => i.starts_at).length
  return (
    <div className="actions">
      <button className="btn alt" disabled={!dated} onClick={() => downloadIcs(items)}>📆 Add to Google / Apple Calendar</button>
      <button className="btn alt2" disabled={!items.length} onClick={() => shareToWhatsApp(items)}>💬 WhatsApp my partner</button>
    </div>
  )
}

function Demo({ onSignup }: { onSignup: () => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<false | 'ai' | 'sample'>(false)
  const [err, setErr] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [drag, setDrag] = useState(false)
  const inp = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (result) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, [result])

  const go = async () => {
    setBusy('ai'); setErr('')
    try { setResult(await runScan({ file, text: text || undefined, children: [] })); confetti() }
    catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  const sample = () => {
    setBusy('sample'); setErr('')
    setTimeout(() => { setResult(sampleResult()); setBusy(false); confetti() }, 3600)
  }
  const save = () => { if (result) localStorage.setItem(PENDING, JSON.stringify(result)); onSignup() }

  if (result) return (
    <div className="card demo wide" ref={resultRef}>
      <div className="found"><span className="count">{result.items.length}</span><div><h3>things untangled! 🎉</h3><p>{result.summary}</p></div></div>
      <ResultList result={result} />
      <ResultActions items={result.items} />
      <div className="cta"><button className="btn big" onClick={save}>Save to my calendar – free</button>
      <button className="link" onClick={() => { setResult(null); setFile(null); setText('') }}>Scan another</button></div>
    </div>
  )
  return (
    <div className="card demo">
      <div className={`drop ${drag ? 'drag' : ''}`} onClick={() => inp.current?.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) setFile(f) }}>
        <input ref={inp} type="file" accept="image/*" hidden onClick={e => e.stopPropagation()} onChange={e => setFile(e.target.files?.[0] ?? null)} />
        {file ? <>🖼️ <b>{file.name}</b></> : <><span className="drop-ico">📸</span><br /><b>Drop a WhatsApp screenshot here</b><br /><small>or tap to choose one</small></>}
      </div>
      <textarea placeholder="…or paste an email / message here" value={text} onChange={e => setText(e.target.value)} rows={3} />
      {err && <p className="err">{err}</p>}
      {busy ? <Loader fast={busy === 'sample'} /> : <>
        <button className="btn big" disabled={!file && !text.trim()} onClick={go}>Untangle it!</button>
        <button className="btn big sample" onClick={sample}>✨ No screenshot? Try a sample chat</button>
      </>}
      <p className="privacy">🔒 Your screenshot is read by AI and <b>never saved</b> by Satchel.</p>
    </div>
  )
}

function ResultList({ result, children = [] }: { result: ScanResult; children?: Child[] }) {
  return (
    <ul className="results">
      {[...result.items].sort(byDate).map((it, i) => {
        const c = children.find(x => x.name.toLowerCase() === it.child_name?.toLowerCase())
        return (
          <li key={i} style={{ borderColor: c?.colour }}>
            <span className="ico">{kindIcon[it.kind]}</span>
            <div><b>{it.title}</b>{c && <em> {c.emoji} {c.name}</em>}
              <small>{it.starts_at ? `${fmtDay(it.starts_at)}${hasTime(it.starts_at) ? ' · ' + fmtTime(it.starts_at) : ''}` : 'No date'}{it.location ? ` · 📍${it.location}` : ''}</small>
            </div>
          </li>
        )
      })}
      {!result.items.length && <li>Nothing actionable found – lucky you! 🍀</li>}
    </ul>
  )
}

/* ---------------- Auth ---------------- */
function AuthModal({ mode: initial, onClose }: { mode: 'signup' | 'login'; onClose: () => void }) {
  const [mode, setMode] = useState(initial)
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('')
    const { data, error } = mode === 'signup'
      ? await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: window.location.origin } })
      : await supabase.auth.signInWithPassword({ email, password: pw })
    if (error) setMsg(error.message)
    else if (mode === 'signup' && !data.session) setMsg('📬 Check your email to confirm, then log in.')
    setBusy(false)
  }
  return (
    <div className="modal" onClick={onClose}>
      <form className="card auth" onClick={e => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="x" onClick={onClose} aria-label="Close">✕</button>
        <div className="auth-hero"><span>{mode === 'signup' ? '🚀' : '👋'}</span></div>
        <h2>{mode === 'signup' ? 'Join Satchel' : 'Welcome back!'}</h2>
        <p className="auth-sub">{mode === 'signup' ? 'One calm calendar for the whole school run. Free.' : 'Your calendar missed you. So did the PTA.'}</p>
        <label>Email<input type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required autoFocus /></label>
        <label>Password<input type="password" placeholder="6+ characters" value={pw} onChange={e => setPw(e.target.value)} required minLength={6} /></label>
        {msg && <p className="err">{msg}</p>}
        <button className="btn big" disabled={busy}>{busy ? 'One sec… ⏳' : mode === 'signup' ? 'Create my account 🎉' : 'Log in'}</button>
        <button type="button" className="link" onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}>
          {mode === 'signup' ? 'Already have an account? Log in' : 'New here? Sign up'}
        </button>
      </form>
    </div>
  )
}

/* ---------------- Dashboard ---------------- */
function Dashboard({ session }: { session: Session }) {
  const [tab, setTab] = useState<'calendar' | 'scan' | 'children' | 'account'>('calendar')
  const [children, setChildren] = useState<Child[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [filter, setFilter] = useState<string>('all')
  const [links, setLinks] = useState<FamilyLink[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [famReady, setFamReady] = useState(false)
  const me = session.user.id

  const loadFamily = useCallback(async () => {
    const [l, i] = await Promise.all([supabase.from('family_members').select('*'), supabase.from('family_invites').select('*')])
    setLinks((l.data as FamilyLink[]) ?? []); setInvites((i.data as Invite[]) ?? []); setFamReady(true)
  }, [])
  useEffect(() => { loadFamily() }, [loadFamily])
  const asMember = links.find(l => l.member_id === me)
  const ownerId = asMember?.owner_id ?? me          // everything new is saved under the family owner
  const myMembers = links.filter(l => l.owner_id === me)
  const invitesIn = invites.filter(i => i.owner_id !== me)
  const invitesOut = invites.filter(i => i.owner_id === me)

  const load = useCallback(async () => {
    const [c, i] = await Promise.all([
      supabase.from('children').select('*').order('created_at'),
      supabase.from('items').select('*').order('starts_at', { ascending: true, nullsFirst: false }),
    ])
    setChildren((c.data as Child[]) ?? []); setItems((i.data as Item[]) ?? [])
  }, [])
  useEffect(() => { load() }, [load])

  const saveResult = useCallback(async (r: ScanResult, source: 'screenshot' | 'text') => {
    const { data: scan } = await supabase.from('scans').insert({ user_id: ownerId, source, summary: r.summary }).select().single()
    const rows = r.items.map(it => ({
      user_id: ownerId, scan_id: scan?.id, kind: it.kind, title: it.title, description: it.description || null, location: it.location || null,
      starts_at: it.starts_at ? new Date(it.starts_at).toISOString() : null,
      ends_at: it.ends_at ? new Date(it.ends_at).toISOString() : null,
      all_day: !!it.all_day || (!!it.starts_at && !hasTime(it.starts_at)),
      child_id: children.find(c => c.name.toLowerCase() === it.child_name?.toLowerCase())?.id ?? null,
    }))
    if (rows.length) await supabase.from('items').insert(rows)
    await load()
  }, [children, load, ownerId])

  // save a scan made on the landing page before sign-up (wait until we know whose family it belongs to)
  useEffect(() => {
    if (!famReady) return
    const p = localStorage.getItem(PENDING)
    if (p) { localStorage.removeItem(PENDING); saveResult(JSON.parse(p), 'screenshot') }
  }, [famReady]) // eslint-disable-line

  const acceptInvite = async (inv: Invite) => { await supabase.rpc('accept_invite', { p_invite: inv.id }); await loadFamily(); await load() }
  const declineInvite = async (inv: Invite) => { await supabase.from('family_invites').delete().eq('id', inv.id); await loadFamily() }

  const shown = items.filter(i => filter === 'all' || i.child_id === filter)
  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">🎒 Satchel</div>
        <nav>
          {(['calendar', 'scan', 'children', 'account'] as const).map(t => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{{ calendar: '📅 Calendar', scan: '📸 Scan', children: '👧 Kids', account: '👤 Account' }[t]}</button>
          ))}
        </nav>
      </header>
      {invitesIn.map(inv => (
        <div className="invite-banner" key={inv.id}>
          <span className="ib-ico">👨‍👩‍👧</span>
          <div><b>{inv.owner_email}</b> invited you to share their Satchel. You'll see and edit the same calendar.</div>
          <button className="btn" onClick={() => acceptInvite(inv)}>Accept</button>
          <button className="link" onClick={() => declineInvite(inv)}>Not now</button>
        </div>
      ))}
      <main className={tab === 'calendar' ? 'wide' : ''}>
        {tab === 'calendar' && <CalendarView items={shown} children={children} filter={filter} setFilter={setFilter} reload={load} ownerId={ownerId} />}
        {tab === 'scan' && <ScanView children={children} onSave={async (r, s) => { await saveResult(r, s); setTab('calendar') }} />}
        {tab === 'children' && <ChildrenView children={children} reload={load} userId={ownerId} />}
        {tab === 'account' && <AccountView session={session} children={children} items={items} asMember={asMember} myMembers={myMembers} invitesOut={invitesOut} reloadFamily={loadFamily} reload={load} />}
      </main>
    </div>
  )
}

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening' }

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()
const mondayOf = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }

function CalendarView({ items, children, filter, setFilter, reload, ownerId }: { items: Item[]; children: Child[]; filter: string; setFilter: (s: string) => void; reload: () => void; ownerId: string }) {
  const [view, setView] = useState<'month' | 'week'>('month')
  const [cursor, setCursor] = useState(startOfToday)
  const [selected, setSelected] = useState(startOfToday)
  const today = startOfToday()
  const kid = (i: Item) => children.find(c => c.id === i.child_id)
  const col = (i: Item) => kid(i)?.colour ?? '#4361ee'
  const forDay = (d: Date) => items
    .filter(i => i.starts_at && sameDay(new Date(i.starts_at), d))
    .sort((a, b) => (a.all_day === b.all_day ? new Date(a.starts_at!).getTime() - new Date(b.starts_at!).getTime() : a.all_day ? -1 : 1))

  let days: Date[]
  if (view === 'month') {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
    const start = mondayOf(first)
    const total = Math.ceil(((first.getDay() + 6) % 7 + new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) / 7) * 7
    days = Array.from({ length: total }, (_, i) => addDays(start, i))
  } else {
    const start = mondayOf(cursor)
    days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }
  const title = view === 'month'
    ? cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    : `${days[0].toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
  const step = (n: number) => setCursor(c => view === 'month' ? new Date(c.getFullYear(), c.getMonth() + n, 1) : addDays(c, n * 7))
  const goToday = () => { setCursor(startOfToday()); setSelected(startOfToday()) }

  const upcoming = items.filter(i => i.starts_at && new Date(i.starts_at) >= today && !i.done)
  const undated = items.filter(i => !i.starts_at && !i.done)
  const todo = upcoming.filter(i => i.kind === 'task').length
  const toggle = async (i: Item) => { await supabase.from('items').update({ done: !i.done }).eq('id', i.id); reload() }
  const del = async (i: Item) => { await supabase.from('items').delete().eq('id', i.id); reload() }
  const maxPills = view === 'month' ? 3 : 99
  const [adding, setAdding] = useState(false)
  const [dragOver, setDragOver] = useState('')
  const move = async (id: string, to: Date) => {
    const it = items.find(i => i.id === id)
    if (!it?.starts_at) return
    const old = new Date(it.starts_at)
    if (sameDay(old, to)) return
    const ns = new Date(to.getFullYear(), to.getMonth(), to.getDate(), old.getHours(), old.getMinutes())
    const delta = ns.getTime() - old.getTime()
    await supabase.from('items').update({
      starts_at: ns.toISOString(),
      ends_at: it.ends_at ? new Date(new Date(it.ends_at).getTime() + delta).toISOString() : null,
    }).eq('id', id)
    setSelected(to); reload()
  }

  const pill = (it: Item, d: Date) => (
    <button key={it.id} className={`pill ${it.done ? 'done' : ''}`} style={{ background: col(it) }} title={`${it.title} (drag to another day to reschedule)`}
      draggable onDragStart={e => { e.dataTransfer.setData('text/plain', it.id); e.dataTransfer.effectAllowed = 'move' }}
      onClick={e => { e.stopPropagation(); setSelected(d) }}>
      {!it.all_day && <b>{fmtTime(it.starts_at!).replace(/^0/, '')}</b>} {it.title}
    </button>
  )
  const dayItems = forDay(selected)

  return (
    <div className="cal">
      <div className="welcome">
        <div><h2>{greeting()} 👋</h2><p>{upcoming.length ? <><b>{upcoming.length}</b> thing{upcoming.length === 1 ? '' : 's'} coming up{todo ? <> · <b>{todo}</b> to do</> : null}</> : 'All clear. Scan a chat to fill the week.'}</p></div>
        <span className="welcome-ico">🎒</span>
      </div>
      <div className="toolbar">
        <div className="filters">
          <button className={filter === 'all' ? 'chip on' : 'chip'} onClick={() => setFilter('all')}>Everyone</button>
          {children.map(c => <button key={c.id} className={filter === c.id ? 'chip on' : 'chip'} style={{ '--c': c.colour } as React.CSSProperties} onClick={() => setFilter(c.id)}>{c.emoji} {c.name}</button>)}
        </div>
        <div className="seg">
          <button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>Month</button>
          <button className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>Week</button>
        </div>
        <button className="btn alt sm" onClick={() => downloadIcs(itemsToExtracted(items))}>📆 Export</button>
      </div>
      <div className="monthbar">
        <button onClick={() => step(-1)} aria-label="Previous">‹</button>
        <h2>{title}</h2>
        <button onClick={() => step(1)} aria-label="Next">›</button>
        <button className="todaybtn" onClick={goToday}>Today</button>
      </div>
      <div className="cal-layout">
        <div className={`grid ${view}`}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="dow">{d}</div>)}
          {days.map(d => {
            const evs = forDay(d)
            const out = view === 'month' && d.getMonth() !== cursor.getMonth()
            return (
              <div key={d.toISOString()} className={`cell ${out ? 'out' : ''} ${sameDay(d, today) ? 'today' : ''} ${sameDay(d, selected) ? 'sel' : ''} ${d.getDay() % 6 === 0 ? 'wkend' : ''} ${dragOver === d.toDateString() ? 'dragover' : ''}`}
                onClick={() => setSelected(d)}
                onDragOver={e => { e.preventDefault(); if (dragOver !== d.toDateString()) setDragOver(d.toDateString()) }}
                onDragLeave={() => setDragOver('')}
                onDrop={e => { e.preventDefault(); setDragOver(''); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, d) }}>
                <span className="dn">{d.getDate()}</span>
                <button className="addcell" title="Add something to this day" aria-label="Add to this day" onClick={e => { e.stopPropagation(); setSelected(d); setAdding(true) }}>＋</button>
                {evs.slice(0, maxPills).map(it => pill(it, d))}
                {evs.length > maxPills && <button className="more" onClick={e => { e.stopPropagation(); setSelected(d) }}>+{evs.length - maxPills} more</button>}
              </div>
            )
          })}
        </div>
        <aside className="daypanel card">
          <h3>{sameDay(selected, today) ? 'Today' : selected.toLocaleDateString('en-GB', { weekday: 'long' })} <small>{selected.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</small></h3>
          {adding
            ? <AddForm day={selected} children={children} ownerId={ownerId} reload={reload} onClose={() => setAdding(false)} />
            : <button className="btn big addbtn" onClick={() => setAdding(true)}>＋ Add to this day</button>}
          <ul className="agenda">
            {dayItems.map(i => <Row key={i.id} i={i} c={kid(i)} toggle={toggle} del={del} />)}
            {!dayItems.length && <li className="empty">Nothing on. Enjoy! 🎈</li>}
          </ul>
          {!!undated.length && <><h3 className="sub-h">No date yet</h3><ul className="agenda">{undated.map(i => <Row key={i.id} i={i} c={kid(i)} toggle={toggle} del={del} />)}</ul></>}
        </aside>
      </div>
    </div>
  )
}

function AddForm({ day, children, ownerId, reload, onClose }: { day: Date; children: Child[]; ownerId: string; reload: () => void; onClose: () => void }) {
  const [title, setTitle] = useState(''); const [kind, setKind] = useState<'event' | 'task' | 'reminder'>('event')
  const [childId, setChildId] = useState(''); const [time, setTime] = useState(''); const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!title.trim()) return
    setBusy(true)
    const [h, m] = time ? time.split(':').map(Number) : [0, 0]
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)
    await supabase.from('items').insert({ user_id: ownerId, title: title.trim(), kind, child_id: childId || null, starts_at: start.toISOString(), all_day: !time })
    setTitle(''); setTime(''); setBusy(false); reload()
  }
  return (
    <form className="addform" onSubmit={submit}>
      <input autoFocus placeholder="What's happening? e.g. Swimming gala" value={title} onChange={e => setTitle(e.target.value)} />
      <div className="seg kinds">
        {(['event', 'task', 'reminder'] as const).map(k => <button type="button" key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{kindIcon[k]} {k}</button>)}
      </div>
      <div className="row2">
        <select value={childId} onChange={e => setChildId(e.target.value)}><option value="">Everyone</option>{children.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</select>
        <input type="time" value={time} onChange={e => setTime(e.target.value)} title="Leave empty for all day" />
      </div>
      <div className="row2">
        <button className="btn big" disabled={busy || !title.trim()}>{busy ? 'Adding…' : 'Add it ✅'}</button>
        <button type="button" className="link" onClick={onClose}>Done</button>
      </div>
    </form>
  )
}

function Row({ i, c, toggle, del }: { i: Item; c?: Child; toggle: (i: Item) => void; del: (i: Item) => void }) {
  return (
    <li style={{ borderLeftColor: c?.colour ?? '#4361ee' }}>
      <input type="checkbox" checked={i.done} onChange={() => toggle(i)} />
      <div className={i.done ? 'done' : ''}><b>{kindIcon[i.kind]} {i.title}</b>{c && <em> {c.emoji} {c.name}</em>}
        <small>{i.starts_at ? `${fmtDay(i.starts_at)}${!i.all_day ? ' · ' + fmtTime(i.starts_at) : ''}` : ''}{i.location ? ` · 📍${i.location}` : ''}</small></div>
      <button className="link" onClick={() => del(i)} aria-label="Delete">🗑️</button>
    </li>
  )
}

function ScanView({ children, onSave }: { children: Child[]; onSave: (r: ScanResult, s: 'screenshot' | 'text') => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null); const [text, setText] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [res, setRes] = useState<ScanResult | null>(null)
  const go = async () => {
    setBusy(true); setErr('')
    try { setRes(await runScan({ file, text: text || undefined, children: children.map(c => c.name) })); confetti() } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  return (
    <div className={`card scanview ${res ? 'wide' : ''}`}>
      <h2>📸 Scan the chaos</h2>
      <label className="drop"><input type="file" accept="image/*" hidden onChange={e => setFile(e.target.files?.[0] ?? null)} />{file ? <>🖼️ <b>{file.name}</b></> : <>Choose a WhatsApp screenshot</>}</label>
      <textarea rows={5} placeholder="…or paste / forward an email or message here" value={text} onChange={e => setText(e.target.value)} />
      {err && <p className="err">{err}</p>}
      {!res && (busy ? <Loader /> : <button className="btn big" disabled={!file && !text.trim()} onClick={go}>Untangle it!</button>)}
      {res && <><p><b>{res.summary}</b></p><ResultList result={res} children={children} />
        <ResultActions items={res.items} />
        <button className="btn big" onClick={() => onSave(res, file ? 'screenshot' : 'text')}>Add all to calendar ✅</button></>}
    </div>
  )
}

function ChildrenView({ children, reload, userId }: { children: Child[]; reload: () => void; userId: string }) {
  const [name, setName] = useState(''); const [school, setSchool] = useState(''); const [cls, setCls] = useState('')
  const [colour, setColour] = useState(COLOURS[0]); const [emoji, setEmoji] = useState(EMOJIS[0])
  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    await supabase.from('children').insert({ user_id: userId, name: name.trim(), school: school || null, class_name: cls || null, colour, emoji })
    setName(''); setSchool(''); setCls(''); reload()
  }
  const del = async (c: Child) => { if (confirm(`Remove ${c.name}? Their events stay but are unassigned.`)) { await supabase.from('children').delete().eq('id', c.id); reload() } }
  return (
    <div className="card kids">
      <h2>👧👦 Your children</h2>
      <ul className="agenda">{children.map(c => <li key={c.id} style={{ borderLeftColor: c.colour }}><span className="ico">{c.emoji}</span><div><b>{c.name}</b><small>{[c.school, c.class_name].filter(Boolean).join(' · ')}</small></div><button className="link" onClick={() => del(c)}>🗑️</button></li>)}
        {!children.length && <li className="empty">Add your first child so events get colour-coded.</li>}</ul>
      <form onSubmit={add}>
        <input placeholder="Name" value={name} onChange={e => setName(e.target.value)} required />
        <input placeholder="School (optional)" value={school} onChange={e => setSchool(e.target.value)} />
        <input placeholder="Class / year (optional)" value={cls} onChange={e => setCls(e.target.value)} />
        <div className="swatches">{COLOURS.map(c => <button type="button" key={c} className={c === colour ? 'on' : ''} style={{ background: c }} onClick={() => setColour(c)} aria-label={c} />)}</div>
        <div className="swatches">{EMOJIS.map(e => <button type="button" key={e} className={e === emoji ? 'on' : ''} onClick={() => setEmoji(e)}>{e}</button>)}</div>
        <button className="btn big">Add child</button>
      </form>
    </div>
  )
}

function AccountView({ session, children, items, asMember, myMembers, invitesOut, reloadFamily, reload }: { session: Session; children: Child[]; items: Item[]; asMember?: FamilyLink; myMembers: FamilyLink[]; invitesOut: Invite[]; reloadFamily: () => void; reload: () => void }) {
  const email = session.user.email ?? 'you'
  const since = session.user.created_at ? new Date(session.user.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : null
  const done = items.filter(i => i.done).length
  const open = items.filter(i => !i.done && i.kind === 'task').length
  const tiles: [string, number, string, string][] = [
    ['👧', children.length, children.length === 1 ? 'child' : 'children', '#ff9f1c'],
    ['📅', items.length, 'things tracked', '#4361ee'],
    ['📝', open, 'tasks to do', '#ff4d6d'],
    ['✅', done, 'ticked off', '#2ec4b6'],
  ]
  return (
    <div className="account">
      <div className="card profile">
        <div className="avatar">{email[0].toUpperCase()}</div>
        <div><h2>Your account</h2><p className="email">{email}</p>{since && <small>🎂 Member since {since}</small>}</div>
      </div>
      <div className="tiles">
        {tiles.map(([e, n, l, c]) => <div key={l} className="tile" style={{ background: c }}><span>{e}</span><b>{n}</b><small>{l}</small></div>)}
      </div>
      <div className="card">
        <h3>Your children</h3>
        <div className="kidrow">{children.length ? children.map(c => <span key={c.id} className="kidchip" style={{ background: c.colour }}>{c.emoji} {c.name}</span>) : <small>None yet. Add some in the Kids tab.</small>}</div>
      </div>
      <FamilyCard session={session} asMember={asMember} myMembers={myMembers} invitesOut={invitesOut} reloadFamily={reloadFamily} reload={reload} />
      <div className="card">
        <h3>Take it with you</h3>
        <div className="actions"><button className="btn alt" disabled={!items.some(i => i.starts_at)} onClick={() => downloadIcs(itemsToExtracted(items))}>📆 Export everything to Google / Apple Calendar</button></div>
      </div>
      <button className="btn big logout" onClick={() => supabase.auth.signOut()}>👋 Log out</button>
    </div>
  )
}

function FamilyCard({ session, asMember, myMembers, invitesOut, reloadFamily, reload }: { session: Session; asMember?: FamilyLink; myMembers: FamilyLink[]; invitesOut: Invite[]; reloadFamily: () => void; reload: () => void }) {
  const [email, setEmail] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false)
  const myEmail = session.user.email ?? ''
  const me = session.user.id
  const inviteText = (em: string) => `✨ I've added you to our family Satchel: school events, homework and deadlines in one shared calendar. Sign up with ${em} at ${window.location.origin} and tap Accept.`

  const invite = async (e: React.FormEvent) => {
    e.preventDefault()
    const em = email.trim().toLowerCase()
    if (!em) return
    if (em === myEmail.toLowerCase()) { setMsg("That's your own email 😄"); return }
    setBusy(true); setMsg('')
    const { error } = await supabase.from('family_invites').insert({ owner_id: me, owner_email: myEmail, invitee_email: em })
    if (error) setMsg(error.code === '23505' ? 'You already invited them.' : error.message)
    else { setEmail(''); setMsg('Invite saved ✅ Now send them a message below.') }
    setBusy(false); reloadFamily()
  }
  const removeMember = async (m: FamilyLink) => { await supabase.from('family_members').delete().eq('owner_id', m.owner_id).eq('member_id', m.member_id); reloadFamily() }
  const cancelInvite = async (i: Invite) => { await supabase.from('family_invites').delete().eq('id', i.id); reloadFamily() }
  const leave = async () => { if (confirm('Leave this family? You will stop seeing their calendar.')) { await supabase.from('family_members').delete().eq('member_id', me); await reloadFamily(); reload() } }

  if (asMember) return (
    <div className="card family">
      <h3>👨‍👩‍👧 Family sharing</h3>
      <p>You're sharing <b>{asMember.owner_email}</b>'s Satchel. You both see and edit the same children and calendar.</p>
      <button className="btn alt sm" onClick={leave}>Leave this family</button>
    </div>
  )
  return (
    <div className="card family">
      <h3>👨‍👩‍👧 Family sharing</h3>
      <p>Invite your partner, a grandparent or a childminder. Once they accept, you both see and edit the same calendar.</p>
      <ul className="agenda">
        {myMembers.map(m => <li key={m.member_id}><span className="ico">✅</span><div><b>{m.member_email}</b><small>Sharing your calendar</small></div><button className="link" onClick={() => removeMember(m)}>Remove</button></li>)}
        {invitesOut.map(i => <li key={i.id} className="pending"><span className="ico">⏳</span><div><b>{i.invitee_email}</b><small>Waiting for them to sign up and accept</small></div>
          <button className="link" onClick={() => openWhatsApp(inviteText(i.invitee_email))}>💬 Send</button><button className="link" onClick={() => cancelInvite(i)}>Cancel</button></li>)}
      </ul>
      <form className="invite-form" onSubmit={invite}>
        <input type="email" placeholder="their@email.com" value={email} onChange={e => setEmail(e.target.value)} required />
        <button className="btn" disabled={busy}>Invite</button>
      </form>
      {msg && <p className="err" style={{ color: 'inherit' }}>{msg}</p>}
      <small>They need to sign up (or log in) with that exact email address.</small>
    </div>
  )
}
