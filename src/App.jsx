import { useEffect, useRef, useState } from 'react'
import logo from './logo.png'
import { EMAIL, mailto } from './mailto.js'
import * as c from './content.js'

const NAV = [['About', '#about'], ['Technology', '#technology'], ['Team', '#team'], ['Careers', '#careers'], ['Contact', '#contact']]

function Terrain({ mode }) {
  const canvas = useRef(null), labels = useRef(null), modeRef = useRef(mode)
  const [attempt, setAttempt] = useState(0), [down, setDown] = useState(false)
  modeRef.current = mode
  useEffect(() => {
    const el = canvas.current
    let stop, timer, gone = false
    // A computer short of memory takes the graphics away: show a photo, then try again on a fresh canvas.
    const retry = () => {
      if (gone || timer) return
      stop?.()
      stop = null
      setDown(true)
      if (attempt < 5) timer = setTimeout(() => setAttempt(attempt + 1), 1500 * (attempt + 1))
    }
    el.addEventListener('webglcontextlost', retry)
    // Loaded separately so the text paints before three.js arrives.
    import('./scene.js')
      .then(({ createScene }) => { if (gone || timer) return; stop = createScene(el, labels.current, () => modeRef.current); setDown(false) })
      .catch((e) => { console.warn('3D view unavailable, showing a photo.', e); retry() })
    return () => { gone = true; clearTimeout(timer); el.removeEventListener('webglcontextlost', retry); stop?.() }
  }, [attempt])
  return (
    <div className={down ? 'terrain down' : 'terrain'} aria-hidden="true">
      <canvas key={attempt} ref={canvas} />
      <div className="tags" ref={labels} />
    </div>
  )
}

function Header() {
  const [over, setOver] = useState('')
  const menu = useRef(null)
  useEffect(() => {
    const seen = new Set()
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)
      const top = [...seen].pop()
      setOver(!top ? '' : top.matches('.sapphire') ? 'on-sapphire' : 'on-onyx')
    }, { rootMargin: '-36px 0px -100% 0px' })
    // The bottom margin leaves a one-line probe at the height of the header.
    document.querySelectorAll('.block, .tech, .caption').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return (
    <header className={`header ${over}`}>
      <a href="#home" className="logo"><img src={logo} alt="SKYVONYX, back to top" width="814" height="134" /></a>
      <nav className="links" aria-label="Main">
        {NAV.map(([t, h]) => <a key={h} href={h}>{t}</a>)}
      </nav>
      <button className="menu-button" popoverTarget="menu">Menu</button>
      <nav id="menu" popover="auto" ref={menu} aria-label="Mobile">
        <button popoverTarget="menu" popoverTargetAction="hide">Close</button>
        {NAV.map(([t, h]) => <a key={h} href={h} onClick={() => menu.current.hidePopover()}>{t}</a>)}
      </nav>
    </header>
  )
}

const Lines = ({ of }) => of.map((l) => <span className="line" key={l}><span>{l}</span></span>)

const Items = ({ of, className }) => (
  <div className={className}>
    {of.map(({ title, text }) => <div key={title}><h3>{title}</h3><p>{text}</p></div>)}
  </div>
)

const photo = (name) => `${import.meta.env.BASE_URL}earth/places/${name}.webp`

const Panels = ({ of }) => (
  <div className="panels">
    {of.map(({ title, text, image }) => (
      <article key={title}>
        <img src={photo(image)} alt="" width="1200" height="1000" loading="lazy" />
        <h3>{title}</h3>
        <p>{text}</p>
      </article>
    ))}
  </div>
)

const Plates = ({ of }) => (
  <div className="plates">
    {of.map(({ title, text }) => <div className="plate" key={title}><h3>{title}</h3><p>{text}</p></div>)}
  </div>
)

