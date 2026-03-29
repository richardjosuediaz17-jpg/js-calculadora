    'use strict';
 
/* ──────────────────────────────────────────────
   MÓDULO: TAB NAVIGATION
   ────────────────────────────────────────────── */
const Tabs = (() => {
  const tabs   = document.querySelectorAll('.tab');
  const panels = {
    standard:   document.getElementById('panel-standard'),
    scientific: document.getElementById('panel-scientific'),
    converter:  document.getElementById('panel-converter'),
    financial:  document.getElementById('panel-financial'),
  };
 
  function activate(mode) {
    tabs.forEach(t => {
      const isActive = t.dataset.mode === mode;
      t.classList.toggle('tab--active', isActive);
      t.setAttribute('aria-selected', String(isActive));
    });
    Object.entries(panels).forEach(([key, el]) => {
      el.classList.toggle('panel--hidden', key !== mode);
    });
    document.documentElement.dataset.mode = mode;
  }
 
  tabs.forEach(tab => tab.addEventListener('click', () => activate(tab.dataset.mode)));
  return { activate };
})();
 
 
/* ──────────────────────────────────────────────
   MÓDULO: HISTORIAL
   ────────────────────────────────────────────── */
const History = (() => {
  const list = document.getElementById('history-list');
  let records = [];
 
  function add(expression, result) {
    records.unshift({ expression, result });
    if (records.length > 30) records.pop();
    render();
  }
 
  function render() {
    if (!records.length) {
      list.innerHTML = '<li class="history-empty">Sin cálculos aún</li>';
      return;
    }
    list.innerHTML = records.map((r, i) => `
      <li class="history-item" data-index="${i}" tabindex="0"
          title="Usar resultado: ${r.result}"
          aria-label="${r.expression} = ${r.result}">
        <span class="history-item__expr">${r.expression}</span>
        <span class="history-item__result">${r.result}</span>
      </li>`).join('');
 
    list.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', () => {
        const rec = records[item.dataset.index];
        Standard.setFromHistory(rec.result);
      });
      item.addEventListener('keypress', e => {
        if (e.key === 'Enter') item.click();
      });
    });
  }
 
  document.getElementById('clear-history').addEventListener('click', () => {
    records = [];
    render();
  });
 
  return { add };
})();
 
 
/* ──────────────────────────────────────────────
   UTILIDADES COMUNES
   ────────────────────────────────────────────── */
function formatNum(n) {
  if (!isFinite(n)) return String(n);
  // Usa notación exponencial solo para números muy grandes/pequeños
  if (Math.abs(n) >= 1e12 || (Math.abs(n) < 1e-9 && n !== 0)) {
    return n.toExponential(6);
  }
  // Redondear punto flotante
  const rounded = parseFloat(n.toPrecision(12));
  return String(rounded);
}
 
function rippleEffect(btn) {
  const r = document.createElement('span');
  r.className = 'ripple';
  const rect = btn.getBoundingClientRect();
  r.style.left = (rect.width  / 2) + 'px';
  r.style.top  = (rect.height / 2) + 'px';
  btn.style.position = 'relative';
  btn.style.overflow = 'hidden';
  btn.appendChild(r);
  r.addEventListener('animationend', () => r.remove());
}
 
 
/* ──────────────────────────────────────────────
   MÓDULO: CALCULADORA ESTÁNDAR
   ────────────────────────────────────────────── */
