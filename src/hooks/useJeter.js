import { useRef, useState } from 'react'

const THRESHOLD = 90
const DURATION = 280

// Carte qu'on jette à gauche (-1) ou à droite (1), à la souris, au doigt ou via jeter().
export function useJeter(onThrow, { enabled = true } = {}) {
    const [dx, setDx] = useState(0)
    const [dragging, setDragging] = useState(false)
    const [leaving, setLeaving] = useState(0)
    const startX = useRef(null)
    const moved = useRef(false)

    function jeter(direction) {
        if (leaving) return
        setLeaving(direction)
        setTimeout(() => {
            onThrow(direction)
            setDx(0)
            setLeaving(0)
        }, DURATION)
    }

    function onPointerDown(e) {
        moved.current = false
        if (leaving) return
        startX.current = e.clientX
        setDragging(enabled)
        e.currentTarget.setPointerCapture(e.pointerId)
    }

    function onPointerMove(e) {
        if (startX.current === null) return
        const delta = e.clientX - startX.current
        if (Math.abs(delta) > 6) moved.current = true
        if (enabled) setDx(delta)
    }

    function onPointerEnd(e) {
        if (startX.current === null) return
        startX.current = null
        setDragging(false)
        if (e.type === 'pointerup' && Math.abs(dx) > THRESHOLD) jeter(Math.sign(dx))
        else setDx(0)
    }

    // Un glisser se termine aussi par un « click » : il ne doit pas retourner la carte
    function onTap(callback) {
        return () => {
            if (!moved.current && !leaving) callback()
            moved.current = false
        }
    }

    const x = leaving ? leaving * 520 : dx
    return {
        jeter,
        onTap,
        dragging,
        intent: leaving || (Math.abs(dx) > THRESHOLD ? Math.sign(dx) : 0),
        style: { transform: `translateX(${x}px) rotate(${x / 22}deg)`, opacity: leaving ? 0 : 1 },
        handlers: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd },
    }
}
