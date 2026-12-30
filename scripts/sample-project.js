// A made-up old project for the pictures: a corner shop's task app, written over the years in many languages, the way
// real projects are. Pages and templates, SQL, Python, Go, PHP, Ruby, C, Kotlin and Swift, a library copied in,
// dependency folders, pictures and a key file. Every name in it is invented.

/** The files of the project, by path, as text or bytes: { 'corner-tasks/README.md': '# Corner Tasks ...', ... }. */
export function sampleProject(top = 'corner-tasks') {
  const files = {
    'README.md': '# Corner Tasks\n\nA small app to keep the tasks of a corner shop, with the staff who do them.\n',
    'package.json': '{"name":"corner-tasks","description":"Tasks for a corner shop"}',
    'index.html': '<!doctype html><html><head><title>Tasks</title><script src="/js/app.js"></script></head><body><h1>Tasks</h1><a href="about.html">About</a><form id="task"><input name="title" required><button>Add</button></form></body></html>',
    'about.html': '<html><body><h1>About us</h1><p>We keep the shop tidy.</p></body></html>',
    'public/js/app.js': 'function add(a, b) { return a + b; }\nconsole.log(add(2, 3));\n'.repeat(8),
    'public/vendor/jquery/jquery.js': '/*! jQuery v3.7.1 | (c) OpenJS Foundation and other contributors | jquery.org/license */\nvar jQuery = function () {};\n',
    'views/list.ejs': '<h1>Your tasks</h1>\n<ul><% tasks.forEach(function (t) { %><li><%= t.title %></li><% }) %></ul>\n',
    'views/partials/header.ejs': '<header><%= title %></header>\n',
    'templates/base.html': '<html>{% block content %}{% endblock %}</html>',
    'templates/done.html': '{% extends "base.html" %}{% block content %}<h1>{{ title }}</h1><ul>{% for t in tasks %}<li>{{ t.name }}</li>{% endfor %}</ul>{% endblock %}',
    'db/schema.sql': 'CREATE TABLE task (id INTEGER PRIMARY KEY, title TEXT NOT NULL, done BOOLEAN DEFAULT 0);\n',
    'tools/report.py': 'def total(xs):\n    """Sum them."""\n    return sum(xs)\n\nprint(total([1, 2, 3]))\n'.repeat(5),
    'server/main.go': 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfor i := 0; i < 3; i++ {\n\t\tif i > 1 { fmt.Println(i) }\n\t}\n}\n'.repeat(12),
    'server/store.go': 'package main\n\ntype Store struct{ n int }\n\nfunc (s *Store) Add() { s.n++ }\n'.repeat(6),
    'server/store.ts': 'export interface Task { id: number; title: string }\nexport function find(id: number): Task | undefined { return undefined; }\n'.repeat(10),
    'native/util.h': '#ifndef UTIL_H\n#define UTIL_H\nint twice(int x);\n#endif\n',
    'native/util.c': '#include "util.h"\n#include <stdio.h>\nint twice(int x) { return x * 2; }\nint main(void) { printf("%d\\n", twice(21)); return 0; }\n',
    'legacy/page.php': '<html><body><h1><?php echo $title; ?></h1><p>Welcome back to the shop.</p><ul><?php foreach ($tasks as $t): ?><li><?= $t["title"] ?></li><?php endforeach; ?></ul></body></html>',
    'legacy/lib.php': '<?php\nfunction greet($n) { return "Hi " . $n; }\necho greet("Ana");\n',
    'scripts/deploy': '#!/usr/bin/env bash\nset -e\ndeploy() { echo "deploying"; }\ndeploy\n',
    'app/models/task.rb': 'class Task < ApplicationRecord\n  validates :title, presence: true\n  def done?\n    done\n  end\nend\n'.repeat(4),
    'app/views/tasks/_form.html.erb': '<%= form_with model: @task do |f| %><%= f.text_field :title %><% end %>',
    'app/views/tasks/index.html.erb': '<h1>Tasks</h1><% @tasks.each do |t| %><p><%= t.title %></p><% end %>',
    'web/src/App.vue': '<template>\n  <h1>{{ title }}</h1>\n</template>\n<script>\nexport default { data() { return { title: "Hi" } } }\n</script>\n',
    'android/app/src/main/java/shop/MainActivity.kt': 'package shop\n\nclass MainActivity : AppCompatActivity() {\n  override fun onCreate(b: Bundle?) { super.onCreate(b) }\n}\n'.repeat(5),
    'ios/AppDelegate.swift': 'import UIKit\n\n@main\nclass AppDelegate: UIResponder, UIApplicationDelegate {\n  func go() { }\n}\n'.repeat(4),
    'styles/site.css': 'body { color: #222 }\n'.repeat(40),
    'img/logo.png': new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]),
    'img/hero.jpg': new Uint8Array(4000),
    '.env': 'NOT_A_REAL_KEY=1',
    'requirements.txt': 'flask\n',
    'Makefile': 'all:\n\techo hi\n',
    'docs/guide.md': '# Guide\n'.repeat(30),
    'data/tasks.csv': 'a,b\n1,2\n'.repeat(50),
  };
  for (let i = 0; i < 60; i++) files[`node_modules/pkg${i}/index.js`] = 'module.exports = 1';
  for (let i = 0; i < 12; i++) files[`server/handlers/h${i}.go`] = `package handlers\n\nfunc Handle${i}() int {\n\tif ${i} > 3 { return ${i} }\n\treturn 0\n}\n`.repeat(1 + (i % 4));
  return Object.fromEntries(Object.entries(files).map(([p, c]) => [`${top}/${p}`, c]));
}
