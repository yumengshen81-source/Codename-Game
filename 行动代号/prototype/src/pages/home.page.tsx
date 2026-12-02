import { useHomeStore } from '../stores/home.store'

export default function HomePage() {
  const s = useHomeStore()

  return (
    <div className="min-h-screen bg-surface-base flex flex-col items-center justify-center p-comfortable relative overflow-hidden">
      {/* Decorative background cards */}
      <div className="absolute inset-0 pointer-events-none opacity-40">
        <div className="absolute top-10 -left-10 w-32 h-20 bg-surface-card border-2 border-border-strong rounded-md shadow-solid rotate-[-12deg] flex items-center justify-center text-text-primary font-bold text-h3">快乐</div>
        <div className="absolute top-40 right-4 w-32 h-20 bg-surface-card border-2 border-border-strong rounded-md shadow-solid rotate-[15deg] flex items-center justify-center text-text-primary font-bold text-h3">秘密</div>
        <div className="absolute bottom-20 -left-4 w-32 h-20 bg-surface-card border-2 border-border-strong rounded-md shadow-solid rotate-[8deg] flex items-center justify-center text-text-primary font-bold text-h3">暗语</div>
      </div>

      <div className="relative z-10 text-center flex flex-col items-center">
        <h1 className="text-display font-black text-text-primary mb-2 tracking-tight">来对暗号</h1>
        <h2 className="text-h3 font-bold text-brand-primary mb-section bg-white/50 px-snug py-micro rounded-sm inline-block">同屏演示</h2>
        
        <div className="w-full max-w-sm flex flex-col gap-snug">
          <p className="text-body font-bold text-text-muted">四个人围着同一块屏幕。轮到谁，就把屏幕交给谁，不需要联网。</p>
          <input
            value={s.nickname}
            onChange={(event) => s.setNickname(event.target.value)}
            maxLength={16}
            placeholder="红队间谍领袖的昵称，可留空"
            className="w-full bg-white px-snug py-tight rounded-lg border-2 border-border-strong shadow-solid-sm font-bold outline-none focus:ring-2 focus:ring-brand-primary"
          />
          <button 
            onClick={s.createFlow}
            className="w-full bg-brand-primary text-text-inverse py-snug rounded-lg border-2 border-border-strong shadow-solid active:translate-x-[2px] active:translate-y-[2px] active:shadow-solid-sm transition-all text-h3 font-bold"
          >
            开始一局
          </button>
          {s.error && (
            <p className="bg-brand-primary/10 border border-brand-primary text-brand-primary rounded-md px-tight py-micro font-bold text-caption">
              {s.error}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
