// 학생 화면: 과제 풀기, 자동 채점, 오답노트, 쌍둥이 문항으로 다시 풀기
(function () {
  "use strict";
  const SN = window.SN;
  const S = SN.store;
  const esc = SN.esc;
  let view = document.getElementById("view");
  const who = document.getElementById("who");
  const SKEY = "suhaknote_student";

  function me() {
    let id = null;
    try { id = window.sessionStorage.getItem(SKEY); } catch (e) { /* 무시 */ }
    return id ? S.student(id) : null;
  }
  function setMe(id) {
    try {
      if (id) window.sessionStorage.setItem(SKEY, id);
      else window.sessionStorage.removeItem(SKEY);
    } catch (e) { /* 무시 */ }
  }

  function header() {
    const s = me();
    who.innerHTML = s
      ? '<a class="btn sm ghost" href="#/home">과제</a><a class="btn sm ghost" href="#/notes">오답노트</a><button class="btn sm" id="logout">' + esc(s.name) + " 로그아웃</button>"
      : '<a class="btn sm" href="app.html">선생님 화면</a>';
    const lo = document.getElementById("logout");
    if (lo) lo.addEventListener("click", function () { setMe(null); location.hash = "#/login"; route(); });
  }

  // 답 입력 UI
  function answerUi(p, i, value, locked) {
    if (p.choices) {
      return '<div class="answer-row" role="group" aria-label="' + (i + 1) + '번 답 선택">' +
        [1, 2, 3, 4, 5].map(function (n) {
          return '<button type="button" class="choice-btn' + (String(value) === String(n) ? " on" : "") + '" data-q="' + i + '" data-v="' + n + '"' + (locked ? " disabled" : "") + ">" + SN.CIRCLED[n - 1] + "</button>";
        }).join("") + "</div>";
    }
    return '<div class="answer-row"><input type="text" inputmode="text" data-q="' + i + '" value="' + esc(value || "") + '" placeholder="답 (분수는 3/4)" aria-label="' + (i + 1) + '번 답"' + (locked ? " disabled" : "") + "></div>";
  }

  // 풀이 필기 패드
  function setupPad(canvas, initial) {
    const ctx = canvas.getContext("2d");
    const ratio = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = getComputedStyle(document.body).color;
    if (initial) {
      const img = new Image();
      img.onload = function () { ctx.drawImage(img, 0, 0, w, h); };
      img.src = initial;
    }
    let drawing = false;
    canvas.dirty = false;
    const pos = function (e) {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    canvas.addEventListener("pointerdown", function (e) {
      drawing = true;
      canvas.setPointerCapture(e.pointerId);
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!drawing) return;
      const p = pos(e);
      ctx.lineTo(p[0], p[1]);
      ctx.stroke();
      canvas.dirty = true;
    });
    canvas.addEventListener("pointerup", function () { drawing = false; });
  }

  const routes = {};

  routes.login = function () {
    const opts = S.state.classes.map(function (c) {
      return '<optgroup label="' + esc(c.name) + '">' + S.studentsOf(c.id).map(function (s) {
        return '<option value="' + s.id + '">' + esc(s.name) + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
    const hint = S.state.students.slice(0, 3).map(function (s) { return esc(s.name) + " " + esc(s.code); }).join(", ");
    view.innerHTML =
      '<div class="card" style="max-width:420px;margin:30px auto">' +
      "<h1 style=\"font-size:22px\">학생 로그인</h1>" +
      '<label class="field"><span>이름</span><select id="lg-student">' + opts + "</select></label>" +
      '<label class="field"><span>학생 코드 4자리</span><input type="text" id="lg-code" inputmode="numeric" maxlength="4"></label>' +
      '<button class="btn primary" id="lg-go" style="width:100%">들어가기</button>' +
      '<p class="small muted" style="margin-top:12px">데모 코드: ' + hint + " (전체 코드는 선생님 화면의 반과 학생 메뉴)</p></div>";
    const go = function () {
      const s = S.student(view.querySelector("#lg-student").value);
      if (!s || view.querySelector("#lg-code").value.trim() !== s.code) return SN.toast("학생 코드가 맞지 않습니다.");
      setMe(s.id);
      location.hash = "#/home";
    };
    view.querySelector("#lg-go").addEventListener("click", go);
    view.querySelector("#lg-code").addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
  };

  routes.home = function () {
    const s = me();
    const sum = S.summary(s.id);
    const list = S.state.assignments
      .filter(function (a) { return a.classId === s.classId; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
    view.innerHTML =
      "<h1 style=\"font-size:22px\">" + esc(s.name) + "의 과제</h1>" +
      '<div class="grid g3 tight" style="margin-bottom:16px">' +
      '<div class="card stat"><div class="lbl">푼 문항</div><div class="num">' + sum.total + "</div></div>" +
      '<div class="card stat"><div class="lbl">정답률</div><div class="num">' + sum.rate + "%</div></div>" +
      '<div class="card stat"><div class="lbl">다시 풀 문항</div><div class="num">' + sum.wrongItems.length + "</div></div></div>" +
      (list.length
        ? list.map(function (a) {
            const ws = S.worksheet(a.worksheetId);
            const sub = S.submission(a.id, s.id);
            const ok = sub ? Object.values(sub.results).filter(Boolean).length : 0;
            let status;
            if (sub) status = '<span class="tag ok">완료 ' + ok + "/" + ws.items.length + "</span>";
            else if (a.mode === "paper") status = '<span class="tag">종이 시험</span>';
            else status = '<span class="tag warn">마감 ' + SN.fmtDate(a.due) + "</span>";
            const action = sub
              ? '<a class="btn sm" href="#/result/' + a.id + '">결과 보기</a>'
              : a.mode === "paper"
                ? ""
                : '<a class="btn sm primary" href="#/solve/' + a.id + '">풀기</a>';
            return '<div class="card row between" style="margin-bottom:10px"><div><b>' + esc(ws.title) + '</b><div class="small muted">' + ws.items.length + "문항</div></div>" +
              '<div class="row">' + status + action + "</div></div>";
          }).join("")
        : '<div class="card empty">받은 과제가 없습니다.</div>');
  };

  routes.solve = function (aid) {
    const s = me();
    const a = S.assignment(aid);
    if (!a || a.classId !== s.classId) return routes.home();
    const ws = S.worksheet(a.worksheetId);
    const probs = S.problems(ws);
    const answers = {};
    view.innerHTML =
      '<div class="row between"><h1 style="font-size:22px;margin:0">' + esc(ws.title) + '</h1><a class="btn sm" href="#/home">나가기</a></div>' +
      '<p class="muted small">풀이는 아래 필기 칸에 써도 됩니다. 선생님이 보고 첨삭할 수 있어요.</p>' +
      probs.map(function (p, i) {
        return '<div class="q-item" data-idx="' + i + '"><div class="q-head"><span><span class="q-no">' + (i + 1) + '.</span><span class="tag">' + SN.LEVELS[p.level] + "</span></span>" +
          '<button class="btn sm ghost" data-pad="' + i + '">필기</button></div>' +
          '<div class="q-text">' + SN.renderMath(p.q) + "</div>" + SN.choicesHtml(p) + answerUi(p, i, "", false) +
          '<canvas class="pad hidden" data-canvas="' + i + '" aria-label="' + (i + 1) + '번 풀이 필기"></canvas></div>';
      }).join("") +
      '<div class="row" style="margin-top:16px"><button class="btn primary lg" id="submit">제출하고 채점하기</button><span class="small muted" id="left"></span></div>';

    const left = view.querySelector("#left");
    const updateLeft = function () {
      const n = probs.filter(function (p, i) { return answers[i] !== undefined && String(answers[i]).trim() !== ""; }).length;
      left.textContent = n + "/" + probs.length + " 문항 답함";
    };
    updateLeft();
    view.addEventListener("click", function (e) {
      const b = e.target.closest(".choice-btn");
      if (b) {
        answers[b.dataset.q] = b.dataset.v;
        b.parentNode.querySelectorAll(".choice-btn").forEach(function (x) { x.classList.toggle("on", x === b); });
        updateLeft();
      }
      const pb = e.target.closest("[data-pad]");
      if (pb) {
        const c = view.querySelector('[data-canvas="' + pb.dataset.pad + '"]');
        const wasHidden = c.classList.contains("hidden");
        c.classList.toggle("hidden");
        if (wasHidden && !c.dataset.ready) { setupPad(c); c.dataset.ready = "1"; }
      }
    });
    view.querySelectorAll("input[data-q]").forEach(function (inp) {
      inp.addEventListener("input", function () { answers[inp.dataset.q] = inp.value; updateLeft(); });
    });
    view.querySelector("#submit").addEventListener("click", function () {
      const blank = probs.length - probs.filter(function (p, i) { return answers[i] !== undefined && String(answers[i]).trim() !== ""; }).length;
      if (blank && !window.confirm("답하지 않은 문항이 " + blank + "개 있습니다. 제출할까요?")) return;
      const notes = {};
      view.querySelectorAll("canvas.pad").forEach(function (c) {
        if (c.dirty) notes[c.dataset.canvas] = c.toDataURL("image/png");
      });
      S.submit(aid, s.id, answers, "app", notes);
      location.hash = "#/result/" + aid;
    });
  };

  routes.result = function (aid) {
    const s = me();
    const a = S.assignment(aid);
    const sub = a && S.submission(aid, s.id);
    if (!sub) return routes.home();
    const ws = S.worksheet(a.worksheetId);
    const probs = S.problems(ws);
    const ok = Object.values(sub.results).filter(Boolean).length;
    const wrong = probs.map(function (p, i) { return i; }).filter(function (i) { return !sub.results[i]; });
    view.innerHTML =
      '<div class="row between"><h1 style="font-size:22px;margin:0">' + esc(ws.title) + '</h1><a class="btn sm" href="#/home">과제 목록</a></div>' +
      '<div class="card row between" style="margin:14px 0"><div class="stat"><div class="lbl">점수</div><div class="num">' + ok + " / " + probs.length + "</div></div>" +
      (wrong.length ? '<a class="btn accent" href="#/retry/' + aid + '">틀린 문제 쌍둥이로 다시 풀기</a>' : '<span class="tag ok">모두 맞았어요</span>') + "</div>" +
      probs.map(function (p, i) {
        const good = sub.results[i];
        const mine = sub.answers[i];
        const mineText = mine === undefined || mine === "" ? "(빈칸)" : p.choices ? SN.CIRCLED[parseInt(mine, 10) - 1] || mine : mine;
        return '<div class="q-item ' + (good ? "result-ok" : "result-bad") + '"><div class="q-head"><span><span class="q-no">' + (i + 1) + ".</span>" +
          (good ? '<span class="tag ok">정답</span>' : '<span class="tag bad">오답</span>') + "</span>" +
          '<span class="small muted">내 답: ' + esc(mineText) + "</span></div>" +
          '<div class="q-text">' + SN.renderMath(p.q) + "</div>" + SN.choicesHtml(p) +
          (good ? "" : '<div class="q-sol">정답: ' + SN.answerText(p) + "<br>" + SN.renderMath(p.sol) + "</div>") + "</div>";
      }).join("");
  };

  // 연습 모드: 결과는 저장하지 않고 바로 확인
  function practice(title, items, backHref) {
    const fresh = view.cloneNode(false);
    view.parentNode.replaceChild(fresh, view);
    view = fresh;
    window.scrollTo(0, 0);
    const probs = items.map(function (it) { return SN.bank.make(it.tid, it.seed); });
    const answers = {};
    view.innerHTML =
      '<div class="row between"><h1 style="font-size:22px;margin:0">' + esc(title) + '</h1><a class="btn sm" href="' + backHref + '">돌아가기</a></div>' +
      '<p class="muted small">틀렸던 문제와 같은 유형, 숫자만 다른 문제입니다. 답을 고르면 바로 채점됩니다.</p>' +
      probs.map(function (p, i) {
        return '<div class="q-item" data-idx="' + i + '"><div class="q-head"><span><span class="q-no">' + (i + 1) + '.</span><span class="tag">' + esc(p.type) + "</span></span></div>" +
          '<div class="q-text">' + SN.renderMath(p.q) + "</div>" + SN.choicesHtml(p) + answerUi(p, i, "", false) +
          (p.choices ? "" : '<div class="answer-row"><button class="btn sm" data-check="' + i + '">채점</button></div>') +
          '<div class="q-sol hidden" data-sol="' + i + '"></div></div>';
      }).join("") +
      '<div class="row" style="margin-top:16px"><button class="btn" id="again">새 쌍둥이 문항으로 한 번 더</button></div>';
    const check = function (i) {
      const p = probs[i];
      const good = SN.checkAnswer(p, answers[i]);
      const box = view.querySelector('[data-sol="' + i + '"]');
      const card = box.closest(".q-item");
      card.classList.toggle("result-ok", good);
      card.classList.toggle("result-bad", !good);
      box.classList.remove("hidden");
      box.innerHTML = (good ? "<b>정답입니다.</b>" : "<b>다시 생각해 보세요.</b> 정답: " + SN.answerText(p)) + "<br>" + SN.renderMath(p.sol);
    };
    view.addEventListener("click", function (e) {
      const b = e.target.closest(".choice-btn");
      if (b) {
        answers[b.dataset.q] = b.dataset.v;
        b.parentNode.querySelectorAll(".choice-btn").forEach(function (x) { x.classList.toggle("on", x === b); });
        check(parseInt(b.dataset.q, 10));
      }
      const c = e.target.closest("[data-check]");
      if (c) check(parseInt(c.dataset.check, 10));
    });
    view.querySelectorAll("input[data-q]").forEach(function (inp) {
      inp.addEventListener("input", function () { answers[inp.dataset.q] = inp.value; });
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") check(parseInt(inp.dataset.q, 10)); });
    });
    view.querySelector("#again").addEventListener("click", function () {
      practice(title, items.map(function (it) { return { tid: it.tid, seed: SN.newSeed() }; }), backHref);
    });
  }

  routes.retry = function (aid) {
    const s = me();
    const a = S.assignment(aid);
    const sub = a && S.submission(aid, s.id);
    if (!sub) return routes.home();
    const ws = S.worksheet(a.worksheetId);
    const items = ws.items
      .filter(function (it, i) { return !sub.results[i]; })
      .map(function (it) { return { tid: it.tid, seed: SN.bank.twinSeed(it.seed, 2) }; });
    practice(ws.title + " 다시 풀기", items, "#/result/" + aid);
  };

  routes.notes = function () {
    const s = me();
    const sum = S.summary(s.id);
    const byType = {};
    sum.wrongItems.forEach(function (w) {
      byType[w.tid] = byType[w.tid] || { w: w, n: 0 };
      byType[w.tid].n++;
    });
    const list = Object.values(byType).sort(function (a, b) { return b.n - a.n; });
    view.innerHTML =
      '<h1 style="font-size:22px">오답노트</h1>' +
      (list.length
        ? '<p class="muted small">자주 틀린 유형 순서입니다. 쌍둥이 문항으로 연습하세요.</p>' +
          list.map(function (x) {
            return '<div class="card row between" style="margin-bottom:10px"><div><b>' + esc(x.w.type) + '</b><div class="small muted">' + esc(x.w.grade + " " + x.w.unit) + " · " + x.n + "번 틀림</div></div>" +
              '<button class="btn sm primary" data-tid="' + x.w.tid + '">3문항 연습</button></div>';
          }).join("") +
          '<div class="row" style="margin-top:12px"><button class="btn accent" id="all">자주 틀린 유형 모아 풀기</button></div>'
        : '<div class="card empty">아직 틀린 문제가 없습니다.</div>');
    view.querySelectorAll("[data-tid]").forEach(function (b) {
      b.addEventListener("click", function () {
        const t = SN.bank.get(b.dataset.tid);
        practice(t.type + " 연습", [0, 1, 2].map(function () { return { tid: t.id, seed: SN.newSeed() }; }), "#/notes");
      });
    });
    const all = view.querySelector("#all");
    if (all) all.addEventListener("click", function () {
      practice("자주 틀린 유형 모아 풀기", list.slice(0, 10).map(function (x) { return { tid: x.w.tid, seed: SN.newSeed() }; }), "#/notes");
    });
  };

  function route() {
    const parts = (location.hash.replace(/^#\/?/, "") || "home").split("/");
    let name = routes[parts[0]] ? parts[0] : "home";
    if (!me()) name = "login";
    header();
    // 이전 화면의 이벤트를 지우기 위해 main을 새 요소로 교체
    const fresh = view.cloneNode(false);
    view.parentNode.replaceChild(fresh, view);
    view = fresh;
    routes[name].apply(null, parts.slice(1));
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  route();
})();
