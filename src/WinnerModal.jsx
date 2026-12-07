import { useEffect, useMemo } from 'react'

/* 多謝參與時隨機彈一句,添啲娛樂性 */
const CONSOLATION_PHRASES = [
  '下次一定！',
  '獎運存貨中，請再接再厲 ✨',
  '多謝支持，掌聲鼓勵 👏',
  '差一格咋，下次輪到你！',
  '平安是福 😌',
]

export default function WinnerModal({ open, name, isConsolation, onClose }) {
  /* 每次開 modal 抽一句(key = open + name) */
  const phrase = useMemo(
    () => CONSOLATION_PHRASES[Math.floor(Math.random() * CONSOLATION_PHRASES.length)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, name],
  )

  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => onClose?.(), isConsolation ? 3600 : 4800)
    return () => clearTimeout(t)
  }, [open, onClose, name, isConsolation])

  if (!open) return null
  return (
    <div className="modal-backdrop" onClick={() => onClose?.()}>
      <div className={isConsolation ? 'modal-card consolation' : 'modal-card'} onClick={(e) => e.stopPropagation()}>
        <div className="modal-emote">{isConsolation ? '🙏' : '🏆'}</div>
        {isConsolation ? (
          <>
            <h2>多 謝 參 與</h2>
            <div className="modal-phrase">{phrase}</div>
          </>
        ) : (
          <>
            <h2>恭 喜 中 獎</h2>
            <div className="modal-prize">{name}</div>
          </>
        )}
        <button className="modal-close" onClick={() => onClose?.()}>關閉</button>
      </div>
    </div>
  )
}
