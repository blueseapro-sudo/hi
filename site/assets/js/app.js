// 선생님 화면
(function () {
  "use strict";
  const SN = window.SN;
  const S = SN.store;
  const esc = SN.esc;
  const view = document.getElementById("view");
  const DAY = 86400000;

  // 문제지 만들기 진행 상태 (화면 전환해도 유지)
  const draft = {
    step: 1,
    units: [],
    levels: [1, 2, 3],
    format: "all",
    count: 10,
    title: "",
    items: [],
    showSol: false,
  };

  // ── 공통 조각 ──
  function head(title, actions) {
    return '<div class="page-head"><h1>' + esc(title) + "</h1><div class=\"row\">" + (actions || "") + "</div></div>";
  }
  function rateTag(rate) {
    const cls = rate >= 80 ? "ok" : rate >= 60 ? "warn" : "bad";
    return '<span class="tag ' + cls + '">' + rate + "%</span>";
  }
  function bar(rate) {
    const cls = rate >= 80 ? "" : rate >= 60 ? " warn" : " bad";
    return '<div class="bar' + cls + '"><i style="width:' + rate + '%"></i></div>';
  }
  function score(sub) {
    if (!sub) return null;
    const keys = Object.keys(sub.results);
    const ok = keys.filter(function (k) { return sub.results[k]; }).length;
    return { ok: ok, total: keys.length, rate: SN.pct(ok, keys.length) };
  }
  function problemCard(p, i, tools, showSol) {
    return (
      '<div class="q-item" data-idx="' + i + '">' +
      '<div class="q-head"><div><span class="q-no">' + (i + 1) + ".</span>" +
      '<span class="tag">' + esc(p.grade + " " + p.unit) + "</span> " +
      '<span class="tag">' + esc(p.type) + "</span> " +
      '<span class="tag">' + SN.LEVELS[p.level] + "</span></div>" +
      (tools ? '<div class="q-tools">' + tools + "</div>" : "") + "</div>" +
      '<div class="q-text">' + SN.renderMath(p.q) + "</div>" + SN.choicesHtml(p) +
      (showSol ? '<div class="q-sol">정답: ' + SN.answerText(p) + "<br>" + SN.renderMath(p.sol) + "</div>" : "") +
      "</div>"
    );
  }
  function classOptions(selected) {
    return S.state.classes
      .map(function (c) {
        return '<option value="' + c.id + '"' + (c.id === selected ? " selected" : "") + ">" + esc(c.name) + "</option>";
      })
      .join("");
  }
  function studentOptions(selected) {
    return S.state.classes
      .map(function (c) {
        return (
          '<optgroup label="' + esc(c.name) + '">' +
          S.studentsOf(c.id)
            .map(function (s) {
              return '<option value="' + s.id + '"' + (s.id === selected ? " selected" : "") + ">" + esc(s.name) + "</option>";
            })
            .join("") +
          "</optgroup>"
        );
      })
      .join("");
  }
  function exportButtons(wsId) {
    return (
      '<button class="btn sm" data-act="preview" data-ws="' + wsId + '">보기</button>' +
      '<button class="btn sm" data-act="pdf" data-ws="' + wsId + '">PDF</button>' +
      '<button class="btn sm" data-act="hwpx" data-ws="' + wsId + '">HWP</button>' +
      '<button class="btn sm primary" data-act="assign" data-ws="' + wsId + '">출제</button>'
    );
  }

  // 문제지 관련 버튼은 어느 화면에서든 같은 동작
  view.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-act]");
    if (!btn || !btn.dataset.ws) return;
    const ws = S.worksheet(btn.dataset.ws);
    if (!ws) return;
    const act = btn.dataset.act;
    if (act === "pdf") SN.printWorksheet(ws);
    else if (act === "hwpx") exportHwpx(ws, btn);
    else if (act === "assign") openAssign(ws);
    else if (act === "preview") openPreview(ws);
  });

  function exportHwpx(ws, btn) {
    if (btn) btn.disabled = true;
    SN.exportHwpx(ws)
      .then(function () { SN.toast("HWP 파일을 내려받았습니다."); })
      .catch(function (err) { SN.toast(err.message); })
      .then(function () { if (btn) btn.disabled = false; });
  }

  function openPreview(ws) {
    const probs = S.problems(ws);
    const m = SN.modal(
      '<div class="row between"><h2 style="margin:0">' + esc(ws.title) + "</h2>" +
      '<button class="btn sm ghost" data-close>닫기</button></div>' +
      '<p class="muted small">' + probs.length + "문항 · " + SN.fmtDate(ws.createdAt) + "</p>" +
      '<div class="row" style="margin-bottom:14px">' + exportButtons(ws.id).replace('data-act="preview" ', 'data-act="noop" ') + "</div>" +
      probs.map(function (p, i) { return problemCard(p, i, "", true); }).join("")
    );
    m.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      if (btn.dataset.act === "pdf") SN.printWorksheet(ws);
      if (btn.dataset.act === "hwpx") exportHwpx(ws, btn);
      if (btn.dataset.act === "assign") { m.remove(); openAssign(ws); }
    });
  }

  function openAssign(ws) {
    const due = new Date(Date.now() + 7 * DAY).toISOString().slice(0, 10);
    const m = SN.modal(
      "<h2>과제 출제</h2>" +
      '<p class="muted">' + esc(ws.title) + " · " + ws.items.length + "문항</p>" +
      '<label class="field"><span>반</span><select id="as-class">' + classOptions() + "</select></label>" +
      '<label class="field"><span>마감일</span><input type="date" id="as-due" value="' + due + '"></label>' +
      '<label class="field"><span>풀이 방식</span><select id="as-mode">' +
      '<option value="app">학생 앱에서 풀기 (자동 채점)</option>' +
      '<option value="paper">종이 시험 (OMR로 답 입력)</option></select></label>' +
      '<div class="row"><button class="btn primary" id="as-save">출제하기</button><button class="btn" data-close>취소</button></div>'
    );
    m.querySelector("#as-save").addEventListener("click", function () {
      const a = S.addAssignment({
        worksheetId: ws.id,
        classId: m.querySelector("#as-class").value,
        due: new Date(m.querySelector("#as-due").value + "T23:59:00").getTime() || Date.now() + 7 * DAY,
        mode: m.querySelector("#as-mode").value,
      });
      m.remove();
      SN.toast("과제를 출제했습니다.");
      location.hash = "#/assignment/" + a.id;
    });
  }

  function printHtml(html) {
    let area = document.getElementById("print-area");
    if (!area) {
      area = document.createElement("div");
      area.id = "print-area";
      document.body.appendChild(area);
    }
    area.innerHTML = '<div class="sheet">' + html + "</div>";
    setTimeout(function () { window.print(); }, 50);
  }

  // ── 화면들 ──
  const routes = {};

  routes.dashboard = function () {
    const st = S.state;
    const now = Date.now();
    const recent = st.submissions.filter(function (x) { return now - x.submittedAt < 7 * DAY; });
    let ok = 0, tot = 0;
    st.submissions.forEach(function (x) {
      const sc = score(x);
      ok += sc.ok;
      tot += sc.total;
    });
    let missing = 0;
    st.assignments.forEach(function (a) {
      S.studentsOf(a.classId).forEach(function (s) {
        if (!S.submission(a.id, s.id)) missing++;
      });
    });
    const needClinic = st.students
      .map(function (s) { return { s: s, sum: S.summary(s.id) }; })
      .filter(function (x) { return x.sum.total && x.sum.rate < 65; })
      .sort(function (a, b) { return a.sum.rate - b.sum.rate; });
    const latest = st.submissions.slice().sort(function (a, b) { return b.submittedAt - a.submittedAt; }).slice(0, 6);

    view.innerHTML =
      head("안녕하세요, " + st.academy.teacher + "님", '<a class="btn primary" href="#/create">새 문제지 만들기</a>') +
      '<div class="grid g4">' +
      '<div class="card stat"><div class="lbl">원생</div><div class="num">' + st.students.length + "명</div></div>" +
      '<div class="card stat"><div class="lbl">최근 7일 제출</div><div class="num">' + recent.length + "건</div></div>" +
      '<div class="card stat"><div class="lbl">전체 평균 정답률</div><div class="num">' + SN.pct(ok, tot) + "%</div></div>" +
      '<div class="card stat"><div class="lbl">미제출 과제</div><div class="num">' + missing + "건</div></div>" +
      "</div>" +
      '<div class="grid g2" style="margin-top:16px">' +
      '<div class="card"><div class="row between"><h3>클리닉이 필요한 학생</h3><a class="small" href="#/clinic">클리닉으로</a></div>' +
      (needClinic.length
        ? '<table class="list"><tbody>' +
          needClinic.map(function (x) {
            const w = x.sum.weak[0];
            return "<tr><td><b>" + esc(x.s.name) + '</b><div class="small muted">' + esc(S.cls(x.s.classId).name) + "</div></td>" +
              "<td>" + rateTag(x.sum.rate) + "</td><td class=\"small\">" + (w ? "취약: " + esc(w.type) : "") + "</td>" +
              '<td><a class="btn sm" href="#/clinic/' + x.s.id + '">처방</a></td></tr>';
          }).join("") + "</tbody></table>"
        : '<div class="empty">정답률 65% 미만 학생이 없습니다.</div>') +
      "</div>" +
      '<div class="card"><div class="row between"><h3>최근 제출</h3><a class="small" href="#/assignments">과제 현황</a></div>' +
      '<table class="list"><tbody>' +
      latest.map(function (x) {
        const s = S.student(x.studentId);
        const a = S.assignment(x.assignmentId);
        const ws = a && S.worksheet(a.worksheetId);
        const sc = score(x);
        return "<tr><td><b>" + esc(s ? s.name : "-") + '</b><div class="small muted">' + esc(ws ? ws.title : "") + "</div></td>" +
          "<td>" + sc.ok + "/" + sc.total + "</td><td>" + rateTag(sc.rate) + '</td><td class="small muted">' + SN.fmtDate(x.submittedAt) + "</td></tr>";
      }).join("") +
      "</tbody></table></div></div>";
  };

  routes.create = function () {
    const steps = ["범위 선택", "문항 조건", "미리보기와 저장"];
    let body = "";
    if (draft.step === 1) {
      body =
        '<div class="card"><p class="muted">출제할 단원을 고르세요. 여러 학년을 섞을 수 있습니다.</p>' +
        '<div class="grid g3">' +
        SN.bank.grades().map(function (g) {
          return '<div class="unit-group"><h4>' + g + ' <button class="btn sm ghost" data-all="' + g + '">전체</button></h4>' +
            SN.bank.units(g).map(function (u) {
              const key = g + "|" + u;
              return '<label class="check" style="display:flex"><input type="checkbox" data-unit="' + esc(key) + '"' +
                (draft.units.indexOf(key) !== -1 ? " checked" : "") + ">" + esc(u) + "</label>";
            }).join("") + "</div>";
        }).join("") +
        '</div><div class="row" style="margin-top:12px"><button class="btn primary" id="next1">다음</button>' +
        '<span class="small muted" id="unit-count"></span></div></div>';
    } else if (draft.step === 2) {
      body =
        '<div class="card" style="max-width:560px">' +
        '<label class="field"><span>난이도</span>' +
        [1, 2, 3].map(function (l) {
          return '<label class="check"><input type="checkbox" data-level="' + l + '"' + (draft.levels.indexOf(l) !== -1 ? " checked" : "") + ">" + SN.LEVELS[l] + "</label>";
        }).join("") + "</label>" +
        '<label class="field"><span>문항 형식</span><select id="fmt">' +
        [["all", "객관식 + 주관식"], ["mc", "객관식만"], ["short", "주관식만"]].map(function (o) {
          return '<option value="' + o[0] + '"' + (draft.format === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select></label>" +
        '<label class="field"><span>문항 수 (5~40)</span><input type="number" id="cnt" min="5" max="40" value="' + draft.count + '"></label>' +
        '<div class="row"><button class="btn" id="back2">이전</button><button class="btn primary" id="gen">문제지 만들기</button></div>' +
        '<p class="small muted" id="gen-msg" style="margin-top:10px"></p></div>';
    } else {
      const probs = draft.items.map(function (it) { return SN.bank.make(it.tid, it.seed); });
      const tools =
        '<button class="btn sm" data-tool="swap" title="같은 유형 다른 숫자">바꾸기</button>' +
        '<button class="btn sm" data-tool="up" aria-label="위로">위</button>' +
        '<button class="btn sm" data-tool="down" aria-label="아래로">아래</button>' +
        '<button class="btn sm" data-tool="del">삭제</button>';
      body =
        '<div class="card" style="margin-bottom:14px"><div class="grid g2">' +
        '<label class="field"><span>문제지 제목</span><input type="text" id="title" value="' + esc(draft.title) + '"></label>' +
        '<div class="row" style="align-items:flex-end;margin-bottom:12px">' +
        '<label class="check"><input type="checkbox" id="sol"' + (draft.showSol ? " checked" : "") + ">정답과 해설 보기</label></div></div>" +
        '<div class="row"><button class="btn" id="back3">조건 바꾸기</button>' +
        '<button class="btn" id="regen">전체 다시 뽑기</button>' +
        '<button class="btn primary" id="save">저장</button>' +
        '<button class="btn" id="save-pdf">저장 후 PDF</button>' +
        '<button class="btn" id="save-hwp">저장 후 HWP</button>' +
        '<button class="btn accent" id="save-assign">저장 후 출제</button></div></div>' +
        '<div id="q-list">' + probs.map(function (p, i) { return problemCard(p, i, tools, draft.showSol); }).join("") + "</div>";
    }
    view.innerHTML =
      head("새 문제지 만들기") +
      '<div class="steps">' + steps.map(function (s, i) {
        return '<span class="' + (draft.step === i + 1 ? "on" : "") + '">' + (i + 1) + ". " + s + "</span>";
      }).join("") + "</div>" + body;

    if (draft.step === 1) {
      const countEl = view.querySelector("#unit-count");
      const syncCount = function () {
        countEl.textContent = draft.units.length ? draft.units.length + "개 단원 선택" : "단원을 하나 이상 고르세요";
      };
      syncCount();
      view.querySelectorAll("[data-unit]").forEach(function (cb) {
        cb.addEventListener("change", function () {
          const k = cb.dataset.unit;
          const i = draft.units.indexOf(k);
          if (cb.checked && i === -1) draft.units.push(k);
          if (!cb.checked && i !== -1) draft.units.splice(i, 1);
          syncCount();
        });
      });
      view.querySelectorAll("[data-all]").forEach(function (b) {
        b.addEventListener("click", function () {
          const g = b.dataset.all;
          const keys = SN.bank.units(g).map(function (u) { return g + "|" + u; });
          const allOn = keys.every(function (k) { return draft.units.indexOf(k) !== -1; });
          keys.forEach(function (k) {
            const i = draft.units.indexOf(k);
            if (allOn && i !== -1) draft.units.splice(i, 1);
            if (!allOn && i === -1) draft.units.push(k);
          });
          routes.create();
        });
      });
      view.querySelector("#next1").addEventListener("click", function () {
        if (!draft.units.length) return SN.toast("단원을 하나 이상 고르세요.");
        draft.step = 2;
        routes.create();
      });
    } else if (draft.step === 2) {
      view.querySelector("#back2").addEventListener("click", function () { draft.step = 1; routes.create(); });
      view.querySelector("#gen").addEventListener("click", function () {
        draft.levels = Array.prototype.map.call(view.querySelectorAll("[data-level]:checked"), function (c) { return parseInt(c.dataset.level, 10); });
        draft.format = view.querySelector("#fmt").value;
        draft.count = Math.max(5, Math.min(40, parseInt(view.querySelector("#cnt").value, 10) || 10));
        const items = SN.bank.pick({ units: draft.units, levels: draft.levels, format: draft.format, count: draft.count });
        if (!items.length) {
          view.querySelector("#gen-msg").textContent = "조건에 맞는 유형이 없습니다. 난이도나 형식을 넓혀 보세요.";
          return;
        }
        draft.items = items;
        const grades = [];
        draft.units.forEach(function (k) { const g = k.split("|")[0]; if (grades.indexOf(g) === -1) grades.push(g); });
        draft.title = grades.join("·") + " " + (draft.units.length === 1 ? draft.units[0].split("|")[1] : "종합") + " " + draft.count + "문항";
        draft.step = 3;
        routes.create();
      });
    } else {
      view.querySelector("#title").addEventListener("input", function (e) { draft.title = e.target.value; });
      view.querySelector("#sol").addEventListener("change", function (e) { draft.showSol = e.target.checked; routes.create(); });
      view.querySelector("#back3").addEventListener("click", function () { draft.step = 2; routes.create(); });
      view.querySelector("#regen").addEventListener("click", function () {
        draft.items = SN.bank.pick({ units: draft.units, levels: draft.levels, format: draft.format, count: draft.count });
        routes.create();
      });
      view.querySelector("#q-list").addEventListener("click", function (e) {
        const b = e.target.closest("[data-tool]");
        if (!b) return;
        const i = parseInt(b.closest(".q-item").dataset.idx, 10);
        const it = draft.items;
        if (b.dataset.tool === "swap") it[i] = { tid: it[i].tid, seed: SN.newSeed() };
        if (b.dataset.tool === "up" && i > 0) [it[i - 1], it[i]] = [it[i], it[i - 1]];
        if (b.dataset.tool === "down" && i < it.length - 1) [it[i + 1], it[i]] = [it[i], it[i + 1]];
        if (b.dataset.tool === "del") it.splice(i, 1);
        routes.create();
      });
      const saveDraft = function () {
        if (!draft.items.length) { SN.toast("문항이 없습니다."); return null; }
        const ws = S.addWorksheet({
          title: draft.title.trim() || "제목 없는 문제지",
          items: draft.items.slice(),
          meta: { units: draft.units.slice(), kind: "normal" },
        });
        draft.step = 1;
        draft.items = [];
        return ws;
      };
      view.querySelector("#save").addEventListener("click", function () {
        if (saveDraft()) { SN.toast("문제지를 저장했습니다."); location.hash = "#/worksheets"; }
      });
      view.querySelector("#save-pdf").addEventListener("click", function () {
        const ws = saveDraft();
        if (ws) { location.hash = "#/worksheets"; SN.printWorksheet(ws); }
      });
      view.querySelector("#save-hwp").addEventListener("click", function () {
        const ws = saveDraft();
        if (ws) { location.hash = "#/worksheets"; exportHwpx(ws); }
      });
      view.querySelector("#save-assign").addEventListener("click", function () {
        const ws = saveDraft();
        if (ws) { location.hash = "#/worksheets"; openAssign(ws); }
      });
    }
  };

  routes.worksheets = function () {
    const list = S.state.worksheets;
    view.innerHTML =
      head("내 문제지함", '<a class="btn primary" href="#/create">새 문제지</a>') +
      '<div class="card table-wrap">' +
      (list.length
        ? '<table class="list"><thead><tr><th>제목</th><th>문항</th><th>종류</th><th>만든 날</th><th></th></tr></thead><tbody>' +
          list.map(function (w) {
            const kind = w.meta && w.meta.kind === "clinic" ? '<span class="tag warn">클리닉</span>' : '<span class="tag">일반</span>';
            return "<tr><td><b>" + esc(w.title) + "</b></td><td>" + w.items.length + "</td><td>" + kind + '</td><td class="small muted">' +
              SN.fmtDate(w.createdAt) + '</td><td><div class="row">' + exportButtons(w.id) + "</div></td></tr>";
          }).join("") + "</tbody></table>"
        : '<div class="empty">아직 문제지가 없습니다.</div>') +
      "</div>";
  };

  routes.assignments = function () {
    const list = S.state.assignments.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
    view.innerHTML =
      head("과제 현황") +
      '<div class="card table-wrap"><table class="list"><thead><tr><th>문제지</th><th>반</th><th>방식</th><th>제출</th><th>평균</th><th>마감</th><th></th></tr></thead><tbody>' +
      list.map(function (a) {
        const ws = S.worksheet(a.worksheetId);
        const studs = S.studentsOf(a.classId);
        const subs = studs.map(function (s) { return S.submission(a.id, s.id); }).filter(Boolean);
        let ok = 0, tot = 0;
        subs.forEach(function (x) { const sc = score(x); ok += sc.ok; tot += sc.total; });
        return "<tr><td><b>" + esc(ws ? ws.title : "(삭제됨)") + "</b></td><td>" + esc(S.cls(a.classId).name) + "</td>" +
          "<td>" + (a.mode === "paper" ? '<span class="tag">종이</span>' : '<span class="tag ok">앱</span>') + "</td>" +
          "<td>" + subs.length + "/" + studs.length + "</td><td>" + (tot ? rateTag(SN.pct(ok, tot)) : "-") + "</td>" +
          '<td class="small muted">' + SN.fmtDate(a.due) + '</td><td><a class="btn sm" href="#/assignment/' + a.id + '">채점 현황</a></td></tr>';
      }).join("") +
      "</tbody></table></div>";
  };

  routes.assignment = function (id) {
    const a = S.assignment(id);
    if (!a) return routes.assignments();
    const ws = S.worksheet(a.worksheetId);
    const probs = S.problems(ws);
    const studs = S.studentsOf(a.classId);
    const perQ = probs.map(function () { return { ok: 0, n: 0 }; });
    const rows = studs.map(function (s) {
      const sub = S.submission(a.id, s.id);
      if (sub) probs.forEach(function (p, i) { perQ[i].n++; if (sub.results[i]) perQ[i].ok++; });
      const sc = score(sub);
      return "<tr><td><b>" + esc(s.name) + "</b></td>" +
        "<td>" + (sub ? '<span class="tag ok">제출</span>' : '<span class="tag bad">미제출</span>') + "</td>" +
        "<td>" + (sc ? sc.ok + "/" + sc.total + " " + rateTag(sc.rate) : "-") + "</td>" +
        '<td class="small muted">' + (sub ? SN.fmtDate(sub.submittedAt) + (sub.source === "omr" ? " · OMR" : "") : "") + "</td>" +
        '<td><div class="row"><a class="btn sm" href="#/omr/' + a.id + "/" + s.id + '">' + (sub ? "답안 보기/수정" : "OMR 입력") + "</a>" +
        (sub ? '<a class="btn sm" href="#/clinic/' + s.id + '">클리닉</a>' : "") + "</div></td></tr>";
    });
    view.innerHTML =
      head(ws.title, '<a class="btn" href="#/assignments">목록</a>' + exportButtons(ws.id).replace(/<button class="btn sm primary" data-act="assign"[^>]*>출제<\/button>/, "")) +
      '<p class="muted">' + esc(S.cls(a.classId).name) + " · 마감 " + SN.fmtDate(a.due) + " · " + (a.mode === "paper" ? "종이 시험" : "앱 풀이") + "</p>" +
      '<div class="card table-wrap"><table class="list"><thead><tr><th>학생</th><th>상태</th><th>점수</th><th>제출</th><th></th></tr></thead><tbody>' +
      rows.join("") + "</tbody></table></div>" +
      '<div class="card" style="margin-top:16px"><h3>문항별 정답률</h3><div class="grid g4">' +
      perQ.map(function (q, i) {
        const r = SN.pct(q.ok, q.n);
        return '<div><div class="row between small"><b>' + (i + 1) + "번</b><span>" + (q.n ? r + "%" : "-") + "</span></div>" + bar(q.n ? r : 0) +
          '<div class="small muted">' + esc(probs[i].type) + "</div></div>";
      }).join("") + "</div></div>";
  };

  // 종이 시험 답 입력(OMR)
  routes.omr = function (aid, sid) {
    const a = S.assignment(aid);
    const s = S.student(sid);
    if (!a || !s) return routes.assignments();
    const ws = S.worksheet(a.worksheetId);
    const probs = S.problems(ws);
    const sub = S.submission(aid, sid);
    const answers = Object.assign({}, sub ? sub.answers : {});
    const render = function () {
      view.innerHTML =
        head("OMR 입력 · " + s.name, '<a class="btn" href="#/assignment/' + aid + '">채점 현황</a>') +
        '<p class="muted">' + esc(ws.title) + ". 객관식은 번호를 누르고, 주관식은 답을 적으세요. 분수는 3/4처럼 씁니다.</p>" +
        '<div class="card"><div class="omr">' +
        probs.map(function (p, i) {
          const ok = sub && sub.results[i];
          const mark = sub ? (ok ? '<span class="tag ok">O</span>' : '<span class="tag bad">X</span>') : "";
          if (p.choices) {
            return '<div class="cell"><b>' + (i + 1) + '</b><span class="bubbles">' +
              [1, 2, 3, 4, 5].map(function (n) {
                return '<button type="button" data-q="' + i + '" data-v="' + n + '" class="' + (String(answers[i]) === String(n) ? "on" : "") + '" aria-label="' + (i + 1) + "번 " + n + '번">' + n + "</button>";
              }).join(" ") + "</span>" + mark + "</div>";
          }
          return '<div class="cell"><b>' + (i + 1) + '</b><input type="text" data-q="' + i + '" value="' + esc(answers[i] || "") + '" aria-label="' + (i + 1) + '번 답">' + mark + "</div>";
        }).join("") +
        '</div><div class="row" style="margin-top:14px"><button class="btn primary" id="grade">채점하기</button></div></div>' +
        (sub && sub.notes && Object.keys(sub.notes).length
          ? '<div class="card" style="margin-top:16px"><h3>학생 풀이 필기</h3><div class="grid g2">' +
            Object.keys(sub.notes).map(function (k) {
              return '<div><b>' + (parseInt(k, 10) + 1) + '번</b><img src="' + sub.notes[k] + '" alt="' + (parseInt(k, 10) + 1) + '번 풀이 필기" style="width:100%;border:1px solid var(--line);border-radius:8px;background:#fff"></div>';
            }).join("") + "</div></div>"
          : "");
      view.querySelectorAll(".bubbles button").forEach(function (b) {
        b.addEventListener("click", function () {
          answers[b.dataset.q] = b.dataset.v;
          b.parentNode.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
        });
      });
      view.querySelectorAll("input[data-q]").forEach(function (inp) {
        inp.addEventListener("input", function () { answers[inp.dataset.q] = inp.value; });
      });
      view.querySelector("#grade").addEventListener("click", function () {
        const res = S.submit(aid, sid, answers, "omr");
        const sc = score(res);
        SN.toast(s.name + " " + sc.ok + "/" + sc.total + " 채점 완료");
        routes.omr(aid, sid);
      });
    };
    render();
  };

  routes.clinic = function (sid) {
    sid = sid || S.state.students[0].id;
    const s = S.student(sid);
    const sum = S.summary(sid);
    const wrongUnique = [];
    const seen = {};
    sum.wrongItems.forEach(function (w) {
      const k = w.tid + ":" + w.seed;
      if (!seen[k]) { seen[k] = 1; wrongUnique.push(w); }
    });
    view.innerHTML =
      head("클리닉") +
      '<div class="card" style="margin-bottom:16px"><div class="row">' +
      '<label class="field" style="margin:0;min-width:220px"><span>학생</span><select id="cl-student">' + studentOptions(sid) + "</select></label>" +
      '<div class="stat" style="margin-left:16px"><div class="lbl">누적 정답률</div><div class="num">' + sum.rate + "%</div></div>" +
      '<div class="stat" style="margin-left:16px"><div class="lbl">푼 문항</div><div class="num">' + sum.total + "</div></div>" +
      '<div class="stat" style="margin-left:16px"><div class="lbl">틀린 문항</div><div class="num">' + wrongUnique.length + "</div></div></div></div>" +
      '<div class="grid g2">' +
      '<div class="card"><h3>오답 클리닉</h3><p class="muted small">틀린 문항마다 숫자만 바꾼 쌍둥이 문항으로 문제지를 만듭니다.</p>' +
      (wrongUnique.length
        ? '<table class="list"><tbody>' + wrongUnique.slice(0, 8).map(function (w) {
            return "<tr><td>" + esc(w.unit) + '</td><td class="small">' + esc(w.type) + "</td><td>" + SN.LEVELS[w.level] + "</td></tr>";
          }).join("") + "</tbody></table>" +
          (wrongUnique.length > 8 ? '<p class="small muted">외 ' + (wrongUnique.length - 8) + "문항</p>" : "") +
          '<div class="row" style="margin-top:12px"><button class="btn primary" id="mk-wrong">오답 클리닉 문제지 만들기 (' + Math.min(20, wrongUnique.length) + "문항)</button></div>"
        : '<div class="empty">틀린 문항이 없습니다.</div>') +
      "</div>" +
      '<div class="card"><h3>취약 유형 맞춤 처방</h3><p class="muted small">오답률이 높은 유형부터 3개를 골라 유형별 3문항씩 쉬운 순서로 냅니다.</p>' +
      (sum.weak.length
        ? sum.weak.slice(0, 5).map(function (w, i) {
            const r = SN.pct(w.wrong, w.total);
            return '<div style="margin-bottom:10px"><div class="row between small"><span><b>' + (i + 1) + ". " + esc(w.type) + '</b> <span class="muted">' + esc(w.unit) + "</span></span><span>오답 " + w.wrong + "/" + w.total + "</span></div>" + bar(100 - r) + "</div>";
          }).join("") +
          '<div class="row" style="margin-top:12px"><button class="btn accent" id="mk-rx">맞춤 처방 문제지 만들기</button></div>'
        : '<div class="empty">아직 취약 유형이 없습니다.</div>') +
      "</div></div>";

    view.querySelector("#cl-student").addEventListener("change", function (e) { location.hash = "#/clinic/" + e.target.value; });
    const finish = function (ws) {
      S.addWorksheet(ws);
      SN.toast("클리닉 문제지를 만들었습니다.");
      openPreview(ws);
    };
    const mkWrong = view.querySelector("#mk-wrong");
    if (mkWrong) mkWrong.addEventListener("click", function () {
      finish({
        title: s.name + " 오답 클리닉 " + SN.fmtDate(Date.now()),
        items: wrongUnique.slice(0, 20).map(function (w) { return { tid: w.tid, seed: SN.bank.twinSeed(w.seed, 1) }; }),
        meta: { kind: "clinic", studentId: sid },
      });
    });
    const mkRx = view.querySelector("#mk-rx");
    if (mkRx) mkRx.addEventListener("click", function () {
      const items = [];
      sum.weak.slice(0, 3).forEach(function (w) {
        for (let k = 0; k < 3; k++) items.push({ tid: w.tid, seed: SN.newSeed() });
      });
      items.sort(function (a, b) { return SN.bank.get(a.tid).level - SN.bank.get(b.tid).level; });
      finish({ title: s.name + " 맞춤 처방 " + SN.fmtDate(Date.now()), items: items, meta: { kind: "clinic", studentId: sid } });
    });
  };

  routes.students = function () {
    const st = S.state;
    view.innerHTML =
      head("반과 학생") +
      '<div class="grid g2" style="margin-bottom:16px">' +
      '<div class="card"><h3>학생 추가</h3><div class="row">' +
      '<input type="text" id="new-name" placeholder="이름" style="max-width:160px">' +
      '<select id="new-class" style="max-width:180px">' + classOptions() + "</select>" +
      '<button class="btn primary" id="add-student">추가</button></div></div>' +
      '<div class="card"><h3>반 추가</h3><div class="row">' +
      '<input type="text" id="new-cls" placeholder="반 이름" style="max-width:180px">' +
      '<select id="new-grade" style="max-width:100px">' + SN.bank.grades().map(function (g) { return "<option>" + g + "</option>"; }).join("") + "</select>" +
      '<button class="btn primary" id="add-class">추가</button></div></div></div>' +
      st.classes.map(function (c) {
        const studs = S.studentsOf(c.id);
        return '<div class="card" style="margin-bottom:16px"><div class="row between"><h3 style="margin:0">' + esc(c.name) + "</h3>" +
          '<span class="muted small">' + studs.length + "명</span></div>" +
          (studs.length
            ? '<div class="table-wrap"><table class="list"><thead><tr><th>이름</th><th>학생 코드</th><th>누적 정답률</th><th>푼 문항</th><th></th></tr></thead><tbody>' +
              studs.map(function (s) {
                const sum = S.summary(s.id);
                return "<tr><td><b>" + esc(s.name) + "</b></td><td><code>" + esc(s.code) + "</code></td><td>" +
                  (sum.total ? rateTag(sum.rate) : "-") + "</td><td>" + sum.total + '</td><td><div class="row">' +
                  '<a class="btn sm" href="#/clinic/' + s.id + '">클리닉</a><a class="btn sm" href="#/reports/' + s.id + '">보고서</a></div></td></tr>';
              }).join("") + "</tbody></table></div>"
            : '<div class="empty">학생이 없습니다.</div>') +
          "</div>";
      }).join("") +
      '<p class="small muted">학생은 학생 화면에서 이름을 고르고 학생 코드 4자리로 들어갑니다.</p>';

    view.querySelector("#add-student").addEventListener("click", function () {
      const name = view.querySelector("#new-name").value.trim();
      if (!name) return SN.toast("이름을 입력하세요.");
      st.students.push({
        id: SN.uid("s"), name: name, classId: view.querySelector("#new-class").value,
        code: String(Math.floor(1000 + Math.random() * 9000)), ability: 0.7,
      });
      S.commit();
      routes.students();
    });
    view.querySelector("#add-class").addEventListener("click", function () {
      const name = view.querySelector("#new-cls").value.trim();
      if (!name) return SN.toast("반 이름을 입력하세요.");
      st.classes.push({ id: SN.uid("c"), name: name, grade: view.querySelector("#new-grade").value });
      S.commit();
      routes.students();
    });
  };

  routes.reports = function (sid) {
    sid = sid || S.state.students[0].id;
    const s = S.student(sid);
    const c = S.cls(s.classId);
    const sum = S.summary(sid);
    const comment = S.state.comments[sid] ||
      (sum.weak[0]
        ? s.name + " 학생은 이번 달 " + sum.total + "문항을 풀었고 정답률은 " + sum.rate + "%입니다. " +
          sum.weak[0].type + " 유형을 더 연습하면 좋겠습니다."
        : "");
    const reportHtml = function (cm) {
      return (
        '<div class="sheet-head"><div><div class="small">' + esc(S.state.academy.name) + "</div><h2>" + esc(s.name) + " 학습 보고서</h2></div>" +
        '<div class="small">' + esc(c.name) + " · " + SN.fmtDate(Date.now()) + "</div></div>" +
        '<div class="grid g3" style="margin-bottom:16px">' +
        '<div class="stat"><div class="lbl">푼 문항</div><div class="num">' + sum.total + "</div></div>" +
        '<div class="stat"><div class="lbl">정답률</div><div class="num">' + sum.rate + "%</div></div>" +
        '<div class="stat"><div class="lbl">제출한 과제</div><div class="num">' + sum.submissions + "</div></div></div>" +
        "<h3>단원별 성취</h3>" +
        sum.units.map(function (u) {
          const r = SN.pct(u.correct, u.total);
          return '<div style="margin-bottom:8px"><div class="row between small"><b>' + esc(u.unit) + "</b><span>" + u.correct + "/" + u.total + " (" + r + "%)</span></div>" + bar(r) + "</div>";
        }).join("") +
        '<h3 style="margin-top:16px">보완이 필요한 유형</h3>' +
        (sum.weak.length
          ? "<ol>" + sum.weak.slice(0, 3).map(function (w) { return "<li>" + esc(w.type) + " (" + esc(w.unit) + ")</li>"; }).join("") + "</ol>"
          : '<p class="muted">없음</p>') +
        '<h3 style="margin-top:16px">선생님 코멘트</h3><p>' + esc(cm).replace(/\n/g, "<br>") + "</p>"
      );
    };
    view.innerHTML =
      head("학습 보고서") +
      '<div class="card" style="margin-bottom:16px"><div class="row">' +
      '<label class="field" style="margin:0;min-width:220px"><span>학생</span><select id="rp-student">' + studentOptions(sid) + "</select></label></div></div>" +
      '<div class="grid g2">' +
      '<div class="card" id="rp-preview">' + reportHtml(comment) + "</div>" +
      '<div class="card"><label class="field"><span>선생님 코멘트</span><textarea id="rp-comment" rows="6">' + esc(comment) + "</textarea></label>" +
      '<div class="row"><button class="btn primary" id="rp-print">PDF로 저장</button><button class="btn" id="rp-send">학부모에게 보내기</button></div>' +
      '<p class="small muted" style="margin-top:10px">프로토타입에서는 실제로 발송하지 않습니다. 정식 버전에서 알림톡으로 보냅니다.</p></div></div>';

    view.querySelector("#rp-student").addEventListener("change", function (e) { location.hash = "#/reports/" + e.target.value; });
    const ta = view.querySelector("#rp-comment");
    ta.addEventListener("input", function () {
      S.state.comments[sid] = ta.value;
      S.commit();
      view.querySelector("#rp-preview").innerHTML = reportHtml(ta.value);
    });
    view.querySelector("#rp-print").addEventListener("click", function () { printHtml(reportHtml(ta.value)); });
    view.querySelector("#rp-send").addEventListener("click", function () {
      SN.toast("데모: " + s.name + " 학부모에게 보낼 보고서를 준비했습니다.");
    });
  };

  routes.settings = function () {
    const ac = S.state.academy;
    view.innerHTML =
      head("설정") +
      '<div class="card" style="max-width:520px">' +
      '<label class="field"><span>학원 이름 (문제지 머리말에 들어갑니다)</span><input type="text" id="ac-name" value="' + esc(ac.name) + '"></label>' +
      '<label class="field"><span>선생님 이름</span><input type="text" id="ac-teacher" value="' + esc(ac.teacher) + '"></label>' +
      '<div class="row"><button class="btn primary" id="ac-save">저장</button></div></div>' +
      '<div class="card" style="max-width:520px;margin-top:16px"><h3>데모 데이터</h3>' +
      '<p class="muted small">문제지, 과제, 제출 기록을 처음 상태로 되돌립니다.</p>' +
      '<button class="btn" id="reset">데모 데이터 초기화</button></div>' +
      '<p class="small muted" style="margin-top:16px">' + esc(SN.config.name) + " " + esc(SN.config.version) + " · 문제 유형 " + SN.bank.templates.length + "개</p>";
    view.querySelector("#ac-save").addEventListener("click", function () {
      ac.name = view.querySelector("#ac-name").value.trim() || ac.name;
      ac.teacher = view.querySelector("#ac-teacher").value.trim() || ac.teacher;
      S.commit();
      SN.toast("저장했습니다.");
    });
    view.querySelector("#reset").addEventListener("click", function () {
      if (!window.confirm("데모 데이터를 초기화할까요?")) return;
      S.reset();
      SN.toast("초기화했습니다.");
      location.hash = "#/dashboard";
    });
  };

  // ── 라우터 ──
  function route() {
    const parts = (location.hash.replace(/^#\/?/, "") || "dashboard").split("/");
    const name = routes[parts[0]] ? parts[0] : "dashboard";
    const navName = { assignment: "assignments", omr: "assignments" }[name] || name;
    document.querySelectorAll("[data-route]").forEach(function (a) {
      a.classList.toggle("active", a.dataset.route === navName);
    });
    document.getElementById("sidebar").classList.remove("open");
    routes[name].apply(null, parts.slice(1));
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  document.getElementById("menu-btn").addEventListener("click", function () {
    document.getElementById("sidebar").classList.toggle("open");
  });
  route();
})();
