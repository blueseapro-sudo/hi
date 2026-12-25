// 저장소: 프로토타입은 브라우저 localStorage에 저장한다 (서버 연동 전 단계)
(function () {
  "use strict";
  const SN = window.SN;
  const KEY = "suhaknote_v1";
  let memory = null;

  function load() {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      /* 저장소를 못 쓰면 메모리로 */
    }
    return memory;
  }
  function save(state) {
    memory = state;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* 무시: 메모리에는 남는다 */
    }
  }

  // ── 데모 데이터 ──
  function seedDemo() {
    const r = SN.rng(20261218);
    const now = Date.now();
    const DAY = 86400000;
    const classes = [
      { id: "c1", name: "중1 기본반", grade: "중1" },
      { id: "c2", name: "중2 심화반", grade: "중2" },
      { id: "c3", name: "중3 내신반", grade: "중3" },
    ];
    const names = [
      ["김민준", "c1"], ["이서연", "c1"], ["박지호", "c1"],
      ["최하은", "c2"], ["정도윤", "c2"], ["강서윤", "c2"],
      ["조예준", "c3"], ["윤지우", "c3"], ["장하준", "c3"],
    ];
    const students = names.map(function (n, i) {
      return {
        id: "s" + (i + 1),
        name: n[0],
        classId: n[1],
        code: String(1000 + i * 137).slice(-4),
        parentPhone: "010-0000-" + String(1000 + i).slice(-4),
        ability: 0.45 + r.next() * 0.45,
      };
    });
    const worksheets = [];
    const assignments = [];
    const submissions = [];
    classes.forEach(function (c) {
      const units = SN.bank.units(c.grade).map(function (u) { return c.grade + "|" + u; });
      [20, 5].forEach(function (daysAgo, k) {
        const items = SN.bank.templates
          .filter(function (t) { return t.grade === c.grade; })
          .map(function (t) { return { tid: t.id, seed: r.int(1, 2000000000) }; });
        const ws = {
          id: "w_" + c.id + "_" + k,
          title: c.grade + " " + (k === 0 ? "단원 평가 1회" : "주간 테스트 2회"),
          createdAt: now - (daysAgo + 1) * DAY,
          items: items,
          meta: { units: units, kind: "normal" },
        };
        worksheets.push(ws);
        const as = {
          id: "a_" + c.id + "_" + k,
          worksheetId: ws.id,
          classId: c.id,
          createdAt: now - daysAgo * DAY,
          due: now - (daysAgo - 4) * DAY,
          mode: "app",
        };
        assignments.push(as);
        students
          .filter(function (s) { return s.classId === c.id; })
          .forEach(function (s, si) {
            if (k === 1 && si === 2) return; // 미제출 한 명
            const answers = {};
            const results = {};
            items.forEach(function (it, idx) {
              const p = SN.bank.make(it.tid, it.seed);
              const pCorrect = s.ability - (p.level - 2) * 0.15;
              const ok = r.next() < pCorrect;
              if (ok) answers[idx] = p.answer;
              else if (p.choices) answers[idx] = String(((parseInt(p.answer, 10) % 5) + 1));
              else answers[idx] = String((parseFloat(p.answer) || 0) + r.pick([-2, -1, 1, 3]));
              results[idx] = SN.checkAnswer(p, answers[idx]);
            });
            submissions.push({
              id: "sub_" + as.id + "_" + s.id,
              assignmentId: as.id,
              studentId: s.id,
              answers: answers,
              results: results,
              submittedAt: as.createdAt + r.int(1, 3) * DAY,
              source: "app",
            });
          });
      });
    });
    return {
      version: 1,
      academy: { name: "데모 수학학원", teacher: "김선생", logoText: "DEMO" },
      classes: classes,
      students: students,
      worksheets: worksheets,
      assignments: assignments,
      submissions: submissions,
      comments: {},
    };
  }

  let state = load();
  if (!state || state.version !== 1) {
    state = seedDemo();
    save(state);
  }

  // 다른 탭(학생 화면 등)에서 저장하면 이 탭도 최신 상태로
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY || !e.newValue) return;
    try {
      state = JSON.parse(e.newValue);
    } catch (err) {
      /* 무시 */
    }
  });

  const S = (SN.store = {
    get state() {
      return state;
    },
    commit() {
      save(state);
    },
    reset() {
      state = seedDemo();
      save(state);
    },
    // 조회 도우미
    cls(id) { return state.classes.find(function (c) { return c.id === id; }); },
    student(id) { return state.students.find(function (s) { return s.id === id; }); },
    worksheet(id) { return state.worksheets.find(function (w) { return w.id === id; }); },
    assignment(id) { return state.assignments.find(function (a) { return a.id === id; }); },
    studentsOf(classId) {
      return state.students.filter(function (s) { return s.classId === classId; });
    },
    submission(assignmentId, studentId) {
      return state.submissions.find(function (x) {
        return x.assignmentId === assignmentId && x.studentId === studentId;
      });
    },
    problems(ws) {
      return ws.items.map(function (it) { return SN.bank.make(it.tid, it.seed); });
    },
    addWorksheet(ws) {
      ws.id = ws.id || SN.uid("w");
      ws.createdAt = ws.createdAt || Date.now();
      state.worksheets.unshift(ws);
      save(state);
      return ws;
    },
    addAssignment(a) {
      a.id = SN.uid("a");
      a.createdAt = Date.now();
      state.assignments.unshift(a);
      save(state);
      return a;
    },
    // 제출 저장(앱 풀이 또는 OMR/수동 입력)
    submit(assignmentId, studentId, answers, source, notes) {
      const as = S.assignment(assignmentId);
      const ws = S.worksheet(as.worksheetId);
      const probs = S.problems(ws);
      const results = {};
      probs.forEach(function (p, i) {
        results[i] = SN.checkAnswer(p, answers[i]);
      });
      let sub = S.submission(assignmentId, studentId);
      if (!sub) {
        sub = { id: SN.uid("sub"), assignmentId: assignmentId, studentId: studentId };
        state.submissions.push(sub);
      }
      sub.answers = answers;
      sub.results = results;
      sub.submittedAt = Date.now();
      sub.source = source || "app";
      if (notes) sub.notes = notes;
      save(state);
      return sub;
    },
    // ── 분석 ──
    // 학생 한 명의 문항 단위 기록
    records(studentId) {
      const out = [];
      state.submissions
        .filter(function (x) { return x.studentId === studentId; })
        .forEach(function (sub) {
          const as = S.assignment(sub.assignmentId);
          if (!as) return;
          const ws = S.worksheet(as.worksheetId);
          if (!ws) return;
          ws.items.forEach(function (it, i) {
            const t = SN.bank.get(it.tid);
            if (!t) return;
            out.push({
              tid: it.tid, seed: it.seed, unit: t.unit, type: t.type, grade: t.grade,
              level: t.level, ok: !!sub.results[i], at: sub.submittedAt,
              answer: sub.answers[i],
            });
          });
        });
      return out;
    },
    summary(studentId) {
      const recs = S.records(studentId);
      const total = recs.length;
      const correct = recs.filter(function (r) { return r.ok; }).length;
      const byType = {};
      const byUnit = {};
      recs.forEach(function (r) {
        const k = r.tid;
        byType[k] = byType[k] || { tid: r.tid, unit: r.unit, type: r.type, level: r.level, total: 0, wrong: 0 };
        byType[k].total++;
        if (!r.ok) byType[k].wrong++;
        byUnit[r.unit] = byUnit[r.unit] || { unit: r.unit, total: 0, correct: 0 };
        byUnit[r.unit].total++;
        if (r.ok) byUnit[r.unit].correct++;
      });
      const weak = Object.values(byType)
        .filter(function (t) { return t.wrong > 0; })
        .sort(function (a, b) {
          return b.wrong / b.total - a.wrong / a.total || b.wrong - a.wrong || a.level - b.level;
        });
      return {
        total: total,
        correct: correct,
        rate: SN.pct(correct, total),
        weak: weak,
        units: Object.values(byUnit),
        wrongItems: recs.filter(function (r) { return !r.ok; }),
        submissions: state.submissions.filter(function (x) { return x.studentId === studentId; }).length,
      };
    },
  });
})();
