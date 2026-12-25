import { useRef, useState } from 'react'
import './LandingPage.css'
import { Logo } from '../../components/ui/Logo'
import FicheTrous from './FicheTrous'
import PileCartes from './PileCartes'
import { Carnet, Coche, Croix, Gomme, Rond, TailleCrayon, Tasse, Trombone } from '../../components/ui/Fournitures'

// Accueil public : la promesse et l'inscription d'abord, puis des exercices à essayer
// sur place. Les réponses du visiteur lui donnent une note à la fin.
// NB : la police des titres n'a pas de lettres accentuées, les textes en
// --font-display sont donc choisis sans accents.

const REMARKS = [
    { id: 'a', text: 'Bonne idée de départ : l\'oubli est bien le cœur du sujet.' },
    { id: 'b', text: 'Trop vague. Le cours dit quand on oublie le plus : au début.' },
    { id: 'c', text: 'Il manque la solution : espacer les révisions et se tester.' },
]

const STEPS = [
    { Objet: Trombone, title: 'Dépose ton cours', text: 'PDF, Word, texte ou photos de tes notes.' },
    { Objet: TailleCrayon, title: 'Choisis ton examen', text: 'Types de questions, nombre et difficulté.' },
    { Objet: Tasse, title: 'Bois un café', text: 'L\'IA lit ton cours et prépare les questions.' },
    { Objet: Gomme, title: 'Efface tes lacunes', text: 'Chaque erreur est expliquée, tu sais quoi revoir.' },
]

const FAQ = [
    { q: 'Quels fichiers je peux déposer ?', a: 'Des PDF, des documents Word, du texte et des photos. Jusqu\'à 10 fichiers par cours, 15 Mo et 50 pages maximum.' },
    { q: 'Quels types de questions ?', a: 'QCM, vrai ou faux, texte à trous, questions ouvertes, ou un examen blanc qui mélange tout. Et des flashcards.' },
    { q: 'Les questions viennent vraiment de mon cours ?', a: 'Oui, l\'IA a pour consigne de ne poser que des questions vérifiables dans ton cours. Elle peut quand même se tromper : en cas de doute, ton cours a raison.' },
    { q: 'Qui peut voir mes cours ?', a: 'Ils sont liés à ton compte, les autres étudiants n\'y ont pas accès. Pour créer les questions, ils sont envoyés à Claude, l\'IA d\'Anthropic.' },
]

function VraiFaux({ answer, onAnswer }) {
    const [origin, setOrigin] = useState('50% 50%')
    const answered = answer !== null

    function choose(value, e) {
        const box = e.currentTarget.parentElement.getBoundingClientRect()
        const button = e.currentTarget.getBoundingClientRect()
        // Au clavier, clientX vaut 0 : on part alors du centre du bouton
        const x = e.clientX || button.left + button.width / 2
        const y = e.clientY || button.top + button.height / 2
        setOrigin(`${x - box.left}px ${y - box.top}px`)
        onAnswer(value)
    }

    return (
        <section className='vf'>
            <div>
                <p className='vf-consigne'>Vrai ou faux ?</p>
                <h2>Relire son cours trois fois suffit pour le retenir.</h2>
            </div>
            <div className='vf-zone'>
                <button className='vf-half' onClick={(e) => choose(true, e)} disabled={answered}>Vrai</button>
                <button className='vf-half vf-half-faux' onClick={(e) => choose(false, e)} disabled={answered}>Faux</button>
                {answered && (
                    <div className='vf-reveal' style={{ '--origin': origin }} role="status">
                        <p className={`vf-verdict${answer ? '' : ' is-bon'}`}>
                            {answer ? <Croix /> : <Coche />}
                            {answer ? 'Eh non, c\'est faux.' : 'Bien vu, c\'est faux.'}
                        </p>
                        <dl className='vf-traits'>
                            <div style={{ '--part': 0.56 }}>
                                <dt>Ceux qui se sont testés</dt>
                                <dd><span className='vf-trait' />56 %</dd>
                            </div>
                            <div style={{ '--part': 0.42 }}>
                                <dt>Ceux qui ont relu</dt>
                                <dd><span className='vf-trait vf-trait-pale' />42 %</dd>
                            </div>
                        </dl>
                        <p className='vf-source'>
                            Part d'un texte encore retenue une semaine plus tard (étude de Roediger et Karpicke, 2006).{' '}
                            <button className='lp-textlink' onClick={() => onAnswer(null)}>Répondre à nouveau</button>
                        </p>
                    </div>
                )}
            </div>
        </section>
    )
}

function CopieCorrigee() {
    const [active, setActive] = useState(null)

    function passage(id, children) {
        return (
            <span
                role="button"
                tabIndex={0}
                className={`copie-passage${id === 'a' ? ' is-bon' : ''}${active === id ? ' is-active' : ''}`}
                onMouseEnter={() => setActive(id)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(id)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(id)}
                aria-describedby={`remarque-${id}`}
            >
                {children}
            </span>
        )
    }

    return (
        <section className='copie'>
            <div className='copie-intro'>
                <h2>Une correction qui dit pourquoi.</h2>
                <p>Aux questions ouvertes, tu écris avec tes mots. L'IA compare ta réponse à ton cours et te montre ce qui manque.</p>
            </div>
            <div className='copie-feuille'>
                <div className='copie-reponse'>
                    <p className='copie-question'>Pourquoi réviser seulement la veille ne suffit-il pas ?</p>
                    <p className='copie-texte'>
                        {passage('a', 'Parce qu\'on oublie ce qu\'on a appris.')}{' '}
                        {passage('b', 'Au bout d\'un moment il ne reste plus grand-chose,')}{' '}
                        {passage('c', 'donc il faut travailler plus.')}
                    </p>
                    <p className='copie-exemple'>Exemple de réponse d'étudiant</p>
                </div>
                <ul className='copie-marge'>
                    {REMARKS.map((r) => (
                        <li key={r.id} id={`remarque-${r.id}`} className={active === r.id ? 'is-active' : active ? 'is-dim' : ''}>{r.text}</li>
                    ))}
                    <li className='copie-points'>0,5 / 1</li>
                </ul>
            </div>
        </section>
    )
}

