# Oval Office Football: Backyard Edition

A Backyard-Football-style arcade football game starring 24 U.S. presidents. Draft your squad schoolyard-style, call plays out of a notebook playbook, earn ridiculous power plays, and win the Electoral Bowl.

Everything runs in the browser. There's no build step and nothing to install: open `index.html` and play.

## Features

- **24 presidents, each with their own stats.** Speed, Passing, Catching, Juke, Strength and Tackling, so roster building matters. Madison is tiny and impossible to catch, Taft is a wall, Ford really did play center at Michigan.
- **Power plays, earned the Backyard way.** Big plays (long runs, sacks, picks, three straight first downs, goal-line stands) unlock a president's signature move. It shows up as a gold card in your playbook. Some examples:
  - *Top Hat Toss* (Lincoln): the hat flies downfield for a magic first down
  - *Crossing the Delaware* (Washington): he rides a rowboat through the defense
  - *Teflon Don* (Trump): tackles slide right off
  - *Moonshot* (JFK), *Fireside Chat* (FDR), *The Bathtub* (Taft), *Ice Cream Truck* (Biden), *Sax Solo* (Clinton), and 15 more
- **Seven-on-seven backyard football.** Every player goes both ways. The field is 60 yards, plays are drawn up in a notebook, and you can flip any play.
- **Team builder.** Pick a hometown and a team name (or type your own), plus 14 color sets and 12 logos.
- **Schoolyard draft.** Take turns picking presidents with the other captain.
- **Campaign: Road to the White House.** Six primaries, standings, then the Convention Semifinal and the Electoral Bowl.
- **Game lengths** from Recess (1-minute quarters) to Sleepover (8-minute quarters), and three difficulty levels.
- **Announcers.** Sunny Ballot and Chuck Filibuster call the action, with optional speech. Presidents shout their famous lines when they score.
- **Audio.** Synthesized music that varies every loop, a live crowd, and sound effects. Each one can be turned on or off.
- **Online play.** Challenge a friend with a 4-letter code or find a random opponent. You can also play a friend's saved team against the computer.
- **Leaderboards** for wins, points, titles, online record and win streak.
- **Couch co-op** for two players on one keyboard.
- **Phone-friendly.** On-screen thumb stick and buttons, and you can tap a receiver to throw to him.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | Arrows / WASD | Thumb stick (left side) |
| Hike | Enter or Space | HIKE |
| Throw to receiver | 1 to 4 | Tap the receiver or his button |
| Juke (with the ball) | Space | JUKE |
| Dive (with the ball) | X / Shift | DIVE |
| Diving tackle (defense) | Space | DIVE |
| Switch defender | X / Shift | SWITCH |
| Kick meter | Space (once for power, once to aim) | KICK |
| Pause | Esc / P | II button |

**Couch co-op.** P1 uses WASD to move, F for action, G to switch or dive, and 1 to 4 to throw. P2 uses the arrows, K, L, and 7 to 0.

## Running it

- **Locally:** open `index.html` in a browser, or serve the folder (`python3 -m http.server`) and visit `http://localhost:8000`.
- **GitHub Pages:** enable Pages for this repo (Settings → Pages → deploy from branch, root folder). The game works as-is.
- **Online play and shared leaderboards** only work when the game is opened as a Claude artifact, because they use Claude's realtime room and database. Anywhere else, the game automatically runs offline: Quick Game, Campaign, Couch Co-op, and your personal record saved on the device.

## Project layout

```
index.html      UI shell + styles
js/data.js      presidents, stats, power plays, playbooks, team options, fields, campaign, announcer lines
js/engine.js    simulation: physics, blocking, tackling, passing, AI, downs, clock, kicking, overtime, power plays
js/render.js    pseudo-3D field renderer + compact snapshot format (also used for online sync)
js/art.js       procedurally drawn presidents, logos and icons
js/audio.js     WebAudio sound effects, variable chiptune music, crowd, announcer voice
js/ui.js        menus, team builder, draft, lineup, quick game, campaign, online lobby, leaderboards, settings
js/play.js      game loop, input (keyboard / touch / couch), playbook, overlays, online host/guest sync
js/net.js       leaderboards, matchmaking and live sync (degrades gracefully offline)
```

Online games are host-authoritative. The host runs the simulation and streams compact snapshots; the guest sends inputs and play calls.

*All presidential likenesses are original cartoon drawings made for parody. Quotes are famous public remarks, nicknames and good-natured jokes.*
