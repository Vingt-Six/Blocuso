import { useEffect } from 'react'
import './PrivacyPage.css'
import { Logo } from '../../components/ui/Logo'

// À tenir à jour : ce texte doit décrire ce que le site fait vraiment.
const RESPONSABLE = 'L\'équipe Blocuso'
const CONTACT = 'contact@blocuso.be'
const MISE_A_JOUR = '23 décembre 2026'

function PrivacyPage() {
    // Le lien est en bas des autres pages : on repart du haut
    useEffect(() => { window.scrollTo(0, 0) }, [])

    return (
        <div className='privacy'>
            <a href="#/" className='privacy-logo' aria-label="Retour à l'accueil de Blocuso"><Logo size={28} /></a>
            <main className='privacy-sheet'>
                <h1>Ce que Blocuso sait de toi</h1>
                <p className='privacy-intro'>
                    Politique de confidentialité, mise à jour le {MISE_A_JOUR}. En bref : tes données servent à
                    faire marcher le site, elles ne sont pas vendues, et il n'y a ni publicité ni traceur.
                </p>

                <h2>Qui est responsable ?</h2>
                <p>
                    {RESPONSABLE}, en Belgique. Pour toute question sur tes données,
                    écris à <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
                </p>

                <h2>Ce qui est enregistré</h2>
                <ul>
                    <li><strong>Ton compte :</strong> ton nom ou pseudo, ton email, ta photo si tu en ajoutes une, et une empreinte de ton mot de passe. Le mot de passe lui-même n'est jamais enregistré.</li>
                    <li><strong>Si tu passes par Google :</strong> ton nom, ton email et l'identifiant de ton compte Google. Blocuso n'a pas accès à tes mails ni à tes fichiers.</li>
                    <li><strong>Tes révisions :</strong> les cours que tu déposes, tes tests, tes réponses, tes résultats et tes flashcards.</li>
                    <li><strong>Tes connexions :</strong> la date et le navigateur utilisé, pour te montrer tes appareils connectés. Ton adresse IP sert aussi, un court moment, à bloquer les essais de mot de passe en série.</li>
                </ul>
                <p>
                    Évite de déposer des documents qui contiennent des informations sensibles ou les données
                    d'autres personnes, comme un dossier de patient vu en stage.
                </p>

                <h2>À quoi ça sert</h2>
                <p>
                    À te fournir le service que tu demandes en créant un compte : préparer tes tests, les corriger
                    et suivre tes progrès. Les données de connexion servent à protéger les comptes et à éviter les
                    abus, ce qui est dans l'intérêt légitime du site.
                </p>

                <h2>Qui y a accès</h2>
                <ul>
                    <li><strong>Les autres étudiants :</strong> non, jamais.</li>
                    <li><strong>Les administrateurs du site :</strong> ils voient ton nom, ton email et ton nombre de cours. Le responsable gère le serveur, il peut donc techniquement accéder au reste, et ne le fait que pour réparer un problème ou répondre à une obligation légale.</li>
                    <li><strong>Anthropic (États-Unis) :</strong> son IA, Claude, reçoit ton cours pour créer les questions et tes réponses ouvertes pour les corriger. Ton nom et ton email ne lui sont pas envoyés, sauf s'ils sont écrits dans ton cours. Selon ses conditions professionnelles, elle n'entraîne pas ses modèles avec ces contenus. Le transfert hors d'Europe est encadré par les clauses types de la Commission européenne. <a href="https://privacy.claude.com" target="_blank" rel="noreferrer">Ses règles de confidentialité</a></li>
                    <li><strong>PulseHeberg (France) :</strong> héberge le serveur où se trouvent le site et tes données.</li>
                    <li><strong>OVHcloud (France) :</strong> envoie les emails du site, comme ton code d'inscription.</li>
                    <li><strong>Google :</strong> seulement si tu choisis de te connecter avec.</li>
                </ul>

                <h2>Combien de temps</h2>
                <ul>
                    <li><strong>Tes cours et ton compte :</strong> jusqu'à ce que tu les supprimes.</li>
                    <li><strong>Un compte jamais confirmé :</strong> environ 48 heures.</li>
                    <li><strong>Les copies de sauvegarde :</strong> après une suppression, tes données peuvent y rester jusqu'à 30 jours, le temps que les anciennes copies soient effacées.</li>
                </ul>

                <h2>Tes droits</h2>
                <p>
                    Tu peux corriger ton nom et supprimer tes cours ou tout ton compte toi-même,
                    dans «&nbsp;Mon compte&nbsp;». Pour recevoir une copie de tes données, corriger autre chose, limiter leur
                    utilisation ou t'y opposer, écris à <a href={`mailto:${CONTACT}`}>{CONTACT}</a> : tu auras une réponse sous un mois.
                </p>
                <p>
                    Si la réponse ne te convient pas, tu peux t'adresser à l'<a href="https://www.autoriteprotectiondonnees.be" target="_blank" rel="noreferrer">Autorité de protection des données</a> en Belgique.
                </p>

                <h2>Cookies</h2>
                <p>
                    Un seul cookie utile : celui qui te garde connecté, 30 jours maximum. La connexion avec Google en
                    ajoute un, le temps de te connecter. Ton navigateur retient aussi si le menu est replié. Rien de
                    tout ça ne te suit ailleurs, c'est pourquoi il n'y a pas de bandeau à accepter.
                </p>

                <h2>Ton âge</h2>
                <p>Il faut avoir au moins 13 ans pour créer un compte.</p>

                <a href="#/" className='btn btn-ghost privacy-back'>Retour au site</a>
            </main>
        </div>
    )
}

export default PrivacyPage