const Numbers = ({ of }) => (
  <dl className="numbers">
    {of.map(({ value, label }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>
)

function Flight() {
  return (
    <>
      <section id="home" className="shot hero" data-shot="flight">
        <h1><Lines of={['Transforming', 'satellite', 'intelligence']} /></h1>
        <div className="hero-side">
          <p>SKYVONYX builds advanced deep-tech solutions for satellite image labeling and intelligent 2D-to-3D spatial reconstruction.</p>
          <div className="actions">
            <a className="button" href="#technology">View technology</a>
            <a className="button quiet" href="#team">Meet the team</a>
          </div>
        </div>
      </section>
      <div className="descent" data-shot="flight" />
      <div className="descent" data-shot="flight" />
      <section className="shot" data-shot="flight">
        <div className="caption">
          <h2>Satellite image labeling</h2>
          <p>Automated multi-class annotation of high-resolution satellite imagery using transformer-based detection models.</p>
        </div>
      </section>
      <section className="shot" data-shot="flight">
        <div className="caption">
          <h2>2D to 3D reconstruction</h2>
          <p>Neural depth estimation pipelines converting flat imagery into rich 3D spatial models at scale.</p>
        </div>
      </section>
      <section className="shot last" data-shot="flight">
        <div className="caption">
          <h2>Geospatial intelligence</h2>
          <p>Real-time GIS analytics fusing satellite data streams with terrain and atmospheric overlays.</p>
        </div>
        <Numbers of={c.stats} />
      </section>
    </>
  )
}

// Real places seen from orbit; the picture follows whichever point is being read.
function Edges() {
  const [active, setActive] = useState(0)
  const list = useRef(null)
  useEffect(() => {
    const items = [...list.current.children]
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(items.indexOf(e.target))
    }, { rootMargin: '-55% 0px -45% 0px' })
    items.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return (
    <div className="tour">
      <div className="window"><div className="pane">
        {c.edges.map(({ image, place }, i) => (
          <figure key={image} className={i <= active ? 'open' : ''} aria-hidden={i !== active}>
            <img src={photo(image)} alt={`${place}, photographed from orbit`} width="960" height="1120" loading="lazy" />
            <figcaption>{place}</figcaption>
          </figure>
        ))}
      </div></div>
      <div className="stops" ref={list}>
        {c.edges.map(({ title, text }, i) => <div key={title} className={i === active ? 'now' : ''}><h3>{title}</h3><p>{text}</p></div>)}
      </div>
    </div>
  )
}

function About() {
  const text = 'SKYVONYX is a deep-tech startup focused on AI-powered satellite image labeling and 2D-to-3D spatial intelligence systems. We develop scalable technologies that combine artificial intelligence, cloud computing, and geospatial analytics to enable next-generation satellite communication and intelligent data systems.'
  return (
    <section id="about" className="sapphire block">
      <h2 className="display">Pioneering the next frontier</h2>
      <p className="statement">{text}</p>
      <Panels of={c.beliefs} />
      <h2 className="display">The edge that matters</h2>
      <Edges />
    </section>
  )
}

function Technology({ mode, setMode }) {
  const tabs = useRef([])
  const s = c.systems[mode]
  const onKey = (e) => {
    const n = c.systems.length
    const next = { ArrowRight: mode + 1, ArrowDown: mode + 1, ArrowLeft: mode - 1, ArrowUp: mode - 1, Home: 0, End: n - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const i = (next + n) % n
    setMode(i)
    tabs.current[i].focus()
  }
  return (
    <section id="technology" className="tech" data-shot="tech">
      <div className="tech-body">
        <h2 className="display">Built for the intelligence age</h2>
        <div className="tabs" role="tablist" aria-label="Systems" onKeyDown={onKey}>
          {c.systems.map(({ tab }, i) => (
            <button key={tab} ref={(el) => { tabs.current[i] = el }} role="tab" id={`tab-${i}`} aria-controls="system" aria-selected={i === mode} tabIndex={i === mode ? 0 : -1} onClick={() => setMode(i)}>
              <img src={photo(`system-${i}`)} alt="" width="560" height="420" loading="lazy" />
              <span>{tab}</span>
            </button>
          ))}
        </div>
        <div className="system" role="tabpanel" id="system" aria-labelledby={`tab-${mode}`} tabIndex={0} key={mode}>
          <div className="plate brief">
            <h3>{s.title}</h3>
            <p>{s.text}</p>
            <Numbers of={s.metrics.map(([value, label]) => ({ value, label }))} />
          </div>
          <ol>{s.steps.map((t, i) => <li key={t} style={{ '--i': i }}>{t}</li>)}</ol>
        </div>
      </div>
      <div className="layers">
        <h3 className="display">System architecture</h3>
        <ol>{c.layers.map((l, i) => <li key={l} style={{ '--i': i }}><span>{l}</span></li>)}</ol>
      </div>
    </section>
  )
}

function Journey() {
  return (
    <section className="onyx block">
      <Plates of={c.foundations} />
      <div className="journey">
        <div className="journey-head">
          <h2 className="display">The SKYVONYX journey</h2>
          <p>From a bold idea to a pioneering deep-tech company, our story is one of relentless engineering, scientific curiosity, and an unwavering belief in satellite intelligence.</p>
          <Numbers of={c.figures} />
        </div>
        <ol className="timeline">
          {c.timeline.map(({ when, title, text }) => (
            <li key={when}><span className="when">{when}</span><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
      </div>
      <h2 className="display">AI research highlights</h2>
      <Panels of={c.research} />
    </section>
  )
}

function Team() {
  return (
    <section id="team" className="sapphire block">
      <h2 className="display">The people behind SKYVONYX</h2>
      <div className="founders">
      {c.founders.map((f) => (
        <article className="founder plate" key={f.name}>
          <span className="monogram" aria-hidden="true">{f.initials}</span>
          <h3>{f.name}</h3>
          <div>
            <p className="role">{f.role}</p>
            <blockquote>“{f.quote}”</blockquote>
            <ul className="skills">{f.skills.map((s) => <li key={s}>{s}</li>)}</ul>
            <p className="founder-links">
              <a href={f.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${f.name} on LinkedIn`}>LinkedIn</a>
              <a href={`mailto:${f.email}`} aria-label={`Email ${f.name}`}>Email</a>
            </p>
          </div>
        </article>
      ))}
      </div>
    </section>
  )
}

function Careers() {
  return (
    <div id="careers">
      <section className="shot join" data-shot="join">
        <h2 className="display">Building the future of satellite intelligence</h2>
        <div>
          <p>Be part of the team redefining how humanity understands the Earth from orbit.</p>
          <a className="button" href={`mailto:${EMAIL}?subject=${encodeURIComponent('Joining SKYVONYX')}`}>Join SKYVONYX</a>
        </div>
      </section>
      <section className="onyx block night">
        <img src={photo('india-night')} alt="" width="2000" height="1280" loading="lazy" />
        <h2 className="display">Why join us</h2>
        <p className="lead">We’re a remote-first, research-driven team building deep technology for the next era of satellite communication.</p>
        <Items of={c.benefits} className="edges" />
      </section>
    </div>
  )
}

function Contact() {
  const [opened, setOpened] = useState(false)
  const submit = (e) => {
    e.preventDefault()
    location.href = mailto(Object.fromEntries(new FormData(e.currentTarget)))
    setOpened(true)
  }
  return (
    <section id="contact" className="sapphire block contact">
      <div>
        <h2 className="display">Contact SKYVONYX</h2>
        <p className="lead">For enterprise partnerships, licensing, and strategic collaborations, please include your organization’s name and a brief project description in your message.</p>
        <dl className="direct">
          <div><dt>General</dt><dd><a href={`mailto:${EMAIL}`}>{EMAIL}</a></dd></div>
          {c.founders.map((f) => <div key={f.email}><dt>{f.name}, {f.role.toLowerCase()}</dt><dd><a href={`mailto:${f.email}`}>{f.email}</a></dd></div>)}
          <div><dt>Location</dt><dd>Global, remote first</dd></div>
          <div><dt>Response time</dt><dd>Within one business day</dd></div>
        </dl>
      </div>
      <form className="plate" onSubmit={submit}>
        <label>Your name<input name="name" autoComplete="name" required /></label>
        <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
        <label>Company (optional)<input name="company" autoComplete="organization" /></label>
        <label>Message<textarea name="message" rows="5" placeholder="Tell us about your project or inquiry" required /></label>
        <button className="button">Write email</button>
        <p role="status" className="note">
          {opened ? `Your mail app should now be open with the message ready to send. If it isn’t, write to ${EMAIL}.` : 'Opens your mail app with the message filled in.'}
        </p>
      </form>
    </section>
  )
}

export default function App() {
  const [mode, setMode] = useState(0)
  // Light on the glass plates follows the pointer.
  const glow = (e) => {
    const plate = e.target.closest?.('.plate')
    if (!plate) return
    const box = plate.getBoundingClientRect()
    plate.style.setProperty('--x', `${e.clientX - box.left}px`)
    plate.style.setProperty('--y', `${e.clientY - box.top}px`)
  }
  return (
    <>
      <a className="skip" href="#about">Skip to content</a>
      <Terrain mode={mode} />
      <Header />
      <main onPointerMove={glow}>
        <Flight />
        <About />
        <Technology mode={mode} setMode={setMode} />
        <Journey />
        <Team />
        <Careers />
        <Contact />
      </main>
      <footer>
        <img src={logo} alt="SKYVONYX" width="814" height="134" loading="lazy" />
        <div>
          <p>© 2026 SKYVONYX. All rights reserved.</p>
          <p>{c.social.map(([t, h]) => <a key={h} href={h} target="_blank" rel="noopener noreferrer">{t}</a>)}</p>
          <p>Earth imagery and spacecraft models: NASA. Satellite orbits: CelesTrak. Terrain close-ups are computer-generated.</p>
        </div>
      </footer>
    </>
  )
}
