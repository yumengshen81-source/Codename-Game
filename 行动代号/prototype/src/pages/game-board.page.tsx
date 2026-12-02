import { useEffect } from 'react'
import { useGameBoardStore } from '../stores/game-board.store'
import { goTo } from '../services/navigate'
import { Icons } from '@components/icons'
import { maxGuesses, type Team } from '../utils/game-logic'

export default function GameBoardPage() {
  const s = useGameBoardStore()

  useEffect(() => {
    s.initData()
  }, [])

  useEffect(() => {
    if (s.snapshot?.room.status === 'finished') {
      goTo('result')
    }
  }, [s.snapshot?.room.status])

  const snapshot = s.snapshot
  const room = snapshot?.room
  const cards = snapshot?.cards ?? []
  const me = snapshot?.players.find(player => player.user_id === snapshot.myUserId)
  const myTeam = me?.team
  const isLeader = me?.is_leader ?? false
  const currentTurn = room?.turn_team ?? 'red'
  const clues = snapshot?.clues ?? []
  const activeClue = [...clues].reverse().find(clue => !clue.ended_at)
  const teamTotal = (team: Team) => room?.starting_team === team ? 9 : room?.starting_team ? 8 : 0
  const revealedCount = (team: Team) => cards.filter(card => card.revealed && card.belong === team).length
  const redLeft = teamTotal('red') - revealedCount('red')
  const blueLeft = teamTotal('blue') - revealedCount('blue')
  const guessesLeft = activeClue ? maxGuesses(activeClue.number) - activeClue.guesses_made : 0

  const submitClue = () => {
    if (!s.clueWord || !s.clueNum) return
    void s.publishClue()
  }

  const endTurn = () => {
    void s.stopGuessing()
  }

  if (s.locked) {
    return (
      <div className="min-h-[100dvh] bg-surface-base flex flex-col items-center justify-center p-comfortable text-center">
        <p className="text-body font-bold text-text-muted">请把屏幕交给</p>
        <h1 className={`text-display font-black mt-snug ${s.handoff?.teamLabel === '蓝队' ? 'text-brand-secondary' : 'text-brand-primary'}`}>
          {s.handoff ? `${s.handoff.teamLabel}${s.handoff.roleLabel}` : '下一位玩家'}
        </h1>
        <p className="text-h2 font-black mt-tight">{s.handoff?.name}</p>
        <p className="max-w-sm text-body font-bold text-text-muted mt-comfortable">{s.handoff?.hint}</p>
        <button
          onClick={s.unlock}
          disabled={!s.handoff}
          className="w-full max-w-sm mt-section bg-border-strong text-white py-snug rounded-lg border-2 border-border-strong shadow-solid font-bold text-h3 disabled:opacity-40"
        >
          我已接过屏幕
        </button>
        {s.error && <p className="mt-snug text-brand-primary font-bold">{s.error}</p>}
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] bg-surface-base flex flex-col p-snug relative">
      {/* Header */}
      <div className="flex justify-between items-center mb-snug bg-surface-card p-tight rounded-md border-2 border-border-strong shadow-solid-sm">
        <div className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${currentTurn === 'red' ? 'bg-brand-primary' : 'bg-brand-secondary'}`} />
          <span className="font-bold text-body">{currentTurn === 'red' ? '红队' : '蓝队'}回合</span>
        </div>
        <div className="flex gap-4 font-bold">
          <span className="text-brand-primary">红剩 {redLeft}</span>
          <span className="text-brand-secondary">蓝剩 {blueLeft}</span>
        </div>
      </div>

      {me && (
        <div className="mb-snug text-center text-caption font-bold text-text-muted">
          {myTeam === 'red' ? '红队' : '蓝队'}{isLeader ? '间谍领袖' : '接线员'}
          {room?.starting_team ? (room.starting_team === myTeam ? ' · 先手 9 词' : ' · 后手 8 词') : ''}
        </div>
      )}

      {/* Clue Area */}
      {activeClue && (
        <div className="mb-snug bg-white border-2 border-border-strong p-snug rounded-lg shadow-solid text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-brand-primary to-brand-secondary" />
          <div className="text-caption text-text-muted font-bold mb-1">间谍领袖的线索：</div>
          <div className="text-h2 font-black text-text-primary tracking-tight">{activeClue.word} <span className="text-brand-primary">× {activeClue.number}</span></div>
          {!isLeader && <div className="text-caption text-text-muted mt-1">还可猜 {guessesLeft} 张，猜中己方才能继续</div>}
        </div>
      )}

      {s.loading && <div className="text-center font-bold py-section">正在同步棋盘…</div>}
      {s.error && <div className="mb-tight bg-brand-primary/10 border border-brand-primary text-brand-primary rounded-md p-tight font-bold text-caption">{s.error}</div>}

      {/* Board */}
      <div className="flex-1">
        <div className="grid grid-cols-5 gap-1.5 h-full auto-rows-fr">
          {cards.map((c, i) => {
            const isRevealed = c.revealed

            let bg = 'bg-surface-card'
            let color = 'text-text-primary'
            let border = 'border-border-strong'
            let shadow = 'shadow-solid'

            if ((isLeader || isRevealed) && c.belong !== 'unknown') {
              if (c.belong === 'red') {
                bg = 'bg-brand-primary'
                color = 'text-white'
                border = 'border-brand-primary'
                shadow = 'shadow-[2px_2px_0px_hsl(var(--color-brand-primary-hover))]'
              } else if (c.belong === 'blue') {
                bg = 'bg-brand-secondary'
                color = 'text-white'
                border = 'border-brand-secondary'
                shadow = 'shadow-[2px_2px_0px_hsl(var(--color-brand-secondary-hover))]'
              } else if (c.belong === 'forbidden') {
                bg = 'bg-border-strong'
                color = 'text-brand-primary'
                border = 'border-brand-primary'
                shadow = 'shadow-[2px_2px_0px_hsl(var(--color-brand-primary))]'
              } else {
                bg = 'bg-surface-raised'
                color = 'text-text-primary'
                border = 'border-border-strong'
                shadow = 'shadow-solid'
              }
            }

            // Pseudo-random rotation based on index
            const rot = i % 2 === 0 ? '-rotate-1' : (i % 3 === 0 ? 'rotate-2' : 'rotate-0')

            return (
              <button
                key={c.id}
                onClick={() => void s.reveal(c.position)}
                disabled={isLeader || isRevealed || currentTurn !== myTeam || !activeClue || s.actionLoading}
                className={`relative flex items-center justify-center rounded-sm border-2 ${border} ${bg} ${color} ${shadow} ${rot} transition-all active:translate-y-[2px] active:translate-x-[2px] active:shadow-none min-h-[60px] p-0.5 overflow-hidden`}
              >
                <span className="font-bold text-[13px] leading-tight break-words px-0.5 text-center">{c.word}</span>
                {c.sourceTheme && (
                  <span className="absolute bottom-0.5 right-0.5 text-[9px] bg-white text-text-primary px-0.5 rounded-sm border border-border-strong font-bold leading-none">
                    {c.sourceTheme.slice(0,1).toUpperCase()}
                  </span>
                )}
                {isRevealed && c.belong === 'forbidden' && (
                  <span className="absolute top-0.5 left-0.5 text-[9px] font-black text-brand-primary">杀手</span>
                )}
                {isLeader && !isRevealed && c.belong === 'forbidden' && (
                  <span className="absolute top-0.5 left-0.5 text-[9px] font-black text-brand-primary">杀</span>
                )}
                {isRevealed && c.belong === myTeam && (
                  <div className="absolute inset-0 bg-white/20 flex items-center justify-center">
                    <Icons.Check className="w-8 h-8 text-white drop-shadow-md" />
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Clue Input (Leader Only) */}
      {isLeader && currentTurn === myTeam && !activeClue && (
        <div className="mt-snug bg-surface-card p-snug rounded-lg border-2 border-border-strong shadow-solid">
          <p className="mb-snug text-caption font-bold text-text-muted">
            只给一个词和一个数字。不要用复合词或定语，例如用「透明 2」提示相关的两张牌。接线员最多可以多猜 1 次。
          </p>
          <div className="flex gap-snug mb-snug">
            <input 
              value={s.clueWord}
              onChange={e => s.setClueWord(e.target.value)}
              placeholder="一个线索词"
              className="flex-1 border-2 border-border-strong rounded-md px-tight py-micro font-bold text-body"
            />
            <input 
              type="number"
              value={s.clueNum}
              min={1}
              max={9}
              onChange={e => s.setClueNum(Number(e.target.value))}
              placeholder="数量"
              className="w-16 border-2 border-border-strong rounded-md px-tight py-micro font-bold text-body text-center"
            />
          </div>
          <button 
            onClick={submitClue}
            disabled={!s.clueWord || !s.clueNum || s.actionLoading}
            className="w-full bg-border-strong text-white py-tight rounded-md font-bold shadow-solid-sm active:translate-y-[2px]"
          >
            发布线索
          </button>
        </div>
      )}

      {/* End Turn (Guesser) */}
      {!isLeader && currentTurn === myTeam && !!activeClue && (
        <div className="mt-snug">
          <button 
            onClick={endTurn}
            disabled={s.actionLoading}
            className="w-full bg-border-strong text-white py-snug rounded-lg border-2 border-border-strong shadow-solid active:translate-y-[2px] font-bold text-h3"
          >
            停止猜词
          </button>
        </div>
      )}
    </div>
  )
}
