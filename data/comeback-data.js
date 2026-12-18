/**
 * FORGE — COMEBACK: Canonical Source-of-Truth Dataset
 * Derived directly from Master_Study_Timetable_Roadmap_Dec19.pdf (8 pages).
 * Do not silently alter roadmap dates, topic names, PYQ counts, or resource URLs.
 */

const COMEBACK_META = {
    title: 'COMEBACK',
    subtitle: 'Your roadmap. Your discipline. Your future.',
    tagline: 'Rebuild your discipline. Master your skills. Earn your future.',
    startDate: '2026-12-19',
    gateExamDates: {
        start: '2027-02-06',
        end: '2027-02-07',
        label: 'Feb 6–7, 2027 (tentative)',
        targetFinishDate: '2027-02-05',
        note: 'The tentative GATE 2027 schedule puts Computer Science on February 6–7, 2027, so the GATE plan finishes every subject and revision by February 5. Marked tentative by IIT Madras.'
    },
    jan10RoutineTransition: {
        date: '2027-01-10',
        gymNewTime: '06:00 AM',
        collegeNewTime: '09:00 AM',
        status: 'PENDING_COLLEGE_TIMETABLE',
        note: 'From 10 January 2027 you move to 6:00 AM gym and 9:00 AM college. Detailed timetable is pending the 6th-semester college timetable; keep the current routine until actual college hours are configured.'
    },
    placementTargets: {
        periodStart: '2027-03-01',
        periodEnd: '2027-05-31',
        periodLabel: 'March 1 – May 31, 2027',
        companies: [
            { id: 'jtg', name: 'Josh Technology Group', focus: 'March 2027 campus placements' },
            { id: 'three_meadows', name: 'Three Meadows Software Pvt. Ltd.', focus: 'March 2027 campus placements' }
        ]
    }
};

// -----------------------------------------------------------------------------
// 1. FOUR TIMETABLE PHASES (Date-Driven Automatic Detection)
// -----------------------------------------------------------------------------
const COMEBACK_TIMETABLE_PHASES = [
    {
        id: 'phase1',
        code: 'PHASE 1',
        label: 'Dec 19 – Jan 16',
        subLabel: 'Java + JS → React',
        startDate: '2026-12-19',
        endDate: '2027-01-16',
        summary: 'Core Java basics & OOP + JavaScript (Dec 19–Jan 1) → React (Jan 2–16) + Striver Recursion in C++ + GATE DBMS/OS + System Design fundamentals.'
    },
    {
        id: 'phase2',
        code: 'PHASE 2',
        label: 'Jan 17 – Feb 28',
        subLabel: 'FastAPI → Docker/CI-CD',
        startDate: '2027-01-17',
        endDate: '2027-02-28',
        summary: 'FastAPI → REST → CRUD → PostgreSQL → Auth (Jan 17–Feb 6) → Docker & CI/CD + deployed project (Feb 7–28) + Advanced Core Java + GATE final prep (until Feb 5).'
    },
    {
        id: 'phase3',
        code: 'PHASE 3',
        label: 'Mar – May',
        subLabel: 'Placements + AI 01–10',
        startDate: '2027-03-01',
        endDate: '2027-05-31',
        summary: 'Campus placements (Josh Technology Group & Three Meadows) + AI & ML Steps 01 Python for AI → 10 RAG + DSA in Java + HLD & AI System Design.'
    },
    {
        id: 'phase4',
        code: 'PHASE 4',
        label: 'Jun onward',
        subLabel: 'AI 11–18 → AURA',
        startDate: '2027-06-01',
        endDate: '2027-12-31',
        summary: 'AI & ML Steps 11 Fine-Tuning → 18 AURA Capstone + AI System Design + GATE full revision & test series.'
    }
];

// -----------------------------------------------------------------------------
// 2. MASTER CALENDAR PHASES & TIMELINE (PDF Pages 3–4)
// -----------------------------------------------------------------------------
const COMEBACK_CALENDAR_PHASES = [
    {
        id: 'cal_phase1',
        title: 'Phase 1 · Java + Web/Backend/DevOps Sprint',
        dates: 'Dec 19, 2026 – Feb 28, 2027',
        startDate: '2026-12-19',
        endDate: '2027-02-28',
        mainFocus: 'Core Java all 8 stages, zero to placement-advanced; JavaScript → React → FastAPI → REST → CRUD → PostgreSQL → Auth → Docker & multi-stage → CI/CD + 1 deployed React + FastAPI + PostgreSQL project',
        alsoRunning: 'Striver A2Z from Recursion; System Design daily; GATE all subjects + revision by Feb 5'
    },
    {
        id: 'cal_gate',
        title: 'GATE 2027 (CS)',
        dates: 'Feb 6 – 7, 2027 (tentative)',
        startDate: '2027-02-06',
        endDate: '2027-02-07',
        isExam: true,
        tentative: true,
        mainFocus: 'Exam',
        alsoRunning: '—'
    },
    {
        id: 'cal_phase2',
        title: 'Phase 2 · Placements + AI & ML 01–10',
        dates: 'Mar 1 – May 31, 2027',
        startDate: '2027-03-01',
        endDate: '2027-05-31',
        mainFocus: 'Campus placement interviews (Josh Technology, Three Meadows); AI & ML steps 01 Python for AI → 10 RAG',
        alsoRunning: 'DSA in Java; HLD + AI System Design; GATE practice'
    },
    {
        id: 'cal_phase3',
        title: 'Phase 3 · AI & ML 11–18 → AURA',
        dates: 'Jun 1, 2027 onward',
        startDate: '2027-06-01',
        endDate: '2027-10-31',
        mainFocus: 'AI & ML steps 11 Fine-Tuning → 18 AURA',
        alsoRunning: 'GATE full revision & test series; AI System Design'
    }
];

const COMEBACK_PHASE_TIMELINE = [
    { dates: 'Dec 19 – Jan 1', startDate: '2026-12-19', endDate: '2027-01-01', focus: 'Java basics; JavaScript; System Design fundamentals', alongside: 'Striver Recursion; GATE DBMS' },
    { dates: 'Jan 2 – 16', startDate: '2027-01-02', endDate: '2027-01-16', focus: 'Java OOP + exceptions; React', alongside: '6th sem begins; LLD / SOLID in the System Design slot; GATE OS, CN' },
    { dates: 'Jan 17 – Feb 5', startDate: '2027-01-17', endDate: '2027-02-05', focus: 'Java Collections, Java 8; FastAPI → REST → CRUD → PostgreSQL → Auth', alongside: 'GATE Algorithms, Math, Digital Logic, then final revision and mocks' },
    { dates: 'Feb 6 – 7', startDate: '2027-02-06', endDate: '2027-02-07', focus: 'GATE 2027 CS exam', alongside: 'Tentative', isExam: true },
    { dates: 'Feb 7 – 28', startDate: '2027-02-07', endDate: '2027-02-28', focus: 'Java Multithreading + placement prep; Docker, multi-stage builds → CI/CD; deploy React + FastAPI + PostgreSQL project', alongside: 'LLD machine coding + HLD in the System Design slot' },
    { dates: 'Mar 1 – May 31', startDate: '2027-03-01', endDate: '2027-05-31', focus: 'Placements; AI & ML steps 01–10 (Python for AI → RAG)', alongside: 'HLD case studies + AI System Design' },
    { dates: 'Jun onward', startDate: '2027-06-01', endDate: '2027-10-31', focus: 'AI & ML steps 11–18 → AURA', alongside: 'GATE full revision & test series' }
];

