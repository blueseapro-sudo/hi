// 공통 유틸: 서비스 설정, 난수, 수식 렌더링, 한컴 수식 변환, 정답 판정
(function () {
  "use strict";

  const SN = (window.SN = window.SN || {});

  SN.config = {
    name: "수학노트",
    tagline: "문제지부터 클리닉, 학부모 보고까지 한 곳에서",
    version: "0.1.0 프로토타입",
  };

  // ── 결정적 난수: 같은 seed면 같은 문제가 나온다 ──
  SN.rng = function (seed) {
    let a = seed >>> 0;
    const next = function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      int(min, max) {
        return min + Math.floor(next() * (max - min + 1));
      },
      pick(arr) {
        return arr[Math.floor(next() * arr.length)];
      },
      sign() {
        return next() < 0.5 ? -1 : 1;
      },
      nonzero(min, max) {
        let v = 0;
        while (v === 0) v = min + Math.floor(next() * (max - min + 1));
        return v;
      },
    };
  };

  SN.newSeed = function () {
    return Math.floor(Math.random() * 2147483646) + 1;
  };

  SN.uid = function (prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };

  SN.gcd = function (a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b) [a, b] = [b, a % b];
    return a;
  };

  // 분수를 기약분수 LaTeX로
  SN.fracTex = function (n, d) {
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = SN.gcd(n, d) || 1;
    n /= g;
    d /= g;
    if (d === 1) return String(n);
    return (n < 0 ? "-" : "") + "\\frac{" + Math.abs(n) + "}{" + d + "}";
  };
  SN.fracText = function (n, d) {
    if (d < 0) {
      n = -n;
      d = -d;
    }
    const g = SN.gcd(n, d) || 1;
    n /= g;
    d /= g;
    return d === 1 ? String(n) : n + "/" + d;
  };

  // 부호 붙은 항: 2 -> "+ 2", -3 -> "- 3"
  SN.term = function (coef, v, first) {
    if (coef === 0) return "";
    const abs = Math.abs(coef);
    const body = v ? (abs === 1 ? v : abs + v) : String(abs);
    if (first) return (coef < 0 ? "-" : "") + body;
    return (coef < 0 ? " - " : " + ") + body;
  };
  SN.paren = function (n) {
    return n < 0 ? "(" + n + ")" : String(n);
  };

  SN.esc = function (s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  };

  // ── "$...$" 구간을 나눈다 ──
  SN.splitMath = function (str) {
    const out = [];
    const parts = String(str).split("$");
    parts.forEach(function (p, i) {
      if (p === "") return;
      out.push({ math: i % 2 === 1, text: p });
    });
    return out;
  };

  // HTML로 렌더링 (KaTeX가 없으면 원문)
  SN.renderMath = function (str) {
    return SN.splitMath(str)
      .map(function (seg) {
        if (!seg.math) return SN.esc(seg.text);
        if (window.katex) {
          try {
            return window.katex.renderToString(seg.text, { throwOnError: false });
          } catch (e) {
            /* 원문으로 표시 */
          }
        }
        return '<span class="math-fallback">' + SN.esc(seg.text) + "</span>";
      })
      .join("");
  };

  // ── LaTeX(이 서비스가 쓰는 범위) → 한컴 수식 스크립트 ──
  SN.texToHwp = function (tex) {
    let s = String(tex);
    // 중첩을 고려해 \frac{..}{..}를 안쪽부터 반복 치환
    const braced = function (str, start) {
      if (str[start] !== "{") return null;
      let depth = 0;
      for (let i = start; i < str.length; i++) {
        if (str[i] === "{") depth++;
        else if (str[i] === "}") {
          depth--;
          if (depth === 0) return { inner: str.slice(start + 1, i), end: i + 1 };
        }
      }
      return null;
    };
    let guard = 0;
    let idx;
    while ((idx = s.indexOf("\\frac")) !== -1 && guard++ < 50) {
      const a = braced(s, idx + 5);
      if (!a) break;
      const b = braced(s, a.end);
      if (!b) break;
      s = s.slice(0, idx) + "{" + a.inner + "} over {" + b.inner + "}" + s.slice(b.end);
    }
    const map = [
      [/\\left\(/g, "LEFT ( "],
      [/\\right\)/g, " RIGHT )"],
      [/\\sqrt/g, "sqrt "],
      [/\\times/g, " TIMES "],
      [/\\div/g, " DIVIDE "],
      [/\\cdot/g, " cdot "],
      [/\\le(q)?/g, " LEQ "],
      [/\\ge(q)?/g, " GEQ "],
      [/\\neq/g, " != "],
      [/\\pm/g, " +- "],
      [/\\square/g, " box{~} "],
      [/\\circ/g, " DEG "],
      [/\\triangle/g, " TRIANGLE "],
      [/\\angle/g, " ANGLE "],
      [/\\quad/g, " ~~ "],
      [/\\,/g, " ~ "],
      [/\\text\{([^}]*)\}/g, '"$1"'],
    ];
    map.forEach(function (m) {
      s = s.replace(m[0], m[1]);
    });
    return s.replace(/\s+/g, " ").trim();
  };

  // ── 정답 판정 ──
  const toNumber = function (raw) {
    let s = String(raw).trim().replace(/\s+/g, "").replace(/−/g, "-");
    if (s === "") return null;
    const m = s.match(/^(-?\d+)\/(-?\d+)$/);
    if (m) {
      const d = parseInt(m[2], 10);
      if (d === 0) return null;
      return parseInt(m[1], 10) / d;
    }
    if (/^-?\d+(\.\d+)?$/.test(s)) return parseFloat(s);
    return null;
  };
  SN.checkAnswer = function (problem, raw) {
    if (raw === undefined || raw === null || String(raw).trim() === "") return false;
    if (problem.choices) return String(raw).trim() === String(problem.answer);
    const a = toNumber(raw);
    const b = toNumber(problem.answer);
    if (a === null || b === null) return String(raw).trim() === String(problem.answer);
    return Math.abs(a - b) < 1e-9;
  };

  SN.CIRCLED = ["①", "②", "③", "④", "⑤"];
  SN.LEVELS = { 1: "하", 2: "중", 3: "상" };

  SN.fmtDate = function (ts) {
    const d = new Date(ts);
    return d.getFullYear() + ". " + (d.getMonth() + 1) + ". " + d.getDate() + ".";
  };
  SN.pct = function (n, d) {
    return d ? Math.round((n / d) * 100) : 0;
  };
})();
