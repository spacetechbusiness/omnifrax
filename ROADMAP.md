# Roadmap

This is a direction, not a promise. The order can change with what people need.

## Next

- Try the studio, the camera gestures, the glasses page and the floating panels on real phones, glasses and headsets. So far they were tested in a desktop browser that imitates them.
- Compile the starting point for Google's display glasses, and fix it.
- Words in more human languages, starting with one or two chosen by the community.
- Old code: more of C (structs and pointers), Java enums, regular expressions, reading typed input.
- Whole projects: turn the largest families of gaps into steps, data and screens. First what scripts do to the page and the records they keep in the browser, then SQL sent from programs and what web frameworks such as Flask, Express, PHP and Spring give, then packages, then components written as JSX and TSX. [Making every part known](guides/known-parts.md#what-is-left-and-the-plan) has the plan, with the count of each family.
- Storage in a real database, such as MongoDB, so several servers can share it.
- More starters, suggested by the people who run those businesses.

## Later

- More languages in: C#, Visual Basic, Ruby, Go, Pascal, Fortran.
- More languages out: Kotlin, Swift, C#, Go.
- Personal accounts and signed approvals.
- Photos and files, messages and payments, each with its own safety rules.
- Bigger programs with many files.
- A shared library of approved pieces.
- A guided way to put a built app in Google Play and the App Store. Today an installed web app is the way, and tools such as Bubblewrap or Capacitor can wrap it.

## Holographic displays

The JSON says *what* people see and never *where on the screen*. That is why the same file can be drawn as a page, as cards on glasses, or as panels in space.

Since 0.2.0 the `holographic` target draws each screen as a panel floating in 3D, in any browser, headset browsers included. Where the browser offers WebXR with the page laid over the room, the panels can open in the room. What comes next needs answers that no common standard gives yet: how large panels should be, how far away, and how people point and press without a mouse. The plan is hands and gaze through WebXR, then sizes in metres, then tests on real headsets.

## Agents and future AI

Omnifrax is a good shape for AI helpers, because they write JSON that a person can read and must approve. That rule stays, however able the AI becomes.