// -----------------------------------------------------------------------------
// 3. THREE DAILY TIMETABLES (PDF Pages 1–3)
// -----------------------------------------------------------------------------
const COMEBACK_TIMETABLES = {
    free: {
        id: 'free',
        title: 'A. Winter Break / Free Days',
        subtitle: 'All times IST. Study blocks + daily System Design hour add up to ~9.5 hrs (up to ~10 hrs if Block 4 runs to 4:00 AM).',
        blocks: [
            {
                id: 'free_wake', time: '12:00 PM', start: '12:00', end: '14:00', plannedMinutes: 120, block: 'Wake up', isStudy: false, isFixed: true,
                allPhases: 'Freshen up, breakfast and prep until 2:00 PM'
            },
            {
                id: 'free_sb1', time: '2:00 – 4:00 PM', start: '14:00', end: '16:00', plannedMinutes: 120, block: 'Study Block 1 (2 hrs)', isStudy: true, track: 'dsa',
                phases: {
                    phase1: 'DSA: Striver A2Z from Step 7 Recursion, in C++ (2 problems minimum, dry-run each)',
                    phase2: 'DSA: Striver A2Z next step; re-solve 1 older problem in Java',
                    phase3: 'DSA: Striver A2Z + company-style problems in Java',
                    phase4: 'DSA: maintenance, 2–3 problems a day in Java'
                }
            },
            {
                id: 'free_gym', time: '4:00 – 5:30 PM', start: '16:00', end: '17:30', plannedMinutes: 90, block: 'Gym', isStudy: false, isFixed: true,
                allPhases: 'Workout'
            },
            {
                id: 'free_recovery', time: '5:30 – 6:30 PM', start: '17:30', end: '18:30', plannedMinutes: 60, block: 'Post-workout meal, shower & rest', isStudy: false, isFixed: true,
                allPhases: 'Recover'
            },
            {
                id: 'free_sb2', time: '6:30 – 9:00 PM', start: '18:30', end: '21:00', plannedMinutes: 150, block: 'Study Block 2 (2.5 hrs)', isStudy: true, track: 'java_or_aiml',
                phases: {
                    phase1: "Core Java: today's playlist lectures + code every example yourself",
                    phase2: 'Core Java advanced: Collections, Java 8, Multithreading, placement MCQs (finish by Feb 28)',
                    phase3: 'AI & ML: current step (01 Python for AI → 10 RAG), lectures + code',
                    phase4: 'AI & ML: current step (11 Fine-Tuning → 18 AURA), lectures + code'
                }
            },
            {
                id: 'free_dinner', time: '9:00 – 10:30 PM', start: '21:00', end: '22:30', plannedMinutes: 90, block: 'Dinner & break', isStudy: false, isFixed: true,
                allPhases: 'Rest'
            },
            {
                id: 'free_sb3', time: '10:30 PM – 1:30 AM', start: '22:30', end: '01:30', plannedMinutes: 180, block: 'Study Block 3: Deep Work (3 hrs)', isStudy: true, track: 'web_or_aiml',
                phases: {
                    phase1: 'JavaScript (Dec 19 – Jan 1), then React (Jan 2 – 16): lectures + code along',
                    phase2: 'FastAPI → REST → CRUD → PostgreSQL → Auth (Jan 17 – Feb 6), then Docker, multi-stage builds → CI/CD + deployed project (Feb 7 – 28)',
                    phase3: 'AI & ML: hands-on notebook or project for the same step',
                    phase4: 'AI & ML: hands-on project work for the same step'
                }
            },
            {
                id: 'free_break', time: '1:30 – 1:45 AM', start: '01:30', end: '01:45', plannedMinutes: 15, block: 'Short break (15 min)', isStudy: false,
                allPhases: 'Stretch, water'
            },
            {
                id: 'free_sd', time: '1:45 – 2:45 AM', start: '01:45', end: '02:45', plannedMinutes: 60, block: 'System Design (60 min, daily from Dec 19)', isStudy: true, isSystemDesign: true, track: 'sysdesign',
                phases: {
                    phase1: 'System Design fundamentals + LLD / SOLID, alongside Java OOP',
                    phase2: 'LLD machine coding in Java + HLD scaling, caching, databases, alongside FastAPI / Postgres / Docker',
                    phase3: 'HLD case studies + AI System Design (RAG / LLM serving architecture)',
                    phase4: 'AI System Design: design the system behind the current AI step'
                }
            },
            {
                id: 'free_sb4', time: '2:45 – 3:30 AM', start: '02:45', end: '03:30', plannedMinutes: 45, block: 'Study Block 4: Practice & Revision', isStudy: true, track: 'gate_or_placement',
                phases: {
                    phase1: "GATE DBMS, then OS (placement-overlap first); last 20 min revise the day's Java + DSA. Flexible up to 4:00 AM.",
                    phase2: 'GATE: revision + PYQs until Feb 5; after the exam, placement revision of Java + CS core. Flexible up to 4:00 AM.',
                    phase3: 'Placement prep: Josh Technology & Three Meadows mocks, Core Java + SQL revision; GATE practice. Flexible up to 4:00 AM.',
                    phase4: 'GATE full revision + test series; revise AI notes. Flexible up to 4:00 AM.'
                }
            },
            {
                id: 'free_sleep', time: '~4:00 AM', start: '04:00', end: '12:00', plannedMinutes: 480, block: 'Sleep', isStudy: false, isFixed: true,
                allPhases: 'About 8 hrs sleep before the 12:00 PM wake-up'
            }
        ]
    },
    college: {
        id: 'college',
        title: 'B. 6th Sem College Days',
        subtitle: 'On college days, stop the study schedule by 3:00 AM to protect sleep before morning classes.',
        blocks: [
            {
                id: 'col_classes', time: 'Morning – afternoon', start: '09:00', end: '15:00', plannedMinutes: 0, block: 'College (6th sem) + travel', isStudy: false, isFixed: true,
                allPhases: 'Class hours were not shared, so this slot stays flexible. Use any free gap between classes for quick revision.'
            },
            {
                id: 'col_sb1', time: 'After college – 4:00 PM', start: '15:00', end: '16:00', plannedMinutes: 60, block: 'Study Block 1 (if free)', isStudy: true, track: 'dsa',
                phases: {
                    phase1: 'DSA: Striver A2Z from Recursion (1–2 problems); skip if classes run late',
                    phase2: 'DSA: next Striver step, 1–2 problems',
                    phase3: 'DSA: 1–2 problems in Java',
                    phase4: 'DSA: 1–2 problems in Java'
                }
            },
            {
                id: 'col_gym', time: '4:00 – 5:30 PM', start: '16:00', end: '17:30', plannedMinutes: 90, block: 'Gym', isStudy: false, isFixed: true,
                allPhases: 'Workout'
            },
            {
                id: 'col_recovery', time: '5:30 – 6:30 PM', start: '17:30', end: '18:30', plannedMinutes: 60, block: 'Post-workout meal, shower & rest', isStudy: false, isFixed: true,
                allPhases: 'Recover'
            },
            {
                id: 'col_sb2', time: '6:30 – 9:00 PM', start: '18:30', end: '21:00', plannedMinutes: 150, block: 'Study Block 2 (2.5 hrs)', isStudy: true, track: 'java_or_aiml',
                phases: {
                    phase1: 'Core Java: 1–2 lectures + coding',
                    phase2: 'Core Java advanced: one topic + MCQs',
                    phase3: 'AI & ML: current step (01–10) lectures',
                    phase4: 'AI & ML: current step (11–18) lectures'
                }
            },
            {
                id: 'col_dinner', time: '9:00 – 10:30 PM', start: '21:00', end: '22:30', plannedMinutes: 90, block: 'Dinner & break', isStudy: false, isFixed: true,
                allPhases: 'Rest'
            },
            {
                id: 'col_sb3', time: '10:30 PM – 1:30 AM', start: '22:30', end: '01:30', plannedMinutes: 180, block: 'Study Block 3: Deep Work (3 hrs)', isStudy: true, track: 'web_or_aiml',
                phases: {
                    phase1: 'JavaScript (till Jan 1), then React: one lecture + practice',
                    phase2: 'Backend step of the sequence: FastAPI → REST → CRUD → PostgreSQL → Auth → Docker → CI/CD',
                    phase3: 'AI & ML: hands-on notebook for the step',
                    phase4: 'AI & ML: hands-on project for the step'
                }
            },
            {
                id: 'col_break', time: '1:30 – 1:45 AM', start: '01:30', end: '01:45', plannedMinutes: 15, block: 'Short break (15 min)', isStudy: false,
                allPhases: 'Stretch, water'
            },
            {
                id: 'col_sd', time: '1:45 – 2:30 AM', start: '01:45', end: '02:30', plannedMinutes: 45, block: 'System Design (45 min, daily from Dec 19)', isStudy: true, isSystemDesign: true, track: 'sysdesign',
                phases: {
                    phase1: 'System Design fundamentals + LLD / SOLID (45 min)',
                    phase2: 'LLD machine coding + HLD scaling / caching / DBs (45 min)',
                    phase3: 'HLD + AI System Design (45 min)',
                    phase4: 'AI System Design (45 min)'
                }
            },
            {
                id: 'col_sb4', time: '2:30 – 3:00 AM', start: '02:30', end: '03:00', plannedMinutes: 30, block: 'Study Block 4: Practice & Revision', isStudy: true, track: 'gate_or_placement',
                phases: {
                    phase1: 'GATE DBMS / OS: one topic. On college days stop by 3:00 AM so you get enough sleep before morning classes.',
                    phase2: 'GATE revision + PYQs until Feb 5; then placement revision. On college days stop by 3:00 AM so you get enough sleep before morning classes.',
                    phase3: 'Placement mocks + Core Java / SQL revision. On college days stop by 3:00 AM so you get enough sleep before morning classes.',
                    phase4: 'GATE full revision + PYQs. On college days stop by 3:00 AM so you get enough sleep before morning classes.'
                }
            }
        ]
    },
    sunday: {
        id: 'sunday',
        title: 'C. Sunday Revision / Mock',
        subtitle: 'Sunday keeps the same hours, used for weekly revision, mocks and mistake review.',
        blocks: [
            {
                id: 'sun_wake', time: '12:00 PM', start: '12:00', end: '14:00', plannedMinutes: 120, block: 'Wake up', isStudy: false, isFixed: true,
                allPhases: 'Freshen up, breakfast and prep until 2:00 PM'
            },
            {
                id: 'sun_sb1', time: '2:00 – 4:00 PM', start: '14:00', end: '16:00', plannedMinutes: 120, block: 'Study Block 1 (2 hrs)', isStudy: true, track: 'revision',
                phases: {
                    phase1: 'Weekly revision: DSA problems of the week + Core Java notes',
                    phase2: 'Weekly revision: DSA, Core Java, backend code',
                    phase3: 'Weekly revision: AI & ML step notes + DSA',
                    phase4: 'Weekly revision: AI & ML step notes'
                }
            },
            {
                id: 'sun_gym', time: '4:00 – 5:30 PM', start: '16:00', end: '17:30', plannedMinutes: 90, block: 'Gym', isStudy: false, isFixed: true,
                allPhases: 'Workout'
            },
            {
                id: 'sun_recovery', time: '5:30 – 6:30 PM', start: '17:30', end: '18:30', plannedMinutes: 60, block: 'Post-workout meal, shower & rest', isStudy: false, isFixed: true,
                allPhases: 'Recover'
            },
            {
                id: 'sun_sb2', time: '6:30 – 9:00 PM', start: '18:30', end: '21:00', plannedMinutes: 150, block: 'Study Block 2 (2.5 hrs)', isStudy: true, track: 'mock',
                phases: {
                    phase1: 'Mock: Java output/MCQ quiz + DSA timed set (2 problems, 90 min)',
                    phase2: 'Mock: full GATE mock until Feb 5; after that placement mock (Java + DSA + CS core)',
                    phase3: 'Mock: placement interview mock (Java + DSA + CS core + System Design)',
                    phase4: 'Mock: GATE test-series paper / implement one AI concept from scratch'
                }
            },
            {
                id: 'sun_dinner', time: '9:00 – 10:30 PM', start: '21:00', end: '22:30', plannedMinutes: 90, block: 'Dinner & break', isStudy: false, isFixed: true,
                allPhases: 'Rest'
            },
            {
                id: 'sun_sb3', time: '10:30 PM – 1:30 AM', start: '22:30', end: '01:30', plannedMinutes: 180, block: 'Study Block 3: Deep Work (3 hrs)', isStudy: true, track: 'project',
                phases: {
                    phase1: "Web: finish or polish the week's JavaScript / React mini-project",
                    phase2: 'Project: review and deploy progress on the React + FastAPI + PostgreSQL project',
                    phase3: "AI & ML: finish the week's notebook or mini-project",
                    phase4: 'AI & ML: project work toward AURA'
                }
            },
            {
                id: 'sun_break', time: '1:30 – 1:45 AM', start: '01:30', end: '01:45', plannedMinutes: 15, block: 'Short break (15 min)', isStudy: false,
                allPhases: 'Stretch, water'
            },
            {
                id: 'sun_sd', time: '1:45 – 2:45 AM', start: '01:45', end: '02:45', plannedMinutes: 60, block: 'System Design (60 min, daily from Dec 19)', isStudy: true, isSystemDesign: true, track: 'sysdesign',
                phases: {
                    phase1: "System Design: revise the week's fundamentals / SOLID notes + 1 design question",
                    phase2: 'System Design: 1 LLD machine-coding problem or 1 HLD case study, timed',
                    phase3: 'System Design: 1 HLD or AI System Design case study',
                    phase4: 'System Design: 1 AI System Design case study'
                }
            },
            {
                id: 'sun_sb4', time: '2:45 – 3:30 AM', start: '02:45', end: '03:30', plannedMinutes: 45, block: 'Study Block 4: Practice & Revision', isStudy: true, track: 'mistakes_plan',
                phases: {
                    phase1: 'GATE: DBMS/OS PYQs of the week, analyse mistakes; Mistake Bank + next week plan. Flexible up to 4:00 AM.',
                    phase2: 'GATE PYQs / placement CS core questions; Mistake Bank + next week plan. Flexible up to 4:00 AM.',
                    phase3: 'Mistake Bank update + next week plan. Flexible up to 4:00 AM.',
                    phase4: 'Mistake Bank update + next week plan. Flexible up to 4:00 AM.'
                }
            },
            {
                id: 'sun_sleep', time: '~4:00 AM', start: '04:00', end: '12:00', plannedMinutes: 480, block: 'Sleep', isStudy: false, isFixed: true,
                allPhases: 'About 8 hrs sleep before the 12:00 PM wake-up'
            }
        ]
    }
};

