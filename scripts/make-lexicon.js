// Writes the Omnifrax lexicon: how to read code in about 100 languages as words. It is one JSON file anyone can read
// and extend. Edit the languages here, then run: npm run build
//   schema/omnifrax-lexicon.json          the lexicon
//   schema/omnifrax-lexicon.schema.json   the layout of the lexicon
//   schema/omnifrax-project.schema.json   the layout of project.json, the tree a whole project becomes
//   src/migrate/lexicon-data.js           all three, for the code to import
// The keyword lists of a language marked "checked" were compared with its own specification on that date.
import { writeFileSync } from 'node:fs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const CHECKED = '2026-12-29';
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

/** Words each language keeps for itself, by group. A language takes one or more groups. */
const keywords = {
  javascript: w('break case catch class const continue debugger default delete do else export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with let static yield await enum implements interface package private protected public async as from get of set'),
  typescript: w('abstract accessor any asserts assert bigint boolean constructor declare global infer intrinsic is keyof module namespace never number object out override readonly require satisfies string symbol type undefined unique unknown using'),
  go: w('break default func interface select case defer go map struct chan else goto package switch const fallthrough if range type continue for import return var'),
  rust: w('as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while abstract become box do final gen macro override priv try typeof unsized virtual yield macro_rules raw safe union'),
  python: w('False await else import pass None break except in raise True class finally is return and continue for lambda try as def from nonlocal while assert del global not with async elif if or yield match case _ type lazy'),
  java: w('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while _ exports module non-sealed open opens permits provides record requires sealed to transitive uses var when with yield true false null'),
  csharp: w('abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while add alias allows and ascending async await by descending dynamic equals extension field file from get global group init into join let managed nameof nint not notnull nuint on or orderby partial record remove required scoped select set unmanaged value var when where yield'),
  kotlin: w('as break class continue do else false for fun if in interface is null object package return super this throw true try typealias typeof val var when while by catch constructor context delegate dynamic field file finally get import init param property receiver set setparam value where abstract actual annotation companion const crossinline data enum expect external final infix inline inner internal lateinit noinline open operator out override private protected public reified sealed suspend tailrec vararg'),
  swift: w('associatedtype borrowing class consuming deinit enum extension fileprivate func import init inout internal let nonisolated open operator precedencegroup private protocol public rethrows static struct subscript typealias var break case catch continue default defer do else fallthrough for guard if in repeat return switch throw where while Any as await false is nil self Self super throws true try associativity async convenience didSet dynamic final get indirect infix lazy left mutating none nonmutating optional override package postfix precedence prefix Protocol required right set some Type unowned weak willSet'),
  php: w('__halt_compiler abstract and array as break callable case catch class clone const continue declare default die do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile eval exit extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield true false null'),
  ruby: w('__ENCODING__ __LINE__ __FILE__ BEGIN END alias and begin break case class def defined? do else elsif end ensure false for if in module next nil not or redo rescue retry return self super then true undef unless until when while yield'),
  c: w('alignas alignof auto bool break case char const constexpr continue default do double else enum extern false float for goto if inline int long nullptr register restrict return short signed sizeof static static_assert struct switch thread_local true typedef typeof typeof_unqual union unsigned void volatile while _Alignas _Alignof _Atomic _BitInt _Bool _Complex _Decimal128 _Decimal32 _Decimal64 _Generic _Imaginary _Noreturn _Static_assert _Thread_local'),
  cpp: w('alignas alignof and and_eq asm auto bitand bitor bool break case catch char char8_t char16_t char32_t class compl concept const consteval constexpr constinit const_cast continue co_await co_return co_yield decltype default delete do double dynamic_cast else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept not not_eq nullptr operator or or_eq private protected public register reinterpret_cast requires return short signed sizeof static static_assert static_cast struct switch template this thread_local throw true try typedef typeid typename union unsigned using virtual void volatile wchar_t while xor xor_eq final override import module'),
  dart: w('assert break case catch class const continue default do else enum extends false final finally for if in is new null rethrow return super switch this throw true try var void while with await yield abstract as covariant deferred dynamic export extension external factory Function get implements import interface late library mixin operator part required set static type typedef async base hide of on show sealed sync when'),
  scala: w('abstract case catch class def do else enum export extends false final finally for given if implicit import lazy match new null object override package private protected return sealed super then throw trait true try type val var while with yield as derives end extension infix inline opaque open transparent using'),
  lua: w('and break do else elseif end false for function goto if in local nil not or repeat return then true until while'),
  sql: w('select from where insert into values update set delete create table alter drop index primary key foreign references not null unique default check join left right inner outer on group by order having limit offset as and or in is like between union all distinct case when then else end view trigger begin commit rollback integer int text varchar char boolean date timestamp real decimal numeric serial autoincrement procedure function returns declare exists'),
  shell: w('if then else elif fi case esac for while until do done in function select time return local export readonly declare unset shift break continue exit source'),
  perl: w('my our local sub if elsif else unless while until for foreach do last next redo return package use require no and or not eq ne lt gt le ge cmp'),
  r: w('if else repeat while function for in next break TRUE FALSE NULL Inf NaN NA return'),
  elixir: w('def defp defmodule defmacro defstruct defprotocol defimpl do end fn if else unless cond case when with for receive try catch rescue after raise import alias use require quote unquote true false nil and or not in'),
  haskell: w('case class data default deriving do else foreign if import in infix infixl infixr instance let module newtype of then type where qualified as hiding'),
  basic: w('print let if then else end for to step next goto gosub return dim input rem while wend do loop sub function call and or not mod'),
  vb: w('and as boolean byref byval call case class const dim do double each else elseif end enum exit false for function get if imports in integer is long loop me mod module new next not nothing of on option or private property protected public return select set shared single static step string structure sub then to true try catch finally while with'),
  pascal: w('and array begin case const div do downto else end file for function goto if in label mod nil not of or packed procedure program record repeat set then to type until var while with unit uses interface implementation class private public published property constructor destructor'),
  cobol: w('accept add call compute display divide else end-if evaluate exit giving if move multiply perform procedure division section stop subtract to until using varying when working-storage data identification environment file pic picture value'),
  fortran: w('program end subroutine function module use implicit none integer real double precision character logical if then else do while call return contains type allocate deallocate print write read'),
  lisp: w('defun defmacro defvar defparameter defconstant defclass defmethod defgeneric defstruct define lambda let if cond when unless case loop progn setq setf quote'),
};

