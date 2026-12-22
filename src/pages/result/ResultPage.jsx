import { useState } from 'react'
import './ResultPage.css'
import { api } from '../../api'
import { useFetch } from '../../hooks/useFetch'
import { formatPoints, QUESTION_LABELS } from '../../labels'
import { ErrorBanner, Icon, NoteRonde, PageLoading } from '../../components/ui/ui'

function verdict(percent) {
    if (percent >= 85) return 'Excellent, tu maîtrises ce cours !'
    if (percent >= 65) return 'Bon travail, encore quelques points à revoir.'
    if (percent >= 45) return 'Pas mal, mais certaines notions sont à retravailler.'
    return 'Ce cours mérite une nouvelle révision, tu vas y arriver.'
}

// Note sur 20, au demi-point près
function formatGrade(percent) {
    return String(Math.round(percent / 2.5) / 2).replace('.', ',')
}

function formatAnswer(question, answer) {
    if (answer === null || answer === undefined || answer === '') return 'Pas de réponse'
    if (question.type === 'qcm') return question.options[answer]
    if (question.type === 'vrai_faux') return answer ? 'Vrai' : 'Faux'
    return answer
}

function correctAnswer(question) {
    if (question.type === 'qcm') return question.options[question.correct_index]
    if (question.type === 'vrai_faux') return question.correct_bool ? 'Vrai' : 'Faux'
    if (question.type === 'trou') return question.accepted_answers.join(' / ')
    return question.expected_answer
}

function ResultPage({ id }) {
    const { data: attempt, error, loading } = useFetch(() => api.attempt(id), [id])
    const [onlyMistakes, setOnlyMistakes] = useState(false)

    if (loading) return <PageLoading />
    if (error) return <div className='page'><ErrorBanner error={error} /></div>

    const { exam } = attempt
    const items = exam.questions.map((q, i) => ({ q, r: attempt.results[i], i }))
    const shown = onlyMistakes ? items.filter((it) => it.r.score < 1) : items

    // Points faibles : score moyen par notion, du plus faible au plus fort
    const topics = Object.values(items.reduce((acc, { q, r }) => {
        const key = q.topic || 'Général'
        acc[key] ??= { topic: key, score: 0, count: 0 }
        acc[key].score += r.score
        acc[key].count += 1
        return acc
    }, {}))
        .map((t) => ({ ...t, percent: Math.round((t.score / t.count) * 100) }))
        .sort((a, b) => a.percent - b.percent)

    return (
        <div className='page'>
            <a href={`#/cours/${attempt.courseId}`} className='page-back'><Icon name="back" size={16} /> {attempt.courseTitle ?? 'Retour au cours'}</a>

            <section className='feuille result-hero'>
                <NoteRonde percent={attempt.percent}>{formatGrade(attempt.percent)}/20</NoteRonde>
                <div className='result-hero-text'>
                    <p className='exam-type'>{exam.title}</p>
                    <h1>{verdict(attempt.percent)}</h1>
                    <p className='muted'>
                        {formatPoints(attempt.points)} points sur {attempt.total}, soit {attempt.percent} %
                        {attempt.durationSeconds ? `, en ${Math.max(1, Math.round(attempt.durationSeconds / 60))} min` : ''}
                    </p>
                    <div className='result-actions'>
                        <a className='btn btn-primary' href={`#/examen/${exam.id}`}><Icon name="rotate" size={16} /> Refaire ce test</a>
                        <a className='btn btn-ghost' href={`#/cours/${attempt.courseId}`}>Générer un autre test</a>
                    </div>
                </div>
            </section>

            {topics.length > 1 && (
                <section>
                    <h2 className='section-title'>Notion par notion</h2>
                    <p className='panel-sub'>Ce qui t'a coûté le plus de points est en haut.</p>
                    <ul className='topic-list'>
                        {topics.map((t) => (
                            <li key={t.topic}>
                                <span className='topic-name'>{t.topic}</span>
                                <div className='topic-bar'><div style={{ width: `${t.percent}%` }} className={t.percent < 50 ? 'weak' : ''} /></div>
                                <span className='topic-percent'>{t.percent}%</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <section>
                <div className='review-header'>
                    <h2 className='section-title'>Correction</h2>
                    <div className='segmented'>
                        <button className={!onlyMistakes ? 'active' : ''} onClick={() => setOnlyMistakes(false)}>Tout</button>
                        <button className={onlyMistakes ? 'active' : ''} onClick={() => setOnlyMistakes(true)}>Mes erreurs</button>
                    </div>
                </div>

                {shown.length === 0 && <div className='empty-state'>Aucune erreur, bravo !</div>}

                <ol className='review-list'>
                    {shown.map(({ q, r, i }) => {
                        const status = r.score >= 1 ? 'correct' : r.score > 0 ? 'partial' : 'wrong'
                        return (
                            <li key={i} className={`review-card ${status}`}>
                                <div className='review-top'>
                                    <span className='review-status'>
                                        <Icon name={status === 'wrong' ? 'x' : 'check'} size={16} />
                                        Question {i + 1}
                                    </span>
                                    <span className='question-badge'>{QUESTION_LABELS[q.type]}</span>
                                    {q.type === 'ouverte' && <span className='review-points'>{Math.round(r.score * 10) / 10} / 1</span>}
                                </div>
                                <p className='review-question'>{q.question}</p>

                                <div className='review-answers'>
                                    <div>
                                        <span className='field-label'>Ta réponse</span>
                                        <p className='review-yours'>{formatAnswer(q, r.answer)}</p>
                                    </div>
                                    {status !== 'correct' || q.type === 'ouverte' ? (
                                        <div>
                                            <span className='field-label'>{q.type === 'ouverte' ? 'Réponse attendue' : 'Bonne réponse'}</span>
                                            <p className='review-correct'>{correctAnswer(q)}</p>
                                        </div>
                                    ) : null}
                                </div>

                                {r.feedback && <p className='review-feedback'><strong>Correcteur :</strong> {r.feedback}</p>}
                                {q.explanation && <p className='review-explanation'>{q.explanation}</p>}
                            </li>
                        )
                    })}
                </ol>
            </section>
        </div>
    )
}

export default ResultPage
