# Questboard – Pixel Story (Mobile)

A lightweight, offline-friendly habit/quest app with a retro pixel avatar, **Story Mode** cutscenes, and chiptune loops.

## Quick start (GitHub Pages)
1. Create a new repository (public is fine): **questboard** (or any name).
2. Upload *all* files from this folder (keep the same structure). Easiest is **Add file → Upload files** and drag everything in.
3. Commit to the **main** branch.
4. Go to **Settings → Pages**:
   - **Source**: *Deploy from a branch*
   - **Branch**: `main` and **/ (root)**
   - Click **Save**.
5. After a minute, your site will be live at:
   - `https://<your-username>.github.io/<your-repo-name>/`

### Local testing (optional)
Open `index.html` in a desktop browser or serve the folder with any static server (e.g., VS Code Live Server).

## Features
- Daily/weekly/one-time **quests** with XP, streaks, and coins
- **Retro pixel avatar** w/ palettes, hats, pets + shop
- **Story Mode** unlocks at levels 1/3/6/10/15, with pixel scenes & music
- Works **offline** after first load (PWA service worker)
- Mobile-friendly layout and tap targets

## Notes
- Autoplay audio is blocked on mobile; tap a button to enable sound the first time.
- Saves are stored in the browser. Clearing site data resets progress.
- If you use a custom domain, create a **CNAME** file with the domain and point DNS to GitHub Pages.

Enjoy!
