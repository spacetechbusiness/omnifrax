// omnifrax_studio.js: from words, hands or old code to JSON, and after a person's approval to Omnifrax code, other languages or a whole app.
export { understand, buildByHand, trayOf, blankApp, HAND_WORDS } from './understand/text.js';
export { understandWithAI } from './understand/ai.js';
export { search, fieldFor } from './understand/search.js';
export { STARTERS, starter } from './understand/starters.js';
export { readPose, createGestureReader, startCamera, startVoice, GESTURES } from './understand/gesture.js';
export { migrate, runProgram, compareOutput, detectLanguage, addLanguage, LANGUAGES } from './migrate/index.js';
export { bringProject, projectReport, projectFiles, projectTree, projectLanguages, treeText, sortPath, PROJECT_LIMITS, LEFT_OUT, LAYERS as PROJECT_LAYERS } from './migrate/project.js';
export { lexicalLayer, languageOf, lexiconLanguage, pageOf, templateOf, lexicon, LEXICAL_LANGUAGES } from './migrate/lexical.js';
export { fromGitHost, parseAddress, HOSTS } from './migrate/hosts.js';
export { fromZip, fromFileList, fromMemory } from './migrate/sources.js';
export { validate, schema } from './core/validate.js';
export { checkRules } from './core/rules.js';
export { describe } from './core/describe.js';
export { explain } from './core/explain.js';
export { FORMATS, formatOf, readDocument, writeDocument, fileName } from './core/formats.js';
export { approve, isApproved, blockers, gapsOf, fingerprint } from './core/approve.js';
export { fromOmni, OmniSyntaxError } from './core/omni.js';
export { createLogic, WORDS } from './core/logic.js';
export { OmniColumn } from './core/dsa.js';
export { toLanguage, TARGET_LANGUAGES } from './build/languages.js';
export { buildProject } from './build/project.js';
export { androidStarter } from './build/android.js';
export { zip, zipEntries, unzipEntry } from './build/zip.js';
import { toOmni as write } from './core/omni.js';
import { mustBeApproved } from './core/approve.js';

/** The Omnifrax code of an approved document. Without an approval there is no code. */
export async function toOmni(doc) { await mustBeApproved(doc); return write(doc); }