const Standard = (() => {
  // Estado
  let current     = '0';
  let previous    = '';
  let operator    = null;
  let freshResult = false;
  let memory      = 0;
 
  // Elementos
  const mainEl   = document.getElementById('main-display');
  const histEl   = document.getElementById('history');
  const exprEl   = document.getElementById('expression');
  const memBadge = document.getElementById('memory-badge');
  const keypad   = document.getElementById('keypad-standard');
 
  // ── Renderizado ──
  function updateDisplay(highlight = false) {
    mainEl.textContent = current;
    mainEl.classList.toggle('display__main--amber', highlight);
    mainEl.classList.toggle('display__main--error', current === 'Error' || current === 'Infinito');
  }
 
  function setExpr(txt) { exprEl.textContent = txt; }
  function setHist(txt) { histEl.textContent = txt; }
 
  // ── Dígito ──
  function appendDigit(d) {
    if (freshResult) { current = d; freshResult = false; }
    else if (current === '0' && d !== '.') current = d;
    else if (d === '.' && current.includes('.')) return;
    else current += d;
    if (current.length > 15) return; // límite
    updateDisplay();
  }
 
  // ── Operador ──
  function setOperator(op) {
    if (operator && !freshResult) compute(false);
    previous = current;
    operator = op;
    freshResult = true;
    setExpr(`${previous} ${op}`);
    updateDisplay(true);
  }
 
  // ── Compute ──
  function compute(final = true) {
    if (!operator || previous === '') return;
    const a = parseFloat(previous);
    const b = parseFloat(current);
    let result;
    switch (operator) {
      case '+': result = a + b; break;
      case '−': result = a - b; break;
      case '×': result = a * b; break;
      case '÷': result = b === 0 ? Infinity : a / b; break;
      default:  return;
    }
 
    const expr = `${previous} ${operator} ${current}`;
    const res  = isFinite(result) ? formatNum(result) : (result > 0 ? 'Infinito' : 'Error');
 
    if (final) {
      History.add(expr, res);
      setHist(`${expr} =`);
      setExpr('');
    }
 
    current     = res;
    previous    = '';
    operator    = null;
    freshResult = true;
    updateDisplay(final);
  }
 
  // ── Acciones especiales ──
  function clearAll() {
    current = '0'; previous = ''; operator = null; freshResult = false;
    setExpr(''); setHist('');
    updateDisplay();
  }
 
  function toggleSign() {
    if (current === '0' || current === 'Error') return;
    current = current.startsWith('-') ? current.slice(1) : '-' + current;
    updateDisplay();
  }
 
  function percent() {
    const n = parseFloat(current);
    if (isNaN(n)) return;
    current = formatNum(n / 100);
    updateDisplay();
  }
 
  function backspace() {
    if (freshResult || current === 'Error') { clearAll(); return; }
    current = current.length > 1 ? current.slice(0, -1) : '0';
    updateDisplay();
  }
 
  // ── Memoria ──
  function memRecall()  { current = formatNum(memory); freshResult = true; updateDisplay(); }
  function memClear()   { memory = 0; memBadge.hidden = true; }
  function memAdd()     { memory += parseFloat(current) || 0; memBadge.hidden = false; }
  function memSub()     { memory -= parseFloat(current) || 0; memBadge.hidden = memory === 0; }
 
  // ── API pública ──
  function setFromHistory(val) { current = val; freshResult = true; updateDisplay(); }
 
  // ── Eventos ──
  keypad.addEventListener('click', e => {
    const btn = e.target.closest('.btn');
    if (!btn) return;
    rippleEffect(btn);
 
    const action = btn.dataset.action;
    const value  = btn.dataset.value;
 
    switch (action) {
      case 'digit':          appendDigit(value); break;
      case 'decimal':        appendDigit('.'); break;
      case 'operator':       setOperator(value); break;
      case 'equals':         compute(); break;
      case 'clear-all':      clearAll(); break;
      case 'toggle-sign':    toggleSign(); break;
      case 'percent':        percent(); break;
      case 'backspace':      backspace(); break;
      case 'memory-recall':  memRecall(); break;
      case 'memory-clear':   memClear(); break;
      case 'memory-add':     memAdd(); break;
      case 'memory-sub':     memSub(); break;
    }
  });
 
  // ── Teclado físico ──
  document.addEventListener('keydown', e => {
    if (document.documentElement.dataset.mode !== 'standard') return;
    const map = {
      '0':'0','1':'1','2':'2','3':'3','4':'4',
      '5':'5','6':'6','7':'7','8':'8','9':'9',
      '.':'.', ',':'.',
      '+':'+', '-':'−', '*':'×', '/':'÷',
      'Enter':'=', '=':'=',
      'Backspace':'⌫', 'Escape':'AC', '%':'%',
    };
    const key = map[e.key];
    if (!key) return;
    e.preventDefault();
    if ('0123456789.'.includes(key)) appendDigit(key);
    else if (['+','−','×','÷'].includes(key)) setOperator(key);
    else if (key === '=') compute();
    else if (key === '⌫') backspace();
    else if (key === 'AC') clearAll();
    else if (key === '%') percent();
  });
 
  return { setFromHistory };
})();
 
 
/* ──────────────────────────────────────────────
   MÓDULO: CALCULADORA CIENTÍFICA
   ────────────────────────────────────────────── */
