# Real projects

19 public projects were brought into Omnifrax by their address, the way the studio brings one: task and to-do apps, found by searching GitHub, GitLab and Codeberg, written by many different people in more than 20 languages. Nothing in them was run. Each was only read, on 30 December 2026: a project may have changed since.

## What came over

| Project | Host | Languages, by files | Files | Came over | Read as words | Left out | Failed | The app | Documents | Not converted | Seconds |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| [Alkaison/Todo-JavaScript](https://github.com/Alkaison/Todo-JavaScript) | github.com | JavaScript 1, HTML 1 | 6 | 2 | 0 | 3 | 0 | 2 screens | 1 | 62 | 3.1 |
| [tomit4/app_todo](https://github.com/tomit4/app_todo) | github.com | JavaScript 1, HTML 1 | 11 | 2 | 0 | 8 | 0 | 3 screens | 1 | 63 | 1.4 |
| [KaashDev/todo](https://github.com/KaashDev/todo) | github.com | JavaScript 1, HTML 1 | 6 | 2 | 0 | 3 | 0 | 2 screens | 1 | 10 | 1.5 |
| [jaredhanson/todos-express-sqlite](https://github.com/jaredhanson/todos-express-sqlite) | github.com | JavaScript 4, EJS 2 | 12 | 6 | 0 | 4 | 0 | 4 screens | 5 | 53 | 1.6 |
| [cvcpatton/taskmanager](https://github.com/cvcpatton/taskmanager) | github.com | Jinja 4, Python 2, HTML 1 | 12 | 6 | 1 | 4 | 0 | 6 screens | 3 | 41 | 2.0 |
| [memorisanka/ToDo_Flask](https://github.com/memorisanka/ToDo_Flask) | github.com | Python 2 | 5 | 2 | 0 | 2 | 0 | none | 2 | 53 | 1.5 |
| [DemisoDaba/task-manager](https://github.com/DemisoDaba/task-manager) | github.com | Jinja 1, Python 1, JavaScript 1 | 8 | 3 | 0 | 4 | 0 | 3 screens | 3 | 74 | 1.3 |
| [Cauebf/php-todo-list](https://github.com/Cauebf/php-todo-list) | github.com | PHP 6, JavaScript 1, SQL 1 | 12 | 8 | 0 | 3 | 0 | 5 screens | 6 | 43 | 2.1 |
| [cjdebug/studymate-php](https://github.com/cjdebug/studymate-php) | github.com | PHP 19, SQL 1, JavaScript 1 | 33 | 21 | 0 | 11 | 0 | 22 screens | 8 | 46 | 2.4 |
| [JoshH775/Java-Task-App](https://github.com/JoshH775/Java-Task-App) | github.com | Java 5, Svelte 3, TypeScript 3 | 34 | 9 | 5 | 18 | 0 | 4 screens | 7 | 30 | 2.0 |
| [PriyankaCoder1/Todo-application](https://github.com/PriyankaCoder1/Todo-application) | github.com | Java 7, HTML 1, SQL 1 | 19 | 9 | 0 | 9 | 0 | 3 screens | 8 | 39 | 1.7 |
| [zannet/todo-api](https://github.com/zannet/todo-api) | github.com | JavaScript 7, Go 5 | 24 | 7 | 5 | 11 | 0 | none | 7 | 38 | 2.1 |
| [kwon-evan/todo](https://github.com/kwon-evan/todo) | github.com | Rust 2, Nix 2 | 12 | 0 | 4 | 6 | 0 | none | 0 | 0 | 1.6 |
| [umarov/todo-android](https://github.com/umarov/todo-android) | github.com | Kotlin 19 | 66 | 0 | 19 | 46 | 0 | none | 0 | 0 | 2.3 |
| [davidfowl/TodoApi](https://github.com/davidfowl/TodoApi) | github.com | C# 40, Razor 6 | 125 | 2 | 44 | 78 | 0 | 2 screens | 1 | 5 | 4.6 |
| [tuanle03/Todo_app](https://github.com/tuanle03/Todo_app) | github.com | Ruby 63, JavaScript 11, HTML 3 | 155 | 14 | 63 | 76 | 0 | 3 screens | 12 | 40 | 5.6 |
| [sloan/js-todo-app-tutorials](https://gitlab.com/sloan/js-todo-app-tutorials) | gitlab.com | JavaScript 18, Vue 5, HTML 1 | 37 | 20 | 4 | 13 | 0 | 2 screens | 19 | 160 | 0.7 |
| [Kankys/doxa-todo](https://codeberg.org/Kankys/doxa-todo) | codeberg.org | Go 4, Shell 1 | 19 | 0 | 5 | 13 | 0 | none | 0 | 0 | 5.3 |
| [fsbraun/dashboard](https://codeberg.org/fsbraun/dashboard) | codeberg.org | JavaScript 1, HTML 1 | 5 | 2 | 0 | 2 | 0 | 4 screens | 1 | 114 | 0.7 |
| **All 19** | | | **601** | **115** | **150** | **314** | **0** | | **85** | **871** | |

- **Came over**: converted, into the app or into a document of its own.
- **Read as words**: in a language Omnifrax reads but doesn't convert yet, such as Go, Rust, Kotlin, C# and Ruby. What each file defines and uses, and its logic, are in project.json.
- **Left out**: each with its reason, such as dependency folders, styles, pictures, settings and libraries copied in. The other 22 files gave the projects their names and descriptions.
- **The app**: the screens of the one app made of the project's pages and tables. A project with none has no pages, but its programs still came over, each as a document.
- **Not converted**: lines that became gaps. The new program stops at a gap instead of guessing, and each one has to be accepted by name before the document can be approved.
- **Seconds**: from asking the host to the last document, over the network, on an ordinary laptop.

Every project.json fitted [its layout](../schema/omnifrax-project.schema.json).

## What it shows

- Projects made of pages and tables come over as one app: PHP sites, Flask apps with their Jinja templates, Express with EJS, and Razor pages.
- A project in a language Omnifrax doesn't convert yet still comes in whole, as words. Nothing is lost without a word: the report says what became of each file.
- Most gaps are in scripts written for the page itself: `document`, `localStorage`, and the page's own methods, such as `addEventListener`. Others are what a web framework gives a program, such as Flask's `request`. Each is listed with its line, and none is guessed.

## What these projects found, and what changed

Bringing real projects in found six things that the samples hadn't. Each is fixed, and each has a test now.

1. **A page that took ten minutes.** One page of davidfowl/TodoApi took 585 seconds to read. Once its Razor tags were taken out, a tag was left with an attribute without a name (`="" `), and the pattern that reads tags tried every way to split the names before it. Now each name is taken whole: the page takes 4 milliseconds, and the whole project 4.6 seconds. A test now gives every language and every converter text made to slow such patterns down.
2. **Bootstrap, converted as if it were the project's own code.** The same project keeps a copy of Bootstrap in its folder of served files, and it came over as a program with 508 gaps. Now a library copied in is left out: by its folder (`wwwroot/lib`, `public/vendor`, a `dist` folder among the served files) and by the banner such builds begin with.
3. **Razor pages.** The C# in `@code { }` showed up on the screen as text, and Blazor's own attributes left `=""` behind. Both are taken out now, and `@Name` shows the name of the value it writes.
4. **Flask.** In three projects, `request.form` made all of `app.py` fail the layout check, so none of it came over. Now it is a gap on its own line, and the rest of each file converts.
5. **GitLab's new limit, and its .zip.** GitLab.com now answers [60 questions an hour](https://docs.gitlab.com/user/gitlab_com/rate_limits/) from one address without signing in, and each file counts. Reading a project one file at a time used them up after a few projects. GitLab and Codeberg now give the whole project as one .zip: two questions for a project, whatever its size up to 40 MB. At first GitLab refused its .zip with `406 Not Acceptable`. It refuses it to any request that says a script on another site made it, so that other sites can't link its downloads into theirs, and Node's `fetch` says that of every request. The command line now says it isn't one: sloan/js-todo-app-tutorials took 27 questions before, and takes 2. A web page can't say so, so in the studio a project on GitLab is still read one file at a time.
6. **Gradle and Maven.** `gradlew` and `mvnw` are the scripts these tools put in a project to start themselves. They were counted as the project's Shell and Batch code. Now they are settings and tools.

## Bring them again

```
node scripts/real-projects.js
node scripts/real-projects.js https://github.com/owner/project https://gitlab.com/group/project
```

It prints this table. Without signing in, GitHub answers 60 questions an hour from one address, and each project on it takes two, so the 16 here take 32. Its files come from raw.githubusercontent.com and don't count. The project on GitLab and the two on Codeberg take two questions each, as each comes as one .zip.
