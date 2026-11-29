// Runs before every test file (vitest.config.ts `setupFiles`). The engine's modules import each
// other in a ring (land, people, crafts, care, herding, tales, teach, defy, discover), and a few
// tables in it are filled in while their module loads: the people system's job table
// (people/jobtable.ts `JOBS`) holds the land and crafts functions, and the needs, fire and people
// systems hold tables and steps from their neighbours. Which module of the ring loads first decides
// whether those are there yet. With one module graph per worker (`isolate: false`), the first test
// file a worker happened to run picked that order for every file after it: a worker that began
// with a file importing `land/index.ts` first (people/bite.test.ts) got a job table with 20 steps
// missing, so builders never built and 2 to 47 colony tests failed in other files
// (2026-11-28, LESSONS). Loading the engine's own entry first gives every worker the app's order.
import '../src/engine/index.ts';