const Scientific = (() => {
  let current     = '0';
  let previous    = '';
  let operator    = null;
  let freshResult = false;
  let angleMode   = 'deg'; // 'deg' | 'rad'
  let parenDepth  = 0;
  let expression  = ''; // expresión completa editable
 
  const mainEl  = document.getElementById('sci-display');
  const histEl  = document.getElementById('sci-history');
  const exprEl  = document.getElementById('sci-expression');
  const keypad  = document.getElementById('keypad-scientific');
 
  function toRad(x) { return angleMode === 'deg' ? x * Math.PI / 180 : x; }
 
  function updateDisplay(highlight = false) {
    mainEl.textContent = current;
    mainEl.classList.toggle('display__main--amber', highlight);
    mainEl.classList.toggle('display__main--error', current === 'Error' || current === 'Infinito');
  }
  function setExpr(txt) { exprEl.textContent = txt; }
  function setHist(txt) { histEl.textContent = txt; }
 
  function appendDigit(d) {
    if (freshResult) { current = d; freshResult = false; expression = d; }
    else if (current === '0' && d !== '.') { current = d; expression += d; }
    else if (d === '.' && current.includes('.')) return;
    else { current += d; expression += d; }
    updateDisplay();
    setExpr(expression);
  }
 
  function setOperator(op) {
    if (operator && !freshResult) compute(false);
    previous = current;
    operator = op;
    freshResult = true;
    expression += ` ${op} `;
    setExpr(expression);
    updateDisplay(true);
  }
 
  function compute(final = true) {
    if (!operator || previous === '') return;
    const a = parseFloat(previous);
    const b = parseFloat(current);
    let result;
    switch (operator) {
      case '+':  result = a + b; break;
      case '−':  result = a - b; break;
      case '×':  result = a * b; break;
      case '÷':  result = b === 0 ? Infinity : a / b; break;
      case '^':  result = Math.pow(a, b); break;
      default: return;
    }
 
    const res = isFinite(result) ? formatNum(result) : (result > 0 ? 'Infinito' : 'Error');
    if (final) {
      History.add(expression || `${previous} ${operator} ${current}`, res);
      setHist(`${expression} =`);
      expression = '';
      setExpr('');
    }
    current = res; previous = ''; operator = null; freshResult = true;
    updateDisplay(final);
  }
 
  function applyFunction(fn) {
    const n = parseFloat(current);
    if (isNaN(n)) return;
    let result, label;
 
    switch (fn) {
      case 'sin':   result = Math.sin(toRad(n));     label = `sin(${n})`; break;
      case 'cos':   result = Math.cos(toRad(n));     label = `cos(${n})`; break;
      case 'tan':   result = Math.tan(toRad(n));     label = `tan(${n})`; break;
      case 'asin':  result = Math.asin(n) * (angleMode==='deg'?180/Math.PI:1); label=`asin(${n})`; break;
      case 'acos':  result = Math.acos(n) * (angleMode==='deg'?180/Math.PI:1); label=`acos(${n})`; break;
      case 'atan':  result = Math.atan(n) * (angleMode==='deg'?180/Math.PI:1); label=`atan(${n})`; break;
      case 'log':   result = Math.log10(n); label=`log(${n})`; break;
      case 'ln':    result = Math.log(n);   label=`ln(${n})`;  break;
      case 'sqrt':  result = Math.sqrt(n);  label=`√(${n})`;   break;
      case 'cbrt':  result = Math.cbrt(n);  label=`∛(${n})`;   break;
      case 'pow2':  result = n ** 2;        label=`(${n})²`;   break;
      case 'pow3':  result = n ** 3;        label=`(${n})³`;   break;
      case 'pi':    current = formatNum(Math.PI); freshResult = true; updateDisplay(true); setExpr('π'); return;
      case 'e':     current = formatNum(Math.E);  freshResult = true; updateDisplay(true); setExpr('e'); return;
      case 'inv':   result = 1 / n; label=`1/(${n})`; break;
      case 'abs':   result = Math.abs(n); label=`|${n}|`; break;
      case 'fact':
        result = factorial(Math.round(n));
        label  = `${Math.round(n)}!`;
        break;
      case 'exp':   result = Math.exp(n); label=`e^(${n})`; break;
      case 'open-paren':
        expression += '('; parenDepth++; setExpr(expression); return;
      case 'close-paren':
        if (parenDepth > 0) { expression += ')'; parenDepth--; setExpr(expression); }
        return;
      default: return;
    }
 
    if (!isFinite(result)) { current = 'Error'; }
    else { current = formatNum(result); }
 
    History.add(label, current);
    setHist(`${label} =`);
    expression = current;
    freshResult = true;
    updateDisplay(true);
    setExpr(expression);
  }
 
  function factorial(n) {
    if (n < 0 || n > 170) return Infinity;
    if (n === 0 || n === 1) return 1;
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }
 
  function clearAll() {
    current = '0'; previous = ''; operator = null;
    freshResult = false; parenDepth = 0; expression = '';
    setExpr(''); setHist(''); updateDisplay();
  }
  function toggleSign() {
    if (current === '0') return;
    current = current.startsWith('-') ? current.slice(1) : '-' + current;
    updateDisplay();
  }
  function percent() {
    const n = parseFloat(current);
    if (isNaN(n)) return;
    current = formatNum(n / 100);
    updateDisplay();
  }
  function backspace() {
    if (freshResult || current === 'Error') { clearAll(); return; }
    current = current.length > 1 ? current.slice(0, -1) : '0';
    expression = expression.length > 1 ? expression.slice(0, -1) : '';
    updateDisplay(); setExpr(expression);
  }
 
  // ── Ángulo toggle ──
  document.getElementById('btn-deg').addEventListener('click', () => {
    angleMode = 'deg';
    document.getElementById('btn-deg').classList.add('angle-btn--active');
    document.getElementById('btn-rad').classList.remove('angle-btn--active');
  });
  document.getElementById('btn-rad').addEventListener('click', () => {
    angleMode = 'rad';
    document.getElementById('btn-rad').classList.add('angle-btn--active');
    document.getElementById('btn-deg').classList.remove('angle-btn--active');
  });
 
  // ── Eventos keypad ──
  keypad.addEventListener('click', e => {
    const btn = e.target.closest('.btn, .angle-btn');
    if (!btn || btn.classList.contains('angle-btn')) return;
    rippleEffect(btn);
 
    if (btn.dataset.sci)      { applyFunction(btn.dataset.sci); return; }
    if (btn.dataset.sciDigit) { appendDigit(btn.dataset.sciDigit); return; }
 
    const action = btn.dataset.action;
    const value  = btn.dataset.value;
    switch (action) {
      case 'operator-sci':   setOperator(value); break;
      case 'equals-sci':     compute(); break;
      case 'clear-all-sci':  clearAll(); break;
      case 'toggle-sign-sci':toggleSign(); break;
      case 'percent-sci':    percent(); break;
      case 'backspace-sci':  backspace(); break;
      case 'decimal-sci':    appendDigit('.'); break;
    }
  });
})();
 
 
/* ──────────────────────────────────────────────
   MÓDULO: CONVERSOR DE UNIDADES
   ────────────────────────────────────────────── */