function Note({ trous, vf, onBack }) {
    const blank = trous === null && vf === null
    const complete = trous !== null && vf !== null
    const grade = ((trous ?? 0) + (vf === false ? 1 : 0)) * 4

    let remark = 'C\'est exactement à ça que sert un examen blanc. Essaie avec un vrai cours.'
    if (blank) remark = 'Crée ton compte, dépose un premier cours et passe ton premier examen blanc.'
    else if (!complete) remark = 'Il te reste une question plus haut. Ou passe directement à ton cours.'
    else if (grade === 20) remark = 'Sans faute. Avec ton propre cours, ce sera moins facile.'
    else if (grade >= 12) remark = 'Joli. Voyons ce que ça donne avec ton propre cours.'

    return (
        <section className='note'>
            <div className='note-chiffre' aria-label={blank ? 'Pas encore de note' : `Ta note : ${grade} sur 20`}>
                <Rond key={blank ? 'vide' : grade} />
                <span aria-hidden="true">{blank ? '?' : grade}/20</span>
            </div>
            <div className='note-suite'>
                <h2>{blank ? 'Et toi, tu aurais combien ?' : 'Voici ta note.'}</h2>
                <p>{remark}</p>
                <div className='note-actions'>
                    <a href="#/inscription" className='lp-btn lp-btn-ink'>Créer mon compte</a>
                    {!complete && <button className='lp-textlink' onClick={onBack}>{blank ? 'Répondre aux questions' : 'Finir l\'examen'}</button>}
                </div>
            </div>
        </section>
    )
}

function LandingPage() {
    const topRef = useRef(null)
    const [trous, setTrous] = useState(null)
    const [vf, setVf] = useState(null)

    // Pas d'ancres #section : le hash sert au routage de l'app
    function goTo(selector) {
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        topRef.current.querySelector(selector).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
    }

    return (
        <div className='lp' ref={topRef}>
            <header className='lp-nav'>
                <a href="#/" aria-label="Blocuso, accueil"><Logo /></a>
                <nav aria-label="Navigation">
                    <button className='lp-nav-link lp-nav-section' onClick={() => goTo('.etapes')}>Comment ça marche</button>
                    <button className='lp-nav-link lp-nav-section' onClick={() => goTo('.vf')}>Essayer</button>
                    <button className='lp-nav-link lp-nav-section' onClick={() => goTo('.faq')}>Questions</button>
                    <a href="#/connexion" className='lp-nav-link'>Se connecter</a>
                    <a href="#/inscription" className='lp-btn lp-btn-ink lp-btn-small'>S'inscrire</a>
                </nav>
            </header>

            <main>
                <section className='lp-hero'>
                    <div className='lp-hero-texte'>
                        <h1>Ton cours devient un examen blanc en 2 minutes.</h1>
                        <p>
                            Dépose ton cours : Blocuso en tire des questions et des flashcards,
                            corrige tes réponses et te montre quoi revoir.
                        </p>
                        <div className='lp-hero-actions'>
                            <a href="#/inscription" className='lp-btn lp-btn-main'>Créer mon compte</a>
                            <button className='lp-textlink' onClick={() => goTo('.etapes')}>Comment ça marche</button>
                        </div>
                    </div>
                    <FicheTrous onScore={setTrous} />
                </section>

                <section className='etapes'>
                    <h2>Comment ton cours devient un examen.</h2>
                    <ol>
                        {STEPS.map(({ Objet, title, text }) => (
                            <li key={title}>
                                <span className='etape-objet'><Objet /></span>
                                <h3>{title}</h3>
                                <p>{text}</p>
                            </li>
                        ))}
                    </ol>
                </section>

                <VraiFaux answer={vf} onAnswer={setVf} />

                <section className='cartes'>
                    <div className='cartes-texte'>
                        <h2>Retourne, trie, recommence.</h2>
                        <p>Ton cours donne aussi des flashcards. Clique pour retourner la carte, puis jette-la à droite si tu savais, à gauche si elle doit revenir.</p>
                    </div>
                    <PileCartes />
                </section>

                <CopieCorrigee />

                <section className='faq'>
                    <div className='faq-titre'>
                        <Carnet />
                        <h2>Avant de te lancer.</h2>
                    </div>
                    <div>
                        {FAQ.map(({ q, a }) => (
                            <details key={q}>
                                <summary>{q}</summary>
                                <p>{a}</p>
                            </details>
                        ))}
                    </div>
                </section>

                <Note trous={trous} vf={vf} onBack={() => goTo(trous === null ? '.lp-nav' : '.vf')} />
            </main>

            <footer className='lp-footer'>
                <span>Blocuso, {new Date().getFullYear()}</span>
                <span>Bon blocus !</span>
                <a href="#/confidentialite">Confidentialité</a>
                <a href="#/connexion">Se connecter</a>
            </footer>
        </div>
    )
}

export default LandingPage
