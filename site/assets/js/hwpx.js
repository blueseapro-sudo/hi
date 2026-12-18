// HWPX(한글) 내보내기: 수식은 한컴 네이티브 수식 개체로 넣어 한글에서 바로 편집할 수 있다
(function () {
  "use strict";
  const SN = window.SN;

  const xmlEsc = function (s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };

  // 템플릿 header.xml의 글자모양 id
  const CHAR = { body: 6, title: 5, small: 2, base: 0 };

  function Builder() {
    this.id = 1;
    this.paras = [];
    this.lines = []; // 미리보기(PrvText)용 본문 텍스트
  }
  Builder.prototype.nextId = function () {
    return this.id++;
  };
  Builder.prototype.textRun = function (text, charPr) {
    return '<hp:run charPrIDRef="' + charPr + '"><hp:t>' + xmlEsc(text) + "</hp:t></hp:run>";
  };
  Builder.prototype.eqRun = function (tex, charPr) {
    const script = SN.texToHwp(tex);
    // 폭은 한컴이 열 때 script로 다시 계산한다. 대략값만 넣는다.
    const width = Math.min(40000, 900 + script.length * 520);
    return (
      '<hp:run charPrIDRef="' + charPr + '">' +
      '<hp:equation id="' + this.nextId() + '" zOrder="0" numberingType="EQUATION" ' +
      'textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" ' +
      'version="Equation Version 60" baseLine="71" textColor="#000000" baseUnit="1100" ' +
      'lineMode="CHAR" font="HancomEQN">' +
      '<hp:sz width="' + width + '" widthRelTo="ABSOLUTE" height="2588" heightRelTo="ABSOLUTE" protect="0"/>' +
      '<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" ' +
      'holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" ' +
      'vertOffset="0" horzOffset="0"/>' +
      '<hp:outMargin left="56" right="56" top="0" bottom="0"/>' +
      "<hp:script>" + xmlEsc(script) + "</hp:script></hp:equation>" +
      '<hp:t/></hp:run>'
    );
  };
  // "$...$"가 섞인 문자열을 한 문단으로
  Builder.prototype.para = function (str, opts) {
    opts = opts || {};
    const charPr = opts.charPr !== undefined ? opts.charPr : CHAR.body;
    const self = this;
    this.lines.push(
      SN.splitMath(str || "")
        .filter(function (seg) { return !seg.math; })
        .map(function (seg) { return seg.text; })
        .join("")
    );
    const runs = SN.splitMath(str || "")
      .map(function (seg) {
        return seg.math ? self.eqRun(seg.text, charPr) : self.textRun(seg.text, charPr);
      })
      .join("");
    this.paras.push(
      '<hp:p id="' + this.nextId() + '" paraPrIDRef="0" styleIDRef="0" pageBreak="' +
        (opts.pageBreak ? 1 : 0) + '" columnBreak="0" merged="0">' +
        (runs || '<hp:run charPrIDRef="' + charPr + '"><hp:t/></hp:run>') +
        "</hp:p>"
    );
  };
  Builder.prototype.blank = function (n) {
    for (let i = 0; i < (n || 1); i++) this.para("");
  };
  Builder.prototype.section = function () {
    const T = window.HWPX_TEMPLATE;
    const first =
      '<hp:p id="' + this.nextId() + '" paraPrIDRef="0" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0">' +
      '<hp:run charPrIDRef="0">' + T.secPr + T.colPr + "</hp:run>" +
      '<hp:run charPrIDRef="0"><hp:t/></hp:run></hp:p>';
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>' +
      T.secOpen + first + this.paras.join("") + "</hs:sec>"
    );
  };

  // 문제지 + 정답/해설을 HWPX Blob으로
  SN.buildHwpx = function (ws, opts) {
    opts = opts || {};
    const T = window.HWPX_TEMPLATE;
    if (!T || !window.JSZip) return Promise.reject(new Error("HWPX 모듈을 불러오지 못했습니다."));
    const academy = (SN.store && SN.store.state.academy) || { name: "" };
    const probs = ws.items.map(function (it) { return SN.bank.make(it.tid, it.seed); });
    const b = new Builder();

    b.para(ws.title, { charPr: CHAR.title });
    b.para(academy.name + "    이름 __________    날짜 ____. ____. ____.", { charPr: CHAR.small });
    b.blank();
    probs.forEach(function (p, i) {
      b.para((i + 1) + ". " + p.q + "  [" + SN.LEVELS[p.level] + "]");
      if (p.choices) {
        b.para(
          p.choices
            .map(function (c, k) { return SN.CIRCLED[k] + " " + c; })
            .join("     ")
        );
      }
      b.blank(opts.compact ? 1 : 3);
    });

    if (opts.answers !== false) {
      b.para("정답 및 해설 - " + ws.title, { charPr: CHAR.title, pageBreak: true });
      b.blank();
      probs.forEach(function (p, i) {
        const ans = p.choices ? SN.CIRCLED[parseInt(p.answer, 10) - 1] + " (" + p.choices[parseInt(p.answer, 10) - 1] + ")" : p.answer;
        b.para((i + 1) + ". 정답: " + ans);
        b.para("    " + p.sol, { charPr: CHAR.small });
      });
    }

    const zip = new window.JSZip();
    const F = T.files;
    zip.file("mimetype", F["mimetype"], { compression: "STORE" });
    zip.file("version.xml", F["version.xml"]);
    zip.file("Contents/header.xml", F["Contents/header.xml"]);
    zip.file("Contents/section0.xml", b.section());
    zip.file(
      "Contents/content.hpf",
      F["Contents/content.hpf"].replace("<opf:title/>", "<opf:title>" + xmlEsc(ws.title) + "</opf:title>")
    );
    zip.file("settings.xml", F["settings.xml"]);
    zip.file("META-INF/container.xml", F["META-INF/container.xml"]);
    zip.file("META-INF/container.rdf", F["META-INF/container.rdf"]);
    zip.file("META-INF/manifest.xml", F["META-INF/manifest.xml"]);
    zip.file(
      "Preview/PrvText.txt",
      b.lines.join("\r\n").slice(0, 1024)
    );
    zip.file("Preview/PrvImage.png", T.previewPng, { base64: true });
    return zip.generateAsync({
      type: opts.type || "blob",
      mimeType: "application/hwp+zip",
      compression: "DEFLATE",
    });
  };

  SN.download = function (blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  };
})();