const Converter = (() => {
  const units = {
    length: {
      label: 'Longitud',
      base: 'meter',
      units: {
        meter:      { label: 'Metro (m)',          factor: 1 },
        kilometer:  { label: 'Kilómetro (km)',     factor: 1000 },
        centimeter: { label: 'Centímetro (cm)',    factor: 0.01 },
        millimeter: { label: 'Milímetro (mm)',     factor: 0.001 },
        mile:       { label: 'Milla (mi)',         factor: 1609.344 },
        yard:       { label: 'Yarda (yd)',         factor: 0.9144 },
        foot:       { label: 'Pie (ft)',           factor: 0.3048 },
        inch:       { label: 'Pulgada (in)',       factor: 0.0254 },
        nautical:   { label: 'Milla náutica (nmi)',factor: 1852 },
        lightyear:  { label: 'Año luz',            factor: 9.461e15 },
      }
    },
    weight: {
      label: 'Masa',
      base: 'kilogram',
      units: {
        kilogram:   { label: 'Kilogramo (kg)',  factor: 1 },
        gram:       { label: 'Gramo (g)',       factor: 0.001 },
        milligram:  { label: 'Miligramo (mg)',  factor: 1e-6 },
        ton:        { label: 'Tonelada (t)',    factor: 1000 },
        pound:      { label: 'Libra (lb)',      factor: 0.453592 },
        ounce:      { label: 'Onza (oz)',       factor: 0.0283495 },
        stone:      { label: 'Stone (st)',      factor: 6.35029 },
      }
    },
    temp: {
      label: 'Temperatura',
      base: null, // conversiones especiales
      units: {
        celsius:    { label: 'Celsius (°C)'    },
        fahrenheit: { label: 'Fahrenheit (°F)' },
        kelvin:     { label: 'Kelvin (K)'      },
        rankine:    { label: 'Rankine (°R)'    },
      }
    },
    area: {
      label: 'Área',
      base: 'sqmeter',
      units: {
        sqmeter:    { label: 'Metro² (m²)',       factor: 1 },
        sqkilometer:{ label: 'Kilómetro² (km²)',  factor: 1e6 },
        hectare:    { label: 'Hectárea (ha)',      factor: 10000 },
        sqmile:     { label: 'Milla² (mi²)',      factor: 2589988.11 },
        sqyard:     { label: 'Yarda² (yd²)',      factor: 0.836127 },
        sqfoot:     { label: 'Pie² (ft²)',        factor: 0.092903 },
        acre:       { label: 'Acre (ac)',         factor: 4046.86 },
      }
    },
    volume: {
      label: 'Volumen',
      base: 'liter',
      units: {
        liter:      { label: 'Litro (L)',            factor: 1 },
        milliliter: { label: 'Mililitro (mL)',       factor: 0.001 },
        cubicmeter: { label: 'Metro³ (m³)',          factor: 1000 },
        gallon_us:  { label: 'Galón US',            factor: 3.78541 },
        gallon_uk:  { label: 'Galón UK',            factor: 4.54609 },
        quart:      { label: 'Cuarto (qt)',          factor: 0.946353 },
        pint:       { label: 'Pinta (pt)',           factor: 0.473176 },
        cup:        { label: 'Taza (cup)',           factor: 0.236588 },
        floz:       { label: 'Oz líquida (fl oz)',  factor: 0.0295735 },
      }
    },
    speed: {
      label: 'Velocidad',
      base: 'mps',
      units: {
        mps:  { label: 'Metro/seg (m/s)',  factor: 1 },
        kph:  { label: 'Km/hora (km/h)',  factor: 1/3.6 },
        mph:  { label: 'Milla/hora (mph)',factor: 0.44704 },
        knot: { label: 'Nudo (kn)',       factor: 0.514444 },
        mach: { label: 'Mach',           factor: 343 },
      }
    },
    time: {
      label: 'Tiempo',
      base: 'second',
      units: {
        second:  { label: 'Segundo (s)',   factor: 1 },
        minute:  { label: 'Minuto (min)', factor: 60 },
        hour:    { label: 'Hora (h)',     factor: 3600 },
        day:     { label: 'Día',         factor: 86400 },
        week:    { label: 'Semana',      factor: 604800 },
        month:   { label: 'Mes (30d)',   factor: 2592000 },
        year:    { label: 'Año (365d)',  factor: 31536000 },
        millisec:{ label: 'Miliseg (ms)',factor: 0.001 },
        microsec:{ label: 'Microseg (μs)',factor: 1e-6 },
      }
    },
    data: {
      label: 'Datos',
      base: 'byte',
      units: {
        bit:      { label: 'Bit (b)',       factor: 0.125 },
        byte:     { label: 'Byte (B)',      factor: 1 },
        kilobyte: { label: 'Kilobyte (KB)', factor: 1024 },
        megabyte: { label: 'Megabyte (MB)', factor: 1048576 },
        gigabyte: { label: 'Gigabyte (GB)', factor: 1073741824 },
        terabyte: { label: 'Terabyte (TB)', factor: 1.0995e12 },
        petabyte: { label: 'Petabyte (PB)', factor: 1.1259e15 },
      }
    },
  };
 
  let currentCat = 'length';
 
  const fromVal   = document.getElementById('conv-from-val');
  const toVal     = document.getElementById('conv-to-val');
  const fromUnit  = document.getElementById('conv-from-unit');
  const toUnit    = document.getElementById('conv-to-unit');
  const formula   = document.getElementById('conv-formula');
  const catBtns   = document.querySelectorAll('.conv-cat-btn');
 
  function populateSelects(cat) {
    const opts = Object.entries(units[cat].units)
      .map(([k, u]) => `<option value="${k}">${u.label}</option>`).join('');
    fromUnit.innerHTML = opts;
    toUnit.innerHTML   = opts;
    // Default pair
    const keys = Object.keys(units[cat].units);
    fromUnit.value = keys[0];
    toUnit.value   = keys[1] || keys[0];
  }
 
  // Temperatura: conversiones especiales
  function convertTemp(val, from, to) {
    let celsius;
    switch (from) {
      case 'celsius':    celsius = val; break;
      case 'fahrenheit': celsius = (val - 32) * 5/9; break;
      case 'kelvin':     celsius = val - 273.15; break;
      case 'rankine':    celsius = (val - 491.67) * 5/9; break;
    }
    switch (to) {
      case 'celsius':    return celsius;
      case 'fahrenheit': return celsius * 9/5 + 32;
      case 'kelvin':     return celsius + 273.15;
      case 'rankine':    return (celsius + 273.15) * 9/5;
    }
  }
 
  function convert() {
    const val  = parseFloat(fromVal.value);
    const from = fromUnit.value;
    const to   = toUnit.value;
 
    if (isNaN(val)) { toVal.value = ''; formula.textContent = ''; return; }
    if (from === to) { toVal.value = val; formula.textContent = 'Misma unidad — sin conversión.'; return; }
 
    let result;
    if (currentCat === 'temp') {
      result = convertTemp(val, from, to);
    } else {
      const u = units[currentCat].units;
      const inBase = val * u[from].factor;
      result = inBase / u[to].factor;
    }
 
    const resultStr = Math.abs(result) < 1e-9 || Math.abs(result) >= 1e12
      ? result.toExponential(6)
      : parseFloat(result.toPrecision(10)).toString();
 
    toVal.value = resultStr;
 
    const fLabel = units[currentCat].units[from].label.split('(')[0].trim();
    const tLabel = units[currentCat].units[to].label.split('(')[0].trim();
    formula.textContent = `1 ${fLabel} = ${formatNum(1/parseFloat(fromVal.value || 1) * result)} ${tLabel} | ${val} ${fLabel} → ${resultStr} ${tLabel}`;
  }
 
  function swapUnits() {
    const tmp = fromUnit.value;
    fromUnit.value = toUnit.value;
    toUnit.value   = tmp;
    const tmpVal   = fromVal.value;
    fromVal.value  = toVal.value;
    toVal.value    = tmpVal;
    convert();
  }
 
  // Cambio de categoría
  catBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      catBtns.forEach(b => b.classList.remove('conv-cat-btn--active'));
      btn.classList.add('conv-cat-btn--active');
      currentCat = btn.dataset.cat;
      populateSelects(currentCat);
      fromVal.value = '';
      toVal.value   = '';
      formula.textContent = '';
    });
  });
 
  fromVal.addEventListener('input', convert);
  fromUnit.addEventListener('change', convert);
  toUnit.addEventListener('change', convert);
  document.getElementById('conv-swap').addEventListener('click', swapUnits);
 
  // Inicializar
  populateSelects('length');
})();
 
 