// -----------------------------------------------------------------------------
// 4. CORE JAVA — ZERO TO PLACEMENT (8 Stages, PDF Pages 4–5)
// -----------------------------------------------------------------------------
const COMEBACK_JAVA_STAGES = [
    {
        id: 'java_s1',
        stage: 'Stage 1 · Setup & Basics',
        when: 'Dec 19 – 24',
        startDate: '2026-12-19',
        endDate: '2026-12-24',
        topics: [
            { id: 'java_1_1', name: 'JVM, JRE, JDK, first program, compilation vs interpretation', notes: 'How Java runs, bytecode, platform independence', startDate: '2026-12-19', targetDate: '2026-12-24', resourceIds: ['res_01', 'res_02', 'res_03'] },
            { id: 'java_1_2', name: 'Data types, variables, operators, type casting, input', notes: 'Primitive vs non-primitive', startDate: '2026-12-19', targetDate: '2026-12-24', resourceIds: ['res_01'] }
        ]
    },
    {
        id: 'java_s2',
        stage: 'Stage 2 · Control Flow & Methods',
        when: 'Dec 25 – 31',
        startDate: '2026-12-25',
        endDate: '2026-12-31',
        topics: [
            { id: 'java_2_1', name: 'if/else, switch, loops, methods, recursion in Java', notes: 'Pairs well with Striver recursion', startDate: '2026-12-25', targetDate: '2026-12-31', resourceIds: ['res_01'] },
            { id: 'java_2_2', name: 'Arrays, 2D arrays, Strings, StringBuilder vs StringBuffer', notes: 'String pool, immutability', startDate: '2026-12-25', targetDate: '2026-12-31', resourceIds: ['res_01', 'res_02'] }
        ]
    },
    {
        id: 'java_s3',
        stage: 'Stage 3 · OOP',
        when: 'Jan 1 – 12',
        startDate: '2027-01-01',
        endDate: '2027-01-12',
        topics: [
            { id: 'java_3_1', name: 'Classes, objects, constructors, this, static', notes: 'Core of every Java interview', startDate: '2027-01-01', targetDate: '2027-01-12', resourceIds: ['res_01', 'res_02'] },
            { id: 'java_3_2', name: 'Encapsulation, inheritance, polymorphism, abstraction, interfaces', notes: 'Overloading vs overriding, abstract class vs interface', startDate: '2027-01-01', targetDate: '2027-01-12', resourceIds: ['res_01', 'res_02'] }
        ]
    },
    {
        id: 'java_s4',
        stage: 'Stage 4 · Exceptions & Packages',
        when: 'Jan 13 – 20',
        startDate: '2027-01-13',
        endDate: '2027-01-20',
        topics: [
            { id: 'java_4_1', name: 'Exception handling, custom exceptions, packages, access modifiers', notes: 'Checked vs unchecked', startDate: '2027-01-13', targetDate: '2027-01-20', resourceIds: ['res_01'] }
        ]
    },
    {
        id: 'java_s5',
        stage: 'Stage 5 · Collections',
        when: 'Jan 21 – Feb 3',
        startDate: '2027-01-21',
        endDate: '2027-02-03',
        topics: [
            { id: 'java_5_1', name: 'List, Set, Map, Queue; C++ STL mapping (vector→ArrayList, map→HashMap/TreeMap, set→HashSet)', notes: 'Helps the C++ to Java DSA shift', startDate: '2027-01-21', targetDate: '2027-02-03', resourceIds: ['res_01', 'res_03'] },
            { id: 'java_5_2', name: 'Generics, Comparable vs Comparator, equals() and hashCode()', notes: 'Common MCQ area', startDate: '2027-01-21', targetDate: '2027-02-03', resourceIds: ['res_01'] }
        ]
    },
    {
        id: 'java_s6',
        stage: 'Stage 6 · Java 8',
        when: 'Feb 4 – 12',
        startDate: '2027-02-04',
        endDate: '2027-02-12',
        topics: [
            { id: 'java_6_1', name: 'Lambdas, functional interfaces, Streams, Optional', notes: 'filter, map, collect', startDate: '2027-02-04', targetDate: '2027-02-12', resourceIds: ['res_01'] }
        ]
    },
    {
        id: 'java_s7',
        stage: 'Stage 7 · Multithreading',
        when: 'Feb 13 – 20',
        startDate: '2027-02-13',
        endDate: '2027-02-20',
        topics: [
            { id: 'java_7_1', name: 'Threads, Runnable, synchronization, deadlock basics', notes: 'Interview level, not deep concurrency', startDate: '2027-02-13', targetDate: '2027-02-20', resourceIds: ['res_01'] }
        ]
    },
    {
        id: 'java_s8',
        stage: 'Stage 8 · Placement Prep',
        when: 'Feb 21 – 28',
        startDate: '2027-02-21',
        endDate: '2027-02-28',
        topics: [
            { id: 'java_8_1', name: 'Output-based questions, Java MCQs, memory (stack vs heap), interview Q&A', notes: 'Josh Technology Group & Three Meadows style', startDate: '2027-02-21', targetDate: '2027-02-28', resourceIds: ['res_01', 'res_02', 'res_03'] }
        ]
    }
];