/** The words that make a decision, repeat something, or deal with an error, by group. They give each file its logic. */
const logic = {
  common: { branches: w('if elif elsif elseif case when unless guard match'), loops: w('for foreach while until loop'), errors: w('try catch except rescue finally ensure throw throws raise panic recover') },
  block: { branches: w('if elif elsif elseif case when unless cond'), loops: w('for foreach while until loop'), errors: w('try catch rescue ensure raise throw die trap') },
  python: { branches: w('if elif match case'), loops: w('for while'), errors: w('try except finally raise assert') },
  go: { branches: w('if case select switch'), loops: w('for'), errors: w('defer panic recover') },
  rust: { branches: w('if match'), loops: w('loop while for'), errors: w('panic unreachable') },
  sql: { branches: w('case when if'), loops: w('loop while for'), errors: w('exception raise signal') },
  lisp: { branches: w('if cond when unless case'), loops: w('loop dolist dotimes doseq for while'), errors: w('try catch throw error') },
  template: { branches: w('if elif elsif elseif unless case when switch'), loops: w('for foreach each while'), errors: [] },
  none: { branches: [], loops: [], errors: [] },
};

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
  { name: 'JavaScript', extensions: w('js mjs cjs'), family: 'c', keywords: ['javascript'], special: ['slash-regex'], defines: JS_DEFINES, uses: JS_USES, converts: 'javascript', source: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Lexical_grammar', checked: CHECKED },
  { name: 'JSX', extensions: w('jsx'), family: 'c', keywords: ['javascript'], special: ['slash-regex'], defines: JS_DEFINES, uses: JS_USES },
  { name: 'TypeScript', extensions: w('ts tsx mts cts'), family: 'c', keywords: ['javascript', 'typescript'], special: ['slash-regex'], defines: TS_DEFINES, uses: JS_USES },
  { name: 'CoffeeScript', extensions: w('coffee'), family: 'hash', block: [['###', '###']], keywords: ['javascript'], logic: 'block', defines: [fn(/^\s*([A-Za-z_$][\w$]*)\s*[:=]\s*(?:\([^)]*\))?\s*[-=]>/), type(/^\s*class\s+([A-Za-z_$][\w$]*)/)], uses: [rx(/require\s*\(?\s*['"]([^'"]+)['"]/)] },
  { name: 'Vue', extensions: w('vue'), family: 'web', keywords: ['javascript'], defines: JS_DEFINES, uses: JS_USES, page: { section: 'template', strip: [CURLY] } },
  { name: 'Svelte', extensions: w('svelte'), family: 'web', keywords: ['javascript'], defines: JS_DEFINES, uses: JS_USES, page: { drop: ['script', 'style'], strip: [['{', '}']] } },
  { name: 'Astro', extensions: w('astro'), family: 'web', keywords: ['javascript', 'typescript'], defines: TS_DEFINES, uses: JS_USES, page: { frontmatter: true, drop: ['script', 'style'], strip: [['{', '}']] } },
  { name: 'Python', extensions: w('py pyw pyi'), family: 'py', keywords: ['python'], logic: 'python', defines: PY_DEFINES, uses: PY_USES, converts: 'python', source: 'https://docs.python.org/3/reference/lexical_analysis.html', checked: CHECKED },
  { name: 'Jupyter notebooks', extensions: w('ipynb'), family: 'py', keywords: ['python'], logic: 'python', notebook: true, defines: PY_DEFINES, uses: PY_USES },
  { name: 'Mojo', extensions: w('mojo'), family: 'py', keywords: ['python'], logic: 'python', defines: [fn(/^\s*(?:fn|def)\s+([A-Za-z_]\w*)/), type(/^\s*(?:struct|trait|class)\s+([A-Za-z_]\w*)/)], uses: PY_USES },
  { name: 'GDScript', extensions: w('gd'), family: 'py', logic: 'python', defines: [fn(/^\s*(?:static\s+)?func\s+([A-Za-z_]\w*)/), type(/^\s*(?:class_name|class)\s+([A-Za-z_]\w*)/)], uses: [rx(/\b(?:preload|load)\(\s*"([^"]+)"/)] },
  { name: 'Java', extensions: w('java'), family: 'jvm', keywords: ['java'], defines: JAVA_DEFINES, uses: [rx(/^\s*import\s+(?:static\s+)?([\w.]+)/)], converts: 'java', source: 'https://docs.oracle.com/javase/specs/jls/se21/html/jls-3.html', checked: CHECKED },
  { name: 'Kotlin', extensions: w('kt kts'), family: 'jvm', keywords: ['kotlin'], nest: true, defines: [fn(/\bfun\s+(?:<[^>]*>\s*)?(?:[\w.]+\.)?([A-Za-z_]\w*)\s*\(/), type(/\b(?:class|interface|object)\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w.]+)/)], uses: [rx(/^\s*import\s+([\w.]+)/)], source: 'https://kotlinlang.org/docs/keyword-reference.html', checked: CHECKED },
  { name: 'Scala', extensions: w('scala sc'), family: 'jvm', keywords: ['scala'], nest: true, defines: [fn(/\bdef\s+([A-Za-z_]\w*)/), type(/\b(?:class|trait|object|enum)\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w.]+)/)], uses: [rx(/^\s*import\s+([\w.]+)/)], source: 'https://docs.scala-lang.org/scala3/reference/syntax.html', checked: CHECKED },
  { name: 'Groovy', extensions: w('groovy gvy'), names: w('Jenkinsfile'), family: 'jvm', keywords: ['java'], defines: [fn(/^\s*(?:(?:public|private|protected|static)\s+)*def\s+([A-Za-z_]\w*)\s*\(/), ...JAVA_DEFINES], uses: [rx(/^\s*import\s+(?:static\s+)?([\w.]+)/)] },
  { name: 'Apex', extensions: w('cls trigger'), family: 'cchar', quote: ['\''], keywords: ['java'], ci: true, defines: [typed('public|private|protected|global|static|final|abstract|virtual|override|webservice|testmethod'), type(/\b(?:class|interface|enum|trigger)\s+([A-Za-z_]\w*)/i)] },
  { name: 'C#', extensions: w('cs csx'), family: 'cchar', keywords: ['csharp'], special: ['cs-verbatim'], long: [['"""', '"""']], defines: CS_DEFINES, uses: [rx(/^\s*(?:global\s+)?using\s+(?:static\s+)?([\w.]+)\s*;/)], source: 'https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/language-specification/lexical-structure', checked: CHECKED },
  { name: 'Visual Basic', extensions: w('vb frm cls'), family: 'vb', keywords: ['vb'], ci: true, sniff: rx(/^(?:VERSION\s+\d|Attribute\s+VB_|Option\s+Explicit)/im), defines: [fn(/^\s*(?:(?:public|private|friend|protected|shared|overrides|overridable|async)\s+)*(?:sub|function)\s+([A-Za-z_]\w*)/i), type(/^\s*(?:(?:public|private|friend)\s+)?(?:class|module|structure|interface|enum)\s+([A-Za-z_]\w*)/i)], uses: [rx(/^\s*imports\s+([\w.]+)/i)] },
  { name: 'VBScript', extensions: w('vbs'), family: 'vb', keywords: ['vb'], ci: true, defines: [fn(/^\s*(?:(?:public|private)\s+)?(?:sub|function)\s+([A-Za-z_]\w*)/i), type(/^\s*class\s+([A-Za-z_]\w*)/i)] },
  { name: 'F#', extensions: w('fs fsx fsi'), family: 'fs', nest: true, defines: [fn(/^\s*let\s+(?:rec\s+|inline\s+|private\s+)*([A-Za-z_]\w*)\s*[^=]*=/), type(/^\s*type\s+([A-Za-z_]\w*)/), mod(/^\s*(?:module|namespace)\s+([\w.]+)/)], uses: [rx(/^\s*open\s+([\w.]+)/)] },
  { name: 'C', extensions: w('c h'), family: 'cchar', keywords: ['c'], defines: C_DEFINES, uses: [INCLUDE], converts: 'c', source: 'https://en.cppreference.com/w/c/keyword', checked: CHECKED },
  { name: 'C++', extensions: w('cpp cc cxx c++ hpp hh hxx h++ ipp tpp'), family: 'cchar', keywords: ['c', 'cpp'], special: ['cpp-raw'], defines: CPP_DEFINES, uses: [INCLUDE, rx(/^\s*import\s+([\w.:]+)\s*;/)], source: 'https://en.cppreference.com/w/cpp/keyword', checked: CHECKED },
  { name: 'CUDA', extensions: w('cu cuh'), family: 'cchar', keywords: ['c', 'cpp'], special: ['cpp-raw'], defines: [typed('static|inline|extern|const|__global__|__device__|__host__|__forceinline__|template\\s*<[^>]*>'), ...CPP_DEFINES.slice(1)], uses: [INCLUDE] },
  { name: 'Arduino', extensions: w('ino'), family: 'cchar', keywords: ['c', 'cpp'], defines: CPP_DEFINES, uses: [INCLUDE] },
  { name: 'Objective-C', extensions: w('m mm'), family: 'cchar', keywords: ['c'], sniff: rx(/^\s*(?:@interface|@implementation|@protocol|@end|#import|#include)\b/m), defines: [fn(/^\s*[-+]\s*\([^)]*\)\s*([A-Za-z_]\w*)/), type(/^\s*@(?:interface|implementation|protocol)\s+([A-Za-z_]\w*)/), ...C_DEFINES], uses: [rx(/^\s*#\s*(?:import|include)\s*[<"]([^>"]+)[>"]/), rx(/^\s*@import\s+([\w.]+)/)] },
  { name: 'MATLAB', extensions: w('m'), family: 'matlab', special: ['matlab-quote'], defines: [fn(/^\s*function\s+(?:\[?[\w, ]*\]?\s*=\s*)?([A-Za-z_]\w*)/), type(/^\s*classdef\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/)] },
  { name: 'D', extensions: w('d di'), family: 'cchar', block: [['/+', '+/']], long: [['`', '`']], nest: true, keywords: ['c'], defines: [typed('static|final|abstract|override|pure|nothrow|private|public|protected|package|export|shared|immutable|const|auto'), type(/^\s*(?:(?:public|private|final|abstract)\s+)*(?:class|struct|interface|enum|union|template)\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([\w.]+)\s*;/)], uses: [rx(/^\s*(?:public\s+|static\s+)?import\s+([\w.]+)/)] },
  { name: 'GLSL', extensions: w('glsl vert frag geom comp tesc tese'), family: 'cchar', defines: [typed('const|highp|mediump|lowp|in|out|inout|uniform|flat|smooth'), type(/^\s*struct\s+([A-Za-z_]\w*)/)], uses: [INCLUDE] },
  { name: 'HLSL', extensions: w('hlsl fx fxh'), family: 'cchar', defines: [typed('static|inline|const|uniform|extern'), type(/^\s*(?:struct|cbuffer|class)\s+([A-Za-z_]\w*)/)], uses: [INCLUDE] },
  { name: 'WGSL', extensions: w('wgsl'), family: 'cchar', defines: [fn(/^\s*(?:@\w+(?:\([^)]*\))?\s+)*fn\s+([A-Za-z_]\w*)/), type(/^\s*struct\s+([A-Za-z_]\w*)/)] },
  { name: 'Go', extensions: w('go'), family: 'go', keywords: ['go'], logic: 'go', defines: [fn(/^func\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/), type(/^type\s+([A-Za-z_]\w*)\b/), type(/^\s+([A-Za-z_]\w*)\s+(?:struct|interface)\b/, { block: ['^type\\s*\\(', '^\\)'] }), mod(/^package\s+([A-Za-z_]\w*)/)], uses: [rx(/^import\s+(?:[\w.]+\s+)?"([^"]+)"/), rx(/^\s*(?:[\w.]+\s+)?"([^"]+)"/, { block: ['^import\\s*\\(', '^\\)'] })], source: 'https://go.dev/ref/spec', checked: CHECKED },
  { name: 'Rust', extensions: w('rs'), family: 'cchar', keywords: ['rust'], logic: 'rust', nest: true, special: ['rust-raw'], defines: [fn(/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:const\s+)?(?:async\s+)?(?:unsafe\s+)?(?:extern\s+"[^"]*"\s+)?fn\s+([A-Za-z_]\w*)/), type(/^\s*(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait|union|type)\s+([A-Za-z_]\w*)/), mod(/^\s*(?:pub(?:\([^)]*\))?\s+)?mod\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*(?:pub(?:\([^)]*\))?\s+)?use\s+([\w:]+)/), rx(/^\s*extern\s+crate\s+(\w+)/)], source: 'https://doc.rust-lang.org/reference/keywords.html', checked: CHECKED },
  { name: 'Swift', extensions: w('swift'), family: 'swift', keywords: ['swift'], nest: true, special: ['swift-extended'], defines: [fn(/\bfunc\s+([A-Za-z_]\w*)/), type(/\b(?:class|struct|enum|protocol|extension|actor)\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*(?:@testable\s+)?import\s+(\w+)/)], source: 'https://github.com/swiftlang/swift-book/blob/main/TSPL.docc/ReferenceManual/LexicalStructure.md', checked: CHECKED },
  { name: 'Dart', extensions: w('dart'), family: 'dart', keywords: ['dart'], nest: true, defines: [typed('static|final|const|external|factory|async', '[a-z_]\\w*'), type(/\b(?:class|mixin|enum|extension)\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*(?:import|export|part)\s+['"]([^'"]+)['"]/)], source: 'https://dart.dev/language/keywords', checked: CHECKED },
  { name: 'Haxe', extensions: w('hx'), family: 'c', defines: [fn(/\bfunction\s+([A-Za-z_]\w*)/), type(/\b(?:class|interface|enum|typedef|abstract)\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w.]+)/)], uses: [rx(/^\s*import\s+([\w.*]+)/)] },
  { name: 'Ruby', extensions: w('rb rake gemspec ru'), names: w('Rakefile Gemfile Guardfile Capfile Vagrantfile Podfile Fastfile Brewfile'), family: 'rb', keywords: ['ruby'], logic: 'block', special: ['slash-regex', 'ruby-percent'], heredoc: HEREDOC.ruby, defines: [fn(/^\s*def\s+(?:self\.)?([\w?!=]+)/), type(/^\s*(?:class|module)\s+([A-Z][\w:]*)/)], uses: [rx(/^\s*require(?:_relative)?\s*\(?\s*['"]([^'"]+)['"]/)], source: 'https://docs.ruby-lang.org/en/master/syntax/keywords_rdoc.html', checked: CHECKED },
  { name: 'Crystal', extensions: w('cr'), family: 'rb', keywords: ['ruby'], logic: 'block', special: ['slash-regex', 'ruby-percent'], heredoc: HEREDOC.ruby, defines: [fn(/^\s*def\s+(?:self\.)?([\w?!=]+)/), type(/^\s*(?:class|module|struct)\s+([A-Z][\w:]*)/)], uses: [rx(/^\s*require\s+['"]([^'"]+)['"]/)] },
  { name: 'PHP', extensions: w('php phtml php3 php4 php5 phps'), family: 'c', line: ['#'], keywords: ['php'], ci: true, heredoc: HEREDOC.php, defines: [fn(/\bfunction\s+&?\s*([A-Za-z_]\w*)\s*\(/), type(/^\s*(?:abstract\s+|final\s+|readonly\s+)*(?:class|interface|trait|enum)\s+([A-Za-z_]\w*)/), mod(/^\s*namespace\s+([\w\\]+)/)], uses: [rx(/^\s*use\s+([\w\\]+)/), rx(/\b(?:require|include)(?:_once)?\s*\(?\s*['"]([^'"]+)['"]/)], page: { strip: [['<?', '?>']] }, converts: 'php', source: 'https://www.php.net/manual/en/reserved.keywords.php', checked: CHECKED },
  { name: 'Hack', extensions: w('hack'), family: 'c', line: ['#'], keywords: ['php'], heredoc: HEREDOC.php, defines: [fn(/\bfunction\s+([A-Za-z_]\w*)\s*[(<]/), type(/^\s*(?:abstract\s+|final\s+)*(?:class|interface|trait|enum)\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*use\s+([\w\\]+)/)] },
  { name: 'Perl', extensions: w('pl pm t'), family: 'perl', keywords: ['perl'], logic: 'block', special: ['slash-regex', 'perl-quote'], heredoc: HEREDOC.perl, defines: [fn(/^\s*sub\s+([A-Za-z_]\w*)/), mod(/^\s*package\s+([\w:]+)/)], uses: [rx(/^\s*(?:use|require)\s+([A-Za-z][\w:]*)/)] },
  { name: 'Raku', extensions: w('raku rakumod rakutest p6 pm6'), family: 'hash', logic: 'block', defines: [fn(/^\s*(?:(?:multi|proto|our|my)\s+)*(?:sub|method|submethod)\s+([\w-]+)/), type(/^\s*(?:(?:unit|my|our)\s+)?(?:class|role|grammar)\s+([\w:]+)/)], uses: [rx(/^\s*(?:use|need)\s+([\w:]+)/)] },
  { name: 'R', extensions: w('r'), family: 'hash', keywords: ['r'], defines: [fn(/^\s*([\w.]+)\s*(?:<-|=)\s*function\s*\(/)], uses: [rx(/\b(?:library|require)\(\s*['"]?([\w.]+)['"]?\s*\)/)] },
  { name: 'Julia', extensions: w('jl'), family: 'julia', nest: true, logic: 'block', defines: [fn(/^\s*function\s+([\w.!]+)/), type(/^\s*(?:mutable\s+)?struct\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*(?:using|import)\s+([\w.]+)/)] },
  { name: 'Elixir', extensions: w('ex exs'), family: 'ex', keywords: ['elixir'], logic: 'block', defines: [mod(/^\s*defmodule\s+([\w.]+)/), fn(/^\s*(?:defp?|defmacrop?)\s+([\w?!]+)/)], uses: [rx(/^\s*(?:import|alias|use|require)\s+([\w.]+)/)] },
  { name: 'Erlang', extensions: w('erl hrl'), family: 'erl', defines: [mod(/^-module\((\w+)\)/), fn(/^([a-z]\w*)\s*\([^)]*\)\s*(?:when\b[^-]*)?->/)], uses: [rx(/^-import\((\w+)/), rx(/^-include(?:_lib)?\("([^"]+)"/)] },
  { name: 'Gleam', extensions: w('gleam'), family: 'cchar', defines: [fn(/^\s*(?:pub\s+)?fn\s+([a-z_]\w*)/), type(/^\s*(?:pub\s+)?(?:opaque\s+)?type\s+([A-Z]\w*)/)], uses: [rx(/^\s*import\s+([\w/]+)/)] },
  { name: 'Haskell', extensions: w('hs lhs'), family: 'hs', keywords: ['haskell'], nest: true, defines: HASKELL_DEFINES, uses: [rx(/^import\s+(?:qualified\s+)?([\w.]+)/)] },
  { name: 'PureScript', extensions: w('purs'), family: 'hs', keywords: ['haskell'], nest: true, defines: HASKELL_DEFINES, uses: [rx(/^import\s+([\w.]+)/)] },
  { name: 'Idris', extensions: w('idr'), family: 'hs', keywords: ['haskell'], nest: true, defines: [mod(/^module\s+([\w.]+)/), type(/^(?:data|record|interface)\s+([A-Z]\w*)/), fn(/^([a-z_][\w']*)\s*:/)], uses: [rx(/^import\s+([\w.]+)/)] },
  { name: 'Elm', extensions: w('elm'), family: 'hs', keywords: ['haskell'], nest: true, defines: [mod(/^(?:port\s+)?module\s+([\w.]+)/), type(/^type\s+(?:alias\s+)?([A-Z]\w*)/), fn(/^([a-z]\w*)\s*:/)], uses: [rx(/^import\s+([\w.]+)/)] },
  { name: 'Lean', extensions: w('lean'), family: 'hs', block: [['/-', '-/']], nest: true, defines: [fn(/^\s*(?:(?:private|protected|noncomputable|partial|@\[[^\]]*\])\s+)*(?:def|theorem|lemma|abbrev|instance)\s+([\w.']+)/), type(/^\s*(?:structure|inductive|class)\s+([\w.']+)/)], uses: [rx(/^\s*import\s+([\w.]+)/)] },
  { name: 'Clojure', extensions: w('clj cljs cljc edn'), family: 'lisp', logic: 'lisp', defines: [fn(/^\s*\(defn-?\s+([^\s()[\]]+)/), mod(/^\s*\(ns\s+([^\s()]+)/), type(/^\s*\((?:defrecord|deftype|defprotocol)\s+([^\s()]+)/), value(/^\s*\(def\s+([^\s()]+)/)], uses: [rx(/\[([a-z][\w.-]*)(?:\s+:as\b|\s+:refer\b|\])/)] },
  { name: 'Common Lisp', extensions: w('lisp lsp asd'), family: 'lisp', keywords: ['lisp'], logic: 'lisp', nest: true, defines: LISP_DEFINES, uses: [rx(/\((?:require|ql:quickload)\s+['":]+([\w.-]+)/)] },
  { name: 'Emacs Lisp', extensions: w('el'), family: 'lisp', keywords: ['lisp'], logic: 'lisp', defines: LISP_DEFINES, uses: [rx(/\(require\s+'([\w.-]+)/)] },
  { name: 'Scheme', extensions: w('scm ss sld'), family: 'lisp', keywords: ['lisp'], logic: 'lisp', nest: true, defines: LISP_DEFINES, uses: [rx(/\(import\s+\(([\w\s.-]+)\)/)] },
  { name: 'Racket', extensions: w('rkt'), family: 'lisp', keywords: ['lisp'], logic: 'lisp', nest: true, defines: LISP_DEFINES, uses: [rx(/\(require\s+([\w/."-]+)/)] },
  { name: 'OCaml', extensions: w('ml mli'), family: 'ml', nest: true, defines: [fn(/^\s*let\s+(?:rec\s+)?([A-Za-z_]\w*)/), type(/^\s*type\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*open\s+([\w.]+)/)] },
  { name: 'Standard ML', extensions: w('sml'), family: 'ml', nest: true, defines: [fn(/^\s*fun\s+([A-Za-z_]\w*)/), value(/^\s*val\s+([A-Za-z_]\w*)/), type(/^\s*(?:datatype|type)\s+(?:'\w+\s+)?([A-Za-z_]\w*)/), mod(/^\s*(?:structure|signature|functor)\s+([A-Za-z_]\w*)/)] },
  { name: 'ReScript', extensions: w('res resi re rei'), family: 'cchar', long: [['`', '`']], defines: [fn(/^\s*let\s+(?:rec\s+)?([a-z_]\w*)\s*=\s*(?:async\s+)?\(/), type(/^\s*type\s+(?:rec\s+)?([a-z_]\w*)/), mod(/^\s*module\s+([A-Z]\w*)/)], uses: [rx(/^\s*open\s+([\w.]+)/)] },
  { name: 'Lua', extensions: w('lua'), family: 'lua', keywords: ['lua'], logic: 'block', special: ['lua-long'], defines: [fn(/^\s*(?:local\s+)?function\s+([\w.:]+)/), fn(/^\s*(?:local\s+)?([\w.]+)\s*=\s*function\b/)], uses: [rx(/\brequire\s*\(?\s*['"]([^'"]+)['"]/)], source: 'https://www.lua.org/manual/5.4/manual.html#3.1', checked: CHECKED },
  { name: 'Shell', extensions: w('sh bash zsh fish ksh'), family: 'sh', keywords: ['shell'], logic: 'block', heredoc: HEREDOC.shell, defines: [fn(/^\s*(?:function\s+)?([A-Za-z_][\w-]*)\s*\(\s*\)/), fn(/^\s*function\s+([A-Za-z_][\w-]*)/)], uses: [rx(/^\s*(?:source|\.)\s+([^\s;&|]+)/)] },
  { name: 'AWK', extensions: w('awk'), family: 'hash', special: ['slash-regex'], logic: 'block', defines: [fn(/^\s*func(?:tion)?\s+([A-Za-z_]\w*)/)] },
  { name: 'PowerShell', extensions: w('ps1 psm1 psd1'), family: 'ps', ci: true, defines: [fn(/^\s*function\s+([\w-]+)/i), type(/^\s*class\s+([A-Za-z_]\w*)/i)], uses: [rx(/\bImport-Module\s+([\w.-]+)/i)] },
  { name: 'Batch', extensions: w('bat cmd'), family: 'bat', ci: true, defines: [fn(/^:([A-Za-z_][\w-]*)/)], uses: [rx(/^\s*call\s+([^\s]+\.(?:bat|cmd))/i)] },
  { name: 'AppleScript', extensions: w('applescript'), family: 'plain', line: ['--', '#'], block: [['(*', '*)']], quote: ['"'], nest: true, ci: true, defines: [fn(/^\s*(?:on|to)\s+([A-Za-z_]\w*)\s*\(/i)] },
  { name: 'AutoHotkey', extensions: w('ahk'), family: 'plain', line: [';'], block: [['/*', '*/']], quote: ['"'], ci: true, defines: [fn(/^\s*([A-Za-z_]\w*)\s*\([^)]*\)\s*\{?\s*$/)], uses: [rx(/^\s*#Include\s+(.+)$/i)] },
  { name: 'Vim script', extensions: w('vim'), family: 'vim', defines: [fn(/^\s*(?:fu(?:nction)?!?|def)\s+([\w#:.]+)\s*\(/)], uses: [rx(/^\s*(?:source|runtime)\s+(\S+)/)] },
  { name: 'Smalltalk', extensions: w('st'), family: 'smalltalk' },
  { name: 'Fortran', extensions: w('f f90 f95 f03 f08 for'), family: 'fortran', keywords: ['fortran'], ci: true, defines: [fn(/^\s*(?:(?:recursive|pure|elemental|integer|real|logical|character|double\s+precision)\s+)*(?:subroutine|function)\s+([A-Za-z_]\w*)/i), mod(/^\s*(?:program|module)\s+([A-Za-z_]\w*)/i)], uses: [rx(/^\s*use\s+([A-Za-z_]\w*)/i)] },
  { name: 'Pascal', extensions: w('pas dpr lpr'), family: 'pas', keywords: ['pascal'], ci: true, defines: [fn(/^\s*(?:class\s+)?(?:procedure|function|constructor|destructor)\s+([\w.]+)/i), mod(/^\s*(?:unit|program|library)\s+([A-Za-z_]\w*)/i), type(/^\s*([A-Za-z_]\w*)\s*=\s*(?:class|record|object|interface)\b/i)], uses: [rx(/^\s*uses\s+([\w.]+)/i)] },
  { name: 'Ada', extensions: w('ada adb ads'), family: 'ada', ci: true, defines: [fn(/^\s*(?:overriding\s+)?(?:procedure|function)\s+([\w.]+)/i), mod(/^\s*package\s+(?:body\s+)?([\w.]+)/i), type(/^\s*type\s+([A-Za-z_]\w*)/i)], uses: [rx(/^\s*with\s+([\w.]+)/i)] },
  { name: 'Assembly', extensions: w('asm s'), family: 'asm', defines: [fn(/^([A-Za-z_.$][\w.$]*):/)], uses: [rx(/^\s*%?include\s+['"<]?([^'">\s]+)/i)] },
  { name: 'Solidity', extensions: w('sol'), family: 'c', defines: [fn(/\bfunction\s+([A-Za-z_]\w*)/), type(/\b(?:contract|interface|library|struct|enum)\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*import\s+[^'"]*['"]([^'"]+)['"]/)] },
  { name: 'Zig', extensions: w('zig'), family: 'cchar', defines: [fn(/\bfn\s+([A-Za-z_]\w*)/), type(/\bconst\s+([A-Za-z_]\w*)\s*=\s*(?:extern\s+|packed\s+)?(?:struct|enum|union)\b/)], uses: [rx(/@import\("([^"]+)"\)/)] },
  { name: 'Odin', extensions: w('odin'), family: 'cchar', long: [['`', '`']], nest: true, defines: [fn(/^\s*([A-Za-z_]\w*)\s*::\s*(?:#\w+\s+)*proc\b/), type(/^\s*([A-Za-z_]\w*)\s*::\s*(?:#\w+\s+)*(?:struct|enum|union)\b/), mod(/^\s*package\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*import\s+(?:\w+\s+)?"([^"]+)"/)] },
  { name: 'V', extensions: w('v vsh'), family: 'c', sniff: rx(/^\s*(?:pub\s+)?fn\s+\w+\s*\(/m), defines: [fn(/^\s*(?:pub\s+)?fn\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/), type(/^\s*(?:pub\s+)?(?:struct|interface|enum)\s+([A-Za-z_]\w*)/), mod(/^\s*module\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*import\s+([\w.]+)/)] },
  { name: 'Nim', extensions: w('nim nims'), family: 'nim', nest: true, defines: [fn(/^\s*(?:proc|func|method|iterator|template|macro|converter)\s+`?(\w+)/), type(/^\s+([A-Za-z_]\w*)\*?\s*=\s*(?:ref\s+|ptr\s+)?(?:object|enum|tuple|concept)\b/)], uses: [rx(/^\s*(?:import|include|from)\s+([\w/.]+)/)] },
  { name: 'Tcl', extensions: w('tcl'), family: 'hash', defines: [fn(/^\s*proc\s+([\w:]+)/)], uses: [rx(/\bpackage\s+require\s+([\w:]+)/)] },
  { name: 'VHDL', extensions: w('vhd vhdl'), family: 'ada', ci: true, defines: [type(/^\s*entity\s+([A-Za-z_]\w*)/i), fn(/^\s*(?:procedure|function)\s+([A-Za-z_]\w*)/i), mod(/^\s*(?:architecture|package(?:\s+body)?)\s+([A-Za-z_]\w*)/i)], uses: [rx(/^\s*use\s+([\w.]+)/i)] },
  { name: 'SystemVerilog', extensions: w('sv svh v vh'), family: 'cchar', defines: [mod(/^\s*(?:module|interface|package|program)\s+([A-Za-z_]\w*)/), fn(/^\s*(?:function|task)\s+(?:[\w[\]:]+\s+)*([A-Za-z_]\w*)\s*[(;]/), type(/^\s*class\s+([A-Za-z_]\w*)/)], uses: [rx(/^\s*import\s+([\w:]+)/), rx(/^\s*`include\s+"([^"]+)"/)] },
  { name: 'ABAP', extensions: w('abap'), family: 'plain', line: ['"'], lineStart: ['*'], quote: ['\''], ci: true, defines: [fn(/^\s*(?:FORM|METHOD|FUNCTION)\s+([A-Za-z_]\w*)/i), type(/^\s*CLASS\s+([A-Za-z_]\w*)\s+DEFINITION/i), mod(/^\s*(?:REPORT|PROGRAM)\s+([A-Za-z_]\w*)/i)] },
  { name: 'RPG', extensions: w('rpg rpgle sqlrpgle'), family: 'plain', line: ['//'], ci: true, defines: [fn(/^\s*dcl-proc\s+([A-Za-z_]\w*)/i)] },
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
  { name: 'SQL', extensions: w('sql ddl'), family: 'sql', keywords: ['sql'], ci: true, logic: 'sql', defines: [table(/^\s*create\s+(?:temporary\s+|temp\s+)?table\s+(?:if\s+not\s+exists\s+)?[`"[]?(?:\w+[`"\]]?\.)?[`"[]?(\w+)/i), { kind: 'view', ...rx(/^\s*create\s+(?:or\s+replace\s+)?view\s+[`"[]?(\w+)/i) }, fn(/^\s*create\s+(?:or\s+replace\s+)?(?:function|procedure|trigger)\s+[`"[]?(?:\w+[`"\]]?\.)?[`"[]?(\w+)/i)], converts: 'sql' },
  { name: 'HTML', extensions: w('html htm xhtml'), family: 'markup', logic: 'none', defines: [{ kind: 'form', ...rx(/<form\b[^>]*\b(?:id|name)\s*=\s*["']?([\w-]+)/i, { text: true }) }], uses: [rx(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)/i), rx(/<link\b[^>]*\bhref\s*=\s*["']([^"']+\.css[^"']*)/i)], converts: 'html' },
  { name: 'BASIC', extensions: w('bas'), family: 'vb', keywords: ['basic'], ci: true, defines: [fn(/^\s*(?:\d+\s+)?(?:sub|function|def\s+fn)\s*(\w+)/i)], converts: 'basic' },
  { name: 'COBOL', extensions: w('cob cbl cpy'), family: 'cobol', keywords: ['cobol'], ci: true, defines: [mod(/^.{0,7}\s*program-id\.\s*([\w-]+)/i), fn(/^.{6}\s([a-z0-9][\w-]*)\s+section\s*\./i), fn(/^.{6}\s([a-z0-9][\w-]*)\.\s*$/i)], uses: [rx(/\bcopy\s+([\w-]+)/i), rx(/\bcall\s+["']([\w-]+)["']/i)], converts: 'cobol' },
  { name: 'Omnifrax', extensions: w('of omni'), family: 'hash', defines: [fn(/^\s*to\s+([A-Za-z_]\w*)/), type(/^\s*kind\s+([A-Za-z_]\w*)/), table(/^\s*data\s+([A-Za-z_]\w*)/), { kind: 'screen', ...rx(/^\s*screen\s+([A-Za-z_]\w*)/) }], converts: 'omnifrax' },
  // Pages written as templates: their tags are taken out, and what is left becomes a screen of the app, as a page does.
  { name: 'EJS', extensions: w('ejs'), family: 'template', logic: 'template', page: { strip: [ERB] } },
  { name: 'ERB', extensions: w('erb rhtml'), family: 'template', logic: 'template', page: { strip: [ERB] } },
  { name: 'EEx', extensions: w('eex heex leex'), family: 'template', logic: 'template', page: { strip: [ERB] } },
  { name: 'JSP', extensions: w('jsp jspx'), family: 'template', logic: 'template', page: { strip: [['<%--', '--%>'], ERB, ['${', '}']] } },
  { name: 'ASP.NET', extensions: w('aspx ascx asp master'), family: 'template', logic: 'template', page: { strip: [['<%--', '--%>'], ERB] } },
  // Razor: @code { } and @functions { } hold C#, taken out whole. An attribute such as @onclick="..." or
  // @rendermode="..." is Blazor's, not the page's, so it goes too.
  { name: 'Razor', extensions: w('cshtml razor'), family: 'template', logic: 'template', page: { strip: [['@*', '*@'], ['@{', '}'], ['@(', ')']], blocks: '@(?:code|functions)\\s*\\{', directives: `\\s@[a-z][\\w:-]*\\s*=\\s*(?:"[^"]*"|'[^']*')|^[ \\t]*@(?:model|using|inject|page|layout|namespace|inherits|implements|addTagHelper|removeTagHelper|tagHelperPrefix|attribute|typeparam|rendermode|preservewhitespace|section)\\b[^\\n]*|^[ \\t]*\\}?[ \\t]*else\\b(?:[ \\t]+if\\b${PAREN})?[ \\t]*\\{?[ \\t]*$|@(?:if|else|foreach|for|while|switch|lock|do)\\b${PAREN}\\s*\\{?|@[A-Za-z_][\\w.]*${PAREN}`, lone: true }, uses: [rx(/^\s*@using\s+([\w.]+)/)] },
  { name: 'Jinja', extensions: w('jinja jinja2 j2 njk djhtml'), family: 'template', logic: 'template', page: { strip: [NOTE, BLOCK, CURLY] } },
  { name: 'Twig', extensions: w('twig'), family: 'template', logic: 'template', page: { strip: [NOTE, BLOCK, CURLY] } },
  { name: 'Liquid', extensions: w('liquid'), family: 'template', logic: 'template', page: { strip: [BLOCK, CURLY] } },
  { name: 'Handlebars', extensions: w('hbs handlebars mustache'), family: 'template', logic: 'template', page: { strip: [['{{!--', '--}}'], ['{{!', '}}'], ['{{{', '}}}'], CURLY] } },
  { name: 'Blade', extensions: [], ending: '.blade.php', family: 'template', logic: 'template', page: { strip: [['{{--', '--}}'], ['{!!', '!!}'], CURLY, ['<?', '?>']], directives: `@[a-z]+\\b${PAREN}` } },
  { name: 'Pug', extensions: w('pug jade'), family: 'plain', line: ['//'], logic: 'template' },
];

const lexicon = {
  $schema: './omnifrax-lexicon.schema.json',
  format: 'omnifrax-lexicon', version: '0.1',
  about: 'How Omnifrax reads code as words, language by language: its comments and text, its keywords, the words of its decisions, loops and errors, and what a definition and a use look like. Patterns are JavaScript regular expressions. Each looks at one line with the comments and text taken out, and its first group is the name.',
  families, specials, keywords, logic, languages,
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
  type: 'object', required: ['format', 'version', 'families', 'keywords', 'logic', 'languages'], additionalProperties: false,
  properties: {
    $schema: str, format: { const: 'omnifrax-lexicon' }, version: str, about: str,
    families: { type: 'object', additionalProperties: { type: 'object', additionalProperties: false, properties: { about: str, braces: yes, ...marks, char: yes, doc: yes, wordHash: yes, atStart: pairs, end: strs, rem: yes, column7: yes, span: yes, escape: str } } },
    specials: { type: 'object', additionalProperties: str },
    keywords: { type: 'object', additionalProperties: strs },
    logic: { type: 'object', additionalProperties: { type: 'object', required: ['branches', 'loops', 'errors'], additionalProperties: false, properties: { branches: strs, loops: strs, errors: strs } } },
    languages: { type: 'array', items: { type: 'object', required: ['name', 'extensions', 'family'], additionalProperties: false, properties: {
      name: str, extensions: strs, names: strs, ending: str, family: str, ...marks, keywords: strs, logic: str, ci: yes, nest: yes,
      special: { type: 'array', items: { enum: Object.keys(specials) } }, heredoc: pattern, sniff: pattern, notebook: yes,
      defines: { type: 'array', items: pattern }, uses: { type: 'array', items: pattern },
      page: { type: 'object', additionalProperties: false, properties: { strip: pairs, section: str, drop: strs, frontmatter: yes, blocks: str, directives: str, lone: yes } },
      converts: str, source: { type: 'string', pattern: '^https://' }, checked: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
    } } },
  },
};

// project.json: a whole project as a tree of its folders and files, each file with its lexical layer and what it became.
const count = { type: 'integer', minimum: 0 };
const lexical = { type: 'object', additionalProperties: false, required: ['language', 'lines', 'tokens', 'logic', 'defines', 'uses'], properties: {
  language: str, lines: { type: 'object', additionalProperties: false, properties: { code: count, comments: count, blank: count } },
  tokens: { type: 'object', additionalProperties: false, properties: { keywords: count, names: count, numbers: count, texts: count, symbols: count } },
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

const json = (v) => JSON.stringify(v, null, 2) + '\n';
writeFileSync(at('schema/omnifrax-lexicon.json'), json(lexicon));
writeFileSync(at('schema/omnifrax-lexicon.schema.json'), json(lexiconSchema));
writeFileSync(at('schema/omnifrax-project.schema.json'), json(projectSchema));
writeFileSync(at('src/migrate/lexicon-data.js'), `// Made by scripts/make-lexicon.js. Don't change it here: change the script, then run npm run build.\nexport const lexicon = ${JSON.stringify(lexicon)};\nexport const lexiconSchema = ${JSON.stringify(lexiconSchema)};\nexport const projectSchema = ${JSON.stringify(projectSchema)};\n`);
console.log(`Made the lexicon: ${languages.length} languages, ${languages.filter((l) => l.checked).length} checked against their own specifications`);
