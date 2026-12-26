// Classes that build on classes, and BASIC with GOTO. Compared with node, python3, java, php and bwBASIC (which spaces numbers differently).
export default [
  ["inherit.js", String.raw`class Animal { legs = 4; constructor(name) { this.name = name; } speak() { return this.name + ' makes a sound'; } about() { return this.speak() + ' on ' + this.legs; } }
class Dog extends Animal { tricks = 0; constructor(name, breed) { super(name); this.breed = breed; } speak() { return super.speak() + ', woof'; } learn() { this.tricks += 1; return this.tricks; } }
class Puppy extends Dog { legs = 3; speak() { return super.speak() + '!'; } }
class Bird extends Animal { legs = 2; }
const all = [new Animal('It'), new Dog('Rex', 'Lab'), new Puppy('Bit', 'Pug'), new Bird('Tweety')];
for (const a of all) console.log(a.about());
console.log(all[2].learn(), all[2].learn(), all[2].breed);
`, "It makes a sound on 4\nRex makes a sound, woof on 4\nBit makes a sound, woof! on 3\nTweety makes a sound on 2\n1 2 Pug\n"],
  ["inherit.py", String.raw`class Shape:
    sides = 0
    def __init__(self, name):
        self.name = name
    def area(self):
        return 0
    def show(self):
        return f"{self.name}: {self.area():.2f} with {self.sides} sides"
class Square(Shape):
    sides = 4
    def __init__(self, a):
        super().__init__("square")
        self.a = a
    def area(self):
        return self.a ** 2
class Cube(Square):
    def area(self):
        return super().area() * 6
class Dot(Shape):
    pass
for s in [Square(3), Cube(2), Dot("dot")]:
    print(s.show())
`, "square: 9.00 with 4 sides\nsquare: 24.00 with 4 sides\ndot: 0.00 with 0 sides\n"],
  ["Inherit.java", String.raw`import java.util.*;
public class M { public static void main(String[] a) { List<Account> l = new ArrayList<>(); l.add(new Free("Asha")); l.add(new Paid("Ravi")); for (Account x : l) { x.put(10); x.put(5); System.out.println(x.name() + " " + x.total() + " " + x.moves); } } }
interface Named { String name(); }
abstract class Account implements Named {
  protected double balance = 0; protected final String owner; int moves;
  Account(String owner) { this.owner = owner; }
  public String name() { return owner; }
  abstract double fee();
  void put(double x) { balance += x - fee(); moves++; }
  double total() { return balance; }
}
class Free extends Account { Free(String o) { super(o); } double fee() { return 0; } }
class Paid extends Account { int points = 5; Paid(String o) { super(o + "*"); } @Override double fee() { return 1.5; } @Override double total() { return super.total() + points; } }
`, "Asha 15.0 2\nRavi* 17.0 2\n"],
  ["inherit.php", String.raw`<?php
class A { public $n = 1; protected $t; function __construct($t) { $this->t = $t; } function f() { return $this->n . $this->t; } }
class B extends A { public $n = 2; function f() { return 'B' . parent::f(); } }
class C extends B { function __construct() { parent::__construct('c'); } }
foreach ([new A('a'), new B('b'), new C()] as $x) { echo $x->f(), "\n"; }
`, "1a\nB2b\nB2c\n"],
  ["goto.bas", String.raw`10 REM GUESSING WITH GOTO
20 LET I = 1
30 PRINT "I"; I
40 LET I = I + 1
50 IF I < 4 THEN 30
60 FOR J = 1 TO 10
70 IF J = 5 THEN GOTO 100
80 IF J = 2 THEN PRINT "TWO": GOTO 90 ELSE PRINT "J"; J
90 NEXT J
100 PRINT "OUT AT"; J
110 GOSUB 200
120 GOSUB 200
130 READ A, B$, C
140 PRINT A
145 PRINT B$
146 PRINT C
150 LET K = 5
160 WHILE K > 0
170 K = K - 2
180 IF K = 1 THEN GOTO 195
190 WEND
195 FOR X = 3 TO 1 STEP -1
196 PRINT X;
197 NEXT X
198 PRINT "DONE"
199 GOTO 999
200 T = T + 1
210 IF T > 1 THEN PRINT "SECOND": RETURN
220 PRINT "FIRST"
230 RETURN
300 DATA 7, "SEVEN", -2.5
999 END
`, "I 1 \nI 2 \nI 3 \nJ 1 \nTWO\nJ 3 \nJ 4 \nOUT AT 5 \nFIRST\nSECOND\n 7 \nSEVEN\n-2.5 \n 3  2  1 DONE\n"],
];
