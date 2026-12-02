# Supabase prototype setup

1. Create a Supabase project and enable **Authentication → Providers → Anonymous Sign-Ins**.
2. Apply the SQL files in `../supabase/migrations` with the Supabase CLI or SQL editor.
3. Copy the project URL and public anon key into `supabase.config.json`:

```json
{
  "supabaseUrl": "https://PROJECT.supabase.co",
  "supabaseAnonKey": "PUBLIC_ANON_KEY"
}
```

Never put a service-role key in the prototype. The browser signs in anonymously and all
game operations are checked by Row Level Security and database functions.

Start two independent browser profiles, join the same six-character room code, and use
one profile per team when verifying Realtime behavior.
