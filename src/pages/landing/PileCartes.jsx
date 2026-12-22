import { useRef, useState } from 'react'

const CARDS = [
    { front: 'C\'est quoi, l\'effet de test ?', back: 'Se tester sur une notion la fait mieux retenir que la relire.' },
    { front: 'Que montre la courbe de l\'oubli ?', back: 'Ce qui reste en mémoire au fil du temps quand on ne révise pas.' },
    { front: 'Qu\'est-ce que la répétition espacée ?', back: 'Revoir une notion à des intervalles de plus en plus longs.' },
    { front: 'D\'où vient le nom Blocuso ?', back: 'Du blocus : en Belgique, les semaines de révision avant les examens.' },
]
const ALL = CARDS.map((_, i) => i)
const THRESHOLD = 90

// Pile à trier : on retourne la carte, puis on la jette à gauche (à revoir) ou à droite (je savais).
// Une carte « à revoir » repasse sous la pile, comme dans l'app.
function PileCartes() {
    const [queue, setQueue] = useState(ALL)
    const [flipped, setFlipped] = useState(false)
    const [dx, setDx] = useState(0)
    const [dragging, setDragging] = useState(false)
    const [leaving, setLeaving] = useState(0)
    const startX = useRef(null)
    const moved = useRef(false)

    const top = queue[0]

    function sort(direction) {
        if (leaving || top === undefined) return
        setLeaving(direction)
        setTimeout(() => {
            setQueue(([first, ...rest]) => (direction > 0 ? rest : [...rest, first]))
            setFlipped(false)
            setDx(0)
            setLeaving(0)
        }, 280)
    }

    function onPointerDown(e) {
        if (leaving) return
        startX.current = e.clientX
        moved.current = false
        setDragging(true)
        e.currentTarget.setPointerCapture(e.pointerId)
    }

    function onPointerMove(e) {
        if (startX.current === null) return
        const delta = e.clientX - startX.current
        if (Math.abs(delta) > 6) moved.current = true
        setDx(delta)
    }

    function onPointerEnd() {
        if (startX.current === null) return
        startX.current = null
        setDragging(false)
        if (Math.abs(dx) > THRESHOLD) sort(Math.sign(dx))
        else setDx(0)
    }

    const x = leaving ? leaving * 520 : dx
    const intent = leaving || (Math.abs(dx) > THRESHOLD ? Math.sign(dx) : 0)

    return (
        <div className='pile'>
            <div className='pile-stage'>
                {queue.length > 2 && <span className='pile-under pile-under-2' />}
                {queue.length > 1 && <span className='pile-under' />}
                {top === undefined ? (
                    <div className='pile-done'>
                        <p>Pile terminée. Dans l'app, tes cartes ratées reviennent jusqu'à ce que tu les saches.</p>
                        <button className='lp-textlink' onClick={() => setQueue(ALL)}>Reprendre la pile</button>
                    </div>
                ) : (
                    <button
                        key={`${top}-${queue.length}`}
                        className={`carte${dragging ? ' is-dragging' : ''}${flipped ? ' is-flipped' : ''}`}
                        style={{ transform: `translateX(${x}px) rotate(${x / 22}deg)`, opacity: leaving ? 0 : 1 }}
                        onPointerDown={onPointerDown}
                        onPointerMove={onPointerMove}
                        onPointerUp={onPointerEnd}
                        onPointerCancel={onPointerEnd}
                        onClick={() => { if (!moved.current) setFlipped((f) => !f); moved.current = false }}
                    >
                        <span className='carte-inner'>
                            <span className='carte-face' aria-hidden={flipped}>{CARDS[top].front}</span>
                            <span className='carte-face carte-back' aria-hidden={!flipped}>{CARDS[top].back}</span>
                        </span>
                    </button>
                )}
            </div>
            <div className='pile-actions'>
                <button className={`pile-btn pile-again${intent < 0 ? ' is-on' : ''}`} onClick={() => sort(-1)} disabled={top === undefined}>À revoir</button>
                <span aria-live="polite">{queue.length} dans la pile</span>
                <button className={`pile-btn pile-known${intent > 0 ? ' is-on' : ''}`} onClick={() => sort(1)} disabled={top === undefined}>Je savais</button>
            </div>
        </div>
    )
}

export default PileCartes
