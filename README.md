# Veltrion Studio — landing page

A cinematic, scroll-driven landing page: a real-time 3D golden hummingbird that
flies through every section, an interactive black-chrome liquid-metal hero, and a
living crimson + gold "molten bleed" background.

Pure static site — HTML + CSS + JS (Three.js / GSAP / Lenis loaded from CDN).
No build step, no framework, no server code.

---

## View it locally
Double-click **START-WEBSITE.bat** → opens at http://localhost:8123
(Opening `index.html` directly won't work — 3D + JS modules need a server.)

---

## Put it online with GitHub Pages (free)

### Option A — GitHub website (easiest, no commands)
1. Go to https://github.com/new and create a repository, e.g. **veltrion-studio**
   (Public). Don't add a README (this folder already has one).
2. On the new repo page, click **uploading an existing file**.
3. Drag in **everything inside this folder** (index.html, the `assets` folder,
   `.nojekyll`, README.md). Commit.
4. Repo → **Settings → Pages** → Source: **Deploy from a branch** →
   Branch: **main** / **/ (root)** → Save.
5. Wait ~1 minute. Your site is live at
   `https://YOURNAME.github.io/veltrion-studio/`

### Option B — Git command line
```bash
cd "Veltrion-Studio"
git init
git add -A
git commit -m "Veltrion Studio landing page"
git branch -M main
git remote add origin https://github.com/YOURNAME/veltrion-studio.git
git push -u origin main
```
Then enable Pages (step 4 above). *(This folder is already git-initialised with a
first commit — you can skip `git init`/`add`/`commit` and go straight to
`git remote add` + `git push`.)*

---

## Notes
- A custom domain (e.g. `veltrion.studio`) can be set in Settings → Pages.
- `assets/bird-model.glb` is already optimised (Draco geometry + WebP textures,
  ~1.9 MB) so it loads fast. The Draco decoder is loaded from Google's CDN.
- Optional: drop a clip at `assets/hero.mp4` to add a video backdrop in the hero.
