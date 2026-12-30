// Writes the Omnifrax lexicon: how to read code in about 100 languages as words. It is one JSON file anyone can read
// and extend. Edit the languages here, and their words in scripts/lexicon-words.json, then run: npm run build
//   schema/omnifrax-lexicon.json          the lexicon
//   schema/omnifrax-lexicon.schema.json   the layout of the lexicon
//   schema/omnifrax-project.schema.json   the layout of project.json, the tree a whole project becomes
//   src/migrate/lexicon-data.js           all three, for the code to import
// The words of each language (reserved, contextual, literals, types, word operators), its symbols, and the words of
// its decisions, loops and errors were copied from its own specification or reference, listed in its sources, on the
// date it says it was checked. Where a list was changed after that, "fixed" says how and why.
import { readFileSync, writeFileSync } from 'node:fs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const WORDS = JSON.parse(readFileSync(at('scripts/lexicon-words.json'), 'utf8'));
const w = (s) => s.trim().split(/\s+/);
// No lookbehind: Safari before 16.4 can't read it, and the studio must open there.
const rx = (r, more = {}) => { if (/\(\?<[=!]/.test(r.source)) throw new Error(`No lookbehind: ${r.source}`); return { pattern: r.source, ...(r.flags && { flags: r.flags }), ...more }; };
const as = (kind) => (r, more) => ({ kind, ...rx(r, more) });
const fn = as('function'), type = as('type'), mod = as('module'), table = as('table'), value = as('value');

/** How each family of languages writes comments and text. A language can add marks of its own. */
const families = {
  c: { about: '// and /* */ comments. Text in " or \', and in ` over several lines', braces: true, line: ['//'], block: [['/*', '*/']], quote: ['"', '\''], long: [['`', '`']] },
  cchar: { about: '// and /* */ comments. Text in ", and \' around one letter', braces: true, line: ['//'], block: [['/*', '*/']], quote: ['"'], char: true },
  jvm: { about: '// and /* */ comments. Text in ", and in """ over several lines. \' around one letter', braces: true, line: ['//'], block: [['/*', '*/']], quote: ['"'], char: true, long: [['"""', '"""']] },
  go: { about: '// and /* */ comments. Text in ", raw text in `, and \' around one letter', braces: true, line: ['//'], block: [['/*', '*/']], quote: ['"'], char: true, long: [['`', '`']] },
  swift: { about: '// and /* */ comments. Text in ", and in """ over several lines', braces: true, line: ['//'], block: [['/*', '*/']], quote: ['"'], long: [['"""', '"""']] },
  dart: { about: '// and /* */ comments. Text in " or \', and in """ or \'\'\' over several lines', braces: true, line: ['//'], block: [['/*', '*/']], quote: ['"', '\''], long: [['"""', '"""'], ['\'\'\'', '\'\'\'']] },
  py: { about: '# comments. Text in " or \', and in """ or \'\'\' over several lines. A text alone at the start of a line describes the code', line: ['#'], quote: ['"', '\''], long: [['"""', '"""'], ['\'\'\'', '\'\'\'']], doc: true },
  hash: { about: '# comments. Text in " or \'', line: ['#'], quote: ['"', '\''] },
  sh: { about: '# comments where a word starts. Text in " or \', over several lines too', line: ['#'], quote: ['"', '\''], wordHash: true, span: true },
  ps: { about: '# and <# #> comments. Text in " or \', and in @" "@ or @\' \'@ over several lines. ` escapes', line: ['#'], block: [['<#', '#>']], quote: ['"', '\''], long: [['@"', '"@'], ['@\'', '\'@']], wordHash: true, span: true, escape: '`' },
  rb: { about: '# comments, and =begin to =end at the start of lines. Text in " or \'. Nothing after __END__ is code', line: ['#'], quote: ['"', '\''], atStart: [['=begin', '=end']], end: ['__END__'] },
  perl: { about: '# comments, and documentation from =pod (or =head1 and its kin) to =cut. Text in " or \'. Nothing after __END__ or __DATA__ is code', line: ['#'], quote: ['"', '\''], atStart: [['=pod', '=cut'], ['=head1', '=cut'], ['=head2', '=cut'], ['=over', '=cut'], ['=item', '=cut'], ['=begin', '=cut'], ['=encoding', '=cut']], end: ['__END__', '__DATA__'] },
  julia: { about: '# and #= =# comments. Text in ", and in """ over several lines', line: ['#'], block: [['#=', '=#']], quote: ['"'], long: [['"""', '"""']], doc: true },
  nim: { about: '# and #[ ]# comments. Text in ", and in """ over several lines', line: ['#'], block: [['#[', ']#']], quote: ['"'], long: [['"""', '"""']], doc: true },
  ex: { about: '# comments. Text in " or \', and in """ or \'\'\' over several lines', line: ['#'], quote: ['"', '\''], long: [['"""', '"""'], ['\'\'\'', '\'\'\'']], doc: true },
  sql: { about: '-- and /* */ comments. Text in \' or ", over several lines too', line: ['--'], block: [['/*', '*/']], quote: ['\'', '"'], span: true },
  lua: { about: '-- comments, and --[[ ]] or --[==[ ]==] over several lines. Text in " or \', and in [[ ]] or [==[ ]==]', line: ['--'], quote: ['"', '\''] },
  hs: { about: '-- and {- -} comments. Text in ", and \' around one letter', line: ['--'], block: [['{-', '-}']], quote: ['"'], char: true },
  ada: { about: '-- comments. Text in ", where "" is a quote mark', line: ['--'], quote: ['"'], escape: '' },
  lisp: { about: '; and #| |# comments. Text in ", over several lines too', line: [';'], block: [['#|', '|#']], quote: ['"'], span: true },
  asm: { about: '; comments, and # at the start of a line. Text in " or \'', line: [';'], lineStart: ['#'], quote: ['"', '\''] },
  erl: { about: '% comments. Text in "', line: ['%'], quote: ['"'] },
  matlab: { about: '% and %{ %} comments. Text in ", and in \' unless the \' follows a name (then it turns a matrix)', line: ['%'], block: [['%{', '%}']], quote: ['"'], escape: '' },
  ml: { about: '(* *) comments. Text in ", over several lines too', block: [['(*', '*)']], quote: ['"'], span: true },
  fs: { about: '// and (* *) comments. Text in ", and in """ over several lines', line: ['//'], block: [['(*', '*)']], quote: ['"'], long: [['"""', '"""']] },
  pas: { about: '//, { } and (* *) comments. Text in \', where \'\' is a quote mark', line: ['//'], block: [['{', '}'], ['(*', '*)']], quote: ['\''], escape: '' },
  vb: { about: '\' and REM comments. Text in ", where "" is a quote mark', line: ['\''], rem: true, quote: ['"'], escape: '' },
  bat: { about: ':: and REM comments. Text in "', line: ['::'], rem: true, quote: ['"'], escape: '' },
  fortran: { about: '! comments. Text in \' or ", where a doubled mark is a quote mark', line: ['!'], quote: ['\'', '"'], escape: '' },
  cobol: { about: '*> comments, and a * or / in column 7. Text in " or \'', line: ['*>'], column7: true, quote: ['"', '\''], escape: '' },
  smalltalk: { about: 'Comments in ". Text in \', where \'\' is a quote mark', block: [['"', '"']], quote: ['\''], escape: '' },
  vim: { about: '" comments at the start of a line. Text in \'', lineStart: ['"'], quote: ['\''], escape: '' },
  markup: { about: '<!-- --> comments', block: [['<!--', '-->']] },
  web: { about: 'A page with code in it: <!-- -->, // and /* */ comments. Text in " or \', and in ` over several lines', braces: true, line: ['//'], block: [['<!--', '-->'], ['/*', '*/']], quote: ['"', '\''], long: [['`', '`']] },
  template: { about: 'A page with the tags of a template in it: comments of HTML and of the template', block: [['<!--', '-->'], ['{#', '#}'], ['<%--', '--%>'], ['{{!--', '--}}'], ['{{--', '--}}'], ['@*', '*@']] },
  plain: { about: 'No comments or text marks of its own' },
};

/** Marks some languages have that a table can't say: each is read by its own small rule. */
const specials = {
  'slash-regex': 'A / that starts a regular expression, told apart from division by what comes before it',
  'cpp-raw': 'Raw text R"x( )x", with u8, u, U or L before it',
  'rust-raw': 'Raw text r"", r#""#, br"" and cr"", with up to 255 #',
  'swift-extended': 'Text in #" "# and #""" """#, with as many # as it opens with',
  'cs-verbatim': 'Text in @" " where "" is a quote mark, and raw text in three or more "',
  'lua-long': 'Long text [[ ]] and [==[ ]==], and long comments --[[ ]] and --[==[ ]==], at any level of =',
  'ruby-percent': 'Text in %w( ), %q{ }, %r[ ] and their kin',
  'perl-quote': 'Text in q( ), qq{ }, qw/ /, and patterns in m/ /, s/ / /, tr/ / / and y/ / /',
  'matlab-quote': 'A \' after a name, ) or ] turns a matrix; anywhere else it starts text',
};

/** How a word is written: what the reader takes as one word, a name or a keyword. Most languages write words as plain
 *  does; a language that lets other marks into its words names its shape. Only lookahead, and each repeat bounded where
 *  it looks ahead, so no line can make one slow. Each shape reads its examples whole. */
const shapes = {
  plain: { about: 'Letters, digits, _ and $, not starting with a digit', ...rx(/[\p{L}_$][\p{L}\p{N}_$]*/u), examples: w('total _id $el') },
  ruby: { about: 'As plain, and a ? or ! may end it', ...rx(/[\p{L}_$][\p{L}\p{N}_$]*(?:[?!](?![=~]))?/u), examples: w('defined? save! empty?') },
  julia: { about: 'As plain, and ! may end it', ...rx(/[\p{L}_][\p{L}\p{N}_]*(?:!(?!=))*/u), examples: w('push! map!') },
  prime: { about: 'As plain, and \' may follow its first letter', ...rx(/[\p{L}_][\p{L}\p{N}_']*/u), examples: w('foldl\' x\'\'') },
  lean: { about: 'As prime, and a ? or ! may end it', ...rx(/[\p{L}_][\p{L}\p{N}_']*(?:[?!](?!=))?/u), examples: w('get? get! x\'') },
  lisp: { about: 'A symbol: letters, digits and most marks, after at most three of * % &', ...rx(/[*%&]{0,3}[\p{L}_$][\p{L}\p{N}_$*%&!?<>=+/.:~^-]*/u), examples: w('let* set-car! null? string->symbol *global* &rest for/list') },
  hyphen: { about: 'As plain, and - between parts when a letter follows it', ...rx(/[\p{L}_$][\p{L}\p{N}_$]*(?:-(?=[\p{L}_])[\p{L}\p{N}_$]+)*/u), examples: w('Get-ChildItem CLASS-DATA is-prime DCL-PROC') },
  cobol: { about: 'Letters and digits with - between them, and a letter among its first 31', ...rx(/(?=[\p{N}-]{0,30}\p{L})[\p{L}\p{N}]+(?:-+[\p{L}\p{N}]+)*/u), examples: w('END-IF 100-MAIN COMP-3 WS-COUNT-1') },
  nix: { about: 'Letters, digits, _, \' and -: a-b is one name', ...rx(/[\p{L}_][\p{L}\p{N}_'-]*/u), examples: w('mkDerivation build-inputs x\'') },
  dotted: { about: 'Letters, digits, _ and ., not starting with a digit or a . before one', ...rx(/(?:\p{L}|\.(?!\p{N}))[\p{L}\p{N}._]*/u), examples: w('is.na data.frame .libPaths') },
};
for (const [k, s] of Object.entries(shapes)) for (const e of s.examples) if (!new RegExp(`^(?:${s.pattern})$`, 'u').test(e)) throw new Error(`The ${k} shape doesn't read ${e}`);
// Which languages write words in a shape of their own.
const SHAPE_OF = { Ruby: 'ruby', Crystal: 'ruby', Elixir: 'ruby', Julia: 'julia', Haskell: 'prime', PureScript: 'prime', Idris: 'prime', OCaml: 'prime', 'Standard ML': 'prime', 'F#': 'prime', Lean: 'lean', 'Common Lisp': 'lisp', 'Emacs Lisp': 'lisp', Scheme: 'lisp', Racket: 'lisp', Clojure: 'lisp', Raku: 'hyphen', PowerShell: 'hyphen', ABAP: 'hyphen', RPG: 'hyphen', COBOL: 'cobol', Nix: 'nix', R: 'dotted' };

// Patterns shared by several languages. Each looks at one line with comments and text taken out, and its first group
// is the name.
const N = '[A-Za-z_]\\w*';
const JS_DEFINES = [
  fn(/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/),
  type(/^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/),
  fn(/^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s+)?(?:function\b|(?:\([^()]*\)|[A-Za-z_$][\w$]*)\s*(?::\s*[^=]+)?=>)/),
  fn(/^\s*(?:(?:static|async|get|set|public|private|protected|readonly|override|abstract)\s+)*\*?\s*(#?[A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\s*\([^;]*$/, { where: 'member' }),
];
const TS_DEFINES = [...JS_DEFINES, type(/^\s*(?:export\s+)?(?:declare\s+)?(?:interface|type|enum)\s+([A-Za-z_$][\w$]*)/), mod(/^\s*(?:export\s+)?(?:declare\s+)?(?:namespace|module)\s+([A-Za-z_$][\w$]*)/)];
const JS_USES = [rx(/\bfrom\s*['"]([^'"]+)['"]/), rx(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/), rx(/^\s*import\s*['"]([^'"]+)['"]/), rx(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/)];
// A function written as "type name(...)", as in C, C++, Java, C# and Dart. Only outside function bodies, so a call is
// never taken for one. After the name: its parameters, closed with a body or => to follow, or open to the next line.
const PARAMS = '(?:[^;(){}]|\\([^()]*\\))*';
const typed = (mods, name = N) => ({ kind: 'function', pattern: `^\\s*(?:@\\w+(?:\\([^)]*\\))?\\s+)*(?:(?:${mods})\\s+)*(?:<[^>]+>\\s+)?(?:[\\w.<>\\[\\],?*&:]+\\s+)+[*&]*(?:${N}::)?(~?${name})\\s*\\((?:${PARAMS}\\)[^;={]*(?:\\{.*|=>.*)?|${PARAMS})$`, where: 'top' });
const C_DEFINES = [typed('static|inline|extern|const|unsigned|signed|struct|enum'), type(/^\s*(?:typedef\s+)?(?:struct|union|enum)\s+([A-Za-z_]\w*)\s*\{?\s*$/), type(/^\s*}\s*([A-Za-z_]\w*)\s*;/)];
const CPP_DEFINES = [typed('static|inline|extern|const|virtual|explicit|constexpr|consteval|friend|unsigned|signed|template\\s*<[^>]*>'), type(/^\s*(?:template\s*<[^>]*>\s*)?(?:class|struct|union|enum(?:\s+class)?)\s+(?:\w+\s+)?([A-Za-z_]\w*)\s*(?:final\s*)?(?:[:{]|$)/), mod(/^\s*namespace\s+([A-Za-z_][\w:]*)/)];
const JAVA_DEFINES = [typed('public|private|protected|static|final|abstract|synchronized|native|default|strictfp'), type(/\b(?:class|interface|enum|record)\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w.]+)/)];
const CS_DEFINES = [typed('public|private|protected|internal|static|virtual|override|abstract|sealed|async|extern|unsafe|partial|new|readonly'), type(/\b(?:class|interface|enum|struct|record)\s+([A-Za-z_]\w*)/), mod(/^\s*namespace\s+([\w.]+)/)];
const INCLUDE = rx(/^\s*#\s*include\s*[<"]([^>"]+)[>"]/);
const PY_DEFINES = [fn(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/), type(/^\s*class\s+([A-Za-z_]\w*)/)];
const PY_USES = [rx(/^\s*import\s+([\w.]+)/), rx(/^\s*from\s+([\w.]+)\s+import\b/)];
const LISP_DEFINES = [fn(/^\s*\((?:defun|defmacro|defgeneric|defmethod|define-syntax)\s+\(?([^\s()]+)/), fn(/^\s*\(define\s+\(([^\s()]+)/), value(/^\s*\(def(?:var|parameter|constant)?\s+([^\s()]+)/), type(/^\s*\((?:defclass|defstruct|define-record-type|defrecord|deftype|defprotocol)\s+\(?([^\s()]+)/)];
const HASKELL_DEFINES = [mod(/^module\s+([\w.]+)/), type(/^(?:data|newtype|type|class)\s+([A-Z]\w*)/), fn(/^([a-z_][\w']*)\s*::/)];
// Heredocs: text from the next line up to a line that holds the name again.
const HEREDOC = {
  shell: rx(/<<-?[ \t]*(?:'([A-Za-z_]\w*)'|"([A-Za-z_]\w*)"|\\?([A-Za-z_]\w*))/),
  ruby: rx(/<<[~-]?(?:'([A-Za-z_]\w*)'|"([A-Za-z_]\w*)"|`([A-Za-z_]\w*)`|([A-Z_][A-Z0-9_]*))/),
  perl: rx(/<<~?(?:'([A-Za-z_]\w*)'|"([A-Za-z_]\w*)"|([A-Z_][A-Z0-9_]*))/),
  php: rx(/<<<[ \t]*(?:'([A-Za-z_]\w*)'|"([A-Za-z_]\w*)"|([A-Za-z_]\w*))/),
};
// Pages written as templates: the tags are taken out, and what is left becomes a screen of the app.
const ERB = ['<%', '%>'], CURLY = ['{{', '}}'], BLOCK = ['{%', '%}'], NOTE = ['{#', '#}'];
const PAREN = '(?:\\s*\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\))?';

/** Every language: its name, its file endings, how it writes comments and text, its keywords, the words of its logic,
 *  and what a definition and a use look like, line by line. */
const languages = [
  { name: 'JavaScript', extensions: w('js mjs cjs'), family: 'c', special: ['slash-regex'], defines: JS_DEFINES, uses: JS_USES, converts: 'javascript' },
  { name: 'JSX', extensions: w('jsx'), family: 'c', special: ['slash-regex'], defines: JS_DEFINES, uses: JS_USES },
  { name: 'TypeScript', extensions: w('ts tsx mts cts'), family: 'c', special: ['slash-regex'], defines: TS_DEFINES, uses: JS_USES },
  { name: 'CoffeeScript', extensions: w('coffee'), family: 'hash', block: [['###', '###']], defines: [fn(/^\s*([A-Za-z_$][\w$]*)\s*[:=]\s*(?:\([^)]*\))?\s*[-=]>/), type(/^\s*class\s+([A-Za-z_$][\w$]*)/)], uses: [rx(/require\s*\(?\s*['"]([^'"]+)['"]/)] },
  { name: 'Vue', extensions: w('vue'), family: 'web', defines: JS_DEFINES, uses: JS_USES, page: { section: 'template', strip: [CURLY] } },
  { name: 'Svelte', extensions: w('svelte'), family: 'web', defines: JS_DEFINES, uses: JS_USES, page: { drop: ['script', 'style'], strip: [['{', '}']] } },
  { name: 'Astro', extensions: w('astro'), family: 'web', defines: TS_DEFINES, uses: JS_USES, page: { frontmatter: true, drop: ['script', 'style'], strip: [['{', '}']] } },
  { name: 'Python', extensions: w('py pyw pyi'), family: 'py', defines: PY_DEFINES, uses: PY_USES, converts: 'python' },
  { name: 'Jupyter notebooks', extensions: w('ipynb'), family: 'py', notebook: true, defines: PY_DEFINES, uses: PY_USES },
  { name: 'Mojo', extensions: w('mojo'), family: 'py', defines: [fn(/^\s*(?:fn|def)\s+([A-Za-z_]\w*)/), type(/^\s*(?:struct|trait|class)\s+([A-Za-z_]\w*)/)], uses: PY_USES },
  { name: 'GDScript', extensions: w('gd'), family: 'py', defines: [fn(/^\s*(?:static\s+)?func\s+([A-Za-z_]\w*)/), type(/^\s*(?:class_name|class)\s+([A-Za-z_]\w*)/)], uses: [rx(/\b(?:preload|load)\(\s*"([^"]+)"/)] },
  { name: 'Java', extensions: w('java'), family: 'jvm', defines: JAVA_DEFINES, uses: [rx(/^\s*import\s+(?:static\s+)?([\w.]+)/)], converts: 'java' },
  { name: 'Kotlin', extensions: w('kt kts'), family: 'jvm', nest: true, defines: [fn(/\bfun\s+(?:<[^>]*>\s*)?(?:[\w.]+\.)?([A-Za-z_]\w*)\s*\(/), type(/\b(?:class|interface|object)\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w.]+)/)], uses: [rx(/^\s*import\s+([\w.]+)/)] },
  { name: 'Scala', extensions: w('scala sc'), family: 'jvm', nest: true, defines: [fn(/\bdef\s+([A-Za-z_]\w*)/), type(/\b(?:class|trait|object|enum)\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w.]+)/)], uses: [rx(/^\s*import\s+([\w.]+)/)] },
  { name: 'Groovy', extensions: w('groovy gvy'), names: w('Jenkinsfile'), family: 'jvm', defines: [fn(/^\s*(?:(?:public|private|protected|static)\s+)*def\s+([A-Za-z_]\w*)\s*\(/), ...JAVA_DEFINES], uses: [rx(/^\s*import\s+(?:static\s+)?([\w.]+)/)] },
  { name: 'Apex', extensions: w('cls trigger'), family: 'cchar', quote: ['\''], ci: true, defines: [typed('public|private|protected|global|static|final|abstract|virtual|override|webservice|testmethod'), type(/\b(?:class|interface|enum|trigger)\s+([A-Za-z_]\w*)/i)] },
  { name: 'C#', extensions: w('cs csx'), family: 'cchar', special: ['cs-verbatim'], long: [['"""', '"""']], defines: CS_DEFINES, uses: [rx(/^\s*(?:global\s+)?using\s+(?:static\s+)?([\w.]+)\s*;/)] },
  { name: 'Visual Basic', extensions: w('vb frm cls'), family: 'vb', ci: true, sniff: rx(/^(?:VERSION\s+\d|Attribute\s+VB_|Option\s+Explicit)/im), defines: [fn(/^\s*(?:(?:public|private|friend|protected|shared|overrides|overridable|async)\s+)*(?:sub|function)\s+([A-Za-z_]\w*)/i), type(/^\s*(?:(?:public|private|friend)\s+)?(?:class|module|structure|interface|enum)\s+([A-Za-z_]\w*)/i)], uses: [rx(/^\s*imports\s+([\w.]+)/i)] },
  { name: 'VBScript', extensions: w('vbs'), family: 'vb', ci: true, defines: [fn(/^\s*(?:(?:public|private)\s+)?(?:sub|function)\s+([A-Za-z_]\w*)/i), type(/^\s*class\s+([A-Za-z_]\w*)/i)] },
  { name: 'F#', extensions: w('fs fsx fsi'), family: 'fs', nest: true, defines: [fn(/^\s*let\s+(?:rec\s+|inline\s+|private\s+)*([A-Za-z_]\w*)\s*[^=]*=/), type(/^\s*type\s+([A-Za-z_]\w*)/), mod(/^\s*(?:module|namespace)\s+([\w.]+)/)], uses: [rx(/^\s*open\s+([\w.]+)/)] },
  { name: 'C', extensions: w('c h'), family: 'cchar', defines: C_DEFINES, uses: [INCLUDE], converts: 'c' },
  { name: 'C++', extensions: w('cpp cc cxx c++ hpp hh hxx h++ ipp tpp'), family: 'cchar', special: ['cpp-raw'], defines: CPP_DEFINES, uses: [INCLUDE, rx(/^\s*import\s+([\w.:]+)\s*;/)] },
  { name: 'CUDA', extensions: w('cu cuh'), family: 'cchar', special: ['cpp-raw'], defines: [typed('static|inline|extern|const|__global__|__device__|__host__|__forceinline__|template\\s*<[^>]*>'), ...CPP_DEFINES.slice(1)], uses: [INCLUDE] },
  { name: 'Arduino', extensions: w('ino'), family: 'cchar', defines: CPP_DEFINES, uses: [INCLUDE] },
  { name: 'Objective-C', extensions: w('m mm'), family: 'cchar', sniff: rx(/^\s*(?:@interface|@implementation|@protocol|@end|#import|#include)\b/m), defines: [fn(/^\s*[-+]\s*\([^)]*\)\s*([A-Za-z_]\w*)/), type(/^\s*@(?:interface|implementation|protocol)\s+([A-Za-z_]\w*)/), ...C_DEFINES], uses: [rx(/^\s*#\s*(?:import|include)\s*[<"]([^>"]+)[>"]/), rx(/^\s*@import\s+([\w.]+)/)] },
  { name: 'MATLAB', extensions: w('m'), family: 'matlab', line: ['...'], special: ['matlab-quote'], defines: [fn(/^\s*function\s+(?:\[?[\w, ]*\]?\s*=\s*)?([A-Za-z_]\w*)/), type(/^\s*classdef\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/)] },
  { name: 'D', extensions: w('d di'), family: 'cchar', block: [['/+', '+/']], long: [['`', '`']], nest: true, defines: [typed('static|final|abstract|override|pure|nothrow|private|public|protected|package|export|shared|immutable|const|auto'), type(/^\s*(?:(?:public|private|final|abstract)\s+)*(?:class|struct|interface|enum|union|template)\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([\w.]+)\s*;/)], uses: [rx(/^\s*(?:public\s+|static\s+)?import\s+([\w.]+)/)] },
  { name: 'GLSL', extensions: w('glsl vert frag geom comp tesc tese'), family: 'cchar', defines: [typed('const|highp|mediump|lowp|in|out|inout|uniform|flat|smooth'), type(/^\s*struct\s+([A-Za-z_]\w*)/)], uses: [INCLUDE] },
  { name: 'HLSL', extensions: w('hlsl fx fxh'), family: 'cchar', defines: [typed('static|inline|const|uniform|extern'), type(/^\s*(?:struct|cbuffer|class)\s+([A-Za-z_]\w*)/)], uses: [INCLUDE] },
  { name: 'WGSL', extensions: w('wgsl'), family: 'cchar', defines: [fn(/^\s*(?:@\w+(?:\([^)]*\))?\s+)*fn\s+([A-Za-z_]\w*)/), type(/^\s*struct\s+([A-Za-z_]\w*)/)] },
  { name: 'Go', extensions: w('go'), family: 'go', defines: [fn(/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/), type(/^type\s+([A-Za-z_]\w*)\b/), type(/^\s+([A-Za-z_]\w*)\s+(?:struct|interface)\b/, { block: ['^type\\s*\\(', '^\\)'] }), mod(/^package\s+([A-Za-z_]\w*)/)], uses: [rx(/^import\s+(?:[\w.]+\s+)?"([^"]+)"/), rx(/^\s*(?:[\w.]+\s+)?"([^"]+)"/, { block: ['^import\\s*\\(', '^\\)'] })] },
  { name: 'Rust', extensions: w('rs'), family: 'cchar', nest: true, special: ['rust-raw'], defines: [fn(/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:const\s+)?(?:async\s+)?(?:unsafe\s+)?(?:extern\s+"[^"]*"\s+)?fn\s+([A-Za-z_]\w*)/), type(/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait|union|type)\s+([A-Za-z_]\w*)/), mod(/^\s*(?:pub(?:\([^)]*\))?\s+)?mod\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*(?:pub(?:\([^)]*\))?\s+)?use\s+([\w:]+)/), rx(/^\s*extern\s+crate\s+(\w+)/)] },
  { name: 'Swift', extensions: w('swift'), family: 'swift', nest: true, special: ['swift-extended'], defines: [fn(/\bfunc\s+([A-Za-z_]\w*)/), type(/\b(?:class|struct|enum|protocol|extension|actor)\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*(?:@testable\s+)?import\s+(\w+)/)] },
  { name: 'Dart', extensions: w('dart'), family: 'dart', nest: true, defines: [typed('static|final|const|external|factory|async', '[a-z_]\\w*'), type(/\b(?:class|mixin|enum|extension)\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*(?:import|export|part)\s+['"]([^'"]+)['"]/)] },
  { name: 'Haxe', extensions: w('hx'), family: 'c', defines: [fn(/\bfunction\s+([A-Za-z_]\w*)/), type(/\b(?:class|interface|enum|typedef|abstract)\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w.]+)/)], uses: [rx(/^\s*import\s+([\w.*]+)/)] },
  { name: 'Ruby', extensions: w('rb rake gemspec ru'), names: w('Rakefile Gemfile Guardfile Capfile Vagrantfile Podfile Fastfile Brewfile'), family: 'rb', special: ['slash-regex', 'ruby-percent'], heredoc: HEREDOC.ruby, defines: [fn(/^\s*def\s+(?:self\.)?([\w?!=]+)/), type(/^\s*(?:class|module)\s+([A-Z][\w:]*)/)], uses: [rx(/^\s*require(?:_relative)?\s*\(?\s*['"]([^'"]+)['"]/)] },
  { name: 'Crystal', extensions: w('cr'), family: 'rb', special: ['slash-regex', 'ruby-percent'], heredoc: HEREDOC.ruby, defines: [fn(/^\s*def\s+(?:self\.)?([\w?!=]+)/), type(/^\s*(?:class|module|struct)\s+([A-Z][\w:]*)/)], uses: [rx(/^\s*require\s+['"]([^'"]+)['"]/)] },
  { name: 'PHP', extensions: w('php phtml php3 php4 php5 phps'), family: 'c', line: ['#'], ci: true, heredoc: HEREDOC.php, defines: [fn(/\bfunction\s+&?\s*([A-Za-z_]\w*)\s*\(/), type(/^\s*(?:abstract\s+|final\s+|readonly\s+)*(?:class|interface|trait|enum)\s+([A-Za-z_]\w*)/), mod(/^\s*namespace\s+([\w\\]+)/)], uses: [rx(/^\s*use\s+([\w\\]+)/), rx(/\b(?:require|include)(?:_once)?\s*\(?\s*['"]([^'"]+)['"]/)], page: { strip: [['<?', '?>']] }, converts: 'php' },
  { name: 'Hack', extensions: w('hack'), family: 'c', line: ['#'], heredoc: HEREDOC.php, defines: [fn(/\bfunction\s+([A-Za-z_]\w*)\s*[(<]/), type(/^\s*(?:abstract\s+|final\s+)*(?:class|interface|trait|enum)\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*use\s+([\w\\]+)/)] },
  { name: 'Perl', extensions: w('pl pm t'), family: 'perl', special: ['slash-regex', 'perl-quote'], heredoc: HEREDOC.perl, defines: [fn(/^\s*sub\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w:]+)/)], uses: [rx(/^\s*(?:use|require)\s+([A-Za-z][\w:]*)/)] },
  { name: 'Raku', extensions: w('raku rakumod rakutest p6 pm6'), family: 'hash', block: [['#`(', ')'], ['#`[', ']'], ['#`{', '}']], atStart: [['=begin', '=end']], defines: [fn(/^\s*(?:(?:multi|proto|our|my)\s+)*(?:sub|method|submethod)\s+([\w-]+)/), type(/^\s*(?:(?:unit|my|our)\s+)?(?:class|role|grammar)\s+([\w:]+)/)], uses: [rx(/^\s*(?:use|need)\s+([\w:]+)/)] },
  { name: 'R', extensions: w('r'), family: 'hash', defines: [fn(/^\s*([\w.]+)\s*(?:<-|=)\s*function\s*\(/)], uses: [rx(/\b(?:library|require)\(\s*['"]?([\w.]+)['"]?\s*\)/)] },
  { name: 'Julia', extensions: w('jl'), family: 'julia', nest: true, defines: [fn(/^\s*function\s+([\w.!]+)/), type(/^\s*(?:mutable\s+)?struct\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*(?:using|import)\s+([\w.]+)/)] },
  { name: 'Elixir', extensions: w('ex exs'), family: 'ex', defines: [mod(/^\s*defmodule\s+([\w.]+)/), fn(/^\s*(?:defp?|defmacrop?)\s+([\w?!]+)/)], uses: [rx(/^\s*(?:import|alias|use|require)\s+([\w.]+)/)] },
  { name: 'Erlang', extensions: w('erl hrl'), family: 'erl', defines: [mod(/^-module\((\w+)\)/), fn(/^([a-z]\w*)\s*\([^)]*\)\s*(?:when\b[^-]*)?->/)], uses: [rx(/^-import\((\w+)/), rx(/^-include(?:_lib)?\("([^"]+)"/)] },
  { name: 'Gleam', extensions: w('gleam'), family: 'cchar', defines: [fn(/^\s*(?:pub\s+)?fn\s+([a-z_]\w*)/), type(/^\s*(?:pub\s+)?(?:opaque\s+)?type\s+([A-Z]\w*)/)], uses: [rx(/^\s*import\s+([\w/]+)/)] },
  { name: 'Haskell', extensions: w('hs lhs'), family: 'hs', nest: true, defines: HASKELL_DEFINES, uses: [rx(/^import\s+(?:qualified\s+)?([\w.]+)/)] },
  { name: 'PureScript', extensions: w('purs'), family: 'hs', nest: true, defines: HASKELL_DEFINES, uses: [rx(/^import\s+([\w.]+)/)] },
  { name: 'Idris', extensions: w('idr'), family: 'hs', nest: true, defines: [mod(/^module\s+([\w.]+)/), type(/^(?:data|record|interface)\s+([A-Z]\w*)/), fn(/^([a-z_][\w']*)\s*:/)], uses: [rx(/^import\s+([\w.]+)/)] },
  { name: 'Elm', extensions: w('elm'), family: 'hs', nest: true, defines: [mod(/^(?:port\s+)?module\s+([\w.]+)/), type(/^type\s+(?:alias\s+)?([A-Z]\w*)/), fn(/^([a-z]\w*)\s*:/)], uses: [rx(/^import\s+([\w.]+)/)] },
  { name: 'Lean', extensions: w('lean'), family: 'hs', block: [['/-', '-/']], nest: true, defines: [fn(/^\s*(?:(?:private|protected|noncomputable|partial|@\[[^\]]*\])\s+)*(?:def|theorem|lemma|abbrev|instance)\s+([\w.']+)/), type(/^\s*(?:structure|inductive|class)\s+([\w.']+)/)], uses: [rx(/^\s*import\s+([\w.]+)/)] },
  { name: 'Clojure', extensions: w('clj cljs cljc edn'), family: 'lisp', defines: [fn(/^\s*\(defn-?\s+([^\s()[\]]+)/), mod(/^\s*\(ns\s+([^\s()]+)/), type(/^\s*\((?:defrecord|deftype|defprotocol)\s+([^\s()]+)/), value(/^\s*\(def\s+([^\s()]+)/)], uses: [rx(/\[([a-z][\w.-]*)(?:\s+:as\b|\s+:refer\b|\])/)] },
  { name: 'Common Lisp', extensions: w('lisp lsp asd'), family: 'lisp', ci: true, nest: true, defines: LISP_DEFINES, uses: [rx(/\((?:require|ql:quickload)\s+['":]+([\w.-]+)/)] },
  { name: 'Emacs Lisp', extensions: w('el'), family: 'lisp', defines: LISP_DEFINES, uses: [rx(/\(require\s+'([\w.-]+)/)] },
  { name: 'Scheme', extensions: w('scm ss sld'), family: 'lisp', nest: true, defines: LISP_DEFINES, uses: [rx(/\(import\s+\(([\w\s.-]+)\)/)] },
  { name: 'Racket', extensions: w('rkt'), family: 'lisp', nest: true, defines: LISP_DEFINES, uses: [rx(/\(require\s+([\w/."-]+)/)] },
  { name: 'OCaml', extensions: w('ml mli'), family: 'ml', nest: true, defines: [fn(/^\s*let\s+(?:rec\s+)?([A-Za-z_]\w*)/), type(/^\s*type\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*open\s+([\w.]+)/)] },
  { name: 'Standard ML', extensions: w('sml'), family: 'ml', nest: true, defines: [fn(/^\s*fun\s+([A-Za-z_]\w*)/), value(/^\s*val\s+([A-Za-z_]\w*)/), type(/^\s*(?:datatype|type)\s+(?:'\w+\s+)?([A-Za-z_]\w*)/), mod(/^\s*(?:structure|signature|functor)\s+([A-Za-z_]\w*)/)] },
  { name: 'ReScript', extensions: w('res resi re rei'), family: 'cchar', long: [['`', '`']], defines: [fn(/^\s*let\s+(?:rec\s+)?([a-z_]\w*)\s*=\s*(?:async\s+)?\(/), type(/^\s*type\s+(?:rec\s+)?([a-z_]\w*)/), mod(/^\s*module\s+([A-Z]\w*)/)], uses: [rx(/^\s*open\s+([\w.]+)/)] },
  { name: 'Lua', extensions: w('lua'), family: 'lua', special: ['lua-long'], defines: [fn(/^\s*(?:local\s+)?function\s+([\w.:]+)/), fn(/^\s*(?:local\s+)?([\w.]+)\s*=\s*function\b/)], uses: [rx(/\brequire\s*\(?\s*['"]([^'"]+)['"]/)] },
  { name: 'Shell', extensions: w('sh bash zsh fish ksh'), family: 'sh', heredoc: HEREDOC.shell, defines: [fn(/^\s*(?:function\s+)?([A-Za-z_][\w-]*)\s*\(\s*\)/), fn(/^\s*function\s+([A-Za-z_][\w-]*)/)], uses: [rx(/^\s*(?:source|\.)\s+([^\s;&|]+)/)] },
  { name: 'AWK', extensions: w('awk'), family: 'hash', special: ['slash-regex'], defines: [fn(/^\s*func(?:tion)?\s+([A-Za-z_]\w*)/)] },
  { name: 'PowerShell', extensions: w('ps1 psm1 psd1'), family: 'ps', ci: true, defines: [fn(/^\s*function\s+([\w-]+)/i), type(/^\s*class\s+([A-Za-z_]\w*)/i)], uses: [rx(/\bImport-Module\s+([\w.-]+)/i)] },
  { name: 'Batch', extensions: w('bat cmd'), family: 'bat', ci: true, defines: [fn(/^:([A-Za-z_][\w-]*)/)], uses: [rx(/^\s*call\s+([^\s]+\.(?:bat|cmd))/i)] },
  { name: 'AppleScript', extensions: w('applescript'), family: 'plain', line: ['--', '#'], block: [['(*', '*)']], quote: ['"'], nest: true, ci: true, defines: [fn(/^\s*(?:on|to)\s+([A-Za-z_]\w*)\s*\(/i)] },
  { name: 'AutoHotkey', extensions: w('ahk'), family: 'plain', line: [';'], block: [['/*', '*/']], quote: ['"'], ci: true, defines: [fn(/^\s*([A-Za-z_]\w*)\s*\([^)]*\)\s*\{?\s*$/)], uses: [rx(/^\s*#Include\s+(.+)$/i)] },
  { name: 'Vim script', extensions: w('vim'), family: 'vim', lineStart: ['#'], defines: [fn(/^\s*(?:fu(?:nction)?!?|def)\s+([\w#:.]+)\s*\(/)], uses: [rx(/^\s*(?:source|runtime)\s+(\S+)/)] },
  { name: 'Smalltalk', extensions: w('st'), family: 'smalltalk' },
  { name: 'Fortran', extensions: w('f f90 f95 f03 f08 for'), family: 'fortran', ci: true, defines: [fn(/^\s*(?:(?:recursive|pure|elemental|integer|real|logical|character|double\s+precision)\s+)*(?:subroutine|function)\s+([A-Za-z_]\w*)/i), mod(/^\s*(?:program|module)\s+([A-Za-z_]\w*)/i)], uses: [rx(/^\s*use\s+([A-Za-z_]\w*)/i)] },
  { name: 'Pascal', extensions: w('pas dpr lpr'), family: 'pas', ci: true, defines: [fn(/^\s*(?:class\s+)?(?:procedure|function|constructor|destructor)\s+([\w.]+)/i), mod(/^\s*(?:unit|program|library)\s+([A-Za-z_]\w*)/i), type(/^\s*([A-Za-z_]\w*)\s*=\s*(?:class|record|object|interface)\b/i)], uses: [rx(/^\s*uses\s+([\w.]+)/i)] },
  { name: 'Ada', extensions: w('ada adb ads'), family: 'ada', ci: true, defines: [fn(/^\s*(?:overriding\s+)?(?:procedure|function)\s+([\w.]+)/i), mod(/^\s*package\s+(?:body\s+)?([\w.]+)/i), type(/^\s*type\s+([A-Za-z_]\w*)/i)], uses: [rx(/^\s*with\s+([\w.]+)/i)] },
  { name: 'Assembly', extensions: w('asm s'), family: 'asm', line: ['//'], block: [['/*', '*/']], ci: true, defines: [fn(/^([A-Za-z_.$][\w.$]*):/)], uses: [rx(/^\s*%?include\s+['"<]?([^'">\s]+)/i)] },
  { name: 'Solidity', extensions: w('sol'), family: 'c', defines: [fn(/\bfunction\s+([A-Za-z_]\w*)/), type(/\b(?:contract|interface|library|struct|enum)\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*import\s+[^'"]*['"]([^'"]+)['"]/)] },
  { name: 'Zig', extensions: w('zig'), family: 'cchar', defines: [fn(/\bfn\s+([A-Za-z_]\w*)/), type(/\bconst\s+([A-Za-z_]\w*)\s*=\s*(?:extern\s+|packed\s+)?(?:struct|enum|union)\b/)], uses: [rx(/@import\("([^"]+)"\)/)] },
  { name: 'Odin', extensions: w('odin'), family: 'cchar', long: [['`', '`']], nest: true, defines: [fn(/^\s*([A-Za-z_]\w*)\s*::\s*(?:#\w+\s+)*proc\b/), type(/^\s*([A-Za-z_]\w*)\s*::\s*(?:#\w+\s+)*(?:struct|enum|union)\b/), mod(/^\s*package\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*import\s+(?:\w+\s+)?"([^"]+)"/)] },
  { name: 'V', extensions: w('v vsh'), family: 'c', sniff: rx(/^\s*(?:pub\s+)?fn\s+\w+\s*\(/m), defines: [fn(/^\s*(?:pub\s+)?fn\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/), type(/^\s*(?:pub\s+)?(?:struct|interface|enum)\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*import\s+([\w.]+)/)] },
  { name: 'Nim', extensions: w('nim nims'), family: 'nim', block: [['##[', ']##']], nest: true, defines: [fn(/^\s*(?:proc|func|method|iterator|template|macro|converter)\s+`?(\w+)/), type(/^\s+([A-Za-z_]\w*)\*?\s*=\s*(?:ref\s+|ptr\s+)?(?:object|enum|tuple|concept)\b/)], uses: [rx(/^\s*(?:import|include|from)\s+([\w/.]+)/)] },
  { name: 'Tcl', extensions: w('tcl'), family: 'hash', defines: [fn(/^\s*proc\s+([\w:]+)/)], uses: [rx(/\bpackage\s+require\s+([\w:]+)/)] },
  { name: 'VHDL', extensions: w('vhd vhdl'), family: 'ada', block: [['/*', '*/']], ci: true, defines: [type(/^\s*entity\s+([A-Za-z_]\w*)/i), fn(/^\s*(?:procedure|function)\s+([A-Za-z_]\w*)/i), mod(/^\s*(?:architecture|package(?:\s+body)?)\s+([A-Za-z_]\w*)/i)], uses: [rx(/^\s*use\s+([\w.]+)/i)] },
  { name: 'SystemVerilog', extensions: w('sv svh v vh'), family: 'cchar', defines: [mod(/^\s*(?:module|interface|package|program)\s+([A-Za-z_]\w*)/), fn(/^\s*(?:function|task)\s+(?:[\w[\]:]+\s+)*([A-Za-z_]\w*)\s*[(;]/), type(/^\s*class\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*import\s+([\w:]+)/), rx(/^\s*`include\s+"([^"]+)"/)] },
  { name: 'ABAP', extensions: w('abap'), family: 'plain', line: ['"'], lineStart: ['*'], quote: ['\''], ci: true, defines: [fn(/^\s*(?:FORM|METHOD|FUNCTION)\s+([A-Za-z_]\w*)/i), type(/^\s*CLASS\s+([A-Za-z_]\w*)\s+DEFINITION/i), mod(/^\s*(?:REPORT|PROGRAM)\s+([A-Za-z_]\w*)/i)] },
  { name: 'RPG', extensions: w('rpg rpgle sqlrpgle'), family: 'plain', line: ['//'], column7: true, ci: true, defines: [fn(/^\s*dcl-proc\s+([A-Za-z_]\w*)/i)] },
  { name: 'PL/I', extensions: w('pli pl1'), family: 'cchar', ci: true, defines: [fn(/^\s*([A-Za-z_]\w*)\s*:\s*(?:proc|procedure)\b/i)] },
  { name: 'JCL', extensions: w('jcl'), family: 'plain', lineStart: ['//*'] },
  { name: 'GraphQL', extensions: w('graphql gql'), family: 'py', defines: [type(/^\s*(?:extend\s+)?(?:type|input|enum|interface|union|scalar)\s+([A-Za-z_]\w*)/), fn(/^\s*(?:query|mutation|subscription|fragment)\s+([A-Za-z_]\w*)/)], uses: [rx(/^#\s*import\s+"([^"]+)"/)] },
  { name: 'Protocol Buffers', extensions: w('proto'), family: 'c', defines: [type(/^\s*(?:message|enum)\s+([A-Za-z_]\w*)/), mod(/^\s*service\s+([A-Za-z_]\w*)/), fn(/^\s*rpc\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w.]+)/)], uses: [rx(/^\s*import\s+(?:public\s+|weak\s+)?"([^"]+)"/)] },
  { name: 'Terraform', extensions: w('tf tfvars hcl'), family: 'hash', line: ['//'], block: [['/*', '*/']], defines: [type(/^\s*resource\s+"([^"]+)"/, { text: true }), mod(/^\s*module\s+"([^"]+)"/, { text: true }), value(/^\s*(?:variable|output)\s+"([^"]+)"/, { text: true })], uses: [rx(/^\s*source\s*=\s*"([^"]+)"/)] },
  { name: 'Bicep', extensions: w('bicep'), family: 'cchar', quote: ['\''], long: [['\'\'\'', '\'\'\'']], defines: [type(/^\s*resource\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([A-Za-z_]\w*)/), value(/^\s*(?:param|var|output)\s+([A-Za-z_]\w*)/)] },
  { name: 'Nix', extensions: w('nix'), family: 'hash', block: [['/*', '*/']], long: [['\'\'', '\'\'']], quote: ['"'], defines: [value(/^\s*([A-Za-z_][\w'-]*)\s*=/)], uses: [rx(/\bimport\s+([./][^\s;)]+)/)] },
  { name: 'Jsonnet', extensions: w('jsonnet libsonnet'), family: 'c', line: ['#'], long: [['|||', '|||']], defines: [value(/^\s*local\s+([A-Za-z_]\w*)\s*(?:\([^)]*\))?\s*=/)], uses: [rx(/\bimport(?:str)?\s+['"]([^'"]+)['"]/)] },
  { name: 'Rego', extensions: w('rego'), family: 'hash', long: [['`', '`']], defines: [mod(/^\s*package\s+([\w.]+)/), fn(/^([a-z_]\w*)\s*(?:\[[^\]]*\]|\([^)]*\))?\s*(?:contains\s+\S+\s+)?(?:if\s*)?(?:\{|:?=)/)], uses: [rx(/^\s*import\s+([\w.]+)/)] },
  { name: 'Prisma', extensions: w('prisma'), family: 'c', defines: [table(/^\s*model\s+([A-Za-z_]\w*)/), type(/^\s*(?:enum|type|view)\s+([A-Za-z_]\w*)/)] },
  { name: 'SQL', extensions: w('sql ddl'), family: 'sql', ci: true, defines: [table(/^\s*create\s+(?:temporary\s+|temp\s+)?table\s+(?:if\s+not\s+exists\s+)?[`"[]?(?:\w+[`"\]]?\.)?[`"[]?(\w+)/i), { kind: 'view', ...rx(/^\s*create\s+(?:or\s+replace\s+)?view\s+[`"[]?(\w+)/i) }, fn(/^\s*create\s+(?:or\s+replace\s+)?(?:function|procedure|trigger)\s+[`"[]?(?:\w+[`"\]]?\.)?[`"[]?(\w+)/i)], converts: 'sql' },
  { name: 'HTML', extensions: w('html htm xhtml'), family: 'markup', defines: [{ kind: 'form', ...rx(/<form\b[^>]*\b(?:id|name)\s*=\s*["']?([\w-]+)/i, { text: true }) }], uses: [rx(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)/i), rx(/<link\b[^>]*\bhref\s*=\s*["']([^"']+\.css[^"']*)/i)], converts: 'html' },
  { name: 'BASIC', extensions: w('bas'), family: 'vb', ci: true, defines: [fn(/^\s*(?:\d+\s+)?(?:sub|function|def\s+fn)\s*(\w+)/i)], converts: 'basic' },
  { name: 'COBOL', extensions: w('cob cbl cpy'), family: 'cobol', ci: true, defines: [mod(/^.{0,7}\s*program-id\.\s*([\w-]+)/i), fn(/^.{6}\s([a-z0-9][\w-]*)\s+section\s*\./i), fn(/^.{6}\s([a-z0-9][\w-]*)\.\s*$/i)], uses: [rx(/\bcopy\s+([\w-]+)/i), rx(/\bcall\s+["']([\w-]+)["']/i)], converts: 'cobol' },
  { name: 'Omnifrax', extensions: w('of omni'), family: 'hash', defines: [fn(/^\s*to\s+([A-Za-z_]\w*)/), type(/^\s*kind\s+([A-Za-z_]\w*)/), table(/^\s*data\s+([A-Za-z_]\w*)/), { kind: 'screen', ...rx(/^\s*screen\s+([A-Za-z_]\w*)/) }], converts: 'omnifrax' },
  // Pages written as templates: their tags are taken out, and what is left becomes a screen of the app, as a page does.
  { name: 'EJS', extensions: w('ejs'), family: 'template', block: [['<%#', '%>']], page: { strip: [ERB] } },
  { name: 'ERB', extensions: w('erb rhtml'), family: 'template', block: [['<%#', '%>']], page: { strip: [ERB] } },
  { name: 'EEx', extensions: w('eex heex leex'), family: 'template', block: [['<%#', '%>'], ['<%!--', '--%>']], page: { strip: [ERB] } },
  { name: 'JSP', extensions: w('jsp jspx'), family: 'template', page: { strip: [['<%--', '--%>'], ERB, ['${', '}']] } },
  { name: 'ASP.NET', extensions: w('aspx ascx asp master'), family: 'template', ci: true, page: { strip: [['<%--', '--%>'], ERB] } },
  // Razor: @code { } and @functions { } hold C#, taken out whole. An attribute such as @onclick="..." or
  // @rendermode="..." is Blazor's, not the page's, so it goes too.
  { name: 'Razor', extensions: w('cshtml razor'), family: 'template', page: { strip: [['@*', '*@'], ['@{', '}'], ['@(', ')']], blocks: '@(?:code|functions)\\s*\\{', directives: `\\s@[a-z][\\w:-]*\\s*=\\s*(?:"[^"]*"|'[^']*')|^[ \\t]*@(?:model|using|inject|page|layout|namespace|inherits|implements|addTagHelper|removeTagHelper|tagHelperPrefix|attribute|typeparam|rendermode|preservewhitespace|section)\\b[^\\n]*|^[ \\t]*\\}?[ \\t]*else\\b(?:[ \\t]+if\\b${PAREN})?[ \\t]*\\{?[ \\t]*$|@(?:if|else|foreach|for|while|switch|lock|do)\\b${PAREN}\\s*\\{?|@[A-Za-z_][\\w.]*${PAREN}`, lone: true }, uses: [rx(/^\s*@using\s+([\w.]+)/)] },
  { name: 'Jinja', extensions: w('jinja jinja2 j2 njk djhtml'), family: 'template', page: { strip: [NOTE, BLOCK, CURLY] } },
  { name: 'Twig', extensions: w('twig'), family: 'template', page: { strip: [NOTE, BLOCK, CURLY] } },
  { name: 'Liquid', extensions: w('liquid'), family: 'template', block: [['{% comment %}', '{% endcomment %}'], ['{%- comment -%}', '{%- endcomment -%}']], page: { strip: [BLOCK, CURLY] } },
  { name: 'Handlebars', extensions: w('hbs handlebars mustache'), family: 'template', block: [['{{!', '}}']], page: { strip: [['{{!--', '--}}'], ['{{!', '}}'], ['{{{', '}}}'], CURLY] } },
  { name: 'Blade', extensions: [], ending: '.blade.php', family: 'template', page: { strip: [['{{--', '--}}'], ['{!!', '!!}'], CURLY, ['<?', '?>']], directives: `@[a-z]+\\b${PAREN}` } },
  { name: 'Pug', extensions: w('pug jade'), family: 'plain', line: ['//'] },
];

// Each language with its words, as scripts/lexicon-words.json gives them, checked here so that a mistake there stops
// the build: every source over https, a date for when it was checked, no word twice in a list, a base that exists.
const LISTS = ['reserved', 'contextual', 'literals', 'types', 'operators'];
const KINDS = ['spec', 'standard', 'reference', 'pdf', 'source-code', 'secondary', 'archive'];
const known = new Set(languages.map((l) => l.name));
for (const name of Object.keys(WORDS)) if (!known.has(name)) throw new Error(`scripts/lexicon-words.json: ${name} isn't a language of the lexicon`);
const withWords = languages.map((l) => {
  const r = WORDS[l.name], bad = (what) => { throw new Error(`${l.name}: ${what}`); };
  if (!r) bad('no words in scripts/lexicon-words.json');
  if (!r.sources?.length) bad('no source');
  for (const s of r.sources) { if (!/^https:\/\/\S+$/.test(s.url)) bad(`a source isn't https: ${s.url}`); if (s.kind && !KINDS.includes(s.kind)) bad(`a source of an unknown kind: ${s.kind}`); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.checked || '') || Number.isNaN(Date.parse(r.checked))) bad(`checked isn't a date: ${r.checked}`);
  if (!!r.caseInsensitive !== !!l.ci) bad(`its sources say it is case-${r.caseInsensitive ? 'insensitive' : 'sensitive'}, and ci says otherwise`);
  for (const b of [...(r.base || []), ...(r.code ? [r.code] : [])]) if (!known.has(b) || b === l.name) bad(`no language ${b} to build on`);
  const words = {};
  for (const k of LISTS) if (r[k]?.length) { if (new Set(r[k]).size !== r[k].length) bad(`${k} has a word twice`); words[k] = r[k]; }
  const forms = Object.fromEntries(['strings', 'numbers', 'identifiers'].filter((k) => r[k]).map((k) => [k, r[k]]));
  return {
    ...l, ...(SHAPE_OF[l.name] && { word: SHAPE_OF[l.name] }), ...(r.version && { version: r.version }),
    ...(r.base && { base: r.base }), ...(r.code && { code: r.code }),
    ...(Object.keys(words).length && { words }), ...(r.symbols?.length && { symbols: r.symbols }),
    logic: { branches: r.branches || [], loops: r.loops || [], errors: r.errors || [], ...(r.notAfter && { notAfter: r.notAfter }) },
    ...(r.declares && Object.keys(r.declares).length && { declares: r.declares }),
    ...(Object.keys(forms).length && { forms }), ...(r.notes && { notes: r.notes }), ...(r.fixed && { fixed: r.fixed }),
    sources: r.sources, checked: r.checked,
  };
});

const lexicon = {
  $schema: './omnifrax-lexicon.schema.json',
  format: 'omnifrax-lexicon', version: '0.2',
  about: 'How Omnifrax reads code as words, language by language: how it writes comments and text; its words (reserved, contextual, literals, types and operators written as words) and its symbols, copied from its own specification or reference; the words of its decisions, loops and errors; and what a definition and a use look like. Patterns are JavaScript regular expressions. Each pattern that finds a definition or a use looks at one line with the comments and text taken out, and its first group is the name. In every language a first line that starts with #! is a comment.',
  families, specials, shapes,
  // A word of logic right after one of these, on the same line, closes or leaves what was already counted: END IF,
  // end loop, Exit For, continue for, SELECT CASE.
  notAfter: w('end exit continue select'),
  languages: withWords,
};

// The layout of the lexicon, so a language added to it can be checked before Omnifrax reads with it.
const str = { type: 'string' }, strs = { type: 'array', items: str }, pair = { type: 'array', items: str, minItems: 2, maxItems: 2 }, pairs = { type: 'array', items: pair }, yes = { type: 'boolean' };
const pattern = { type: 'object', required: ['pattern'], additionalProperties: false, properties: {
  kind: { enum: ['function', 'type', 'module', 'table', 'view', 'form', 'screen', 'value'] }, pattern: str, flags: { type: 'string', pattern: '^[imsu]*$' },
  where: { enum: ['any', 'top', 'member'], description: 'top: not inside a function body. member: right inside a class' },
  block: { ...pair, description: 'Only between a line that matches the first pattern and one that matches the second' },
  text: { ...yes, description: 'The pattern sees text in quotes, which is otherwise taken out' },
} };
const marks = { line: strs, lineStart: strs, block: pairs, long: pairs, quote: strs };
const lexiconSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'https://spacetechbusiness.github.io/omnifrax/omnifrax-lexicon.schema.json',
  title: 'Omnifrax lexicon', description: 'How Omnifrax reads code in many languages as words: the lexical layer.',
  type: 'object', required: ['format', 'version', 'families', 'shapes', 'languages'], additionalProperties: false,
  properties: {
    $schema: str, format: { const: 'omnifrax-lexicon' }, version: str, about: str,
    families: { type: 'object', additionalProperties: { type: 'object', additionalProperties: false, properties: { about: str, braces: yes, ...marks, char: yes, doc: yes, wordHash: yes, atStart: pairs, end: strs, rem: yes, column7: yes, span: yes, escape: str } } },
    specials: { type: 'object', additionalProperties: str },
    shapes: { type: 'object', description: 'How a word is written, by the name a language gives in word', additionalProperties: { type: 'object', required: ['pattern'], additionalProperties: false, properties: { about: str, pattern: str, flags: { type: 'string', pattern: '^[imsu]*$' }, examples: strs } } },
    notAfter: { ...strs, description: 'In every language, a word of logic right after one of these on the same line closes or leaves what was counted, so it isn\'t counted again' },
    languages: { type: 'array', items: { type: 'object', required: ['name', 'extensions', 'family', 'logic', 'sources', 'checked'], additionalProperties: false, properties: {
      name: str, extensions: strs, names: strs, ending: str, family: str, ...marks, atStart: pairs, column7: yes, ci: yes, nest: yes,
      special: { type: 'array', items: { enum: Object.keys(specials) } }, heredoc: pattern, sniff: pattern, notebook: yes,
      defines: { type: 'array', items: pattern }, uses: { type: 'array', items: pattern },
      page: { type: 'object', additionalProperties: false, properties: { strip: pairs, section: str, drop: strs, frontmatter: yes, blocks: str, directives: str, lone: yes } },
      converts: str,
      word: { enum: Object.keys(shapes), description: 'How its words are written, when not as plain does' },
      version: { ...str, description: 'The version of the language its lists are for' },
      base: { ...strs, description: 'Languages whose words, symbols and logic this one has too: its own lists hold only what it adds' },
      code: { ...str, description: 'The language a template\'s tags hold code in: the words of its logic count in the tags' },
      words: { type: 'object', additionalProperties: false, properties: {
        reserved: { ...strs, description: 'Words it keeps for itself: never a name' },
        contextual: { ...strs, description: 'Words with a meaning of their own in some places, and names elsewhere' },
        literals: { ...strs, description: 'Words that are values: true, false, null' },
        types: { ...strs, description: 'The names of its built-in types' },
        operators: { ...strs, description: 'Operators written as words: and, typeof, instanceof' },
      } },
      symbols: { ...strs, description: 'Its marks. A mark of several characters is read as one symbol' },
      logic: { type: 'object', required: ['branches', 'loops', 'errors'], additionalProperties: false, properties: {
        branches: { ...strs, description: 'Words that make a decision: one per path, so a switch counts by its cases' },
        loops: { ...strs, description: 'Words that repeat something: one per loop' },
        errors: { ...strs, description: 'Words that raise an error or deal with one' },
        notAfter: { ...strs, description: 'A word of logic right after one of these on the same line isn\'t counted: CREATE TABLE IF NOT EXISTS decides nothing' },
      } },
      declares: { type: 'object', description: 'The words that declare a function, a type, a module, a variable or a constant', additionalProperties: strs },
      forms: { type: 'object', additionalProperties: false, description: 'How it writes text, numbers and names, in words', properties: { strings: str, numbers: str, identifiers: str } },
      notes: str, fixed: { ...str, description: 'Where its lists differ from its sources, how and why' },
      sources: { type: 'array', minItems: 1, items: { type: 'object', required: ['url'], additionalProperties: false, properties: { url: { type: 'string', pattern: '^https://' }, title: str, kind: { enum: KINDS } } } },
      checked: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'When its lists were compared with its sources' },
    } } },
  },
};

// project.json: a whole project as a tree of its folders and files, each file with its lexical layer and what it became.
const count = { type: 'integer', minimum: 0 };
const lexical = { type: 'object', additionalProperties: false, required: ['language', 'lines', 'tokens', 'logic', 'defines', 'uses'], properties: {
  language: str, lines: { type: 'object', additionalProperties: false, properties: { code: count, comments: count, blank: count } },
  tokens: { type: 'object', additionalProperties: false, description: 'Each word, number, text and symbol once: a word is a literal, a type, a keyword or a name, in that order', properties: { keywords: count, types: count, literals: count, names: count, numbers: count, texts: count, symbols: count } },
  logic: { type: 'object', additionalProperties: false, properties: { branches: count, loops: count, errors: count } },
  defines: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['kind', 'name', 'line'], properties: { kind: str, name: str, line: count } } },
  uses: strs,
} };
const node = { type: 'object', required: ['type', 'name', 'path'], additionalProperties: false, properties: {
  type: { enum: ['folder', 'file'] }, name: str, path: str, size: count, files: count, language: str,
  use: { enum: ['converted', 'words', 'about', 'left_out', 'failed'] }, layer: { enum: ['files', 'words', 'meaning', 'app'] }, document: str, group: str, why: str,
  lexical, children: { type: 'array', items: { $ref: '#/$defs/node' } },
} };
const projectSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema', $id: 'https://spacetechbusiness.github.io/omnifrax/omnifrax-project.schema.json',
  title: 'Omnifrax project', description: 'A whole project brought into Omnifrax: the tree of its folders and files, the lexical layer of each code file, and what each file became.',
  type: 'object', required: ['format', 'version', 'title', 'layers', 'counts', 'languages', 'documents', 'tree'], additionalProperties: false,
  $defs: { node },
  properties: {
    $schema: str, format: { const: 'omnifrax-project' }, version: str, title: str, about: str, from: str, at: str,
    layers: { type: 'array', items: { type: 'object', required: ['name', 'about'], additionalProperties: false, properties: { name: str, about: str, files: count } } },
    counts: { type: 'object', additionalProperties: count },
    languages: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['language', 'files'], properties: { language: str, files: count, converted: count, words: count, left_out: count, code: count, comments: count, blank: count, defines: count, branches: count, loops: count, errors: count } } },
    documents: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['file', 'kind', 'from'], properties: { file: str, kind: str, from: strs, gaps: count, checks: count, language: str } } },
    tree: { $ref: '#/$defs/node' },
  },
};

// Pretty, with each list of words or marks on one line, so the file reads and compares well.
const flat = (x) => x === null || typeof x !== 'object' || (Array.isArray(x) && x.every((y) => y === null || typeof y !== 'object'));
const pretty = (v, pad = '') => {
  if (Array.isArray(v)) return v.every(flat) ? JSON.stringify(v) : `[\n${v.map((x) => `${pad}  ${pretty(x, `${pad}  `)}`).join(',\n')}\n${pad}]`;
  if (v && typeof v === 'object') { const e = Object.entries(v).filter(([, x]) => x !== undefined); return e.length ? `{\n${e.map(([k, x]) => `${pad}  ${JSON.stringify(k)}: ${pretty(x, `${pad}  `)}`).join(',\n')}\n${pad}}` : '{}'; }
  return JSON.stringify(v);
};
const json = (v) => `${pretty(v)}\n`;
writeFileSync(at('schema/omnifrax-lexicon.json'), json(lexicon));
writeFileSync(at('schema/omnifrax-lexicon.schema.json'), json(lexiconSchema));
writeFileSync(at('schema/omnifrax-project.schema.json'), json(projectSchema));
// The code reads with all of it but the writing about each language (its sources, notes, forms, declarations and
// fixes), which stays in the JSON file: the studio loads the code in every browser, phones and glasses included, and
// needn't carry what it never reads or shows.
const reading = { ...lexicon, languages: withWords.map(({ declares, forms, notes, fixed, sources, checked, ...l }) => l) };
writeFileSync(at('src/migrate/lexicon-data.js'), `// Made by scripts/make-lexicon.js. Don't change it here: change the script, then run npm run build. The sources,\n// notes, forms, declarations and fixes of each language are in schema/omnifrax-lexicon.json.\nexport const lexicon = ${JSON.stringify(reading)};\nexport const lexiconSchema = ${JSON.stringify(lexiconSchema)};\nexport const projectSchema = ${JSON.stringify(projectSchema)};\n`);
const total = (k) => withWords.reduce((n, l) => n + (k === 'symbols' ? l.symbols?.length || 0 : LISTS.reduce((m, x) => m + (l.words?.[x]?.length || 0), 0)), 0);
console.log(`Made the lexicon: ${withWords.length} languages, ${total('words')} words and ${total('symbols')} symbols, each language checked against its own sources (${new Set(withWords.map((l) => l.sources.length ? l.checked : '')).size === 1 ? withWords[0].checked : 'see each language'})`);
