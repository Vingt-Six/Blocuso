import { useState } from 'react'
import './Home.css'
import CourseCard from './CourseCard'
import UploadBox from '../upload/UploadBox'
import { api } from '../../api'
import { useFetch } from '../../hooks/useFetch'
import { ErrorBanner } from '../ui/ui'
import { Gomme, TailleCrayon, Tasse } from '../ui/Fournitures'

const PRESETS = [
    { label: 'un examen blanc', type: 'examen_blanc' },
    { label: 'un QCM', type: 'qcm' },
    { label: 'un vrai ou faux', type: 'vrai_faux' },
    { label: 'des questions ouvertes', type: 'ouvertes' },
    { label: 'un texte à trous', type: 'trous' },
    { label: 'des flashcards', type: 'flashcards' },
]

// Ce qui vaut le plus la peine d'être révisé : le cours le moins réussi sous 80 %,
// sinon un cours jamais testé, sinon le plus ancien score à battre.
function pickNext(courses) {
    const tested = courses.filter((c) => c.bestScore !== null).sort((a, b) => a.bestScore - b.bestScore)
    const fresh = courses.find((c) => c.bestScore === null)
    if (tested[0]?.bestScore < 80) {
        return { course: tested[0], text: `Ton meilleur score y est de ${tested[0].bestScore} %. C'est là que tu as le plus à gagner.`, cta: 'M\'entraîner' }
    }
    if (fresh) return { course: fresh, text: 'Tu ne t\'es pas encore testé dessus. Commence par quelques questions.', cta: 'Faire un premier test' }
    return { course: tested[0], text: `Tu tournes à ${tested[0].bestScore} % partout ou mieux. Un petit rappel, et c'est ancré.`, cta: 'Me tester à nouveau' }
}

function NextUp({ courses }) {
    const { course, text, cta } = pickNext(courses)
    return (
        <section className='suite'>
            <p className='suite-intro'>À revoir en premier</p>
            <h2>{course.title}</h2>
            <p>{text}</p>
            <div className='suite-actions'>
                <a className='btn suite-btn' href={`#/cours/${course.id}`}>{cta}</a>
                {course.flashcardCount > 0 && <a className='suite-lien' href={`#/flashcards/${course.id}`}>Réviser ses {course.flashcardCount} cartes</a>}
            </div>
        </section>
    )
}

function Home() {
    const [preset, setPreset] = useState(null)
    const { data: courses, error } = useFetch(api.courses, [])
    const hasCourses = courses?.length > 0

    return (
        <div className='page accueil'>
            <div className={`accueil-haut${hasCourses ? '' : ' is-seul'}`}>
                <section className='accueil-import'>
                    <UploadBox preset={preset} />
                    <div className='envies' role="group" aria-label="Que faire de ce cours ?">
                        <span>J'aimerais en faire</span>
                        {PRESETS.map((p) => (
                            <button
                                key={p.type}
                                className={preset === p.type ? 'active' : ''}
                                onClick={() => setPreset(preset === p.type ? null : p.type)}
                                aria-pressed={preset === p.type}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                </section>
                {hasCourses && <NextUp courses={courses} />}
            </div>

            <ErrorBanner error={error} />

            {courses?.length === 0 && (
                <section>
                    <h2 className='section-title'>Et ensuite ?</h2>
                    <ol className='debut'>
                        <li><TailleCrayon />Tu choisis le type de test et la difficulté.</li>
                        <li><Tasse />L'IA lit ton cours et écrit les questions, ça prend une à deux minutes.</li>
                        <li><Gomme />Tu réponds, et chaque erreur est expliquée.</li>
                    </ol>
                </section>
            )}

            {hasCourses && (
                <section>
                    <div className='accueil-titre'>
                        <h2 className='section-title'>Tes derniers cahiers</h2>
                        {courses.length > 5 && <a href="#/cours">Voir les {courses.length} cours</a>}
                    </div>
                    <div className='recent-grid'>
                        {courses.slice(0, 5).map((course) => <CourseCard key={course.id} course={course} />)}
                    </div>
                </section>
            )}
        </div>
    )
}

export default Home
