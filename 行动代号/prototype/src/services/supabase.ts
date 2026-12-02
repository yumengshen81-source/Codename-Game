import {
  createSupabaseClient,
  type WorkspaceSupabaseClient,
} from '@workspace/api-client-react'

declare const __APP_CONFIG__:
  | {
      supabaseUrl?: string
      supabaseAnonKey?: string
    }
  | undefined

let client: WorkspaceSupabaseClient | null = null

export function getSupabaseClient(): WorkspaceSupabaseClient {
  if (client) return client
  if (window.__SUPABASE_CLIENT__) {
    client = window.__SUPABASE_CLIENT__
    return client
  }

  const url = __APP_CONFIG__?.supabaseUrl?.trim()
  const anonKey = __APP_CONFIG__?.supabaseAnonKey?.trim()
  if (!url || !anonKey) {
    throw new Error('尚未配置 Supabase。请填写 prototype/supabase.config.json。')
  }

  client = createSupabaseClient({
    url,
    anonKey,
    options: {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    },
  })
  window.__SUPABASE_CLIENT__ = client
  return client
}

export async function ensureAnonymousSession() {
  const supabase = getSupabaseClient()
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError
  if (sessionData.session?.user) return sessionData.session.user

  const { data, error } = await supabase.auth.signInAnonymously()
  if (error) throw error
  if (!data.user) throw new Error('无法创建匿名玩家会话。')
  return data.user
}
