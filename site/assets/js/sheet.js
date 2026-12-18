// 문제 표시와 인쇄(PDF 저장) 공통 모듈
(function () {
  "use strict";
  const SN = window.SN;

  SN.choicesHtml = function (p) {
    if (!p.choices) return "";
    return (
      '<div class="q-choices">' +
      p.choices
        .map(function (c, k) {
          return "<span>" + SN.CIRCLED[k] + " " + SN.renderMath(c) + "</span>";
        })
        .join("") +
      "</div>"
    );
  };

  SN.answerText = function (p) {
    if (!p.choices) return SN.renderMath("$" + p.answer.replace(/^(-?)(\d+)\/(\d+)$/, "$1\\frac{$2}{$3}") + "$");
    const k = parseInt(p.answer, 10) - 1;
    return SN.CIRCLED[k] + " " + SN.renderMath(p.choices[k]);
  };

  // 문제지 인쇄: 브라우저 인쇄 대화상자에서 "PDF로 저장"을 고르면 PDF가 된다
  SN.printWorksheet = function (ws, opts) {
    opts = opts || {};
    const academy = SN.store.state.academy;
    const probs = SN.store.problems(ws);
    let html =
      '<div class="sheet">' +
      '<div class="sheet-head"><div><div class="small">' + SN.esc(academy.name) + "</div><h2>" +
      SN.esc(ws.title) + "</h2></div>" +
      '<div class="small">이름 ____________ &nbsp; 날짜 ______</div></div>' +
      '<div class="cols">' +
      probs
        .map(function (p, i) {
          return (
            '<div class="sq"><b>' + (i + 1) + ".</b> " + SN.renderMath(p.q) +
            " <span class=\"small\">[" + SN.LEVELS[p.level] + "]</span>" + SN.choicesHtml(p) + "</div>"
          );
        })
        .join("") +
      "</div>";
    if (opts.answers !== false) {
      html +=
        '<div class="answers"><div class="sheet-head"><h2>정답 및 해설</h2></div>' +
        probs
          .map(function (p, i) {
            return (
              '<div class="sq"><b>' + (i + 1) + ".</b> 정답: " + SN.answerText(p) +
              '<div class="small">' + SN.renderMath(p.sol) + "</div></div>"
            );
          })
          .join("") +
        "</div>";
    }
    html += "</div>";
    let area = document.getElementById("print-area");
    if (!area) {
      area = document.createElement("div");
      area.id = "print-area";
      document.body.appendChild(area);
    }
    area.innerHTML = html;
    setTimeout(function () { window.print(); }, 50);
  };

  SN.exportHwpx = function (ws) {
    return SN.buildHwpx(ws).then(function (blob) {
      const safe = ws.title.replace(/[\\/:*?"<>|]/g, "_");
      SN.download(blob, safe + ".hwpx");
    });
  };

  SN.toast = function (msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  };

  SN.modal = function (html) {
    const back = document.createElement("div");
    back.className = "modal-back";
    back.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + "</div>";
    back.addEventListener("click", function (e) {
      if (e.target === back || e.target.closest("[data-close]")) back.remove();
    });
    document.body.appendChild(back);
    return back;
  };
})();
