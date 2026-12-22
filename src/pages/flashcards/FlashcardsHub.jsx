import { api } from '../../api'
import { useFetch } from '../../hooks/useFetch'
import { courseColor } from '../../labels'
import { ErrorBanner, PageLoading } from '../../components/ui/ui'
import '../course/CoursePage.css'
import './Flashcards.css'

function FlashcardsHub() {
    const { data: courses, error, loading } = useFetch(api.courses, [])

    if (loading) return <PageLoading />

    return (
        <div className='page'>
            <p className='muted'>Prends une pile et révise. Pas encore de cartes ? L'IA peut les écrire à partir du cours.</p>
            <ErrorBanner error={error} />

            {courses?.length === 0 && (
                <div className='empty-state'>
                    Importe un cours pour que l'IA en fasse des flashcards.
                    <a className='btn btn-primary' href="#/">Importer un cours</a>
                </div>
            )}

            <div className='deck-grid'>
                {courses?.map((c) => (
                    <a key={c.id} className='deck-card' style={{ '--couv': courseColor(c.id) }} href={c.flashcardCount ? `#/flashcards/${c.id}` : `#/cours/${c.id}?type=flashcards`}>
                        <div className={`pile-dessin${c.flashcardCount ? '' : ' is-vide'}`} aria-hidden="true"><span /><span /><span>{c.flashcardCount || '+'}</span></div>
                        <h3>{c.title}</h3>
                        <span className='deck-card-cta'>
                            {c.flashcardCount ? `Réviser ${c.flashcardCount} carte${c.flashcardCount > 1 ? 's' : ''}` : 'Créer les cartes'}
                        </span>
                    </a>
                ))}
            </div>
        </div>
    )
}

export default FlashcardsHub
