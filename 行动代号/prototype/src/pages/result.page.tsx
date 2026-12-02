import { useEffect } from 'react'
import { useResultStore } from '../stores/result.store'
import { goTo } from '../services/navigate'
import { Icons } from '@components/icons'

export default function ResultPage() {
  const winner = useResultStore(s => s.winner)
  const isGenerating = useResultStore(s => s.isGenerating)
  const showPreview = useResultStore(s => s.showPreview)
  const previewUrl = useResultStore(s => s.previewUrl)
  const stats = useResultStore(s => s.stats)
  const bgImage = useResultStore(s => s.bgImage)
  const cardRef = useResultStore(s => s.cardRef)
  const initData = useResultStore(s => s.initData)
  const generateShareCard = useResultStore(s => s.generateShareCard)
  const downloadCard = useResultStore(s => s.downloadCard)
  const setStore = useResultStore(s => s.set)
  const snapshot = useResultStore(s => s.snapshot)
  const loading = useResultStore(s => s.loading)
  const actionLoading = useResultStore(s => s.actionLoading)
  const error = useResultStore(s => s.error)
  const playAgain = useResultStore(s => s.playAgain)
  const dispose = useResultStore(s => s.dispose)

  useEffect(() => {
    const params = (window as any).App?.context?.params || {}
    void initData(params)
    return () => dispose()
  }, [])

  const redNames = snapshot?.players.filter(p => p.team === 'red').map(p => p.nickname).join('、') || '—'
  const blueNames = snapshot?.players.filter(p => p.team === 'blue').map(p => p.nickname).join('、') || '—'
  const triggeredName = snapshot?.players.find(p => p.id === snapshot.room.triggered_by)?.nickname

  return (
    <div className="min-h-screen bg-surface-base flex flex-col p-comfortable">
      <div className={`mt-section p-snug border-4 border-border-strong rounded-lg shadow-solid-lg bg-white relative ${winner === 'forbidden' ? 'rotate-2' : '-rotate-1'}`}>
        <div className="absolute -top-4 -left-4 w-12 h-6 bg-brand-primary/20 rotate-[-15deg] border border-brand-primary/40" />
        <div className="absolute -top-4 right-10 w-16 h-6 bg-brand-secondary/20 rotate-[10deg] border border-brand-secondary/40" />
        
        <div className="text-center py-section">
          {winner === 'forbidden' ? (
            <>
              <Icons.ShieldAlert className="w-20 h-20 mx-auto text-brand-primary mb-snug" />
              <h1 className="text-display font-black text-brand-primary tracking-tight font-zh">踩中杀手！</h1>
              <p className="text-h3 font-bold text-text-primary mt-tight font-zh">{triggeredName ? `${triggeredName} 猜中杀手词，所在队伍直接落败` : '接线员猜中杀手词，所在队伍直接落败'}</p>
              {snapshot?.room.winner && (
                <p className="text-body font-bold text-text-muted mt-tight">
                  {snapshot.room.winner === 'red' ? '红队' : '蓝队'}获胜
                </p>
              )}
            </>
          ) : (
            <>
              <Icons.Crown className={`w-20 h-20 mx-auto mb-snug ${winner === 'red' ? 'text-brand-primary' : 'text-brand-secondary'}`} />
              <h1 className={`text-display font-black tracking-tight font-zh ${winner === 'red' ? 'text-brand-primary' : 'text-brand-secondary'}`}>
                {winner === 'red' ? '红队' : '蓝队'}获胜！
              </h1>
            </>
          )}
        </div>
      </div>

      {loading && <p className="text-center font-bold mt-snug">正在加载结算…</p>}
      {error && <p className="mt-snug bg-brand-primary/10 border border-brand-primary text-brand-primary rounded-md p-tight font-bold">{error}</p>}

      <div className="mt-auto pt-section-y flex flex-col gap-snug">
        <button 
          onClick={generateShareCard}
          disabled={isGenerating}
          className="w-full bg-surface-card text-text-primary py-snug rounded-lg border-2 border-border-strong shadow-solid active:translate-y-[2px] font-bold text-h3 flex items-center justify-center gap-2 font-zh"
        >
          {isGenerating ? (
            <span className="w-5 h-5 border-2 border-text-primary border-t-transparent rounded-full animate-spin inline-block" />
          ) : (
            <Icons.Sparkles className="w-5 h-5" />
          )}
          生成分享卡
        </button>
        <button
          onClick={() => void playAgain()}
          disabled={actionLoading}
          className="w-full bg-border-strong text-white py-snug rounded-lg border-2 border-border-strong shadow-solid active:translate-y-[2px] font-bold text-h3 font-zh"
        >
          {actionLoading ? '正在重置…' : '再来一局'}
        </button>
        <button
          onClick={() => goTo('home')}
          className="w-full bg-surface-card text-text-primary py-snug rounded-lg border-2 border-border-strong shadow-solid font-bold text-h3 font-zh"
        >
          返回首页
        </button>
      </div>
      
      {/* Hidden card for generation */}
      <div 
        ref={cardRef}
        className="fixed left-[-9999px] top-0 w-[375px] h-[667px] bg-black text-white flex flex-col items-center justify-center overflow-hidden font-zh"
      >
        <img src={bgImage} className="absolute inset-0 w-full h-full object-cover opacity-60 mix-blend-overlay" crossOrigin="anonymous" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-transparent" />
        
        {/* Noise overlay */}
        <div className="absolute inset-0 opacity-15 mix-blend-overlay" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }} />

        {/* Seal */}
        <div className="absolute top-comfortable left-comfortable w-16 h-16 rounded-full border-4 border-brand-primary text-brand-primary flex items-center justify-center rotate-[-12deg] shadow-lg">
          <span className="font-bold text-lg font-zh">剧本</span>
        </div>

        {/* Big text */}
        <div className="relative z-10 text-center mt-section-y">
          {winner === 'forbidden' ? (
            <h2 className="text-[100px] font-black leading-none text-gray-300 drop-shadow-[0_0_15px_rgba(255,255,255,0.3)] tracking-tighter font-zh">暗号<br/>失守</h2>
          ) : (
            <h2 className="text-[100px] font-black leading-none text-yellow-400 drop-shadow-[0_0_20px_rgba(250,204,21,0.5)] tracking-tighter font-zh">破译<br/>成功</h2>
          )}
        </div>

        {/* Stats */}
        <div className="relative z-10 w-11/12 mx-auto mt-section bg-white/10 backdrop-blur-md rounded-xl border border-white/20 p-comfortable flex flex-col gap-tight font-zh">
          <div className="flex justify-between items-center text-white/90">
            <span>本局用时</span>
            <span className="font-bold">{stats.time}</span>
          </div>
          <div className="flex justify-between items-center text-white/90">
            <span>翻牌总数</span>
            <span className="font-bold">{stats.flips} / 25</span>
          </div>
          <div className="flex justify-between items-center text-white/90">
            <span>踩中杀手</span>
            <span className="font-bold">{stats.bombs}</span>
          </div>
        </div>

        <div className="relative z-10 mt-auto mb-loose flex justify-between w-11/12 text-sm text-white/80 font-zh">
          <div>红队: {redNames}</div>
          <div>蓝队: {blueNames}</div>
        </div>

        <div className="relative z-10 mb-comfortable text-center text-xs text-white/60 font-zh">
          <p className="font-bold tracking-widest mb-1 text-white/80">来对暗号 · 密语派对</p>
          <p>扫码加入下一局</p>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && (
        <div 
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-comfortable cursor-pointer"
          onClick={() => setStore({ showPreview: false })}
        >
          <div 
            className="bg-surface-base w-full max-w-sm rounded-xl p-snug relative flex flex-col gap-snug transform rotate-1 cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={previewUrl} alt="Share Card" className="w-full rounded-md shadow-lg" />
            <div className="flex gap-tight font-zh">
              <button 
                onClick={downloadCard}
                className="flex-1 bg-brand-primary text-white py-tight rounded-md font-bold"
              >
                保存图片
              </button>
              <button 
                onClick={() => setStore({ showPreview: false })}
                className="px-comfortable bg-surface-card border-2 border-border-strong rounded-md font-bold text-text-primary"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
