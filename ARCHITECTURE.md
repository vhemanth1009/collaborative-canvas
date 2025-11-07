# Architecture

## Data flow
1. Client draws locally and buffers points.
2. Client sends `stroke.partial` messages (batched) to the server for live preview by others.
3. When stroke completes, client sends `stroke.commit` with full points.
4. Server assigns a canonical `id` and appends stroke to the room history, clearing redo stack.
5. Server emits `stroke.commit` to all clients; clients append stroke to their canonical list and draw.
6. On `undo`, server pops the last stroke from history, pushes it onto redo stack, and emits `remove` to all clients.
7. On `redo`, server re-appends the pushed stroke and emits `stroke.commit`.

## WebSocket protocol
- `initState` (server->client): `{ strokes: [...] }`
- `stroke.partial` (client->server): `{ tempId, tool, color, size, points }` (server broadcasts to others for preview)
- `stroke.partial` (server->client): same + `{ owner }`
- `stroke.commit` (client->server): `{ tempId, tool, color, size, points }` (server stores and re-emits authoritative stroke with `id`)
- `stroke.commit` (server->client): `{ id, owner, tool, color, size, points, ts }`
- `undo` (client->server): request server to pop last stroke
- `remove` (server->client): `{ id }` instruct clients to remove stroke id and redraw
- `redo` (client->server): request server to pop redo stack
- `cursor` (client->server): `{ x,y }` server broadcasts to others as `cursor` event

## Undo/Redo strategy
- Server-managed global LIFO stack. Each commit appends stroke to `strokes`. `undo` pops the most recent stroke and adds it to `undoStack`. `redo` pops from `undoStack` and re-appends.
- Pros: deterministic and simple; conflict-free because server serializes operations.
- Cons: not per-user; no complex operational transforms.

## Performance decisions
- Clients batch point events (50ms) to reduce network load, still provide near-real-time preview.
- Server emits committed strokes with full point arrays. For long strokes, consider compressing or sampling.
- Redraw is currently full replay — add snapshotting for scale.

## Conflict resolution
- Centralized server authority: operations are ordered by arrival time and applied in that order.
- Clients show previews (best-effort) but server commit is authoritative.