// -----------------------------------------------------------------------------
// 5. WEB, BACKEND & DEVOPS ROADMAP (9 Stages, PDF Pages 5–6)
// -----------------------------------------------------------------------------
const COMEBACK_WEB_STAGES = [
    {
        id: 'web_s1', stage: '1 · JavaScript (Dec 19 – Jan 1)', when: 'Dec 19 – Jan 1', startDate: '2026-12-19', endDate: '2027-01-01', category: 'web',
        topics: [{ id: 'web_1_1', name: 'JavaScript: basics to advanced (DOM, async, promises, ES6+)', notes: 'Chai aur Javascript', startDate: '2026-12-19', targetDate: '2027-01-01', resourceIds: ['res_04'] }]
    },
    {
        id: 'web_s2', stage: '2 · React (Jan 2 – 16)', when: 'Jan 2 – 16', startDate: '2027-01-02', endDate: '2027-01-16', category: 'web',
        topics: [{ id: 'web_2_1', name: 'React with projects (components, props, state, hooks, routing)', notes: 'Chai aur React', startDate: '2027-01-02', targetDate: '2027-01-16', resourceIds: ['res_05'] }]
    },
    {
        id: 'web_s3', stage: '3 · Python Backend with FastAPI (Jan 17 – Feb 6)', when: 'Jan 17 – Feb 6', startDate: '2027-01-17', endDate: '2027-02-06', category: 'backend',
        topics: [
            { id: 'web_3_1', name: 'FastAPI: routes, Pydantic models, request/response, project', notes: 'Earlier pick: FastAPI Full Crash Course with GenAI & LangChain (TechSimPlus Learnings)', startDate: '2027-01-17', targetDate: '2027-02-06', resourceIds: ['res_06'] },
            { id: 'web_3_2', name: 'FastAPI full course playlist (Mohit Decodes)', notes: 'Beginner to advanced API development', startDate: '2027-01-17', targetDate: '2027-02-06', resourceIds: ['res_07'] }
        ]
    },
    {
        id: 'web_s4', stage: '4 · REST APIs & Architecture (Jan 17 – Feb 6)', when: 'Jan 17 – Feb 6', startDate: '2027-01-17', endDate: '2027-02-06', category: 'backend',
        topics: [{ id: 'web_4_1', name: 'REST principles, HTTP methods, status codes, versioning, layered structure', notes: 'Apply on the FastAPI project', startDate: '2027-01-17', targetDate: '2027-02-06', resourceIds: [] }]
    },
    {
        id: 'web_s5', stage: '5 · CRUD Operations & Data Access (Jan 17 – Feb 6)', when: 'Jan 17 – Feb 6', startDate: '2027-01-17', endDate: '2027-02-06', category: 'backend',
        topics: [{ id: 'web_5_1', name: 'Create, read, update, delete endpoints; ORM / data-access layer', notes: 'Connect FastAPI to a database', startDate: '2027-01-17', targetDate: '2027-02-06', resourceIds: [] }]
    },
    {
        id: 'web_s6', stage: '6 · PostgreSQL & Relational DBs (Jan 17 – Feb 6)', when: 'Jan 17 – Feb 6', startDate: '2027-01-17', endDate: '2027-02-06', category: 'backend',
        topics: [{ id: 'web_6_1', name: 'PostgreSQL: schema design, joins, indexes, SQL practice', notes: 'PostgreSQL Tutorial in Hindi (Learn Code Zone)', startDate: '2027-01-17', targetDate: '2027-02-06', resourceIds: ['res_08'] }]
    },
    {
        id: 'web_s7', stage: '7 · Authentication & Security (Jan 17 – Feb 6)', when: 'Jan 17 – Feb 6', startDate: '2027-01-17', endDate: '2027-02-06', category: 'backend',
        topics: [{ id: 'web_7_1', name: 'Password hashing, JWT, OAuth basics, protected routes, CORS', notes: 'Add auth to the backend project', startDate: '2027-01-17', targetDate: '2027-02-06', resourceIds: [] }]
    },
    {
        id: 'web_s8', stage: '8 · Docker & Multi-Stage Builds (Feb 7 – 28)', when: 'Feb 7 – 28', startDate: '2027-02-07', endDate: '2027-02-28', category: 'devops',
        topics: [{ id: 'web_8_1', name: 'Images, containers, Dockerfile, Docker Compose, multi-stage builds', notes: 'Docker Tutorial for Beginners (TechWorld with Nana)', startDate: '2027-02-07', targetDate: '2027-02-28', resourceIds: ['res_09'] }]
    },
    {
        id: 'web_s9', stage: '9 · CI/CD & Production (Feb 7 – 28)', when: 'Feb 7 – 28', startDate: '2027-02-07', endDate: '2027-02-28', category: 'devops',
        topics: [
            { id: 'web_9_1', name: 'CI/CD pipelines, GitHub Actions, automated deployment, production setup', notes: 'CI/CD Tutorials, GitHub Actions in Hindi (DevOps Molvi Hindi)', startDate: '2027-02-07', targetDate: '2027-02-28', resourceIds: ['res_10'] },
            { id: 'web_9_2', name: 'Deploy 1 project: React frontend + FastAPI backend + PostgreSQL', notes: 'Containerised and deployed through the CI/CD pipeline (By Feb 28)', startDate: '2027-02-07', targetDate: '2027-02-28', resourceIds: ['res_09', 'res_10'], isDeliverable: true }
        ]
    }
];

