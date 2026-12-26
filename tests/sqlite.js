// Newer Node versions have a small database inside. Where it's missing, its one test is skipped.
export let DatabaseSync = null;
try { const quiet = process.emitWarning; process.emitWarning = () => {}; ({ DatabaseSync } = await import('node:sqlite')); process.emitWarning = quiet; } catch { /* not in this Node */ }
