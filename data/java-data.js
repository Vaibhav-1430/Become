/**
 * FORGE (ForgeOS) — Core Java Mastery (Zero to Placement)
 * Targets campus placements starting March 2027:
 * Josh Technology Group & Three Meadows Software Private Limited
 */

const JAVA_STARTER_PLAYLISTS = [
    {
        title: 'Engineering Digest — Complete Java Programming Course 2026',
        url: 'https://youtube.com/playlist?list=PLA3GkZPtsafY62QhQ030p85HAer0pFDdr',
        channelName: 'Engineering Digest',
        videoCount: 37,
        role: 'Primary Playlist'
    },
    {
        title: 'Kunal Kushwaha — Core Java (OOP & Fundamentals)',
        url: 'https://www.youtube.com/playlist?list=PL9HPwbkrcPP48aobKTZPhaPZ_EWB4_D1R',
        channelName: 'Kunal Kushwaha',
        videoCount: 21,
        role: 'Alternative / OOP & Fundamentals'
    },
    {
        title: 'Telusko — Java Programming Tutorial',
        url: 'https://www.youtube.com/playlist?list=PLsyeobzWxl7pFZoGT1NbZJpywedeyzyaf',
        channelName: 'Telusko',
        videoCount: 74,
        role: 'Quick Reference Playlist'
    }
];

const CPP_TO_JAVA_CHEATSHEET = [
    { cpp: 'vector<int> v;', java: 'ArrayList<Integer> v = new ArrayList<>();', note: 'Dynamic array; use v.get(i), v.set(i, x), v.size()' },
    { cpp: 'list<int> l;', java: 'LinkedList<Integer> l = new LinkedList<>();', note: 'Doubly-linked list; also implements Deque' },
    { cpp: 'unordered_map<K, V>', java: 'HashMap<K, V>', note: 'O(1) avg; use getOrDefault, put, containsKey' },
    { cpp: 'map<K, V>', java: 'TreeMap<K, V>', note: 'Sorted Red-Black Tree; O(log n) ops' },
    { cpp: 'unordered_set<T>', java: 'HashSet<T>', note: 'Unique elements; backed by HashMap' },
    { cpp: 'set<T>', java: 'TreeSet<T>', note: 'Sorted unique elements' },
    { cpp: 'priority_queue<int> (max)', java: 'PriorityQueue<Integer> pq = new PriorityQueue<>(Collections.reverseOrder());', note: 'Java PQ is MIN-heap by default!' },
    { cpp: 'priority_queue<int, vector<int>, greater<int>>', java: 'PriorityQueue<Integer> pq = new PriorityQueue<>();', note: 'Default Java PriorityQueue is min-heap' },
    { cpp: 'stack<int> / queue<int>', java: 'ArrayDeque<Integer>', note: 'Preferred over legacy Stack class' },
    { cpp: 'sort(v.begin(), v.end())', java: 'Collections.sort(list); / Arrays.sort(arr);', note: 'Custom order with Comparator lambda' },
    { cpp: 'INT_MAX / INT_MIN', java: 'Integer.MAX_VALUE / Integer.MIN_VALUE', note: 'No macros in Java' },
    { cpp: 'string s; s[i]', java: 'String s; s.charAt(i);', note: 'Java Strings are immutable; use StringBuilder to mutate' }
];