// -----------------------------------------------------------------------------
// 6. SYSTEM DESIGN ROADMAP (LLD + HLD, PDF Page 6)
// -----------------------------------------------------------------------------
const COMEBACK_SYSDESIGN_STAGES = [
    {
        id: 'sd_s1', stage: 'Dec 19 – Jan 31 · Fundamentals + LLD / SOLID', when: 'Dec 19 – Jan 31', startDate: '2026-12-19', endDate: '2027-01-31',
        topics: [
            { id: 'sd_1_1', name: 'System Design fundamentals: client–server, APIs, latency vs throughput, scaling basics', notes: 'Daily 45–60 min slot from Day 1', startDate: '2026-12-19', targetDate: '2026-12-31', resourceIds: ['res_11', 'res_12'] },
            { id: 'sd_1_2', name: 'SOLID principles, OOP design, core design patterns in Java', notes: 'Low Level Design from Basics to Advanced (Concept && Coding), alongside Java OOP', startDate: '2027-01-01', targetDate: '2027-01-31', resourceIds: ['res_11'] }
        ]
    },
    {
        id: 'sd_s2', stage: 'Feb 1 – 28 · LLD Machine Coding + HLD', when: 'Feb 1 – 28', startDate: '2027-02-01', endDate: '2027-02-28',
        topics: [
            { id: 'sd_2_1', name: 'LLD machine coding in Java (Parking Lot, Tic Tac Toe, Splitwise-type problems)', notes: 'Low Level Design from Basics to Advanced (Concept && Coding)', startDate: '2027-02-01', targetDate: '2027-02-14', resourceIds: ['res_11'] },
            { id: 'sd_2_2', name: 'HLD: scalability, load balancers, caching, databases, sharding, message queues', notes: 'High Level Design from Basics to Advanced (Concept && Coding), alongside FastAPI / Postgres / Docker', startDate: '2027-02-15', targetDate: '2027-02-28', resourceIds: ['res_12'] }
        ]
    },
    {
        id: 'sd_s3', stage: 'Mar 2027 onward · HLD + AI System Design', when: 'Mar 2027 onward', startDate: '2027-03-01', endDate: '2027-10-31',
        topics: [
            { id: 'sd_3_1', name: 'HLD case studies for placement interviews', notes: 'High Level Design from Basics to Advanced (Concept && Coding)', startDate: '2027-03-01', targetDate: '2027-05-31', resourceIds: ['res_12'] },
            { id: 'sd_3_2', name: 'AI System Design: RAG pipelines, vector DBs, LLM serving, agent architecture', notes: 'Tied to AI & ML steps 09 LLMs, 10 RAG and later agent steps', startDate: '2027-03-01', targetDate: '2027-10-31', resourceIds: ['res_12', 'res_16'] }
        ]
    }
];

