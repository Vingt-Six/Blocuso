import { useEffect, useRef, useState } from 'react'
import './LandingPage.css'
import { Icon } from '../../components/ui/ui'
import { Logo } from '../../components/ui/Logo'

// ---------- Contenu ----------

const DEMO_QUESTION = {
    text: 'Où se déroule la photosynthèse dans une cellule végétale ?',
    options: ['Dans la mitochondrie', 'Dans le chloroplaste', 'Dans le noyau', 'Dans le ribosome'],
    answer: 1,
    explanation: 'Le chloroplaste contient la chlorophylle, qui capte la lumière pour fabriquer du glucose.',
}

const STEPS = [
    { icon: 'upload', title: 'Dépose ton cours', text: 'Un PDF ou un Word, tel quel. Pas besoin de le remettre au propre.' },
    { icon: 'sparkle', title: "L'IA le lit pour toi", text: 'Elle repère les notions clés et prépare des questions qui collent à ta matière.' },
    { icon: 'check', title: 'Entraîne-toi', text: 'Examen blanc, flashcards, correction détaillée. Tu vois tout de suite ce qui coince.' },
]

const FORMATS = [
    {
        id: 'qcm', label: 'QCM',
        title: 'Quel organite produit l\'énergie de la cellule ?',
        body: ['Le noyau', 'La mitochondrie', 'Le chloroplaste'], good: 1,
    },
    {
        id: 'vf', label: 'Vrai ou faux',
        title: 'La Révolution française débute en 1789.',
        body: ['Vrai', 'Faux'], good: 0,
    },
    {
        id: 'trou', label: 'Texte à trous',
        title: 'La vitesse s\'exprime en mètres par ____ dans le système international.',
        body: ['seconde', 'minute', 'heure'], good: 0,
    },
    {
        id: 'ouverte', label: 'Question ouverte',
        title: 'Explique pourquoi l\'offre baisse quand le prix chute.',
        open: 'Tu rédiges ta réponse, l\'IA la corrige et te dit ce qu\'il manque.',
    },
]

const FLASHCARDS = [
    { front: 'Mitose', back: 'Division d\'une cellule en deux cellules filles identiques.' },
    { front: 'Théorème de Pythagore', back: 'Dans un triangle rectangle : a² + b² = c².' },
    { front: 'Subjonctif', back: 'Mode du doute, du souhait ou de l\'obligation : « il faut que tu viennes ».' },
]

const PERKS = [
    { icon: 'file', title: 'Tes cours, pas des questions génériques', text: 'Chaque question vient de ton document. Rien d\'inventé, rien de hors-sujet.' },
    { icon: 'check', title: 'Une correction qui explique', text: 'Pour chaque erreur, tu sais pourquoi. Tu ne refais pas deux fois la même.' },
    { icon: 'rotate', title: 'Tes points faibles en ligne de mire', text: 'Tes résultats sont gardés : tu vois ce qui progresse et ce qu\'il faut revoir.' },
    { icon: 'lock', title: 'Privé par défaut', text: 'Tes cours restent liés à ton compte. Personne d\'autre n\'y a accès.' },
]

// ---------- Hooks ----------

// Fait apparaître doucement les blocs marqués .reveal quand ils entrent à l'écran
function useReveal(rootRef) {
    useEffect(() => {
        const root = rootRef.current
        const items = root.querySelectorAll('.reveal')
        if (!('IntersectionObserver' in window)) {
            items.forEach((el) => el.classList.add('is-visible'))
            return
        }
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible')
                    observer.unobserve(entry.target)
                }
            })
        }, { root, threshold: 0.15 })
        items.forEach((el) => observer.observe(el))
        return () => observer.disconnect()
    }, [rootRef])
}

// ---------- Morceaux de page ----------

