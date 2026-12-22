import '../course/CoursePage.css'
import './ResultsPage.css'
import { api, formatDate } from '../../api'
import { formatPoints } from '../../labels'
import { useFetch } from '../../hooks/useFetch'
import { ErrorBanner, NoteRonde, PageLoading } from '../../components/ui/ui'

// Les derniers tests, du plus ancien au plus récent, reliés au crayon
function Progress({ attempts }) {
    const recent = attempts.slice(0, 12).reverse()
    const x = (i) => 24 + (i * 552) / (recent.length - 1)
    const y = (percent) => 142 - percent * 1.12
    const last = recent.at(-1)
    return (
        <figure className='progres'>
            <figcaption>Tes {recent.length} derniers tests</figcaption>
            <svg viewBox="0 0 640 160" role="img" aria-label={`Scores du plus ancien au plus récent : ${recent.map((a) => `${a.percent} %`).join(', ')}`}>
                <path className='progres-moitie' d={`M12 ${y(50)}H588`} />
                <text x="594" y={y(50) + 5} className='progres-repere'>50 %</text>
                <polyline points={recent.map((a, i) => `${x(i)},${y(a.percent)}`).join(' ')} />
                {recent.map((a, i) => (
                    <circle key={a.id} cx={x(i)} cy={y(a.percent)} r={a === last ? 8 : 5}>
                        <title>{`${a.examTitle ?? 'Test supprimé'} : ${a.percent} %`}</title>
                    </circle>
                ))}
            </svg>
        </figure>
    )
}

function ResultsPage() {
    const { data: attempts, error, loading } = useFetch(api.attempts, [])

    if (loading) return <PageLoading />

    const average = attempts?.length
        ? Math.round(attempts.reduce((sum, a) => sum + a.percent, 0) / attempts.length)
        : null

    return (
        <div className='page'>
            <ErrorBanner error={error} />

            {attempts?.length > 0 && (
                <section className='bilan'>
                    <p>
                        {attempts.length} test{attempts.length > 1 ? 's' : ''} passé{attempts.length > 1 ? 's' : ''},{' '}
                        <mark>{average} % en moyenne</mark>.
                        Ton record : {Math.max(...attempts.map((a) => a.percent))} %.
                    </p>
                    {attempts.length > 1 && <Progress attempts={attempts} />}
                </section>
            )}

            {attempts?.length === 0 ? (
                <div className='empty-state'>
                    Tu n'as encore passé aucun test.
                    <a className='btn btn-primary' href="#/">Importer un cours</a>
                </div>
            ) : (
                <ul className='exam-list'>
                    {attempts?.map((a) => (
                        <li key={a.id}>
                            <a className='exam-row result-row' href={`#/resultat/${a.id}`}>
                                <div className='exam-row-main'>
                                    <span className='exam-row-title'>{a.examTitle ?? 'Test supprimé'}</span>
                                    <span className='exam-row-meta'>{a.courseTitle}, {a.typeLabel}, le {formatDate(a.createdAt)}</span>
                                </div>
                                <span className='muted result-row-points'>{formatPoints(a.points)} sur {a.total}</span>
                                <NoteRonde percent={a.percent} />
                            </a>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

export default ResultsPage
