# Rally Rush: branded padel mini-game (demo)

A small skill game a business can put on its website to collect leads and bring people back each week. Built as a portfolio demo for a **fictional** padel club ("Northpoint Padel Club") and a fictional drinks brand ("Citrus Spark"). Neither brand is real.

**What the client gets**

- A one-tap padel rally game that works on phones and desktops, with a "Perfect" timing system, back-glass bonus shots and a combo multiplier.
- Their logo name, colours, prize text and call-to-action button, all set in one config file.
- A weekly leaderboard that resets every Monday.
- A lead form on the game-over screen: name, optional email, and a **separate, unticked** marketing consent box (GDPR-friendly).
- An admin page showing page views, games played, average score, emails collected, opt-in rate, CTA clicks, the leaderboard and a CSV export of leads.
- Events for Google Analytics / Tag Manager (`dataLayer`) and for the host page (`postMessage`).
- Under 100 KB in total, with no libraries and no build step.

## Files

| File | What it does |
|---|---|
| `index.html` | The game page (start screen, HUD, game-over form, leaderboard) |
| `js/brand.config.js` | **Edit this for a new client**: names, texts, links, colours |
| `js/game.js` | Game engine: court, ball physics, timing, scoring |
| `js/main.js` | Screens, input, form checks, leaderboard, analytics events |
| `js/storage.js` | Saves scores, leads and stats (browser storage in this demo) |
| `js/audio.js` | Small synthesised sound effects, with a mute button |
| `admin.html`, `js/admin.js` | Dashboard with CSV export |
| `embed-example.html` | The game inside a normal web page, with a live event log |
| `css/style.css` | Layout and styles (colours come from the brand config) |

## Run it locally

Any static web server works. From this folder:

```bash
python3 -m http.server 8765
```

Then open:

- Game: http://localhost:8765/
- Second brand: http://localhost:8765/?brand=citrus
- Admin: http://localhost:8765/admin.html
- Embed example: http://localhost:8765/embed-example.html

URL options for testing:

- `?autoplay=1`: the game swings perfectly by itself (useful for recording promo videos).
- `?autostart=1`: skips the start screen (combine with `autoplay=1` for screenshots).
- `?debug=1`: exposes `window.__rr` in the browser console.

## Re-brand for a client (about 15 minutes)

1. Copy the `northpoint` block in `js/brand.config.js` and give it a new `id`.
2. Change `clubName`, `shortName`, `gameTitle`, `tagline`, `prizeText`, `ctaText`, `ctaUrl`, `privacyUrl` and `marketingConsentText`.
3. Set the colours. `court`/`courtAlt` are the two court stripes, `accent` is buttons and highlights, `ball` is the ball.
4. Set `window.RR_DEFAULT_BRAND` to the new id, or link to `index.html?brand=newid`.

## Embed on a website

```html
<div style="width:100%;max-width:380px;aspect-ratio:420/740">
  <iframe src="https://YOUR-HOST/rally-rush/index.html"
          title="Rally Rush game" allow="autoplay"
          style="width:100%;height:100%;border:0"></iframe>
</div>
```

- **WordPress:** add a "Custom HTML" block to the page and paste the code above.
- **Shopify:** Online Store → Themes → Customize → add a "Custom Liquid" section and paste the code.
- **Wix / Squarespace:** use the "Embed code" / "Code" block.

Host the game folder on any static host (Cloudflare Pages, Netlify, GitHub Pages, or the client's own server).

### Analytics events

Each event is pushed to `window.dataLayer` (if the page has Google Tag Manager) as `rally_rush_<name>`, and sent to the parent page with `postMessage({ source: 'rally-rush', name, brand, data })`:

`view`, `play_start`, `point_lost`, `game_over`, `score_saved`, `lead_captured`, `cta_click`

Names and emails are **never** sent in analytics events.

## Moving from demo storage to a real backend

In this demo, scores and leads are saved in the visitor's own browser (`localStorage`), so the admin page only shows plays from that browser. For a client, replace `js/storage.js` with a version that calls a database and keeps the same methods:

`saveScore(entry)`, `allScores()`, `leaderboard(limit)`, `weekRank(score)`, `saveLead(lead)`, `leads()`, `track(name, data)`, `stats()`, `events()`, `clear()`

Suggested tables (Supabase / Postgres):

```sql
create table scores (id uuid primary key default gen_random_uuid(), brand text, name text, score int, returns int, created_at timestamptz default now());
create table leads  (id uuid primary key default gen_random_uuid(), brand text, name text, email text, marketing_opt_in boolean, score int, created_at timestamptz default now());
create table events (id bigserial primary key, brand text, name text, data jsonb, created_at timestamptz default now());
```

Notes for the real version:

- Let the public insert rows but only signed-in admins read `leads`.
- Check scores on the server (cap the maximum, rate-limit submissions), because anyone can send a fake score from the browser.
- Put the admin page behind a login.
- **Not built in this demo:** the backend, admin login and server-side score checks.

## Device test checklist

Tested so far (desktop browser with phone-size emulation, 375×812, and 1280×800):

- [x] Start screen, game, game-over form and leaderboard fit a phone screen
- [x] Tap and Space both swing
- [x] Full game plays to game over; score, returns, glass shots shown
- [x] Form: name required; bad email rejected; marketing box needs an email
- [x] Score saved, shown on the leaderboard and highlighted
- [x] Admin numbers match the games played; CSV export escapes quotes and spreadsheet formulas
- [x] Second brand skin works from the URL only
- [x] Embedded in an iframe; host page receives events
- [x] No console errors

Still to check on real devices before showing a client:

- [ ] iPhone Safari (sound after first tap, no zoom on form fields, safe areas)
- [ ] Android Chrome (touch response, performance on a low-end phone)
- [ ] Inside a real WordPress page and a Shopify page
- [ ] Rotating the phone to landscape