function HeroDemo() {
    const [picked, setPicked] = useState(null)
    const answered = picked !== null
    const isRight = picked === DEMO_QUESTION.answer

    return (
        <div className='lp-demo' aria-label="Exemple de question générée">
            <div className='lp-demo-file'>
                <span className='lp-demo-file-icon'><Icon name="file" size={16} /></span>
                <span className='lp-demo-file-name'>Biologie — chapitre 3.pdf</span>
                <span className='lp-demo-file-status'><Icon name="check" size={14} /> 12 questions</span>
            </div>

            <div className='lp-demo-card'>
                <div className='lp-demo-head'>
                    <span className='lp-badge'>Généré par Blocuso</span>
                    <span className='lp-demo-count'>Question 1 / 12</span>
                </div>
                <p className='lp-demo-question'>{DEMO_QUESTION.text}</p>
                <div className='lp-demo-options' role="group" aria-label="Réponses">
                    {DEMO_QUESTION.options.map((opt, i) => {
                        let state = ''
                        if (answered && i === DEMO_QUESTION.answer) state = 'is-right'
                        else if (answered && i === picked) state = 'is-wrong'
                        return (
                            <button
                                key={opt}
                                className={`lp-option ${state}`}
                                onClick={() => setPicked(i)}
                                disabled={answered}
                                aria-pressed={picked === i}
                            >
                                <span className='lp-option-letter'>{String.fromCharCode(65 + i)}</span>
                                {opt}
                                {state === 'is-right' && <Icon name="check" size={16} />}
                                {state === 'is-wrong' && <Icon name="x" size={16} />}
                            </button>
                        )
                    })}
                </div>
                <div className='lp-demo-feedback' aria-live="polite">
                    {answered ? (
                        <div className={`lp-feedback ${isRight ? 'is-right' : 'is-wrong'}`}>
                            <strong>{isRight ? 'Bien joué !' : 'Pas tout à fait.'}</strong> {DEMO_QUESTION.explanation}
                            <button className='lp-link' onClick={() => setPicked(null)}>Réessayer</button>
                        </div>
                    ) : (
                        <p className='lp-demo-hint'>Vas-y, clique sur une réponse.</p>
                    )}
                </div>
            </div>
        </div>
    )
}

function FormatsShowcase() {
    const [active, setActive] = useState(FORMATS[0].id)
    const [picked, setPicked] = useState(null)
    const format = FORMATS.find((f) => f.id === active)

    function choose(id) {
        setActive(id)
        setPicked(null)
    }

    return (
        <div className='lp-formats reveal'>
            <div className='lp-tabs' role="tablist" aria-label="Types de questions">
                {FORMATS.map((f) => (
                    <button
                        key={f.id}
                        role="tab"
                        aria-selected={active === f.id}
                        className={`lp-tab${active === f.id ? ' is-active' : ''}`}
                        onClick={() => choose(f.id)}
                    >
                        {f.label}
                    </button>
                ))}
            </div>
            <div className='lp-format-card' role="tabpanel" key={format.id}>
                <p className='lp-format-title'>{format.title}</p>
                {format.open ? (
                    <div className='lp-open'>
                        <div className='lp-open-lines'><span /><span /><span /></div>
                        <p className='lp-format-note'><Icon name="sparkle" size={15} /> {format.open}</p>
                    </div>
                ) : (
                    <div className='lp-chips'>
                        {format.body.map((opt, i) => {
                            const state = picked === null ? '' : i === format.good ? 'is-right' : i === picked ? 'is-wrong' : 'is-dim'
                            return (
                                <button key={opt} className={`lp-chip ${state}`} onClick={() => setPicked(i)} disabled={picked !== null}>
                                    {opt}
                                </button>
                            )
                        })}
                    </div>
                )}
            </div>
        </div>
    )
}

function Flashcard({ front, back, index }) {
    const [flipped, setFlipped] = useState(false)
    return (
        <button
            className={`lp-flash reveal${flipped ? ' is-flipped' : ''}`}
            style={{ '--tilt': `${[-4, 2, -2][index % 3]}deg`, '--delay': `${index * 90}ms` }}
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? `${front} : ${back}` : `Flashcard ${front}, cliquer pour retourner`}
        >
            <span className='lp-flash-inner'>
                <span className='lp-flash-face lp-flash-front'>
                    <span className='lp-flash-kicker'>Notion</span>
                    {front}
                    <span className='lp-flash-hint'><Icon name="rotate" size={14} /> Retourne-moi</span>
                </span>
                <span className='lp-flash-face lp-flash-back'>{back}</span>
            </span>
        </button>
    )
}

// ---------- Page ----------

