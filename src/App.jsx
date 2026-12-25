import { useEffect, useState } from 'react'
import './App.css'
import Sidebar from './components/sidebar/Sidebar'
import Topbar from './components/topbar/Topbar'
import Home from './components/home/Home'
import CoursesPage from './pages/courses/CoursesPage'
import CoursePage from './pages/course/CoursePage'
import ExamPage from './pages/exam/ExamPage'
import ResultPage from './pages/result/ResultPage'
import ResultsPage from './pages/results/ResultsPage'
import FlashcardsHub from './pages/flashcards/FlashcardsHub'
import FlashcardsPage from './pages/flashcards/FlashcardsPage'
import AuthPage from './pages/auth/AuthPage'
import ForgotPage from './pages/auth/ForgotPage'
import ResetPage from './pages/auth/ResetPage'
import VerifyPage from './pages/auth/VerifyPage'
import LandingPage from './pages/landing/LandingPage'
import PrivacyPage from './pages/privacy/PrivacyPage'
import AccountPage from './pages/account/AccountPage'
import AdminPage from './pages/admin/AdminPage'
import { useAuth } from './auth/context'
import { navigate, useRoute } from './router'

function getPage({ segments, query }, isAdmin) {
    const [section, id] = segments
    switch (section) {
        case undefined:
            return { section: 'home', element: <Home /> }
        case 'cours':
            return id
                ? { section: 'courses', element: <CoursePage key={id} id={id} preset={query.get('type')} />, hideTopbar: true }
                : { section: 'courses', title: 'Mes cours', element: <CoursesPage search={query.get('q') ?? ''} /> }
        case 'examen':
            return { section: 'courses', element: <ExamPage key={id} id={id} />, hideTopbar: true }
        case 'resultat':
            return { section: 'results', element: <ResultPage key={id} id={id} />, hideTopbar: true }
        case 'resultats':
            return { section: 'results', title: 'Mes résultats', element: <ResultsPage /> }
        case 'flashcards':
            return id
                ? { section: 'flashcards', element: <FlashcardsPage key={id} courseId={id} />, hideTopbar: true }
                : { section: 'flashcards', title: 'Flashcards', element: <FlashcardsHub /> }
        case 'compte':
            return { section: 'account', title: 'Mon compte', element: <AccountPage query={query} /> }
        case 'admin':
            return isAdmin
                ? { section: 'admin', title: 'Administration', element: <AdminPage /> }
                : { section: 'home', element: <Home /> }
        default:
            return { section: 'home', element: <Home /> }
    }
}

const AUTH_SECTIONS = ['connexion', 'inscription', 'mot-de-passe-oublie']

function App() {
    const route = useRoute()
    const { status, user, isAdmin, error: sessionError } = useAuth()
    const section = route.segments[0]
    // Gardé d'une page de connexion à l'autre : pas besoin de retaper son email
    const [email, setEmail] = useState('')

    // Connecté mais sur une page de connexion (ex. après Google) : direction l'accueil
    useEffect(() => {
        if (status === 'authenticated' && AUTH_SECTIONS.includes(section)) navigate('/')
    }, [status, section])

    // Lisible par tous, connecté ou non
    if (section === 'confidentialite') return <PrivacyPage />

    if (status === 'loading') {
        return <div className='app-loading'><div className='spinner' /></div>
    }

    // Lien reçu par email : s'ouvre même si ce navigateur est déjà connecté
    if (section === 'nouveau-mot-de-passe') {
        const token = route.query.get('jeton')
        return <ResetPage key={token} token={token} />
    }

    if (status === 'anonymous') {
        // Visiteur sur la racine du site : page d'accueil publique.
        // Une erreur de session (serveur injoignable) s'affiche sur la page de connexion.
        if (section === undefined && !sessionError) return <LandingPage />
        if (section === 'mot-de-passe-oublie') return <ForgotPage email={email} setEmail={setEmail} />
        return (
            <AuthPage
                key={section}
                mode={section === 'inscription' ? 'register' : 'login'}
                errorCode={section === 'connexion' ? route.query.get('erreur') : null}
                info={section === 'connexion' ? route.query.get('info') : null}
                email={email}
                setEmail={setEmail}
            />
        )
    }

    if (!user.emailVerified) return <VerifyPage />

    const page = getPage(route, isAdmin)

    return (
        <>
            <Sidebar active={page.section} isAdmin={isAdmin} />
            <main className='app-main'>
                {!page.hideTopbar && <Topbar title={page.title} />}
                {page.element}
            </main>
        </>
    )
}

export default App
