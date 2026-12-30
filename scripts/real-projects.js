// Brings real public projects in from GitHub, GitLab and Codeberg, the way the studio does, and prints a table of what
// came over of each, as in guides/real-projects.md. Nothing in them is run: each is only read, in memory.
// Run: node scripts/real-projects.js [address ...]   With no address, the projects below.
// Without signing in, GitHub answers 60 questions an hour from one address, and each project on it takes two.
import { bringProject, projectTree } from '../src/migrate/project.js';
import { fromGitHost } from '../src/migrate/hosts.js';
import { check } from '../src/core/validate.js';
import { projectSchema } from '../src/migrate/lexicon-data.js';

/** Task and to-do apps, found by searching each host: small and large, in many languages, as people really write them. */
export const PROJECTS = [
  'https://github.com/Alkaison/Todo-JavaScript', 'https://github.com/tomit4/app_todo', 'https://github.com/KaashDev/todo',
  'https://github.com/jaredhanson/todos-express-sqlite', 'https://github.com/cvcpatton/taskmanager', 'https://github.com/memorisanka/ToDo_Flask',
  'https://github.com/DemisoDaba/task-manager', 'https://github.com/Cauebf/php-todo-list', 'https://github.com/cjdebug/studymate-php',
  'https://github.com/JoshH775/Java-Task-App', 'https://github.com/PriyankaCoder1/Todo-application', 'https://github.com/zannet/todo-api',
  'https://github.com/kwon-evan/todo', 'https://github.com/umarov/todo-android', 'https://github.com/davidfowl/TodoApi', 'https://github.com/tuanle03/Todo_app',
  'https://gitlab.com/sloan/js-todo-app-tutorials', 'https://codeberg.org/Kankys/doxa-todo', 'https://codeberg.org/fsbraun/dashboard',
];

const list = process.argv.slice(2).length ? process.argv.slice(2) : PROJECTS, rows = [], total = { files: 0, brought: 0, words: 0, about: 0, left: 0, failed: 0, documents: 0, gaps: 0 };
const cell = (s) => String(s).replace(/\|/g, '\\|');
for (const address of list) {
  const t0 = performance.now(), name = address.replace(/^https:\/\/[^/]+\//, ''), host = new URL(address).hostname.replace(/^www\./, '');
  try {
    const r = await bringProject(await fromGitHost(address)), tree = projectTree(r), bad = check(tree, projectSchema);
    if (bad.length) throw new Error(`project.json doesn't fit its layout: ${bad[0].path} ${bad[0].text}`);
    const seconds = ((performance.now() - t0) / 1000).toFixed(1), langs = [...tree.languages].sort((x, y) => y.files - x.files).slice(0, 3).map((l) => `${l.language} ${l.files}`).join(', ');
    const app = r.main?.kind === 'app' ? `${r.main.doc.screens.length} screens` : r.main ? 'one program' : 'none';
    rows.push(`| [${cell(name)}](${address}) | ${host} | ${cell(langs)} | ${r.counts.files} | ${r.counts.brought} | ${r.counts.words} | ${r.counts.left} | ${r.counts.failed} | ${app} | ${r.documents.length} | ${r.counts.gaps} | ${seconds} |`);
    for (const k of Object.keys(total)) total[k] += k === 'documents' ? r.documents.length : r.counts[k];
    console.error(`ok   ${name} (${seconds} s)`);
  } catch (e) {
    rows.push(`| [${cell(name)}](${address}) | ${host} | ${cell(e.message.slice(0, 200))} | | | | | | | | | |`); console.error(`FAIL ${name}: ${e.message}`); process.exitCode = 1;
  }
}
console.log(['| Project | Host | Languages, by files | Files | Came over | Read as words | Left out | Failed | The app | Documents | Not converted | Seconds |',
  '| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |', ...rows,
  `| **All ${list.length}** | | | **${total.files}** | **${total.brought}** | **${total.words}** | **${total.left}** | **${total.failed}** | | **${total.documents}** | **${total.gaps}** | |`].join('\n'));
console.error(`${total.about} ${total.about === 1 ? 'file gave' : 'files gave'} the projects their names and descriptions.`);
