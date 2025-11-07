# Collaborative Canvas

## Quick start

1. `npm install`
2. `npm start`
3. Open `http://localhost:3000` in multiple browser windows to test collaboration.

## What works
- Brush and eraser with color and size
- Real-time live preview (batched) and authoritative commits
- Remote cursors
- Global undo/redo (server-managed global stack)

## Known limitations
- Undo is global LIFO (undoes the last committed stroke globally). This is simple and deterministic but may surprise users who expect per-user undo.
- Redraw is naive (replays entire stroke history) — acceptable for small histories, for large scale you'd use tiling or snapshotting.
- No authentication or rooms beyond default `main` (bonus: add room query param).

## Time spent
Estimated ~6-10 hours to implement a working prototype and polish.

## How to test
- Run server
- Open two or more windows/tabs; draw and watch changes in real-time
- Test undo/redo from any client — it affects canvas globally
