create extension if not exists pgcrypto with schema extensions;

create type public.game_team as enum ('red', 'blue');
create type public.room_status as enum ('lobby', 'playing', 'finished');
create type public.card_kind as enum ('red', 'blue', 'neutral', 'assassin');

create table public.rooms (
  id uuid primary key default extensions.gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6}$'),
  theme text not null check (char_length(btrim(theme)) between 1 and 80),
  host_user_id uuid not null references auth.users(id) on delete cascade,
  status public.room_status not null default 'lobby',
  turn_team public.game_team not null default 'red',
  starting_team public.game_team,
  winner public.game_team,
  triggered_by uuid,
  started_at timestamptz,
  finished_at timestamptz,
  flip_count integer not null default 0 check (flip_count between 0 and 25),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rooms_finished_winner_check check (
    (status = 'finished' and winner is not null)
    or (status <> 'finished' and winner is null)
  )
);

create table public.room_players (
  id uuid primary key default extensions.gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 32),
  team public.game_team,
  is_leader boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, user_id),
  constraint leader_has_team check (not is_leader or team is not null)
);

alter table public.rooms
  add constraint rooms_triggered_by_fkey
  foreign key (triggered_by) references public.room_players(id) on delete set null;

create table public.game_cards (
  id uuid primary key default extensions.gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  position smallint not null check (position between 0 and 24),
  word text not null check (char_length(btrim(word)) between 1 and 80),
  source_theme text,
  card_kind public.card_kind,
  revealed boolean not null default false,
  revealed_by uuid references public.room_players(id) on delete set null,
  revealed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_id, position),
  unique (room_id, word),
  constraint revealed_card_has_kind check (
    (revealed and card_kind is not null and revealed_at is not null)
    or (not revealed and card_kind is null and revealed_at is null)
  )
);

