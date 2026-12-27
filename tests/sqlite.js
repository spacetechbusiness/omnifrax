// Newer Node versions have a small database inside. Where it's missing, its one test is skipped.
export let DatabaseSync = null;
const quiet = process.emitWarning; process.emitWarning = () => {};
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* not in this Node */ } finally { process.emitWarning = quiet; }
