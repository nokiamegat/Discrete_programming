function gcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { let t = b; b = a % b; a = t; }
  return a || 1;
}

function F(n, d = 1) {
  if (d < 0) { n = -n; d = -d; }
  if (n === 0) return { n: 0, d: 1 };
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

const addF = (a, b) => F(a.n * b.d + b.n * a.d, a.d * b.d);
const subF = (a, b) => F(a.n * b.d - b.n * a.d, a.d * b.d);
const mulF = (a, b) => F(a.n * b.n, a.d * b.d);
const divF = (a, b) => F(a.n * b.d, a.d * b.n);

const strF = (a) => {
  if (a.d === 1) return `${a.n}`;
  const sign = a.n < 0 ? "−" : "";
  return `${sign}<span class="frac-inline"><span>${Math.abs(a.n)}</span><span>${a.d}</span></span>`;
};

function parseF(val) {
  const s = String(val || "").trim().replace(",", ".");
  if (!s) return F(0, 1);
  if (s.includes("/")) {
    const p = s.split("/");
    return F(parseInt(p[0], 10) || 0, parseInt(p[1], 10) || 1);
  }
  if (s.includes(".")) {
    const dec = s.split(".")[1].length;
    const mult = Math.pow(10, dec);
    return F(Math.round(parseFloat(s) * mult), mult);
  }
  return F(parseInt(s, 10) || 0, 1);
}

function formatLinearExpr(coeffs, names) {
  let parts = [];
  coeffs.forEach((v, idx) => {
    if (v.n === 0) return;
    const sign = v.n < 0 ? "-" : "+";
    const absV = F(Math.abs(v.n), v.d);
    const coefStr = (absV.n === 1 && absV.d === 1)
      ? ""
      : (absV.d === 1 ? `${absV.n}` : `${strF(absV)} `);
    parts.push({ sign, term: `${coefStr}${names[idx]}` });
  });
  if (parts.length === 0) return "0";
  return parts.map((p, i) => (i === 0 ? (p.sign === "-" ? "-" : "") : ` ${p.sign} `) + p.term).join("");
}
function buildInputs(shouldSave = true) {
  const saved = { c: {}, d: {}, a: {}, b: {} };
  const oldC0 = document.getElementById("c0");
  const oldD0 = document.getElementById("d0");
  if (oldC0) saved.c0 = oldC0.value;
  if (oldD0) saved.d0 = oldD0.value;

  document.querySelectorAll("#inputArea input").forEach(el => {
    if (el.id.startsWith("c_")) saved.c[el.id] = el.value;
    else if (el.id.startsWith("d_")) saved.d[el.id] = el.value;
    else if (el.id.startsWith("a_")) saved.a[el.id] = el.value;
    else if (el.id.startsWith("b_")) saved.b[el.id] = el.value;
  });

  const n = parseInt(document.getElementById("numVars").value, 10) || 2;
  const m = parseInt(document.getElementById("numCons").value, 10) || 2;

  let html = `<div class="math-block"><strong>Целевая функция:</strong><br><br>`;
  html += `<div class="row-expr"><span>Z = </span><div class="fraction"><div class="num">`;
  for (let j = 0; j < n; j++) {
    html += `<input type="text" id="c_${j}" value="${saved.c[`c_${j}`] || ""}" placeholder="0"> <span>x<sub>${j + 1}</sub></span> + `;
  }
  html += `<input type="text" id="c0" value="${saved.c0 || ""}" placeholder="0"></div><div>`;
  for (let j = 0; j < n; j++) {
    html += `<input type="text" id="d_${j}" value="${saved.d[`d_${j}`] || ""}" placeholder="0"> <span>x<sub>${j + 1}</sub></span> + `;
  }
  html += `<input type="text" id="d0" value="${saved.d0 || ""}" placeholder="0"></div></div></div></div>`;

  html += `<div class="math-block"><strong>Система ограничений (x<sub>j</sub> ≥ 0):</strong>`;
  for (let i = 0; i < m; i++) {
    html += `<div class="row-expr">`;
    for (let j = 0; j < n; j++) {
      html += `<input type="text" id="a_${i}_${j}" value="${saved.a[`a_${i}_${j}`] || ""}" placeholder="0"> <span>x<sub>${j + 1}</sub></span>`;
      if (j < n - 1) html += ` <span>+</span> `;
    }
    html += ` <span>=</span> `;
    html += `<input type="text" id="b_${i}" value="${saved.b[`b_${i}`] || ""}" placeholder="0"></div>`;
  }
  html += `</div>`;

  document.getElementById("inputArea").innerHTML = html;
  if (shouldSave) saveState();
}
function saveState() {
  const data = {
    n: document.getElementById("numVars").value,
    m: document.getElementById("numCons").value,
    solved: document.getElementById("outputCard").style.display === "block",
    fields: {}
  };
  document.querySelectorAll("#inputArea input").forEach(el => {
    data.fields[el.id] = el.value;
  });
  localStorage.setItem("flp_saved_task", JSON.stringify(data));
}

function loadState() {
  const raw = localStorage.getItem("flp_saved_task");
  if (!raw) {
    buildInputs(false);
    return;
  }
  try {
    const data = JSON.parse(raw);
    if (data.n) document.getElementById("numVars").value = data.n;
    if (data.m) document.getElementById("numCons").value = data.m;
    buildInputs(false);
    if (data.fields) {
      Object.entries(data.fields).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el) el.value = val;
      });
    }
    if (data.solved) solveFLP();
  } catch (e) {
    buildInputs(false);
  }
}

