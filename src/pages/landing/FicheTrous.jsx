import { useLayoutEffect, useRef, useState } from 'react'
import { Coche, Croix } from '../../components/ui/Fournitures'

// Le cours de démo. Les chaînes sont du texte, les nombres renvoient à un mot surligné.
const WORDS = ['Ebbinghaus', 'au début', 'se tester', 'espacer']
const TEXT = [
    'En 1885, Hermann ', 0, ' publie ses mesures de l\'oubli. Sans révision, on oublie surtout ', 1,
    ', puis de moins en moins vite. Pour retenir longtemps, mieux vaut ', 2,
    ' que relire, et ', 3, ' ses révisions que tout faire la veille.',
]
const TRAY_ORDER = [3, 0, 2, 1]
const EMPTY = [null, null, null, null]

// Un même objet passe de « cours » à « examen » puis à « copie corrigée » :
// les mots surlignés quittent le texte, et le visiteur les remet à leur place.
function FicheTrous({ onScore }) {
    const [started, setStarted] = useState(false)
    const [slots, setSlots] = useState(EMPTY)
    const sheetRef = useRef(null)
    const positions = useRef(new Map())

    const corrected = started && slots.every((w) => w !== null)
    const score = slots.filter((w, i) => w === i).length

    // Fait voyager chaque mot entre son ancienne et sa nouvelle position
    useLayoutEffect(() => {
        const sheet = sheetRef.current
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const origin = sheet.getBoundingClientRect()
        const next = new Map()
        sheet.querySelectorAll('[data-word]').forEach((el) => {
            el.getAnimations().forEach((a) => a.id === 'trajet' && a.cancel())
            const box = el.getBoundingClientRect()
            const pos = { x: box.left - origin.left, y: box.top - origin.top }
            const old = positions.current.get(el.dataset.word)
            next.set(el.dataset.word, pos)
            if (!old || calm) return
            const dx = old.x - pos.x
            const dy = old.y - pos.y
            if (Math.abs(dx) + Math.abs(dy) < 2) return
            el.animate(
                [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
                { id: 'trajet', duration: 520, delay: started ? Number(el.dataset.word) * 35 : 0, fill: 'backwards', easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
            )
        })
        positions.current = next
    }, [started, slots])

    function place(word) {
        const target = slots.indexOf(null)
        const next = slots.map((w, i) => (i === target ? word : w))
        setSlots(next)
        if (!next.includes(null)) onScore(next.filter((w, i) => w === i).length)
    }

    function remove(index) {
        setSlots(slots.map((w, i) => (i === index ? null : w)))
    }

    function restart() {
        setSlots(EMPTY)
        setStarted(false)
        onScore(null)
    }

    function renderSlot(i) {
        const word = slots[i]
        if (!started) return <mark key={i} data-word={i} className='fiche-mark' style={{ '--i': i }}>{WORDS[i]}</mark>
        if (corrected) {
            const right = word === i
            return (
                <span key={i} className={`fiche-answer ${right ? 'is-right' : 'is-wrong'}`}>
                    <span data-word={word} className='fiche-word'>{WORDS[word]}</span>
                    {right ? <Coche /> : <Croix />}
                    {!right && <span className='fiche-fix'>{WORDS[i]}</span>}
                </span>
            )
        }
        return (
            <button
                key={i}
                className={`fiche-slot${slots.indexOf(null) === i ? ' is-next' : ''}`}
                onClick={() => remove(i)}
                disabled={word === null}
                aria-label={word === null ? `Trou ${i + 1}, vide` : `Trou ${i + 1} : ${WORDS[word]}. Retirer ce mot`}
            >
                {word !== null && <span data-word={word} className='fiche-word'>{WORDS[word]}</span>}
            </button>
        )
    }

    return (
        <div className='fiche' ref={sheetRef}>
            <p className='fiche-title'>{started ? 'Examen blanc : la mémoire' : 'Cours : la mémoire'}</p>
            <p className='fiche-text'>
                {TEXT.map((part, k) => (typeof part === 'string' ? <span key={`t${k}`}>{part}</span> : renderSlot(part)))}
            </p>

            <div className='fiche-tray'>
                {!started && (
                    <>
                        <button className='lp-btn lp-btn-ink lp-btn-small' onClick={() => setStarted(true)}>Transformer en examen</button>
                        <span>Lis d'abord, après il y aura des trous.</span>
                    </>
                )}
                {started && !corrected && TRAY_ORDER.filter((w) => !slots.includes(w)).map((w) => (
                    <button key={w} data-word={w} className='fiche-chip' onClick={() => place(w)}>{WORDS[w]}</button>
                ))}
                {corrected && (
                    <>
                        <strong className='fiche-score'>{score} sur 4</strong>
                        <span>{score === 4 ? 'Sans faute, joli.' : 'Tu sais maintenant quoi revoir.'}</span>
                        <button className='lp-textlink' onClick={restart}>Recommencer</button>
                    </>
                )}
            </div>
            <p className='sr-only' aria-live="polite">{corrected ? `Corrigé : ${score} sur 4` : ''}</p>
        </div>
    )
}

export default FicheTrous
