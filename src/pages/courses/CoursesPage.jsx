import { useState } from 'react'
import './CoursesPage.css'
import CourseCard from '../../components/home/CourseCard'
import UploadBox from '../../components/upload/UploadBox'
import { api } from '../../api'
import { useFetch } from '../../hooks/useFetch'
import { ConfirmModal, ErrorBanner, Icon, PageLoading } from '../../components/ui/ui'

function normalize(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

function CoursesPage({ search }) {
    const { data: courses, error, loading, setData } = useFetch(api.courses, [])
    const [toDelete, setToDelete] = useState(null)
    const [showUpload, setShowUpload] = useState(false)
    const [actionError, setActionError] = useState(null)

    const visible = courses?.filter((c) => normalize(c.title).includes(normalize(search)))

    async function confirmDelete() {
        const course = toDelete
        setToDelete(null)
        try {
            await api.deleteCourse(course.id)
            setData((list) => list.filter((c) => c.id !== course.id))
        } catch (err) {
            setActionError(err)
        }
    }

    return (
        <div className='page'>
            <div className='courses-toolbar'>
                <p className='muted'>
                    {search
                        ? <>Résultats pour « {search} ». <a href="#/cours">Tout afficher</a></>
                        : 'Ouvre un cahier pour t\'entraîner ou revoir tes flashcards.'}
                </p>
                <button className='btn btn-primary' onClick={() => setShowUpload(!showUpload)}>
                    <Icon name={showUpload ? 'x' : 'plus'} size={16} /> {showUpload ? 'Fermer' : 'Nouveau cours'}
                </button>
            </div>

            {showUpload && <div className='courses-upload'><UploadBox /></div>}

            <ErrorBanner error={error || actionError} />
            {loading && <PageLoading />}

            {visible?.length === 0 && (
                <div className='empty-state'>
                    {search ? 'Aucun cours ne correspond à ta recherche.' : "Tu n'as encore importé aucun cours."}
                </div>
            )}

            <div className='recent-grid'>
                {visible?.map((course) => (
                    <CourseCard key={course.id} course={course} onDelete={setToDelete} />
                ))}
            </div>

            {toDelete && (
                <ConfirmModal
                    title="Supprimer ce cours ?"
                    message={`« ${toDelete.title} » sera supprimé avec ses tests, ses résultats et ses flashcards.`}
                    onConfirm={confirmDelete}
                    onCancel={() => setToDelete(null)}
                />
            )}
        </div>
    )
}

export default CoursesPage
