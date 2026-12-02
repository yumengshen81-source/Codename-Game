import { useEffect } from 'react'
import { useRoomLobbyStore } from '../stores/room-lobby.store'
import { goTo } from '../services/navigate'
import { Icons } from '@components/icons'
import type { Team } from '../services/room-service'

export default function RoomLobbyPage() {
  const s = useRoomLobbyStore()
  
  useEffect(() => {
    s.initData()
  }, [])

  useEffect(() => {
    if (s.snapshot?.room.status === 'playing') {
      goTo('game-board')
    }
  }, [s.snapshot?.room.status])

  const snapshot = s.snapshot
  const players = snapshot?.players ?? []
  const redPlayers = players.filter(p => p.team === 'red')
  const bluePlayers = players.filter(p => p.team === 'blue')
  const canStart =
    redPlayers.some(p => p.is_leader) &&
    bluePlayers.some(p => p.is_leader) &&
    redPlayers.some(p => !p.is_leader) &&
    bluePlayers.some(p => !p.is_leader)

  const column = (team: Team, title: string, accent: string, opposite: Team) => (
    <div className={`flex-1 bg-surface-base border-2 ${accent} rounded-lg p-snug shadow-solid-sm flex flex-col relative overflow-hidden`}>
      <div className="text-h3 font-bold mb-snug w-full text-center border-b-2 pb-micro">{title}</div>
      <div className="flex flex-col w-full gap-tight">
        {players.filter(player => player.team === team).map(player => (
          <div key={player.user_id} className="bg-white border-2 border-border-strong rounded-md p-tight shadow-solid-sm flex flex-col gap-1">
            <input
              value={player.nickname}
              onChange={(event) => s.rename(player.user_id, event.target.value)}
              maxLength={16}
              className="font-bold bg-transparent outline-none"
            />
            <div className="flex justify-between items-center">
              {player.is_leader ? (
                <span className="text-caption font-bold inline-flex items-center gap-1"><Icons.Crown className="w-4 h-4" />间谍领袖</span>
              ) : (
                <button onClick={() => s.setLeader(player.user_id)} className="text-caption text-text-muted">当间谍领袖</button>
              )}
              <button onClick={() => s.setTeam(player.user_id, opposite)} className="text-caption font-bold">换队</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-surface-base flex flex-col p-comfortable">
      <div className="bg-surface-card border-2 border-border-strong rounded-lg p-snug shadow-solid text-center mb-comfortable">
        <div className="text-display font-black text-brand-primary tracking-tight">同屏对局</div>
        <div className="text-caption text-text-muted">先手 9 词，后手 8 词，另有 7 张中立牌和 1 张杀手牌</div>
      </div>

      {s.error && (
        <div className="mb-snug bg-brand-primary/10 border-2 border-brand-primary text-brand-primary rounded-md p-tight font-bold">
          {s.error}
        </div>
      )}

      <div className="flex-1 flex gap-snug">
        {column('red', '红队', 'border-brand-primary text-brand-primary', 'blue')}
        {column('blue', '蓝队', 'border-brand-secondary text-brand-secondary', 'red')}
      </div>

      <div className="mt-comfortable">
        <button 
          onClick={s.start}
          disabled={!canStart || s.actionLoading}
          className="w-full bg-border-strong text-white py-snug rounded-lg border-2 border-border-strong shadow-solid active:translate-y-[2px] font-bold text-h3 disabled:opacity-40"
        >
          {s.actionLoading ? '正在发牌…' : canStart ? '开始游戏' : '两队都需要间谍领袖和接线员'}
        </button>
      </div>
    </div>
  )
}
