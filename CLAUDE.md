# Pixel game website

Shared by two people, each using their own Claude on their own device. Both Claudes read this file.

## Stack

- Plain HTML, CSS and JS. No framework, no build step. The site works by opening `index.html`.
- Files: `index.html` (landing page), `style.css` (landing look), `main.js` (landing sprite), `assets/` (images).
- `play.html` is the game itself, Eternal Realms: one self-contained file (HTML, CSS and JS inside). The landing page links to it.
- Landing colors live in the `:root` variables in `style.css` and match the game. Reuse them; don't add new hex colors in other places.

## Pixel art rules

- Sprites and screenshots are PNG in `assets/`, lowercase-hyphen names (`hero-idle.png`).
- Scale pixel art by whole numbers (2x, 4x, 8x) and keep `image-rendering: pixelated`.
- Commit exported PNGs only. Keep `.aseprite` / `.psd` source files out of git.

## Working together

- Run `git pull` before starting any change.
- One feature per branch (`git checkout -b feature-name`). Don't push straight to `main`.
- Push the branch and open a pull request. The other person reviews and merges it.
- Keep changes small and focused, so two people editing the same file rarely conflict.
- On a merge conflict, keep both people's work unless one side clearly replaces the other. Ask if unsure.
- Never force-push to `main`.