function clearInputs() {
  document.querySelectorAll("#inputArea input").forEach(inp => inp.value = "");
  document.getElementById("outputCard").style.display = "none";
  localStorage.removeItem("flp_saved_task");
}
function solveFLP() {
  const nOrig = parseInt(document.getElementById("numVars").value, 10) || 2;
  const mOrig = parseInt(document.getElementById("numCons").value, 10) || 2;

  let c = [], d = [];
  for (let j = 0; j < nOrig; j++) {
    c.push(parseF(document.getElementById(`c_${j}`).value));
    d.push(parseF(document.getElementById(`d_${j}`).value));
  }
  const c0 = parseF(document.getElementById("c0").value);
  const d0 = parseF(document.getElementById("d0").value);

  let A = [], b = [], signs = [];
  for (let i = 0; i < mOrig; i++) {
    let row = [];
    for (let j = 0; j < nOrig; j++) {
      row.push(parseF(document.getElementById(`a_${i}_${j}`).value));
    }
    A.push(row);
    b.push(parseF(document.getElementById(`b_${i}`).value));
    signs.push("=");
  }

  let totalX = nOrig;
  for (let i = 0; i < mOrig; i++) {
    if (signs[i] === "<=" || signs[i] === ">=") {
      const dir = signs[i] === "<=" ? F(1) : F(-1);
      for (let r = 0; r < mOrig; r++) A[r].push(r === i ? dir : F(0));
      c.push(F(0));
      d.push(F(0));
      totalX++;
    }
  }

  const numVarsLP = totalX + 1;
  const xNames = Array.from({ length: totalX }, (_, idx) => `x<sub>${idx + 1}</sub>`);
  const xyNames = Array.from({ length: totalX }, (_, idx) => `x<sub>${idx + 1}</sub>y<sub>0</sub>`);
  const objLP = [c0, ...c];

  const denomXStr = formatLinearExpr([...d, d0], [...xNames, ""]);
  const denomYStr = formatLinearExpr([...d, d0], [...xyNames, "y<sub>0</sub>"]);

    let out = `<h3>1. Замена переменных и переход к задаче ЛП</h3>`;
  out += `<div class="math-block">`;
  out += `<div class="row-expr" style="margin-bottom: 14px;">
    <span>Пусть &nbsp;</span>
    <div class="fraction">
      <div class="num">1</div>
      <div>${denomXStr}</div>
    </div>
    <span>&nbsp; = y<sub>0</sub> &nbsp;⇒&nbsp; ${denomYStr} = 1, &nbsp;&nbsp; x<sub>j</sub>·y<sub>0</sub> = y<sub>j</sub> &nbsp;(j = 1..${totalX})</span>
  </div>`;

  out += `<div class="sys-wrap"><svg class="sys-brace" viewBox="0 0 16 100" preserveAspectRatio="none"><path d="M14 2 C7 2 8 10 8 20 L8 42 C8 47 4 50 1 50 C4 50 8 53 8 58 L8 80 C8 90 7 98 14 98" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><div class="sys-rows">`;
  for (let i = 0; i < mOrig; i++) {
    const lhsStr = formatLinearExpr(A[i], xyNames);
    const rhsStr = b[i].n === 0
      ? "0"
      : `${b[i].d === 1 && Math.abs(b[i].n) === 1 ? (b[i].n < 0 ? "-" : "") : strF(b[i]) + " "}y<sub>0</sub>`;
    out += `<div>${lhsStr} = ${rhsStr}</div>`;
  }
  out += `<div>${denomYStr} = 1</div></div></div>`;
  let lpRows = [], lpRhs = [];
  for (let i = 0; i < mOrig; i++) {
    lpRows.push([F(-b[i].n, b[i].d), ...A[i]]);
    lpRhs.push(F(0));
  }
  lpRows.push([d0, ...d]);
  lpRhs.push(F(1));

  out += `<div style="margin-top: 12px;"><strong>Матрица системы:</strong></div><table><tbody>`;
  for (let r = 0; r < lpRows.length; r++) {
    out += `<tr>`;
    for (let col = 0; col < numVarsLP; col++) out += `<td>${strF(lpRows[r][col])}</td>`;
    out += `<td><strong>${strF(lpRhs[r])}</strong></td></tr>`;
  }
  out += `</tbody></table></div>`;

  const mLP = lpRows.length;
  let basis = new Array(mLP).fill(-1);
  for (let col = 1; col < numVarsLP; col++) {
    let oneRow = -1, valid = true;
    for (let r = 0; r < mLP; r++) {
      if (lpRows[r][col].n === 1 && lpRows[r][col].d === 1) {
        if (oneRow === -1) oneRow = r;
        else valid = false;
      } else if (lpRows[r][col].n !== 0) {
        valid = false;
      }
    }
    if (valid && oneRow !== -1 && basis[oneRow] === -1) basis[oneRow] = col;
  }

  let totalCols = numVarsLP;
  let costNum = [...objLP];
  let costM = Array.from({ length: numVarsLP }, () => F(0));
  for (let r = 0; r < mLP; r++) {
    if (basis[r] === -1) {
      for (let i = 0; i < mLP; i++) lpRows[i].push(i === r ? F(1) : F(0));
      basis[r] = totalCols;
      costNum.push(F(0));
      costM.push(F(-1));
      totalCols++;
    }
  }

  const colNames = Array.from({ length: totalCols }, (_, idx) => `A<sub>${idx}</sub>`);
  const fmtCellM = (nF, mF) => {
    if (mF.n === 0) return strF(nF);
    const mAbs = F(Math.abs(mF.n), mF.d);
    const mPart = (mAbs.n === 1 && mAbs.d === 1 ? "" : strF(mAbs)) + "M";
    if (nF.n === 0) return (mF.n < 0 ? "−" : "") + mPart;
    return `${strF(nF)} ${mF.n < 0 ? "−" : "+"} ${mPart}`;
  };
  const cVecStr = costNum.map((val, idx) => fmtCellM(val, costM[idx])).join(", ");

  let iter = 0, maxIter = 50, status = "optimal";
  let tablesHtml = `<h3>2. Симплекс-таблицы</h3>`;
  tablesHtml += `<div class="math-block">C = (${cVecStr})</div>`;
  while (iter < maxIter) {
    const hasArtInBasis = basis.some(b => b >= numVarsLP);
    const activeCols = hasArtInBasis ? totalCols : numVarsLP;

    let deltaNum = [], deltaM = [];
    let zValNum = F(0), zValM = F(0);

    for (let r = 0; r < mLP; r++) {
      const bIdx = basis[r];
      zValNum = addF(zValNum, mulF(costNum[bIdx], lpRhs[r]));
      zValM = addF(zValM, mulF(costM[bIdx], lpRhs[r]));
    }
    for (let col = 0; col < activeCols; col++) {
      let sNum = F(0), sM = F(0);
      for (let r = 0; r < mLP; r++) {
        const bIdx = basis[r];
        sNum = addF(sNum, mulF(costNum[bIdx], lpRows[r][col]));
        sM = addF(sM, mulF(costM[bIdx], lpRows[r][col]));
      }
      deltaNum.push(subF(sNum, costNum[col]));
      deltaM.push(subF(sM, costM[col]));
    }

    let enterCol = -1, leaveRow = -1;
    if (hasArtInBasis) {
      for (let col = 0; col < activeCols; col++) {
        if (deltaM[col].n < 0) {
          let minRatio = null, candRow = -1;
          for (let r = 0; r < mLP; r++) {
            if (lpRows[r][col].n > 0) {
              const ratio = divF(lpRhs[r], lpRows[r][col]);
              if (minRatio === null || ratio.n * minRatio.d < minRatio.n * ratio.d) {
                minRatio = ratio; candRow = r;
              }
            }
          }
          if (candRow !== -1 && basis[candRow] >= numVarsLP) {
            enterCol = col; leaveRow = candRow; break;
          }
        }
      }
    }

    if (enterCol === -1) {
      let minM = F(0), minNum = F(0);
      for (let col = 0; col < activeCols; col++) {
        const dM = deltaM[col], dN = deltaNum[col];
        const isBetterM = dM.n * minM.d < minM.n * dM.d;
        const isEqualM = dM.n * minM.d === minM.n * dM.d;
        const isBetterN = dN.n * minNum.d < minNum.n * dN.d;
        if (isBetterM || (isEqualM && isBetterN)) {
          minM = dM; minNum = dN; enterCol = col;
        }
      }
      if (enterCol !== -1) {
        let minRatio = null;
        for (let r = 0; r < mLP; r++) {
          if (lpRows[r][enterCol].n > 0) {
            const ratio = divF(lpRhs[r], lpRows[r][enterCol]);
            if (minRatio === null || ratio.n * minRatio.d < minRatio.n * ratio.d) {
              minRatio = ratio; leaveRow = r;
            }
          }
        }
        if (leaveRow === -1) status = "unbounded";
      }
    }
    tablesHtml += `<div><strong>Итерация ${iter + 1}</strong></div><table><thead><tr><th>Б</th><th>C<sub>б</sub></th><th>B</th>`;
    for (let col = 0; col < activeCols; col++) tablesHtml += `<th>${colNames[col]}</th>`;
    tablesHtml += `</tr></thead><tbody>`;

    for (let r = 0; r < mLP; r++) {
      const bIdx = basis[r];
      tablesHtml += `<tr><td><strong>${colNames[bIdx]}</strong></td><td>${fmtCellM(costNum[bIdx], costM[bIdx])}</td><td>${strF(lpRhs[r])}</td>`;
      for (let col = 0; col < activeCols; col++) {
        const isPivot = r === leaveRow && col === enterCol;
        tablesHtml += `<td class="${isPivot ? "pivot" : ""}">${strF(lpRows[r][col])}</td>`;
      }
      tablesHtml += `</tr>`;
    }

    const deltaLabel = hasArtInBasis ? "Δ''<sub>j</sub>" : "Δ<sub>j</sub>";
    const zDisplay = hasArtInBasis ? strF(zValM) : strF(zValNum);
    tablesHtml += `<tr><td colspan="2"><strong>${deltaLabel}</strong></td><td>${zDisplay}</td>`;
    for (let col = 0; col < activeCols; col++) {
      tablesHtml += `<td>${hasArtInBasis ? strF(deltaM[col]) : strF(deltaNum[col])}</td>`;
    }
    tablesHtml += `</tr></tbody></table>`;

    if (enterCol === -1 || status === "unbounded") break;

    const pivotVal = lpRows[leaveRow][enterCol];
    for (let col = 0; col < totalCols; col++) lpRows[leaveRow][col] = divF(lpRows[leaveRow][col], pivotVal);
    lpRhs[leaveRow] = divF(lpRhs[leaveRow], pivotVal);

    for (let r = 0; r < mLP; r++) {
      if (r === leaveRow) continue;
      const factor = lpRows[r][enterCol];
      for (let col = 0; col < totalCols; col++) {
        lpRows[r][col] = subF(lpRows[r][col], mulF(factor, lpRows[leaveRow][col]));
      }
      lpRhs[r] = subF(lpRhs[r], mulF(factor, lpRhs[leaveRow]));
    }
    basis[leaveRow] = enterCol;
    iter++;
  }

  out += tablesHtml;
  if (status === "unbounded") {
    out += `<div class="error-box">Целевая функция не ограничена сверху.</div>`;
  } else {
    let sol = Array.from({ length: totalCols }, () => F(0));
    for (let r = 0; r < mLP; r++) sol[basis[r]] = lpRhs[r];

    let infeasible = false;
    for (let col = numVarsLP; col < totalCols; col++) {
      if (sol[col].n > 0) infeasible = true;
    }

    if (infeasible) {
      out += `<div class="error-box">Система ограничений несовместна (в оптимальном базисе остались искусственные переменные).</div>`;
    } else if (sol[0].n <= 0) {
      out += `<div class="error-box">Получено y<sub>0</sub>* = 0. Область допустимых решений не ограничена, максимум достигается в бесконечно удаленных точках.</div>`;
    } else {
      const y0 = sol[0];
      let xVec = [], iVec = [];
      for (let j = 0; j <= nOrig; j++) iVec.push(strF(sol[j]));
      for (let j = 1; j <= nOrig; j++) xVec.push(strF(divF(sol[j], y0)));

      let numZ = c0, denZ = d0;
      for (let j = 0; j < nOrig; j++) {
        const xj = divF(sol[j + 1], y0);
        numZ = addF(numZ, mulF(c[j], xj));
        denZ = addF(denZ, mulF(d[j], xj));
      }
      const zMax = divF(numZ, denZ);

            out += `<h3>Ответ</h3>`;
      out += `<div class="result-box">
        <div>I* = (${iVec.join(", &nbsp;")})</div>
        <div style="margin-top: 8px;">x* = (${xVec.join(", &nbsp;")})</div>
        <div style="margin-top: 8px;">Z<sub>max</sub> = ${strF(zMax)}</div>
      </div>`;
    }
  }

  document.getElementById("outputArea").innerHTML = out;
  document.getElementById("outputCard").style.display = "block";
  saveState();
}

document.getElementById("inputArea").addEventListener("input", saveState);
document.getElementById("inputArea").addEventListener("change", saveState);
loadState();