// -----------------------------------------------------------------------------
// 7. AI & ML — 18-STEP ROADMAP -> AURA (PDF Pages 6–7)
// -----------------------------------------------------------------------------
const COMEBACK_AIML_STEPS = [
    // Phase 2: Steps 01–10 (Mar 1 – May 31, 2027)
    { id: 'ai_01', step: '01', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '01 Python for AI', notes: 'Python basics, OOP, NumPy, Pandas, Matplotlib', when: 'Mar 1 – 10', startDate: '2027-03-01', endDate: '2027-03-10', resourceIds: [] },
    { id: 'ai_02', step: '02', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '02 Math + Statistics', notes: 'Linear algebra, calculus, probability, hypothesis testing', when: 'Mar 11 – 22', startDate: '2027-03-11', endDate: '2027-03-22', resourceIds: [] },
    { id: 'ai_03', step: '03', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '03 Machine Learning', notes: 'CampusX 100 Days of Machine Learning', when: 'Mar 23 – Apr 8', startDate: '2027-03-23', endDate: '2027-04-08', resourceIds: ['res_13'] },
    { id: 'ai_04', step: '04', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '04 Deep Learning', notes: 'CampusX 100 Days of Deep Learning', when: 'Apr 9 – 22', startDate: '2027-04-09', endDate: '2027-04-22', resourceIds: ['res_14'] },
    { id: 'ai_05', step: '05', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '05 PyTorch', notes: 'Tensors, autograd, training loop', when: 'Apr 23 – 30', startDate: '2027-04-23', endDate: '2027-04-30', resourceIds: [] },
    { id: 'ai_06', step: '06', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '06 Neural Networks From Scratch', notes: 'Andrej Karpathy, Neural Networks: Zero to Hero', when: 'May 1 – 8', startDate: '2027-05-01', endDate: '2027-05-08', resourceIds: ['res_15'] },
    { id: 'ai_07', step: '07', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '07 NLP', notes: 'Text processing, embeddings, sequence models', when: 'May 9 – 14', startDate: '2027-05-09', endDate: '2027-05-14', resourceIds: [] },
    { id: 'ai_08', step: '08', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '08 Transformers', notes: 'Attention, encoder/decoder', when: 'May 15 – 20', startDate: '2027-05-15', endDate: '2027-05-20', resourceIds: [] },
    { id: 'ai_09', step: '09', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '09 LLMs', notes: 'Prompting, APIs, tokens, context', when: 'May 21 – 25', startDate: '2027-05-21', endDate: '2027-05-25', resourceIds: [] },
    { id: 'ai_10', step: '10', phase: 'Phase 2 · Steps 01–10 (Mar 1 – May 31, 2027)', name: '10 RAG', notes: 'Chunking, vector DBs, retrieval', when: 'May 26 – 31', startDate: '2027-05-26', endDate: '2027-05-31', resourceIds: [] },
    // Phase 3: Steps 11–18 -> AURA (Jun 2027 onward)
    { id: 'ai_11', step: '11', phase: 'Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', name: '11 Fine-Tuning', notes: 'LoRA / PEFT basics', when: 'Jun 2027', startDate: '2027-06-01', endDate: '2027-06-15', resourceIds: [] },
    { id: 'ai_12', step: '12', phase: 'Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', name: '12 Agentic AI', notes: 'CampusX Agentic AI using LangGraph; LangChain LangGraph (Python)', when: 'Jun – Jul 2027', startDate: '2027-06-16', endDate: '2027-07-10', resourceIds: ['res_16'] },
    { id: 'ai_13', step: '13', phase: 'Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', name: '13 AI Memory', notes: 'Short- and long-term memory for agents', when: 'Jul 2027', startDate: '2027-07-11', endDate: '2027-07-24', resourceIds: [] },
    { id: 'ai_14', step: '14', phase: 'Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', name: '14 Voice AI', notes: 'Speech-to-text, text-to-speech pipelines', when: 'Jul – Aug 2027', startDate: '2027-07-25', endDate: '2027-08-10', resourceIds: [] },
    { id: 'ai_15', step: '15', phase: 'Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', name: '15 Multimodal AI', notes: 'Vision + language models', when: 'Aug 2027', startDate: '2027-08-11', endDate: '2027-08-24', resourceIds: [] },
    { id: 'ai_16', step: '16', phase: 'Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', name: '16 MLOps / LLMOps', notes: 'Tracking, deployment, monitoring', when: 'Aug – Sep 2027', startDate: '2027-08-25', endDate: '2027-09-10', resourceIds: [] },
    { id: 'ai_17', step: '17', phase: 'Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', name: '17 Production AI', notes: 'Serving, evaluation, cost, safety', when: 'Sep 2027', startDate: '2027-09-11', endDate: '2027-09-25', resourceIds: [] },
    { id: 'ai_18', step: '18', phase: 'Phase 3 · Steps 11–18 → AURA (Jun 2027 onward)', name: '18 AURA', notes: 'Capstone combining everything above', when: 'Sep – Oct 2027', startDate: '2027-09-26', endDate: '2027-10-31', resourceIds: [], isCapstone: true }
];

