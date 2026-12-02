# Supabase multiplayer prototype

## Scope

- Replaces the hard-coded lobby and local-only game store with anonymous Supabase rooms.
- Keeps the existing five-page prototype flow and host navigation bridge.
- Synchronizes players, teams, leaders, cards, clues, turns, winners, and rematches.

## Assumptions

- Anonymous Sign-Ins are enabled in the Supabase project.
- A room supports 2–10 players and requires one spymaster on each team before starting.
- The board always has 9 cards for the randomly chosen starting team, 8 for the other team, 7 neutral cards, and 1 assassin.
- Guessing the assassin makes that team lose immediately. Guessing the opponent or a neutral card ends the turn.
- The clue is one word plus a number. Operatives may guess up to that number plus one.

## Known gaps

- The prototype host still owns page navigation through `window.App.transitionTo`.
- Presence/offline indicators and automatic removal of abandoned players are not included.
- A deployed Supabase project is required for cross-device verification.
- External theme images can still prevent share-card capture when their hosts deny CORS.