function LandingPage() {
    const rootRef = useRef(null)
    const [scrolled, setScrolled] = useState(false)
    useReveal(rootRef)

    function scrollTo(id) {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    return (
        <div className='lp' ref={rootRef} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 8)}>
            <header className={`lp-nav${scrolled ? ' is-scrolled' : ''}`}>
                <a href="#/" className='lp-nav-logo' aria-label="Blocuso, accueil"><Logo /></a>
                <nav className='lp-nav-links'>
                    <button onClick={() => scrollTo('comment')}>Comment ça marche</button>
                    <button onClick={() => scrollTo('formats')}>Exercices</button>
                    <button onClick={() => scrollTo('pourquoi')}>Pourquoi Blocuso</button>
                </nav>
                <div className='lp-nav-actions'>
                    <a href="#/connexion" className='btn btn-ghost btn-sm'>Se connecter</a>
                    <a href="#/inscription" className='btn btn-primary btn-sm lp-nav-cta'>Commencer</a>
                </div>
            </header>

            <section className='lp-hero'>
                <div className='lp-hero-text'>
                    <span className='lp-eyebrow'><Icon name="sparkle" size={14} /> Ton pote de blocus</span>
                    <h1>
                        Ton cours devient un{' '}
                        <span className='lp-underline'>
                            examen blanc
                            <svg viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">
                                <path d="M4 14 C80 4 200 4 296 10" />
                            </svg>
                        </span>{' '}
                        en 2 minutes.
                    </h1>
                    <p className='lp-lead'>
                        Dépose ton PDF, on s'occupe du reste : QCM, vrai ou faux, questions ouvertes et flashcards,
                        tirés de <em>ton</em> cours, avec une correction qui t'explique tes erreurs.
                    </p>
                    <div className='lp-hero-ctas'>
                        <a href="#/inscription" className='btn btn-primary lp-btn-lg'>
                            Créer mon compte gratuit <Icon name="arrowRight" size={18} />
                        </a>
                        <button className='btn btn-ghost lp-btn-lg' onClick={() => scrollTo('comment')}>
                            Voir comment ça marche
                        </button>
                    </div>
                    <ul className='lp-hero-points'>
                        <li><Icon name="check" size={15} /> PDF et Word acceptés</li>
                        <li><Icon name="check" size={15} /> Connexion avec Google</li>
                        <li><Icon name="check" size={15} /> Tes cours restent privés</li>
                    </ul>
                </div>
                <div className='lp-hero-visual'>
                    <div className='lp-hero-blob' aria-hidden="true" />
                    <div className='lp-hero-paper' aria-hidden="true" />
                    <HeroDemo />
                </div>
            </section>

            <section className='lp-section' id="comment">
                <div className='lp-section-head reveal'>
                    <span className='lp-kicker'>Comment ça marche</span>
                    <h2>Trois étapes, zéro prise de tête.</h2>
                </div>
                <ol className='lp-steps'>
                    {STEPS.map((s, i) => (
                        <li key={s.title} className='lp-step reveal' style={{ '--delay': `${i * 110}ms` }}>
                            <span className='lp-step-num'>{i + 1}</span>
                            <span className='lp-step-icon'><Icon name={s.icon} size={22} /></span>
                            <h3>{s.title}</h3>
                            <p>{s.text}</p>
                        </li>
                    ))}
                </ol>
            </section>

            <section className='lp-section lp-section-alt' id="formats">
                <div className='lp-split'>
                    <div className='lp-section-head lp-section-head-left reveal'>
                        <span className='lp-kicker'>Les exercices</span>
                        <h2>Varie les plaisirs, pas les efforts.</h2>
                        <p>
                            Choisis le type de questions, le nombre et la difficulté. Mélange tout pour un vrai examen blanc,
                            ou cible un format pour t'échauffer. Essaie, c'est cliquable.
                        </p>
                    </div>
                    <FormatsShowcase />
                </div>

                <div className='lp-flash-row'>
                    <div className='lp-section-head lp-section-head-left reveal'>
                        <span className='lp-kicker'>Les flashcards</span>
                        <h2>Les définitions, en mode réflexe.</h2>
                        <p>Blocuso fabrique aussi des flashcards à partir de ton cours. Tu les retournes, tu dis si tu savais, et on insiste sur celles qui coincent.</p>
                    </div>
                    <div className='lp-flash-deck'>
                        {FLASHCARDS.map((c, i) => <Flashcard key={c.front} {...c} index={i} />)}
                    </div>
                </div>
            </section>

            <section className='lp-section' id="pourquoi">
                <div className='lp-section-head reveal'>
                    <span className='lp-kicker'>Pourquoi Blocuso</span>
                    <h2>Réviser malin plutôt que relire dix fois.</h2>
                </div>
                <div className='lp-perks'>
                    {PERKS.map((p, i) => (
                        <div key={p.title} className='lp-perk reveal' style={{ '--delay': `${i * 80}ms` }}>
                            <span className='lp-perk-icon'><Icon name={p.icon} size={20} /></span>
                            <h3>{p.title}</h3>
                            <p>{p.text}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className='lp-final reveal'>
                <h2>Prêt pour ton prochain blocus ?</h2>
                <p>Crée ton compte en quelques secondes et importe ton premier cours.</p>
                <div className='lp-hero-ctas lp-final-ctas'>
                    <a href="#/inscription" className='btn lp-btn-lime lp-btn-lg'>
                        C'est parti <Icon name="arrowRight" size={18} />
                    </a>
                    <a href="#/connexion" className='btn lp-btn-outline lp-btn-lg'>J'ai déjà un compte</a>
                </div>
            </section>

            <footer className='lp-footer'>
                <Logo size={24} />
                <span>Bon blocus !</span>
                <span className='lp-footer-copy'>© {new Date().getFullYear()} Blocuso</span>
            </footer>
        </div>
    )
}

export default LandingPage
