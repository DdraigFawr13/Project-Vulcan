# danger

Every danger the valley knew of, from its beginning to its end (P8 Slice 10).

Detail: `docs/THREATS_ON_SCREEN.md`.

- **Public API:** `index.ts`: `dangerSystem` (every minute, last of all, no stream), `dangersOf`, `dangersNow`, `toldOf` (the lines kept of one), `standOf` (how the valley stood that day), `KINDS`.
- **Kinds (`kinds.ts`):** raid, wolves, fire, the dead, below, dragon, outbreak, famine: for each what lasts now (read from its own system's rows), which ledger lines tell of it and which end it. A new threat adds one entry.
- **History (`system.ts`):** a `danger` row when one begins, its place each minute, the bell that rang for it, how the valley stood when its foes last came in before a loss, its last line; the lines' words in `dangerTold`, so the page still reads once those days are sealed (the last 40 dangers). A raid still gathers lines a week after, and any danger the deaths it caused. Wolves that went for nobody are forgotten; a wolf that falls on someone away from the town is begun and over in a minute.
- **State owned:** tables `danger`, `dangerTold`; state `seen`.
- **Read by:** the worker (`dangerview.ts`, `dangerpage.ts`).
- **Invariants:** writes no line, draws no lot, changes no other table: play is the same without it (its rows take entity ids, so words chosen by an id may differ).
- **Tests:** `danger.test.ts`.