create table public.clues (
  id uuid primary key default extensions.gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  player_id uuid not null references public.room_players(id) on delete cascade,
  team public.game_team not null,
  clue text not null check (char_length(btrim(clue)) between 1 and 80),
  guess_limit smallint not null check (guess_limit between 1 and 25),
  guesses_made smallint not null default 0 check (guesses_made between 0 and 25),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create schema if not exists game_private;

create table game_private.card_keys (
  card_id uuid primary key references public.game_cards(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  card_kind public.card_kind not null
);

create index room_players_room_team_idx on public.room_players (room_id, team);
create unique index room_players_one_leader_per_team_idx
  on public.room_players (room_id, team) where is_leader;
create index game_cards_room_revealed_idx on public.game_cards (room_id, revealed);
create index card_keys_room_kind_idx on game_private.card_keys (room_id, card_kind);
create index clues_room_created_idx on public.clues (room_id, created_at desc);
create unique index clues_one_active_per_room_idx
  on public.clues (room_id) where ended_at is null;

create function game_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger rooms_set_updated_at before update on public.rooms
for each row execute function game_private.set_updated_at();
create trigger room_players_set_updated_at before update on public.room_players
for each row execute function game_private.set_updated_at();
create trigger game_cards_set_updated_at before update on public.game_cards
for each row execute function game_private.set_updated_at();
create trigger clues_set_updated_at before update on public.clues
for each row execute function game_private.set_updated_at();

create function game_private.current_user_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  return caller;
end;
$$;

create function game_private.is_room_member(target_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.room_players rp
    where rp.room_id = target_room_id and rp.user_id = auth.uid()
  );
$$;

create function game_private.other_team(team_value public.game_team)
returns public.game_team
language sql
immutable
set search_path = ''
as $$
  select case team_value
    when 'red'::public.game_team then 'blue'::public.game_team
    else 'red'::public.game_team
  end;
$$;

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.game_cards enable row level security;
alter table public.clues enable row level security;

create policy rooms_members_read on public.rooms for select to authenticated
using (game_private.is_room_member(id));
create policy room_players_members_read on public.room_players for select to authenticated
using (game_private.is_room_member(room_id));
create policy game_cards_members_read on public.game_cards for select to authenticated
using (game_private.is_room_member(room_id));
create policy clues_members_read on public.clues for select to authenticated
using (game_private.is_room_member(room_id));

revoke all on public.rooms, public.room_players, public.game_cards, public.clues from public, anon;
grant select on public.rooms, public.room_players, public.game_cards, public.clues to authenticated;
revoke all on schema game_private from public, anon, authenticated;
grant usage on schema game_private to authenticated;
grant execute on function game_private.is_room_member(uuid) to authenticated;

create function public.create_room(theme text, nickname text)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  new_room public.rooms;
  generated_code text;
  attempt integer := 0;
begin
  if char_length(btrim(theme)) not between 1 and 80 then
    raise exception 'Theme must contain 1 to 80 characters';
  end if;
  if char_length(btrim(nickname)) not between 1 and 32 then
    raise exception 'Nickname must contain 1 to 32 characters';
  end if;

  loop
    attempt := attempt + 1;
    generated_code := upper(substr(replace(extensions.gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.rooms (code, theme, host_user_id)
      values (generated_code, btrim(theme), caller)
      returning * into new_room;
      exit;
    exception when unique_violation then
      if attempt >= 10 then
        raise exception 'Unable to allocate a room code';
      end if;
    end;
  end loop;

  insert into public.room_players (room_id, user_id, nickname, team)
  values (new_room.id, caller, btrim(nickname), 'red');
  return new_room;
end;
$$;

create function public.join_room(code text, nickname text)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  target_room public.rooms;
  initial_team public.game_team;
begin
  if char_length(btrim(nickname)) not between 1 and 32 then
    raise exception 'Nickname must contain 1 to 32 characters';
  end if;

  select r.* into target_room
  from public.rooms r
  where r.code = upper(btrim(code))
  for update;

  if not found then
    raise exception 'Room not found';
  end if;
  if target_room.status <> 'lobby' then
    raise exception 'The game has already started';
  end if;
  if not exists (
    select 1 from public.room_players rp
    where rp.room_id = target_room.id and rp.user_id = caller
  ) and (
    select count(*) from public.room_players rp where rp.room_id = target_room.id
  ) >= 10 then
    raise exception 'The room is full';
  end if;

  select case
    when count(*) filter (where rp.team = 'red') <= count(*) filter (where rp.team = 'blue')
      then 'red'::public.game_team
    else 'blue'::public.game_team
  end into initial_team
  from public.room_players rp
  where rp.room_id = target_room.id;

  insert into public.room_players (room_id, user_id, nickname, team)
  values (target_room.id, caller, btrim(nickname), initial_team)
  on conflict (room_id, user_id) do update
    set nickname = excluded.nickname;
  return target_room;
end;
$$;

create function public.set_team(room_id uuid, team public.game_team)
returns public.room_players
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  target_room public.rooms;
  result public.room_players;
begin
  select r.* into target_room from public.rooms r where r.id = room_id for update;
  if not found or target_room.status <> 'lobby' then
    raise exception 'Room is not in the lobby';
  end if;

  update public.room_players rp
  set team = set_team.team, is_leader = false
  where rp.room_id = set_team.room_id and rp.user_id = caller
  returning * into result;
  if not found then
    raise exception 'You are not a room member';
  end if;
  return result;
end;
$$;

create function public.set_leader(room_id uuid)
returns public.room_players
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  target_room public.rooms;
  target_player public.room_players;
begin
  select r.* into target_room from public.rooms r where r.id = room_id for update;
  if not found or target_room.status <> 'lobby' then
    raise exception 'Room is not in the lobby';
  end if;
  select rp.* into target_player
  from public.room_players rp
  where rp.user_id = caller and rp.room_id = set_leader.room_id
  for update;
  if not found then
    raise exception 'Player is not in this room';
  end if;
  if target_player.team is null then
    raise exception 'Assign the player to a team first';
  end if;

  update public.room_players rp
  set is_leader = false
  where rp.room_id = set_leader.room_id
    and rp.team = target_player.team
    and rp.is_leader;
  update public.room_players rp
  set is_leader = true
  where rp.id = target_player.id
  returning * into target_player;
  return target_player;
end;
$$;

create function public.start_game(room_id uuid, board jsonb)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  target_room public.rooms;
  item jsonb;
  item_kind public.card_kind;
  card_id uuid;
  position_number integer := 0;
  red_count integer := 0;
  blue_count integer := 0;
  neutral_count integer := 0;
  assassin_count integer := 0;
  first_team public.game_team;
  seen_words text[] := array[]::text[];
begin
  select r.* into target_room from public.rooms r where r.id = room_id for update;
  if not found or target_room.status <> 'lobby' then
    raise exception 'Room is not in the lobby';
  end if;
  if target_room.host_user_id <> caller then
    raise exception 'Only the host can start the game';
  end if;
  if jsonb_typeof(board) <> 'array' or jsonb_array_length(board) <> 25 then
    raise exception 'Board must be an array of exactly 25 cards';
  end if;
  if (select count(*) from public.room_players rp where rp.room_id = start_game.room_id and rp.team = 'red') < 1
    or (select count(*) from public.room_players rp where rp.room_id = start_game.room_id and rp.team = 'blue') < 1 then
    raise exception 'Both teams need at least one player';
  end if;
  if (select count(*) from public.room_players rp where rp.room_id = start_game.room_id and rp.team = 'red' and rp.is_leader) <> 1
    or (select count(*) from public.room_players rp where rp.room_id = start_game.room_id and rp.team = 'blue' and rp.is_leader) <> 1 then
    raise exception 'Both teams need exactly one leader';
  end if;
  if (select count(*) from public.room_players rp where rp.room_id = start_game.room_id and rp.team = 'red' and not rp.is_leader) < 1
    or (select count(*) from public.room_players rp where rp.room_id = start_game.room_id and rp.team = 'blue' and not rp.is_leader) < 1 then
    raise exception 'Both teams need at least one operative';
  end if;
  if exists (select 1 from public.room_players rp where rp.room_id = start_game.room_id and rp.team is null) then
    raise exception 'Every player must choose a team';
  end if;

  for item in select value from jsonb_array_elements(board)
  loop
    if jsonb_typeof(item) <> 'object'
      or coalesce(item->>'word', '') = ''
      or coalesce(item->>'kind', item->>'type', item->>'color') is null then
      raise exception 'Each card needs word and kind';
    end if;
    begin
      item_kind := lower(coalesce(item->>'kind', item->>'type', item->>'color'))::public.card_kind;
    exception when invalid_text_representation then
      raise exception 'Card kind must be red, blue, neutral, or assassin';
    end;
    if char_length(btrim(item->>'word')) not between 1 and 80
      or lower(btrim(item->>'word')) = any(seen_words) then
      raise exception 'Card words must be unique and contain 1 to 80 characters';
    end if;
    seen_words := array_append(seen_words, lower(btrim(item->>'word')));
    red_count := red_count + case when item_kind = 'red' then 1 else 0 end;
    blue_count := blue_count + case when item_kind = 'blue' then 1 else 0 end;
    neutral_count := neutral_count + case when item_kind = 'neutral' then 1 else 0 end;
    assassin_count := assassin_count + case when item_kind = 'assassin' then 1 else 0 end;
    position_number := position_number + 1;
  end loop;

  if not (
    (red_count = 9 and blue_count = 8)
    or (red_count = 8 and blue_count = 9)
  ) or neutral_count <> 7 or assassin_count <> 1 then
    raise exception 'Board must contain 9 cards for the starting team, 8 for the other team, 7 neutral cards, and 1 assassin';
  end if;
  first_team := case
    when red_count = 9 then 'red'::public.game_team
    else 'blue'::public.game_team
  end;

  delete from public.clues c where c.room_id = start_game.room_id;
  delete from public.game_cards gc where gc.room_id = start_game.room_id;
  position_number := 0;
  for item in select value from jsonb_array_elements(board)
  loop
    item_kind := lower(coalesce(item->>'kind', item->>'type', item->>'color'))::public.card_kind;
    insert into public.game_cards (room_id, position, word, source_theme)
    values (start_game.room_id, position_number, btrim(item->>'word'), nullif(btrim(item->>'source_theme'), ''))
    returning id into card_id;
    insert into game_private.card_keys (card_id, room_id, card_kind)
    values (card_id, start_game.room_id, item_kind);
    position_number := position_number + 1;
  end loop;

  update public.rooms r
  set status = 'playing', turn_team = first_team, starting_team = first_team,
    winner = null, triggered_by = null,
    started_at = now(), finished_at = null, flip_count = 0
  where r.id = start_game.room_id
  returning * into target_room;
  return target_room;
end;
$$;

create function public.get_game_cards(room_id uuid)
returns table (
  id uuid,
  position smallint,
  word text,
  source_theme text,
  card_kind public.card_kind,
  revealed boolean,
  revealed_by uuid,
  revealed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  can_see_key boolean;
begin
  if not game_private.is_room_member(room_id) then
    raise exception 'You are not a room member';
  end if;
  select exists (
    select 1 from public.room_players rp
    where rp.room_id = get_game_cards.room_id
      and rp.user_id = caller and rp.is_leader
  ) or exists (
    select 1 from public.rooms r
    where r.id = get_game_cards.room_id and r.status = 'finished'
  ) into can_see_key;

  return query
  select gc.id, gc.position, gc.word, gc.source_theme,
    case when can_see_key or gc.revealed then ck.card_kind else null end,
    gc.revealed, gc.revealed_by, gc.revealed_at
  from public.game_cards gc
  join game_private.card_keys ck on ck.card_id = gc.id
  where gc.room_id = get_game_cards.room_id
  order by gc.position;
end;
$$;

create function public.submit_clue(room_id uuid, clue text, guess_limit integer)
returns public.clues
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  target_room public.rooms;
  player public.room_players;
  result public.clues;
begin
  select r.* into target_room from public.rooms r where r.id = room_id for update;
  if not found or target_room.status <> 'playing' then
    raise exception 'Game is not in progress';
  end if;
  select rp.* into player from public.room_players rp
  where rp.room_id = submit_clue.room_id and rp.user_id = caller;
  if not found or not player.is_leader or player.team <> target_room.turn_team then
    raise exception 'Only the current team leader can submit a clue';
  end if;
  if char_length(btrim(clue)) not between 1 and 80
    or btrim(clue) ~ '[[:space:],，、。.!！?？:：;；/\\+0-9]'
    or guess_limit not between 1 and 9 then
    raise exception 'Clue must be one word, and its number must be from 1 to 9';
  end if;
  if exists (select 1 from public.clues c where c.room_id = submit_clue.room_id and c.ended_at is null) then
    raise exception 'The current clue is still active';
  end if;
  if exists (
    select 1 from public.game_cards gc
    where gc.room_id = submit_clue.room_id and lower(gc.word) = lower(btrim(clue))
  ) then
    raise exception 'Clue cannot exactly match a board word';
  end if;

  insert into public.clues (room_id, player_id, team, clue, guess_limit)
  values (submit_clue.room_id, player.id, player.team, btrim(clue), guess_limit)
  returning * into result;
  return result;
end;
$$;

create function public.reveal_card(room_id uuid, card_position integer)
returns public.game_cards
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  target_room public.rooms;
  player public.room_players;
  active_clue public.clues;
  target_card public.game_cards;
  actual_kind public.card_kind;
  remaining integer;
begin
  select r.* into target_room from public.rooms r where r.id = room_id for update;
  if not found or target_room.status <> 'playing' then
    raise exception 'Game is not in progress';
  end if;
  select rp.* into player from public.room_players rp
  where rp.room_id = reveal_card.room_id and rp.user_id = caller;
  if not found or player.team <> target_room.turn_team or player.is_leader then
    raise exception 'Only a current-team non-leader can reveal cards';
  end if;
  select c.* into active_clue from public.clues c
  where c.room_id = reveal_card.room_id and c.ended_at is null
  for update;
  if not found or active_clue.team <> target_room.turn_team then
    raise exception 'No active clue for the current team';
  end if;
  if active_clue.guesses_made >= active_clue.guess_limit + 1 then
    raise exception 'Guess limit reached';
  end if;

  select gc.* into target_card from public.game_cards gc
  where gc.room_id = reveal_card.room_id and gc.position = card_position
  for update;
  if not found then
    raise exception 'Card not found';
  end if;
  if target_card.revealed then
    raise exception 'Card is already revealed';
  end if;
  select ck.card_kind into actual_kind from game_private.card_keys ck where ck.card_id = target_card.id;

  update public.game_cards gc
  set revealed = true, card_kind = actual_kind, revealed_by = player.id, revealed_at = now()
  where gc.id = target_card.id
  returning * into target_card;
  update public.clues c set guesses_made = guesses_made + 1 where c.id = active_clue.id
  returning * into active_clue;
  update public.rooms r set flip_count = flip_count + 1
  where r.id = reveal_card.room_id;

  if actual_kind = 'assassin' then
    update public.clues c set ended_at = now() where c.id = active_clue.id;
    update public.rooms r set status = 'finished',
      winner = game_private.other_team(player.team), triggered_by = player.id,
      finished_at = now()
    where r.id = reveal_card.room_id;
  elsif actual_kind in ('red'::public.card_kind, 'blue'::public.card_kind) then
    select count(*) into remaining
    from game_private.card_keys ck
    join public.game_cards gc on gc.id = ck.card_id
    where ck.room_id = reveal_card.room_id
      and ck.card_kind = actual_kind
      and not gc.revealed;
    if remaining = 0 then
      update public.clues c set ended_at = now() where c.id = active_clue.id;
      update public.rooms r set status = 'finished',
        winner = actual_kind::text::public.game_team, finished_at = now()
      where r.id = reveal_card.room_id;
    elsif actual_kind <> player.team::text::public.card_kind then
      update public.clues c set ended_at = now() where c.id = active_clue.id;
      update public.rooms r set turn_team = game_private.other_team(player.team)
      where r.id = reveal_card.room_id;
    elsif active_clue.guesses_made >= active_clue.guess_limit + 1 then
      update public.clues c set ended_at = now() where c.id = active_clue.id;
      update public.rooms r set turn_team = game_private.other_team(player.team)
      where r.id = reveal_card.room_id;
    end if;
  else
    update public.clues c set ended_at = now() where c.id = active_clue.id;
    update public.rooms r set turn_team = game_private.other_team(player.team)
    where r.id = reveal_card.room_id;
  end if;
  return target_card;
end;
$$;

create function public.end_turn(room_id uuid)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  target_room public.rooms;
  player public.room_players;
begin
  select r.* into target_room from public.rooms r where r.id = room_id for update;
  if not found or target_room.status <> 'playing' then
    raise exception 'Game is not in progress';
  end if;
  select rp.* into player from public.room_players rp
  where rp.room_id = end_turn.room_id and rp.user_id = caller;
  if not found or player.team <> target_room.turn_team or player.is_leader then
    raise exception 'Only a current-team non-leader can end the turn';
  end if;
  if not exists (
    select 1 from public.clues c
    where c.room_id = end_turn.room_id and c.ended_at is null and c.team = target_room.turn_team
  ) then
    raise exception 'There is no active clue';
  end if;

  update public.clues c set ended_at = now()
  where c.room_id = end_turn.room_id and c.ended_at is null;
  update public.rooms r set turn_team = game_private.other_team(target_room.turn_team)
  where r.id = end_turn.room_id
  returning * into target_room;
  return target_room;
end;
$$;

create function public.rematch(room_id uuid)
returns public.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := game_private.current_user_id();
  target_room public.rooms;
begin
  select r.* into target_room from public.rooms r where r.id = room_id for update;
  if not found or target_room.status <> 'finished' then
    raise exception 'Only a finished game can be reset';
  end if;
  if target_room.host_user_id <> caller then
    raise exception 'Only the host can request a rematch';
  end if;

  delete from public.clues c where c.room_id = rematch.room_id;
  delete from public.game_cards gc where gc.room_id = rematch.room_id;
  update public.rooms r set status = 'lobby', turn_team = 'red', starting_team = null,
    winner = null, triggered_by = null, started_at = null, finished_at = null,
    flip_count = 0
  where r.id = rematch.room_id
  returning * into target_room;
  return target_room;
end;
$$;

revoke all on function public.create_room(text, text) from public, anon;
revoke all on function public.join_room(text, text) from public, anon;
revoke all on function public.set_team(uuid, public.game_team) from public, anon;
revoke all on function public.set_leader(uuid) from public, anon;
revoke all on function public.start_game(uuid, jsonb) from public, anon;
revoke all on function public.get_game_cards(uuid) from public, anon;
revoke all on function public.submit_clue(uuid, text, integer) from public, anon;
revoke all on function public.reveal_card(uuid, integer) from public, anon;
revoke all on function public.end_turn(uuid) from public, anon;
revoke all on function public.rematch(uuid) from public, anon;

grant execute on function public.create_room(text, text) to authenticated;
grant execute on function public.join_room(text, text) to authenticated;
grant execute on function public.set_team(uuid, public.game_team) to authenticated;
grant execute on function public.set_leader(uuid) to authenticated;
grant execute on function public.start_game(uuid, jsonb) to authenticated;
grant execute on function public.get_game_cards(uuid) to authenticated;
grant execute on function public.submit_clue(uuid, text, integer) to authenticated;
grant execute on function public.reveal_card(uuid, integer) to authenticated;
grant execute on function public.end_turn(uuid) to authenticated;
grant execute on function public.rematch(uuid) to authenticated;

alter table public.rooms replica identity full;
alter table public.room_players replica identity full;
alter table public.game_cards replica identity full;
alter table public.clues replica identity full;

do $$
declare
  relation_name text;
begin
  if not exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    execute 'create publication supabase_realtime';
  end if;
  foreach relation_name in array array['rooms', 'room_players', 'game_cards', 'clues']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = relation_name
    ) then
      execute format(
        'alter publication supabase_realtime add table public.%I',
        relation_name
      );
    end if;
  end loop;
end
$$;