const Financial = (() => {
  const finTabs  = document.querySelectorAll('.fin-tab');
  const finPanels = {
    interest: document.getElementById('fin-interest'),
    loan:     document.getElementById('fin-loan'),
    tip:      document.getElementById('fin-tip'),
    discount: document.getElementById('fin-discount'),
  };
 
  function fmt(n, decimals = 2) {
    return n.toLocaleString('es-ES', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }
 
  // ── Tab switching ──
  finTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      finTabs.forEach(t => t.classList.remove('fin-tab--active'));
      tab.classList.add('fin-tab--active');
      Object.values(finPanels).forEach(p => p.classList.add('fin-panel--hidden'));
      finPanels[tab.dataset.fin].classList.remove('fin-panel--hidden');
    });
  });
 
  // ── Interés compuesto ──
  document.getElementById('fi-calc').addEventListener('click', () => {
    const P = parseFloat(document.getElementById('fi-principal').value);
    const r = parseFloat(document.getElementById('fi-rate').value) / 100;
    const t = parseFloat(document.getElementById('fi-years').value);
    const n = parseFloat(document.getElementById('fi-freq').value);
    const res = document.getElementById('fi-result');
 
    if ([P,r,t,n].some(isNaN) || P < 0 || r < 0 || t < 0) {
      res.textContent = '⚠️ Completa todos los campos correctamente.'; return;
    }
    const A        = P * Math.pow(1 + r/n, n*t);
    const earned   = A - P;
    const monthly  = n >= 12 ? A / (t * 12) : null;
    res.innerHTML =
      `Capital final: <strong>$${fmt(A)}</strong>\n` +
      ` Interés ganado: $${fmt(earned)}\n` +
      ` Capitaliz.: ${n}x/año durante ${t} año(s)\n` +
      ` Crecimiento: ${fmt((A/P - 1)*100)}%`;
  });
 
  
  document.getElementById('fl-calc').addEventListener('click', () => {
    const P  = parseFloat(document.getElementById('fl-amount').value);
    const r  = parseFloat(document.getElementById('fl-rate').value) / 100 / 12;
    const n  = parseFloat(document.getElementById('fl-months').value);
    const res = document.getElementById('fl-result');
 
    if ([P,r,n].some(isNaN) || P <= 0 || n <= 0) {
      res.textContent = '⚠️ Completa todos los campos correctamente.'; return;
    }
    let cuota;
    if (r === 0) { cuota = P / n; }
    else { cuota = P * r * Math.pow(1+r,n) / (Math.pow(1+r,n) - 1); }
    const total    = cuota * n;
    const interest = total - P;
 
    res.innerHTML =
      `📅 Cuota mensual: <strong>$${fmt(cuota)}</strong>\n` +
      `💵 Total a pagar: $${fmt(total)}\n` +
      `💸 Total intereses: $${fmt(interest)}\n` +
      `📉 Tasa mensual efectiva: ${fmt(r*100, 4)}%`;
  });
 
  document.getElementById('ft-calc').addEventListener('click', () => {
    const bill   = parseFloat(document.getElementById('ft-bill').value);
    const tipPct = parseFloat(document.getElementById('ft-tip').value);
    const people = parseFloat(document.getElementById('ft-people').value) || 1;
    const res    = document.getElementById('ft-result');
 
    if (isNaN(bill) || isNaN(tipPct)) {
      res.textContent = '⚠️ Completa los campos.'; return;
    }
    const tipAmt    = bill * tipPct / 100;
    const total     = bill + tipAmt;
    const perPerson = total / people;
 
    res.innerHTML =
      `🍽️ Propina: <strong>$${fmt(tipAmt)}</strong>\n` +
      `💳 Total con propina: $${fmt(total)}\n` +
      `👤 Por persona (${people}): <strong>$${fmt(perPerson)}</strong>`;
  });
 
  
  document.getElementById('fd-calc').addEventListener('click', () => {
    const price    = parseFloat(document.getElementById('fd-price').value);
    const disc     = parseFloat(document.getElementById('fd-discount').value);
    const tax      = parseFloat(document.getElementById('fd-tax').value) || 0;
    const res      = document.getElementById('fd-result');
 
    if (isNaN(price) || isNaN(disc)) {
      res.textContent = '⚠️ Completa los campos.'; return;
    }
    const afterDisc = price * (1 - disc/100);
    const withTax   = afterDisc * (1 + tax/100);
    const saved     = price - afterDisc;
 
    res.innerHTML =
      `🏷️ Precio con descuento: $${fmt(afterDisc)}\n` +
      `💲 Precio final con IVA: <strong>$${fmt(withTax)}</strong>\n` +
      `💚 Ahorro total: $${fmt(saved)} (${fmt(disc)}%)\n` +
      (tax > 0 ? `🧾 IVA aplicado (${tax}%): $${fmt(withTax - afterDisc)}` : '');
  });
})();
 

