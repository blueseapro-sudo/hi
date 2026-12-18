// 문제은행: 매개변수형 템플릿. 같은 템플릿 + 다른 seed = 쌍둥이 문항
(function () {
  "use strict";
  const SN = window.SN;
  const T = SN.term;
  const P = SN.paren;

  // 객관식 보기 만들기: 정답과 오답 후보에서 서로 다른 5개를 골라 섞는다
  function choices(r, answer, candidates, fmt) {
    fmt = fmt || String;
    const key = function (v) {
      return typeof v === "number" ? String(v) : JSON.stringify(v);
    };
    const set = [answer];
    const seen = {};
    seen[key(answer)] = true;
    candidates.forEach(function (c) {
      if (set.length < 5 && !seen[key(c)]) {
        seen[key(c)] = true;
        set.push(c);
      }
    });
    let pad = 1;
    while (set.length < 5) {
      const c = typeof answer === "number" ? answer + pad * (pad % 2 ? 1 : -1) * 3 : answer;
      if (!seen[key(c)]) {
        seen[key(c)] = true;
        set.push(c);
      }
      pad++;
    }
    // 숫자 보기는 오름차순(시험지 관례), 그 외는 섞기
    if (set.every(function (v) { return typeof v === "number"; })) {
      set.sort(function (a, b) { return a - b; });
    } else {
      for (let i = set.length - 1; i > 0; i--) {
        const j = Math.floor(r.next() * (i + 1));
        [set[i], set[j]] = [set[j], set[i]];
      }
    }
    return {
      list: set.map(function (v) { return "$" + fmt(v) + "$"; }),
      answer: String(set.findIndex(function (v) { return key(v) === key(answer); }) + 1),
    };
  }

  const TEMPLATES = [
    // ───────── 중1 ─────────
    {
      id: "m1-gcd", grade: "중1", unit: "소인수분해", type: "최대공약수 구하기", level: 1,
      gen(r) {
        const g = r.pick([2, 3, 4, 5, 6, 7, 8, 9, 12]);
        let a = r.int(2, 9), b = r.int(2, 9);
        while (SN.gcd(a, b) !== 1 || a === b) { a = r.int(2, 9); b = r.int(2, 9); }
        const x = g * a, y = g * b;
        return {
          q: "두 수 $" + x + "$, $" + y + "$의 최대공약수를 구하시오.",
          answer: String(g),
          sol: "$" + x + " = " + g + " \\times " + a + "$, $" + y + " = " + g + " \\times " + b + "$이고 $" + a + "$, $" + b + "$는 서로소이므로 최대공약수는 $" + g + "$이다.",
        };
      },
    },
    {
      id: "m1-lcm", grade: "중1", unit: "소인수분해", type: "최소공배수 구하기", level: 2,
      gen(r) {
        const g = r.pick([2, 3, 4, 5, 6]);
        let a = r.int(2, 7), b = r.int(2, 7);
        while (SN.gcd(a, b) !== 1 || a === b) { a = r.int(2, 7); b = r.int(2, 7); }
        const x = g * a, y = g * b, l = g * a * b;
        return {
          q: "두 수 $" + x + "$, $" + y + "$의 최소공배수를 구하시오.",
          answer: String(l),
          sol: "최대공약수가 $" + g + "$이므로 최소공배수는 $" + g + " \\times " + a + " \\times " + b + " = " + l + "$이다.",
        };
      },
    },
    {
      id: "m1-int", grade: "중1", unit: "정수와 유리수", type: "정수의 덧셈과 뺄셈", level: 1, mc: true,
      gen(r) {
        const a = r.nonzero(-12, 12), b = r.nonzero(-12, 12), c = r.nonzero(-12, 12);
        const ans = a + b - c;
        const ch = choices(r, ans, [a + b + c, a - b - c, -ans, ans + 2, ans - 2, ans + 1]);
        return {
          q: "다음을 계산한 값은? $\\quad " + P(a) + " + " + P(b) + " - " + P(c) + "$",
          answer: ch.answer, choices: ch.list, value: ans,
          sol: "$" + P(a) + " + " + P(b) + " - " + P(c) + " = " + (a + b) + " - " + P(c) + " = " + ans + "$",
        };
      },
    },
    {
      id: "m1-frac", grade: "중1", unit: "정수와 유리수", type: "유리수의 곱셈", level: 2,
      gen(r) {
        const a = r.int(1, 9), b = r.int(2, 9), c = r.int(1, 9), d = r.int(2, 9);
        const s = r.sign();
        const n = s * a * c, dd = b * d;
        return {
          q: "다음을 계산하시오. (기약분수로, 예: -3/4) $\\quad " + (s < 0 ? "\\left(-\\frac{" + a + "}{" + b + "}\\right)" : "\\frac{" + a + "}{" + b + "}") + " \\times \\frac{" + c + "}{" + d + "}$",
          answer: SN.fracText(n, dd),
          sol: "분자끼리, 분모끼리 곱하면 $" + SN.fracTex(n, dd) + "$이다.",
        };
      },
    },
    {
      id: "m1-value", grade: "중1", unit: "문자와 식", type: "식의 값 구하기", level: 1,
      gen(r) {
        const x = r.nonzero(-4, 4), a = r.int(1, 5), b = r.nonzero(-6, 6), c = r.int(-9, 9);
        const ans = a * x * x + b * x + c;
        return {
          q: "$x = " + x + "$일 때, $" + T(a, "x^2", true) + T(b, "x") + (c ? T(c) : "") + "$의 값을 구하시오.",
          answer: String(ans),
          sol: "$" + a + " \\times " + P(x) + "^2 + " + P(b) + " \\times " + P(x) + (c ? " + " + P(c) : "") + " = " + ans + "$",
        };
      },
    },
    {
      id: "m1-lineq", grade: "중1", unit: "일차방정식", type: "일차방정식 풀기", level: 2,
      gen(r) {
        const x = r.nonzero(-9, 9);
        let a = r.nonzero(-6, 9), c = r.nonzero(-6, 9);
        while (a === c) c = r.nonzero(-6, 9);
        const b = r.int(-15, 15);
        const d = a * x + b - c * x;
        return {
          q: "일차방정식 $" + T(a, "x", true) + (b ? T(b) : "") + " = " + T(c, "x", true) + (d ? T(d) : "") + "$의 해를 구하시오.",
          answer: String(x),
          sol: "$x$항은 좌변, 상수항은 우변으로 이항하면 $" + T(a - c, "x", true) + " = " + (d - b) + "$, 따라서 $x = " + x + "$",
        };
      },
    },
    {
      id: "m1-consec", grade: "중1", unit: "일차방정식", type: "일차방정식의 활용", level: 3,
      gen(r) {
        const n = r.int(3, 6), first = r.int(5, 60);
        let sum = 0;
        for (let i = 0; i < n; i++) sum += first + i;
        return {
          q: "연속하는 " + n + "개의 자연수의 합이 $" + sum + "$일 때, 가장 큰 수를 구하시오.",
          answer: String(first + n - 1),
          sol: "가장 작은 수를 $x$라 하면 $" + n + "x + " + (n * (n - 1)) / 2 + " = " + sum + "$, $x = " + first + "$. 가장 큰 수는 $" + (first + n - 1) + "$",
        };
      },
    },
    {
      id: "m1-prop", grade: "중1", unit: "좌표평면과 그래프", type: "정비례 관계", level: 2,
      gen(r) {
        const k = r.nonzero(-6, 6), x1 = r.nonzero(-5, 5);
        let x2 = r.nonzero(-8, 8);
        while (x2 === x1) x2 = r.nonzero(-8, 8);
        return {
          q: "$y$가 $x$에 정비례하고 $x = " + x1 + "$일 때 $y = " + k * x1 + "$이다. $x = " + x2 + "$일 때 $y$의 값을 구하시오.",
          answer: String(k * x2),
          sol: "$y = ax$에서 $a = " + k + "$이므로 $y = " + T(k, "x", true) + "$, $x = " + x2 + "$이면 $y = " + k * x2 + "$",
        };
      },
    },
    // ───────── 중2 ─────────
    {
      id: "m2-exp", grade: "중2", unit: "식의 계산", type: "지수법칙", level: 1, mc: true,
      gen(r) {
        const m = r.int(2, 9), n = r.int(2, 9), k = r.int(1, m + n - 1);
        const ans = m + n - k;
        const ch = choices(r, ans, [m * n - k, m + n + k, m * n, ans + 1, ans - 1]);
        return {
          q: "$a^{" + m + "} \\times a^{" + n + "} \\div a^{" + k + "} = a^{\\square}$일 때, $\\square$에 알맞은 수는? (단, $a \\neq 0$)",
          answer: ch.answer, choices: ch.list, value: ans,
          sol: "$a^{" + m + "+" + n + "-" + k + "} = a^{" + ans + "}$",
        };
      },
    },
    {
      id: "m2-poly", grade: "중2", unit: "식의 계산", type: "다항식의 덧셈과 뺄셈", level: 1,
      gen(r) {
        const a = r.nonzero(-7, 9), b = r.nonzero(-9, 9), c = r.nonzero(-7, 9), d = r.nonzero(-9, 9);
        const p = a - c, q = b - d;
        return {
          q: "$(" + T(a, "x", true) + T(b) + ") - (" + T(c, "x", true) + T(d) + ")$를 간단히 하면 $px + q$이다. $p + q$의 값을 구하시오.",
          answer: String(p + q),
          sol: "$" + T(a - c, "x", true) + (q ? T(q) : "") + "$이므로 $p = " + p + "$, $q = " + q + "$, $p + q = " + (p + q) + "$",
        };
      },
    },
    {
      id: "m2-system", grade: "중2", unit: "연립방정식", type: "연립방정식 풀기", level: 2,
      gen(r) {
        const x = r.nonzero(-6, 6), y = r.nonzero(-6, 6);
        let a = r.nonzero(1, 5), b = r.nonzero(-5, 5), c = r.nonzero(1, 4), d = r.nonzero(-4, 4);
        while (a * d - b * c === 0) d = r.nonzero(-4, 4);
        return {
          q: "연립방정식 $" + T(a, "x", true) + T(b, "y") + " = " + (a * x + b * y) + "$, $" + T(c, "x", true) + T(d, "y") + " = " + (c * x + d * y) + "$의 해를 $x = p$, $y = q$라 할 때, $p \\times q$의 값을 구하시오.",
          answer: String(x * y),
          sol: "가감법으로 풀면 $x = " + x + "$, $y = " + y + "$이므로 $pq = " + x * y + "$",
        };
      },
    },
    {
      id: "m2-ineq", grade: "중2", unit: "일차부등식", type: "부등식을 만족하는 정수", level: 2,
      gen(r) {
        const a = r.int(2, 7), b = r.int(-12, 12), k = r.int(-6, 9);
        // ax + b < c, c = a*k + b + t (1 <= t <= a) 이면 x < k + t/a 이고 가장 큰 정수는 k (t = a이면 k)
        const t = r.int(1, a);
        const c = a * k + b + t;
        const ans = t === a ? k : k;
        return {
          q: "일차부등식 $" + a + "x" + (b ? T(b) : "") + " < " + c + "$를 만족하는 가장 큰 정수 $x$를 구하시오.",
          answer: String(ans),
          sol: "$" + a + "x < " + (c - b) + "$, $x < " + SN.fracTex(c - b, a) + "$이므로 가장 큰 정수는 $" + ans + "$",
        };
      },
    },
    {
      id: "m2-slope", grade: "중2", unit: "일차함수", type: "두 점을 지나는 직선의 기울기", level: 2,
      gen(r) {
        const m = r.nonzero(-5, 5), x1 = r.int(-5, 5);
        let x2 = r.int(-5, 5);
        while (x2 === x1) x2 = r.int(-5, 5);
        const b = r.int(-8, 8);
        return {
          q: "두 점 $(" + x1 + ", " + (m * x1 + b) + ")$, $(" + x2 + ", " + (m * x2 + b) + ")$을 지나는 직선의 기울기를 구하시오.",
          answer: String(m),
          sol: "$\\frac{" + (m * x2 + b) + " - " + P(m * x1 + b) + "}{" + x2 + " - " + P(x1) + "} = " + m + "$",
        };
      },
    },
    {
      id: "m2-intercept", grade: "중2", unit: "일차함수", type: "y절편 구하기", level: 2, mc: true,
      gen(r) {
        const a = r.nonzero(-5, 5), p = r.nonzero(-4, 4), b = r.int(-9, 9);
        const q = a * p + b;
        const ch = choices(r, b, [q, q + a * p, -b, b + a, b - a, a * p]);
        return {
          q: "일차함수 $y = " + T(a, "x", true) + " + b$의 그래프가 점 $(" + p + ", " + q + ")$을 지날 때, 상수 $b$의 값은?",
          answer: ch.answer, choices: ch.list, value: b,
          sol: "$" + q + " = " + a + " \\times " + P(p) + " + b$이므로 $b = " + b + "$",
        };
      },
    },
    {
      id: "m2-animals", grade: "중2", unit: "연립방정식", type: "연립방정식의 활용", level: 3,
      gen(r) {
        const chick = r.int(3, 20), rabbit = r.int(3, 20);
        return {
          q: "닭과 토끼가 모두 $" + (chick + rabbit) + "$마리 있고, 다리 수의 합은 $" + (2 * chick + 4 * rabbit) + "$개이다. 토끼는 몇 마리인지 구하시오.",
          answer: String(rabbit),
          sol: "닭 $x$, 토끼 $y$라 하면 $x + y = " + (chick + rabbit) + "$, $2x + 4y = " + (2 * chick + 4 * rabbit) + "$. 풀면 $y = " + rabbit + "$",
        };
      },
    },
    // ───────── 중3 ─────────
    {
      id: "m3-sqrt", grade: "중3", unit: "제곱근과 실수", type: "근호 안을 간단히", level: 1, mc: true,
      gen(r) {
        const k = r.int(2, 9), b = r.pick([2, 3, 5, 6, 7]);
        const ch = choices(r, k, [k * k, b, k + 1, k - 1, k * b]);
        return {
          q: "$\\sqrt{" + k * k * b + "} = k\\sqrt{" + b + "}$일 때, 자연수 $k$의 값은?",
          answer: ch.answer, choices: ch.list, value: k,
          sol: "$" + k * k * b + " = " + k + "^2 \\times " + b + "$이므로 $k = " + k + "$",
        };
      },
    },
    {
      id: "m3-sqrtmul", grade: "중3", unit: "제곱근과 실수", type: "제곱근의 곱셈", level: 1,
      gen(r) {
        const base = r.pick([2, 3, 5, 6, 7]), m = r.int(1, 5), n = r.int(2, 6);
        const a = base * m * m, b = base * n * n;
        return {
          q: "$\\sqrt{" + a + "} \\times \\sqrt{" + b + "}$을 계산하시오.",
          answer: String(base * m * n),
          sol: "$\\sqrt{" + a * b + "} = " + base * m * n + "$",
        };
      },
    },
    {
      id: "m3-factor", grade: "중3", unit: "다항식의 곱셈과 인수분해", type: "인수분해", level: 2,
      gen(r) {
        let a = r.nonzero(-9, 9), b = r.nonzero(-9, 9);
        while (a === b) b = r.nonzero(-9, 9);
        const hi = Math.max(a, b), lo = Math.min(a, b);
        return {
          q: "$x^2" + T(a + b, "x") + T(a * b) + "$을 인수분해하면 $(x + a)(x + b)$이다. $a > b$일 때 $a - b$의 값을 구하시오.",
          answer: String(hi - lo),
          sol: "합이 $" + (a + b) + "$, 곱이 $" + a * b + "$인 두 수는 $" + hi + "$, $" + lo + "$이므로 $a - b = " + (hi - lo) + "$",
        };
      },
    },
    {
      id: "m3-quad", grade: "중3", unit: "이차방정식", type: "이차방정식의 해", level: 2,
      gen(r) {
        let p = r.int(-9, 9), q = r.int(-9, 9);
        while (p === q) q = r.int(-9, 9);
        return {
          q: "이차방정식 $x^2" + T(-(p + q), "x") + T(p * q) + " = 0$의 두 근 중 큰 근을 구하시오.",
          answer: String(Math.max(p, q)),
          sol: "$(x" + T(-p) + ")(x" + T(-q) + ") = 0$이므로 $x = " + p + "$ 또는 $x = " + q + "$",
        };
      },
    },
    {
      id: "m3-double", grade: "중3", unit: "이차방정식", type: "중근을 가질 조건", level: 3,
      gen(r) {
        const h = r.nonzero(-7, 7);
        return {
          q: "이차방정식 $x^2" + T(2 * h, "x") + " + k = 0$이 중근을 가질 때, 상수 $k$의 값을 구하시오.",
          answer: String(h * h),
          sol: "$(x" + T(h) + ")^2 = 0$ 꼴이어야 하므로 $k = " + h * h + "$",
        };
      },
    },
    {
      id: "m3-vertex", grade: "중3", unit: "이차함수", type: "꼭짓점의 좌표", level: 3,
      gen(r) {
        const p = r.nonzero(-5, 5), q = r.int(-9, 9);
        return {
          q: "이차함수 $y = x^2" + T(-2 * p, "x") + (p * p + q ? T(p * p + q) : "") + "$의 그래프의 꼭짓점의 $y$좌표를 구하시오.",
          answer: String(q),
          sol: "$y = (x" + T(-p) + ")^2" + (q ? T(q) : "") + "$이므로 꼭짓점은 $(" + p + ", " + q + ")$",
        };
      },
    },
    {
      id: "m3-pyth", grade: "중3", unit: "피타고라스 정리", type: "빗변의 길이", level: 1, mc: true,
      gen(r) {
        const t = r.pick([[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]]);
        const k = t[0] === 3 ? r.int(1, 4) : 1;
        const a = t[0] * k, b = t[1] * k, c = t[2] * k;
        const ch = choices(r, c, [a + b, c + 1, c - 1, b + 1, c + 2]);
        return {
          q: "직각을 낀 두 변의 길이가 $" + a + "$, $" + b + "$인 직각삼각형의 빗변의 길이는?",
          answer: ch.answer, choices: ch.list, value: c,
          sol: "$\\sqrt{" + a + "^2 + " + b + "^2} = \\sqrt{" + c * c + "} = " + c + "$",
        };
      },
    },
  ];

  const byId = {};
  TEMPLATES.forEach(function (t) { byId[t.id] = t; });

  SN.bank = {
    templates: TEMPLATES,
    get(id) { return byId[id]; },
    grades() { return ["중1", "중2", "중3"]; },
    units(grade) {
      const out = [];
      TEMPLATES.forEach(function (t) {
        if (t.grade === grade && out.indexOf(t.unit) === -1) out.push(t.unit);
      });
      return out;
    },
    // 템플릿 id + seed → 문제 인스턴스
    make(tid, seed) {
      const t = byId[tid];
      if (!t) return null;
      const p = t.gen(SN.rng(seed));
      p.tid = tid;
      p.seed = seed;
      p.grade = t.grade;
      p.unit = t.unit;
      p.type = t.type;
      p.level = t.level;
      return p;
    },
    // 쌍둥이: 같은 템플릿, 결정적으로 다른 seed
    twinSeed(seed, n) {
      return ((seed * 31 + 7919 * (n || 1)) % 2147483646) + 1;
    },
    // 조건으로 문항 고르기
    pick(opts) {
      const pool = TEMPLATES.filter(function (t) {
        if (opts.units && opts.units.length && opts.units.indexOf(t.grade + "|" + t.unit) === -1) return false;
        if (opts.levels && opts.levels.length && opts.levels.indexOf(t.level) === -1) return false;
        if (opts.format === "mc" && !t.mc) return false;
        if (opts.format === "short" && t.mc) return false;
        return true;
      });
      if (!pool.length) return [];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const items = [];
      for (let i = 0; i < opts.count; i++) {
        items.push({ tid: pool[i % pool.length].id, seed: SN.newSeed() });
      }
      // 섞되, 학년-단원 순으로 정렬해 시험지처럼 보이게
      const order = TEMPLATES.map(function (t) { return t.id; });
      items.sort(function (a, b) { return order.indexOf(a.tid) - order.indexOf(b.tid); });
      return items;
    },
  };
})();