// -----------------------------------------------------------------------------
// 8. GATE CSE 2027 WEIGHTAGE & STUDY PLAN (PDF Pages 4 & 7)
// -----------------------------------------------------------------------------
const COMEBACK_GATE_SUBJECTS = [
    { id: 'gate_dbms', order: '1', name: 'Databases', pyqs: 98, share: 8.5, resourceIds: ['res_17'] },
    { id: 'gate_os', order: '2', name: 'Operating System', pyqs: 107, share: 9.3, resourceIds: ['res_18'] },
    { id: 'gate_cn', order: '3', name: 'Computer Networks', pyqs: 115, share: 10.0, resourceIds: ['res_19'] },
    { id: 'gate_pds', order: '4', name: 'Programming and Data Structures', pyqs: 133, share: 11.5, resourceIds: [] },
    { id: 'gate_algo', order: '5', name: 'Algorithms', pyqs: 110, share: 9.5, resourceIds: [] },
    { id: 'gate_dm', order: '6', name: 'Discrete Mathematics', pyqs: 119, share: 10.3, resourceIds: [] },
    { id: 'gate_la', order: '6 (Math)', name: 'Linear Algebra', pyqs: 40, share: 3.5, resourceIds: [] },
    { id: 'gate_prob', order: '6 (Math)', name: 'Probability and Statistics', pyqs: 35, share: 3.0, resourceIds: [] },
    { id: 'gate_calc', order: '6 (Math)', name: 'Calculus', pyqs: 33, share: 2.9, resourceIds: [] },
    { id: 'gate_dl', order: '7', name: 'Digital Logic', pyqs: 85, share: 7.4, resourceIds: [] },
    { id: 'gate_coa', order: '8', name: 'Computer Organization and Architecture', pyqs: 94, share: 8.1, resourceIds: ['res_20'] },
    { id: 'gate_toc', order: '9', name: 'Theory of Computation', pyqs: 98, share: 8.5, resourceIds: ['res_20'] },
    { id: 'gate_cd', order: '10', name: 'Compiler Design', pyqs: 77, share: 6.7, resourceIds: ['res_20'] },
    { id: 'gate_se', order: '11', name: 'Software Engineering', pyqs: 11, share: 1.0, resourceIds: ['res_20'] }
];

const COMEBACK_GATE_TOTAL_PYQS = 1155;
const COMEBACK_GATE_GA_NOTE = 'These are counts of previous-year questions (21 papers, 2014–2026 from Test365), not marks. General Aptitude is excluded from the 1,155 PYQ dataset, while identified as 15 marks of the 100-mark GATE CS paper.';

const COMEBACK_GATE_PLAN = [
    { id: 'gp_1', stage: 'Before GATE 2027 (Dec 19 – Feb 5)', topic: '1. Databases (DBMS + SQL)', notes: 'Gate Smashers DBMS Complete Playlist · 98 PYQs', when: 'Dec 19 – 31', startDate: '2026-12-19', endDate: '2026-12-31', resourceIds: ['res_17'] },
    { id: 'gp_2', stage: 'Before GATE 2027 (Dec 19 – Feb 5)', topic: '2. Operating System', notes: 'Gate Smashers Operating System Complete Playlist · 107 PYQs', when: 'Jan 1 – 10', startDate: '2027-01-01', endDate: '2027-01-10', resourceIds: ['res_18'] },
    { id: 'gp_3', stage: 'Before GATE 2027 (Dec 19 – Feb 5)', topic: '3. Computer Networks', notes: 'Gate Smashers Computer Networks Complete Playlist · 115 PYQs', when: 'Jan 11 – 18', startDate: '2027-01-11', endDate: '2027-01-18', resourceIds: ['res_19'] },
    { id: 'gp_4', stage: 'Before GATE 2027 (Dec 19 – Feb 5)', topic: '4–5. Programming & Data Structures, Algorithms', notes: '133 + 110 PYQs; overlaps heavily with Striver A2Z', when: 'Jan 19 – 26', startDate: '2027-01-19', endDate: '2027-01-26', resourceIds: [] },
    { id: 'gp_5', stage: 'Before GATE 2027 (Dec 19 – Feb 5)', topic: '6–7. Discrete & Engineering Mathematics, Digital Logic', notes: 'Discrete 119 PYQs; Linear Algebra 40, Probability 35, Calculus 33; Digital Logic 85. Plus General Aptitude (15 marks)', when: 'Jan 27 – Feb 2', startDate: '2027-01-27', endDate: '2027-02-02', resourceIds: [] },
    { id: 'gp_6', stage: 'Before GATE 2027 (Dec 19 – Feb 5)', topic: '8–11. COA, TOC, Compiler Design, Software Engineering + full revision & mocks', notes: 'GeeksforGeeks GATE CSE Maha Revision one-shots', when: 'Feb 3 – 5', startDate: '2027-02-03', endDate: '2027-02-05', resourceIds: ['res_20'] },
    { id: 'gp_7', stage: 'After the exam', topic: 'Placement revision of DBMS, OS, CN; GATE full revision & test series from June', notes: 'Keep CS core fresh for March placements', when: 'Feb – May, Jun onward', startDate: '2027-02-08', endDate: '2027-10-31', resourceIds: [] }
];

// -----------------------------------------------------------------------------
// 9. PLACEMENT PREPARATION TRACKS (PDF Pages 1, 3, 5, 7)
// -----------------------------------------------------------------------------
const COMEBACK_PLACEMENT_TRACKS = [
    { id: 'pl_dsa_java', name: 'DSA in Java', detail: 'Gradual shift from C++ to Java; Striver A2Z + company-style problems' },
    { id: 'pl_core_java', name: 'Core Java revision', detail: 'All 8 Java stages, OOP, Collections, Java 8, Multithreading' },
    { id: 'pl_sql', name: 'SQL revision', detail: 'Schema design, joins, indexes, query writing' },
    { id: 'pl_cs_core', name: 'Computer Science core subjects', detail: 'DBMS, Operating Systems, Computer Networks' },
    { id: 'pl_sysdesign', name: 'System Design', detail: 'LLD machine coding in Java + HLD case studies' },
    { id: 'pl_mcqs', name: 'Java MCQs', detail: 'Collections, Generics, Comparable/Comparator, equals/hashCode' },
    { id: 'pl_output', name: 'Output-based questions', detail: 'Stack vs heap, static, String pool, exception flow' },
    { id: 'pl_mocks', name: 'Company-style mock interviews', detail: 'Josh Technology Group & Three Meadows Software Pvt. Ltd. prep' },
    { id: 'pl_perf', name: 'Interview performance', detail: 'Track mock scores, feedback, and readiness' },
    { id: 'pl_mistakes', name: 'Mistake Bank', detail: 'Log recurring errors and Sunday review' }
];

