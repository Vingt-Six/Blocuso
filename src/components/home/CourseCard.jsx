import './CourseCard.css'
import { formatDate } from '../../api'
import { courseColor } from '../../labels'
import { Icon } from '../ui/Icones'

// Un cours = un cahier : couverture de couleur, étiquette, et la meilleure note en gommette
function CourseCard({ course, onDelete }) {
    const { files, flashcardCount, bestScore } = course

    return (
        <article className='cahier' style={{ '--couv': courseColor(course.id) }}>
            <a className='cahier-lien' href={`#/cours/${course.id}`}>
                <span className='cahier-pages' aria-hidden="true" />
                <span className='cahier-couv'>
                    <span className='cahier-etiquette'>
                        <strong title={course.title}>{course.title}</strong>
                        <span>{files.length} fichier{files.length > 1 ? 's' : ''}, {formatDate(course.createdAt)}</span>
                        {flashcardCount > 0 && <span>{flashcardCount} flashcard{flashcardCount > 1 ? 's' : ''}</span>}
                    </span>
                    {bestScore === null
                        ? <span className='cahier-gommette is-new'>Pas encore testé</span>
                        : <span className='cahier-gommette' title="Meilleur score">{bestScore}%</span>}
                </span>
            </a>
            {onDelete && (
                <button className='cahier-suppr' aria-label={`Supprimer ${course.title}`} title="Supprimer" onClick={() => onDelete(course)}>
                    <Icon name="trash" size={18} />
                </button>
            )}
        </article>
    )
}

export default CourseCard