const JAVA_MODULES = [
    {
        id: '01',
        name: 'Java Fundamentals & JVM Internals',
        icon: '☕',
        summary: 'JDK/JRE/JVM/JIT, Data types, Type casting, Stack vs Heap, Control flow, Methods & Pass-by-value.',
        syllabus: [
            'JDK vs JRE vs JVM & JIT compiler workflow (.java -> .class bytecode)',
            'Primitive types (byte, short, int, long, float, double, char, boolean) vs wrappers',
            'Implicit widening vs explicit narrowing type casting & integer overflow',
            'Stack vs Heap memory model, garbage collection basics',
            'Control flow, loops, switch expressions, varargs & method overloading',
            'Why Java is strictly pass-by-value (even for object references)'
        ],
        dryRun: [
            {
                code: 'int a = 127, b = 127;\nInteger x = 127, y = 127;\nInteger p = 128, q = 128;\nSystem.out.println((a == b) + " " + (x == y) + " " + (p == q));',
                answer: 'true true false — Integer caches values from -128 to 127, so x and y share the same cached object, while p and q are distinct objects. Always use .equals()!'
            },
            {
                code: 'static void modify(int x) { x = 99; }\npublic static void main(String[] a) {\n  int n = 5; modify(n); System.out.println(n);\n}',
                answer: '5 — Java copies the primitive value into parameter x.'
            }
        ],
        interview: [
            { q: 'Difference between JDK, JRE, and JVM?', a: 'JVM executes bytecode, JRE = JVM + core libraries to run Java apps, JDK = JRE + compiler (javac) and dev tools.' },
            { q: 'Is Java pass-by-value or pass-by-reference?', a: 'Strictly pass-by-value. For objects, the reference value itself is copied, so mutating fields works, but reassigning the parameter does not affect the caller.' }
        ]
    },
    {
        id: '02',
        name: 'Arrays & Strings Deep Dive',
        icon: '🧵',
        summary: 'String pool, Immutability, StringBuilder vs StringBuffer, arrays & common interview traps.',
        syllabus: [
            '1D / 2D / jagged arrays in Java, Arrays utility class',
            'String Constant Pool (SCP) vs Heap allocation (literal vs new String())',
            '== vs .equals() vs .compareTo() on Strings',
            'Why String is immutable (security, caching, thread-safety, hashcode caching)',
            'StringBuilder (fast, not synchronized) vs StringBuffer (thread-safe)'
        ],
        dryRun: [
            {
                code: 'String s1 = "forge";\nString s2 = "forge";\nString s3 = new String("forge");\nSystem.out.println((s1 == s2) + " " + (s1 == s3) + " " + s1.equals(s3));',
                answer: 'true false true — s1 and s2 point to the same String Pool literal; s3 allocates a new Heap object.'
            }
        ],
        interview: [
            { q: 'When should you use String vs StringBuilder vs StringBuffer?', a: 'String for immutable constants; StringBuilder for loops/concatenation in single-threaded code; StringBuffer when thread safety is required.' },
            { q: 'What happens if you do s += ch inside a loop of length N?', a: 'O(N^2) time and allocations because a new immutable String is created each iteration. Use StringBuilder for O(N).' }
        ]
    },
    {
        id: '03',
        name: 'Object-Oriented Programming (Core Interview Focus)',
        icon: '🏛️',
        summary: 'Classes/Objects, Constructors, this/super, Inheritance, Polymorphism, Abstraction, Encapsulation, Interfaces vs Abstract Classes, static, final, equals/hashCode/toString.',
        syllabus: [
            'Classes, Objects, Constructor chaining with this() and super()',
            'Encapsulation & access modifiers (private, default, protected, public)',
            'Inheritance (single, multilevel, hierarchical — no multiple class inheritance)',
            'Polymorphism: compile-time (overloading) vs runtime (overriding & dynamic dispatch)',
            'Abstract Classes vs Interfaces (default/static methods in Java 8+)',
            'static variables/methods/blocks vs final classes/methods/variables',
            'Object class contract: equals(), hashCode() & toString()'
        ],
        dryRun: [
            {
                code: 'class A { void f() { System.out.print("A"); } }\nclass B extends A { void f() { System.out.print("B"); } }\nA obj = new B();\nobj.f();',
                answer: 'B — Instance methods use runtime dynamic method dispatch based on the actual object type (B).'
            },
            {
                code: 'class A { static void f() { System.out.print("A"); } }\nclass B extends A { static void f() { System.out.print("B"); } }\nA obj = new B();\nobj.f();',
                answer: 'A — Static methods are hidden (not overridden) and resolved at compile time using the reference type (A).'
            }
        ],
        interview: [
            { q: 'Why must equals() and hashCode() be overridden together?', a: 'Hash-based collections (HashMap/HashSet) require equal objects to produce the same hashCode; violating this breaks lookups and deduplication.' },
            { q: 'Abstract class vs Interface — how do you pick in interviews?', a: 'Abstract class for shared state/constructors ("is-a" hierarchy); Interface for capability contracts and multiple inheritance of type ("can-do").' }
        ]
    },
    {
        id: '04',
        name: 'Exception Handling & File I/O',
        icon: '🛡️',
        summary: 'Checked vs Unchecked exceptions, try-catch-finally, try-with-resources, Custom exceptions, throw vs throws.',
        syllabus: [
            'Throwable hierarchy: Error vs Exception (Checked vs Unchecked RuntimeException)',
            'try-catch-finally execution order & multiple catch ordering',
            'try-with-resources (AutoCloseable) for clean file/stream closing',
            'throw vs throws keyword usage',
            'Creating custom checked & unchecked exceptions',
            'Basic File I/O (BufferedReader, FileReader, Scanner, Path/Files)'
        ],
        dryRun: [
            {
                code: 'static int test() {\n  try { return 1; }\n  finally { return 2; }\n}',
                answer: '2 — finally executes before returning and overrides the return value (interview classic; avoid returning from finally in real code).'
            }
        ],
        interview: [
            { q: 'When does a finally block NOT execute?', a: 'If the JVM exits (System.exit(0)), crashes fatally, encounters an infinite loop before finally, or the thread is killed abruptly.' }
        ]
    },
    {
        id: '05',
        name: 'Java Collections Framework (with C++ STL Mapping)',
        icon: '🗂️',
        summary: 'ArrayList, LinkedList, HashMap internals, HashSet, TreeMap, PriorityQueue, Comparator vs Comparable + C++ STL cheat-sheet.',
        hasCheatSheet: true,
        syllabus: [
            'Collection hierarchy: List, Set, Queue, Deque & Map interface',
            'ArrayList resizing vs LinkedList node overhead',
            'HashMap internals: buckets, hash(), collision chaining -> red-black tree (Java 8+), load factor 0.75',
            'HashSet, LinkedHashSet, TreeSet & TreeMap use cases',
            'PriorityQueue (min-heap default vs max-heap comparator)',
            'Comparable (compareTo) vs Comparator (compare) & sorting custom objects'
        ],
        dryRun: [
            {
                code: 'PriorityQueue<Integer> pq = new PriorityQueue<>();\npq.add(30); pq.add(10); pq.add(20);\nSystem.out.println(pq.poll());',
                answer: '10 — Java PriorityQueue is a MIN-heap by default (opposite of C++ priority_queue).'
            }
        ],
        interview: [
            { q: 'Explain HashMap get() and put() internals in Java 8+.', a: 'Computes hash & spreads bits to find bucket index. Resolves collisions via linked list; converts to balanced red-black tree when bucket size >= 8 and table capacity >= 64 (O(log n) worst case). Resizes at load factor 0.75.' }
        ]
    },
    {
        id: '06',
        name: 'Java 8+ Modern Features',
        icon: '⚡',
        summary: 'Lambda expressions, Functional interfaces, Streams API, Optional & Method references.',
        syllabus: [
            'Functional Interfaces (@FunctionalInterface): Predicate, Function, Consumer, Supplier',
            'Lambda expressions syntax & effectively final variable capture',
            'Method references (Class::method, obj::method, Class::new)',
            'Streams API: filter, map, flatMap, reduce, collect(Collectors.groupingBy), sorted',
            'Intermediate (lazy) vs Terminal stream operations',
            'Optional<T> to avoid NullPointerException cleanly'
        ],
        dryRun: [
            {
                code: 'List<Integer> nums = List.of(1, 2, 3, 4);\nint sum = nums.stream().filter(x -> x % 2 == 0).mapToInt(x -> x * x).sum();\nSystem.out.println(sum);',
                answer: '20 — Filters 2 and 4, squares to 4 and 16, sums to 20.'
            }
        ],
        interview: [
            { q: 'Difference between map() and flatMap() in Streams?', a: 'map() transforms 1-to-1 (Stream<T> -> Stream<R>); flatMap() flattens nested collections/streams 1-to-many.' }
        ]
    },
    {
        id: '07',
        name: 'Multithreading & Concurrency Basics',
        icon: '🔀',
        summary: 'Thread lifecycle, Runnable/Callable, synchronized, volatile, Deadlocks & ExecutorService basics.',
        syllabus: [
            'Thread lifecycle states (NEW, RUNNABLE, BLOCKED, WAITING, TIMED_WAITING, TERMINATED)',
            'Creating threads: extending Thread vs implementing Runnable vs Callable + Future',
            'start() vs run() interview trap',
            'synchronized methods/blocks & intrinsic locks (race conditions)',
            'volatile keyword (visibility vs atomicity)',
            'Deadlocks (4 Coffman conditions) & prevention strategies',
            'ExecutorService thread pools & basics of ConcurrentHashMap'
        ],
        dryRun: [
            {
                code: 'Thread t = new Thread(() -> System.out.println(Thread.currentThread().getName()));\nt.run();',
                answer: 'main — Calling run() directly executes on the caller thread; only t.start() spawns a new OS thread.'
            }
        ],
        interview: [
            { q: 'Difference between volatile and synchronized?', a: 'volatile guarantees cross-thread visibility (no CPU cache staleness) but NOT atomicity (e.g., count++). synchronized guarantees both mutual exclusion and visibility.' }
        ]
    },
    {
        id: '08',
        name: 'Company-Specific Interview Pack',
        icon: '🎯',
        summary: 'Josh Technology Group & Three Meadows focus: Java output-prediction MCQs, OOP design scenarios, SQL joins/queries & C++ -> Java DSA coding tips.',
        syllabus: [
            'Josh Technology Group (JTG): Output prediction MCQs (static, String pool, OOP, exceptions)',
            'JTG: DSA coding rounds (Arrays, Trees, Linked Lists, DP) cleanly written in C++ or Java',
            'Three Meadows Software: Core Java fundamentals, OOP design & clean class modeling',
            'SQL Interview Pack: INNER/LEFT/RIGHT/SELF joins, GROUP BY/HAVING, Nth highest salary, Indexing',
            'C++ -> Java coding transition drills (fast I/O with BufferedReader, HashMap counting, PQ heap)'
        ],
        dryRun: [
            {
                code: 'try {\n  System.out.print("A");\n  int x = 10 / 0;\n  System.out.print("B");\n} catch (ArithmeticException e) {\n  System.out.print("C");\n} finally {\n  System.out.print("D");\n}',
                answer: 'ACD — Line B is skipped when ArithmeticException is thrown, catch runs C, finally always runs D.'
            }
        ],
        interview: [
            { q: 'SQL: Find the 2nd highest salary without using LIMIT/OFFSET.', a: 'SELECT MAX(salary) FROM employees WHERE salary < (SELECT MAX(salary) FROM employees);' },
            { q: 'How do you handle a C++ -> Java shift safely during a timed campus OA?', a: 'Use C++ for timed OAs right now where speed matters; re-solve classic Easy/Medium arrays, strings & hashmap problems in Java during Java practice blocks until muscle memory matches.' }
        ]
    }
];