// -----------------------------------------------------------------------------
// 10. ALL 20 RESOURCE LINKS (PDF Page 8 — Exact Titles & URLs)
// -----------------------------------------------------------------------------
const COMEBACK_RESOURCES = [
    { id: 'res_01', num: 1, category: 'Core Java', stage: 'Stages 1–8 (Main)', topic: 'Core Java — Complete Java Programming Course 2026 (Engineering Digest)', title: 'Engineering Digest — Complete Java Programming Course 2026', platform: 'YouTube Playlist', url: 'https://youtube.com/playlist?list=PLA3GkZPtsafY62QhQ030p85HAer0pFDdr' },
    { id: 'res_02', num: 2, category: 'Core Java', stage: 'Stages 1–8 (Alt)', topic: 'Core Java — Core Java by Kunal Kushwaha', title: 'Kunal Kushwaha — Core Java', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PL9HPwbkrcPP48aobKTZPhaPZ_EWB4_D1R' },
    { id: 'res_03', num: 3, category: 'Core Java', stage: 'Stages 1–8 (Ref)', topic: 'Core Java — Java Programming Tutorial (Telusko)', title: 'Telusko — Java Programming Tutorial', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLsyeobzWxl7pFZoGT1NbZJpywedeyzyaf' },
    { id: 'res_04', num: 4, category: 'Web / Backend', stage: 'Stage 1 (Dec 19 – Jan 1)', topic: 'JavaScript', title: 'Chai aur Javascript', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoBuX3f4EOACle2y-tRC5Q37' },
    { id: 'res_05', num: 5, category: 'Web / Backend', stage: 'Stage 2 (Jan 2 – 16)', topic: 'React', title: 'Chai aur React', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLu71SKxNbfoDqgPchmvIsL4hTnJIrtige' },
    { id: 'res_06', num: 6, category: 'Web / Backend', stage: 'Stage 3 (Jan 17 – Feb 6)', topic: 'FastAPI Full Crash Course with GenAI & LangChain', title: 'TechSimPlus Learnings — FastAPI Full Crash Course', platform: 'YouTube Video', url: 'https://www.youtube.com/watch?v=GSaBMF7UoFA' },
    { id: 'res_07', num: 7, category: 'Web / Backend', stage: 'Stage 3 (Jan 17 – Feb 6)', topic: 'FastAPI full course playlist', title: 'Mohit Decodes — FastAPI Full Course', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLsjpRo2EZP1IYYPoAC9vk2hw_0djPAQ1-' },
    { id: 'res_08', num: 8, category: 'Web / Backend', stage: 'Stage 6 (Jan 17 – Feb 6)', topic: 'PostgreSQL Tutorial in Hindi', title: 'Learn Code Zone — PostgreSQL', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLEtkoO2np9sx8zFYSL74633wZORnpTWY0' },
    { id: 'res_09', num: 9, category: 'Web / Backend', stage: 'Stage 8 (Feb 7 – 28)', topic: 'Docker Tutorial for Beginners', title: 'TechWorld with Nana — Docker', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLy7NrYWoggjzfAHlUusx2wuDwfCrmJYcs' },
    { id: 'res_10', num: 10, category: 'Web / Backend', stage: 'Stage 9 (Feb 7 – 28)', topic: 'CI/CD Tutorials, GitHub Actions in Hindi', title: 'DevOps Molvi Hindi — CI/CD and GitHub Actions', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PL2AJH0TaK72sL6NU0IYhqq33azGG9_dSN' },
    { id: 'res_11', num: 11, category: 'System Design', stage: 'LLD & SOLID (Jan – Feb 14)', topic: 'Low Level Design from Basics to Advanced', title: 'Concept && Coding — LLD', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PL6W8uoQQ2c61X_9e6Net0WdYZidm7zooW' },
    { id: 'res_12', num: 12, category: 'System Design', stage: 'HLD (Feb 15 onward)', topic: 'High Level Design from Basics to Advanced', title: 'Concept && Coding — HLD', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PL6W8uoQQ2c63W58rpNFDwdrBnq5G3EfT7' },
    { id: 'res_13', num: 13, category: 'AI & ML', stage: 'Step 03 (Mar 23 – Apr 8)', topic: '03 Machine Learning', title: 'CampusX — 100 Days of Machine Learning', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLKnIA16_Rmvbr7zKYQuBfsVkjoLcJgxHH' },
    { id: 'res_14', num: 14, category: 'AI & ML', stage: 'Step 04 (Apr 9 – 22)', topic: '04 Deep Learning', title: 'CampusX — 100 Days of Deep Learning', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLKnIA16_RmvYuZauWaPlRTC54KxSNLtNn' },
    { id: 'res_15', num: 15, category: 'AI & ML', stage: 'Step 06 (May 1 – 8)', topic: '06 Neural Networks From Scratch', title: 'Andrej Karpathy — Neural Networks: Zero to Hero', platform: 'YouTube Playlist', url: 'https://youtube.com/playlist?list=PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ' },
    { id: 'res_16', num: 16, category: 'AI & ML', stage: 'Step 12 (Jun – Jul 2027)', topic: '12 Agentic AI', title: 'CampusX — Agentic AI using LangGraph', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLKnIA16_RmvYsvB8qkUQuJmJNuiCUJFPL' },
    { id: 'res_17', num: 17, category: 'GATE', stage: 'Dec 19 – 31', topic: 'DBMS Complete Playlist', title: 'Gate Smashers — DBMS', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y' },
    { id: 'res_18', num: 18, category: 'GATE', stage: 'Jan 1 – 10', topic: 'Operating System Complete Playlist', title: 'Gate Smashers — Operating System', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p' },
    { id: 'res_19', num: 19, category: 'GATE', stage: 'Jan 11 – 18', topic: 'Computer Networks Complete Playlist', title: 'Gate Smashers — Computer Networks', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLxCzCOWd7aiGFBD2-2joCpWOLUrDLvVV_' },
    { id: 'res_20', num: 20, category: 'GATE', stage: 'Feb 3 – 5', topic: 'GATE CSE Maha Revision one-shots', title: 'GeeksforGeeks — GATE CSE Maha Revision', platform: 'YouTube Playlist', url: 'https://www.youtube.com/playlist?list=PLEBuowGoCtr1cGcO_JciOR1POzxoPtu09' }
];