document.addEventListener('keydown', e => {
  if (document.documentElement.dataset.mode !== 'scientific') return;
  const sciKeypad = document.getElementById('keypad-scientific');
 
  const numMap = { '0':'0','1':'1','2':'2','3':'3','4':'4','5':'5','6':'6','7':'7','8':'8','9':'9','.':'.' };
  const opMap  = { '+':'+','-':'−','*':'×','/':'÷','^':'^' };
 
  if (numMap[e.key]) {
    e.preventDefault();
    sciKeypad.querySelector(`[data-sci-digit="${e.key}"]`)?.click();
  } else if (opMap[e.key]) {
    e.preventDefault();
    sciKeypad.querySelector(`[data-action="operator-sci"][data-value="${opMap[e.key]}"]`)?.click();
  } else if (e.key === 'Enter' || e.key === '=') {
    e.preventDefault();
    sciKeypad.querySelector('[data-action="equals-sci"]')?.click();
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    sciKeypad.querySelector('[data-action="backspace-sci"]')?.click();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    sciKeypad.querySelector('[data-action="clear-all-sci"]')?.click();
  }
});
 
/* ──────────────────────────────────────────────
   INIT
   ────────────────────────────────────────────── */
console.log('%cCALCULUS v1.0 ◈ Listo', 'color:#f5a623;font-weight:700;font-size:14px;');