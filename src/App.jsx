import { useState, useCallback, useMemo, useRef, useEffect } from 'react'
import LuckyWheel from './LuckyWheel.jsx'
import WinnerModal from './WinnerModal.jsx'
import Confetti from './Confetti.jsx'
import SettingsPanel from './SettingsPanel.jsx'
import { drawByWeight } from './wheel-engine.js'
import { loadSettings, saveSettings, clearSettings } from './storage.js'
import './index.css'

/* 預設設定(首次使用 / 重置時用) */
const DEFAULTS = {
  giftText: 'iPhone 17,玩具車,頭獎,圖書券,現金,神秘禮盒',
  players: 30,
  shares: 3,
  weights: {},
  stock: {},
  history: [],
  muted: false,
  thanksChance: 20, // 多謝參與機率(%)
  thanksEnabled: true, // 多謝參與開關(關閉 = 此格顯示但唔會被抽中)
}

const THX_NAME = '多謝參與'

export default function App() {
  /* ---------- 從 localStorage 讀返設定(只做一次,用於初始化) ---------- */
  const saved = useMemo(() => loadSettings(), [])

  /* ---------- 禮物設定(有儲存值就用儲返嗰啲) ---------- */
  const [giftText, setGiftText] = useState(saved?.giftText ?? DEFAULTS.giftText)
  const [players, setPlayers] = useState(saved?.players ?? DEFAULTS.players)
  const [shares, setShares] = useState(saved?.shares ?? DEFAULTS.shares)

  /* ---------- 數量(庫存):未填 = 無限 ---------- */
  const [stock, setStock] = useState(saved?.stock ?? DEFAULTS.stock)
  const stockOf = (n) => {
    const v = stock[n]
    return (v == null || v === '' || isNaN(v)) ? Infinity : Math.max(0, Math.floor(v))
  }

  const [weights, setWeights] = useState(saved?.weights ?? DEFAULTS.weights)
  const weightOf = (n) => weights[n] ?? 1

  /* ---------- 多謝參與:開關 + 機率(%) ---------- */
  const [thanksChance, setThanksChance] = useState(saved?.thanksChance ?? DEFAULTS.thanksChance)
  const [thanksEnabled, setThanksEnabled] = useState(saved?.thanksEnabled ?? DEFAULTS.thanksEnabled)

  const giftList = useMemo(
    () => giftText.split(/[\n,，、]+/).map((s) => s.trim()).filter(Boolean),
    [giftText],
  )

  /* ---------- 抽獎輪盤:0 存貨嘅禮物保留喺輪盤(機率 0%),
     只係唔會再抽到;剩餘機率按有存貨嘅重新分配;
     個別機率(weight slider)照用,除非有存貨嗰啲全線清零。

     多謝參與係獨立機率:每次抽獎 P% 抽出「多謝參與」,其餘 (1-P)%
     按禮物權重分配 → 換算做輪盤權重 = 禮物總權重 × P/(1-P),
     禮物之間相對比例不變,settings 顯示嘅 % 就係真實中獎率。
     (slider 上限 95%,確保禮物永遠有得抽,唔會除零)

     呢一格恒常顯示喺輪盤 — 即使關閉或 0%(weight 0,唔會被抽中,
     畫面用淺灰表示「唔抽得」);有獎品有存貨先會有實際機率。 */
  const segments = useMemo(() => {
    const all = giftList
    const inStock = all.filter((g) => stockOf(g) > 0)
    const t = inStock.reduce((s, g) => s + weightOf(g), 0)
    const base = all.map((g) => {
      const rem = stockOf(g)
      if (rem <= 0) return { name: g, weight: 0, pct: 0, remaining: rem } // 已派完:留喺輪盤,機率 0
      if (t === 0) return { name: g, weight: 1, pct: 1 / inStock.length, remaining: rem }
      return { name: g, weight: weightOf(g), pct: weightOf(g) / t, remaining: rem }
    })
    if (base.length === 0) return base
    const p = Math.min(0.95, Math.max(0, (thanksChance || 0) / 100))
    const totalW = base.reduce((s, g) => s + g.weight, 0)
    const thxActive = thanksEnabled && p > 0 && totalW > 0
    const thxW = thxActive ? (p / (1 - p)) * totalW : 0
    const allW = totalW + thxW
    return [
      ...base.map((g) => ({ ...g, pct: allW > 0 ? g.weight / allW : 0 })),
      { name: THX_NAME, weight: thxW, pct: allW > 0 ? thxW / allW : 0, remaining: Infinity, isConsolation: true, active: thxActive },
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [giftList, weights, stock, thanksChance, thanksEnabled])

  /* 遊戲結束判斷只睇禮物:獎品派晒 = 收爐(多謝參與格唔算數) */
  const giftSegments = useMemo(() => segments.filter((s) => !s.isConsolation), [segments])

  /* ---------- 抽獎 ---------- */
  const [spinning, setSpinning] = useState(false)
  const [muted, setMuted] = useState(saved?.muted ?? DEFAULTS.muted)
  const [winner, setWinner] = useState(null) // { name, ... }
  const [history, setHistory] = useState(saved?.history ?? DEFAULTS.history)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const wheelSpinRef = useRef(null)

  /* ---------- 設定持久化:任何一個儲存欄位變就寫返 localStorage ---------- */
  useEffect(() => {
    saveSettings({ giftText, players, shares, weights, stock, history, muted, thanksChance, thanksEnabled })
  }, [giftText, players, shares, weights, stock, history, muted, thanksChance, thanksEnabled])

  /* ---------- 重置回預設 ---------- */
  const resetSettings = useCallback(() => {
    setGiftText(DEFAULTS.giftText)
    setPlayers(DEFAULTS.players)
    setShares(DEFAULTS.shares)
    setWeights(DEFAULTS.weights)
    setStock(DEFAULTS.stock)
    setHistory(DEFAULTS.history)
    setMuted(DEFAULTS.muted)
    setThanksChance(DEFAULTS.thanksChance)
    setThanksEnabled(DEFAULTS.thanksEnabled)
    clearSettings()
  }, [])

  /* ---------- 全螢幕 ---------- */
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.().catch(() => {})
    }
  }, [])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  const spin = useCallback(() => {
    if (spinning || segments.length === 0 || !giftSegments.some((s) => s.remaining > 0)) return
    // 先抽 result,再叫輪盤轉去對應格(輪盤畫面均分,落點按真實機率)
    const idx = drawByWeight(segments.map((s) => s.weight))
    setSpinning(true)
    wheelSpinRef.current?.spinTo(idx)
  }, [spinning, segments, giftSegments])

  const onLanded = useCallback((idx) => {
    setSpinning(false)
    const seg = segments[idx]
    if (seg) {
      // 扣庫存:有數量先扣,扣到 0 輪盤會自動少一格 + 機率重計
      // (多謝參與唔係禮物,唔扣)
      if (!seg.isConsolation) {
        setStock((st) => {
          const cur = st[seg.name]
          if (cur == null || cur === '' || isNaN(cur)) return st // 無限數量唔扣
          return { ...st, [seg.name]: Math.max(0, Math.floor(cur) - 1) }
        })
      }
      setWinner({ ...seg, at: Date.now() })
      setHistory((h) => [
        { name: seg.name, at: new Date().toLocaleTimeString('zh-HK'), isConsolation: !!seg.isConsolation },
        ...h,
      ])
    }
  }, [segments])

  const noGifts = giftSegments.length === 0
  const allGivenOut = giftSegments.length > 0 && !giftSegments.some((s) => s.remaining > 0)

  /* ---------- 輪盤手勢(拖轉 / 甩尾)busy 狀態 ---------- */
  const [wheelBusy, setWheelBusy] = useState(false)
  const handleWheelBusy = useCallback((busy) => {
    setWheelBusy(busy)
    // 用家拖住輪盤 = 打斷進行中嘅抽獎 spin
    if (busy) setSpinning(false)
  }, [])

  /* ---------- 畫面:全屏輪盤為主,設定收埋入齒輪 ---------- */
  return (
    <div className="stage fullscreen-mode">
      <div className="bg-blobs" aria-hidden>
        <span /><span /><span />
      </div>

      <LuckyWheel
        ref={wheelSpinRef}
        segments={segments}
        muted={muted}
        onLanded={onLanded}
        onBusyChange={handleWheelBusy}
      />

      <div className="actions floating-actions">
        <button
          className="spin-btn"
          disabled={spinning || wheelBusy || noGifts || allGivenOut}
          onClick={spin}
        >
          {spinning ? '旋轉中…' : noGifts ? '請先添加禮物' : allGivenOut ? '禮物已全部送出' : '開 始 抽 獎'}
        </button>
        <button className="ghost-btn sound-btn" onClick={() => setMuted((m) => !m)}>
          {muted ? '🔇' : '🔊'}
        </button>
      </div>

      {/* 右下角全螢幕 icon */}
      <button
        className="fullscreen-btn"
        onClick={toggleFullscreen}
        title={isFullscreen ? '離開全螢幕' : '進入全螢幕'}
        aria-label={isFullscreen ? '離開全螢幕' : '進入全螢幕'}
      >
        {isFullscreen ? (
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M8 3v5a1 1 0 0 1-1 1H2M21 8h-5a1 1 0 0 1-1-1V3M3 16h5a1 1 0 0 1 1 1v5M16 21h3a2 2 0 0 0 2-2v-3" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
          </svg>
        )}
      </button>

      {/* 右下角齒輪設定 icon */}
      <button
        className="gear-btn"
        onClick={() => setSettingsOpen(true)}
        title="抽獎設定"
        aria-label="開啟抽獎設定"
      >
        <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden>
          <path d="M19.14 12.94a7.07 7.07 0 0 0 .05-.94 7.07 7.07 0 0 0-.05-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 0 0-.61.22L2.65 8.83a.5.5 0 0 0 .12.64l2.03 1.58c-.03.31-.05.62-.05.94 0 .32.02.63.05.94L2.77 14.5a.5.5 0 0 0-.12.64l1.92 3.32c.14.24.42.33.61.22l2.39-.96c.49.38 1.03.7 1.62.94l.36 2.54c.04.24.25.42.5.42h3.84c.25 0 .46-.18.5-.42l-.36-2.54a6.9 6.9 0 0 0 1.62-.94l2.39.96c.24.1.47 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z" />
        </svg>
      </button>

      {/* 設定彈窗 */}
      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        giftText={giftText}
        setGiftText={setGiftText}
        players={players}
        setPlayers={setPlayers}
        shares={shares}
        setShares={setShares}
        segments={segments}
        setWeights={setWeights}
        setStock={setStock}
        history={history}
        thanksChance={thanksChance}
        setThanksChance={setThanksChance}
        thanksEnabled={thanksEnabled}
        setThanksEnabled={setThanksEnabled}
        onReset={resetSettings}
      />

      <WinnerModal
        open={!!winner}
        name={winner?.name}
        isConsolation={!!winner?.isConsolation}
        onClose={() => setWinner(null)}
      />
      {winner && !winner.isConsolation && <Confetti seed={winner.at} />}
    </div>
  )
}