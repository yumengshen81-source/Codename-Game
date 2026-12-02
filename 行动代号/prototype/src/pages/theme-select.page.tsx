import { useThemeSelectStore } from '../stores/theme-select.store'
import { useShallow } from 'zustand/react/shallow'
import { ThemeId } from '../utils/game-logic'

const THEME_BG_IMAGES: Record<string, string> = {
  classic: "https://images.unsplash.com/photo-1758272134002-dbfeec001c92?ixid=M3w4NjY5NDB8MHwxfHNlYXJjaHw1fHxwYXJ0eSUyMGdyb3VwJTIwbGF1Z2hpbmd8ZW58MXx8fHwxNzg5Mzg4NDYyfDA&ixlib=rb-4.1.0&w=800&q=80",
  zhuanhuan: "https://irise-resources-production-us-east-1-972778198637.s3.us-east-1.amazonaws.com/8ae4d627a0778c6c01cf0d93bb32c7bf.jpeg",
  qianbansheng: "https://irise-resources-production-us-east-1-972778198637.s3.us-east-1.amazonaws.com/adb7c3a772eb4bf29d32a320c2d55db2.jpeg",
  wulin: "https://irise-resources-production-us-east-1-972778198637.s3.us-east-1.amazonaws.com/34343fa977aec592542078b6757cb295.jpeg",
  qianfu: "https://irise-resources-production-us-east-1-972778198637.s3.us-east-1.amazonaws.com/0fa26789b9593b1635dd95a72c8f12e9.jpeg",
  shibing: "https://irise-resources-production-us-east-1-972778198637.s3.us-east-1.amazonaws.com/474315fd6fd3e10142ff174cd90cf1ce.jpeg",
  aiqing: "https://irise-resources-production-us-east-1-972778198637.s3.us-east-1.amazonaws.com/dcc54c5373c9295a9b2e28dc7c9e78ff.jpeg",
  xiaoshidai: "https://irise-resources-production-us-east-1-972778198637.s3.us-east-1.amazonaws.com/d1ab1f3f2aa38b64c18d6c3598ed2643.jpeg",
  luanru: "https://images.unsplash.com/photo-1586032788085-d75f745f26e0?ixid=M3w4NjY5NDB8MHwxfHNlYXJjaHwyfHxjb2xvcmZ1bCUyMGFic3RyYWN0JTIwY29sbGFnZSUyMHNoYXBlc3xlbnwxfHx8fDE3ODkzODg0NjJ8MA&ixlib=rb-4.1.0&w=800&q=80",
}

const THEME_BLUR_COLORS: Record<string, string> = {
  classic: "rgba(245, 240, 232, 0.55)",
  zhuanhuan: "rgba(180, 60, 60, 0.35)",
  qianbansheng: "rgba(245, 240, 232, 0.55)",
  wulin: "rgba(160, 110, 70, 0.35)",
  qianfu: "rgba(50, 70, 120, 0.35)",
  shibing: "rgba(60, 100, 60, 0.35)",
  aiqing: "rgba(245, 240, 232, 0.50)",
  xiaoshidai: "rgba(120, 60, 120, 0.30)",
  luanru: "rgba(245, 240, 232, 0.45)",
}

export default function ThemeSelectPage() {
  const { selectedThemeId, setSelectedThemeId, themes, loading, error, confirmTheme } = useThemeSelectStore(
    useShallow(state => ({
      selectedThemeId: state.selectedThemeId,
      setSelectedThemeId: state.setSelectedThemeId,
      themes: state.themes,
      loading: state.loading,
      error: state.error,
      confirmTheme: state.confirmTheme,
    }))
  )

  return (
    <div className="min-h-screen bg-surface-base flex flex-col p-comfortable pb-section-y relative overflow-y-auto">
      <h1 className="text-h2 font-black text-text-primary mb-comfortable text-center tracking-tight">选择今晚的暗号世界</h1>
      
      <div className="grid grid-cols-1 gap-snug">
        {themes.map(t => {
          const isSelected = selectedThemeId === t.id;
          const bgImage = THEME_BG_IMAGES[t.id] || THEME_BG_IMAGES.classic;
          const blurColor = THEME_BLUR_COLORS[t.id] || THEME_BLUR_COLORS.classic;
          
          return (
            <div 
              key={t.id}
              onClick={() => setSelectedThemeId(t.id as ThemeId)}
              className={`theme-card relative overflow-hidden rounded-card border-2 border-border-strong shadow-solid transition-all ${isSelected ? 'ring-4 ring-brand-primary' : ''}`}
            >
              {/* bg-layer */}
              <div 
                className="absolute inset-0 z-0 bg-cover bg-top"
                style={{ backgroundImage: `url(${bgImage})` }}
              ></div>
              
              {/* blur-overlay */}
              <div 
                className={`absolute inset-0 z-10 transition-all duration-300 ${isSelected ? 'backdrop-blur-[1px]' : 'backdrop-blur-[2px]'}`}
                style={{
                  backgroundColor: isSelected ? 'rgba(245, 240, 232, 0.45)' : blurColor
                }}
              ></div>
              
              {/* content */}
              <div className="relative z-20 p-snug">
                <div className="flex justify-between items-center mb-tight">
                  <h3 
                    className="text-h3 font-bold text-text-primary px-1 rounded-sm"
                    style={{ textShadow: '1px 1px 0px rgba(255,255,255,0.8)' }}
                  >
                    {t.name}
                  </h3>
                  <span className="text-caption bg-brand-primary text-white px-tight py-micro rounded-sm shadow-sm">{t.label}</span>
                </div>
                
                {isSelected && (
                  <div className="mt-snug pt-snug border-t-2 border-border-subtle border-dashed">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation()
                        void confirmTheme(t.id as ThemeId)
                      }}
                      disabled={loading}
                      className="w-full bg-brand-primary text-white py-tight rounded-md border-2 border-border-strong shadow-solid-sm active:translate-y-[2px] font-bold text-body"
                    >
                      用这个主题开始
                    </button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {error && (
        <p className="sticky bottom-tight mt-snug bg-white border-2 border-brand-primary text-brand-primary rounded-md p-tight shadow-solid-sm font-bold text-center">
          {error}
        </p>
      )}
    </div>
  )
}
