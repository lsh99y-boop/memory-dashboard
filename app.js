(function () {
  'use strict';

  var FILES = ['memory_prices', 'ddr5_prices', 'tf_outlook', 'capex_guidance'];
  var DATA = {};
  var META = {};
  var COLORS = ['var(--c0)', 'var(--c1)', 'var(--c2)', 'var(--c3)'];
  var CO = ['아마존', '알파벳', '마이크로소프트', '메타'];

  var $ = function (id) { return document.getElementById(id); };
  var col = function (i) { return COLORS[i % COLORS.length]; };
  var coColor = function (name, i) { var k = CO.indexOf(name); return col(k < 0 ? i : k); };
  var nf = d3.format(',');
  var usd = function (v) { return Number(v).toFixed(2) + '달러'; };
  var pctS = function (v) { v = Number(v); return (v > 0 ? '+' : '') + v.toFixed(1) + '%'; };
  var eok = function (v) { return Math.round(Number(v)).toLocaleString('ko-KR') + '억달러'; };
  var pct = function (a, b) { return Math.round((a / b - 1) * 1000) / 10; };
  var byStr = function (k) { return function (a, b) { return a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0; }; };
  var monLabel = function (m) { return Number(String(m).split('-')[1]) + '월'; };
  var ymLabel = function (m) { var p = String(m).split('-'); return p[0] + '년 ' + Number(p[1]) + '월'; };
  var dayLabel = function (d) { var p = String(d).split('-'); return Number(p[1]) + '월 ' + Number(p[2]) + '일'; };
  var parseD = function (s) { var p = String(s).split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] || 15)); };
  var fmtDay = d3.utcFormat('%-m월 %-d일');
  var fmtMon = d3.utcFormat('%Y년 %-m월');

  // ---------- 계산 ----------
  function priceRows() {
    var rows = DATA.memory_prices;
    if (!rows) return null;
    return rows.map(function (r) { return { month: String(r.month), dram: Number(r.dram_ddr4_8gb), nand: Number(r.nand_mlc_128gb) }; })
      .filter(function (r) { return r.month && isFinite(r.dram) && isFinite(r.nand); })
      .sort(byStr('month'));
  }

  function calcPriceLatest() {
    var rows = priceRows();
    if (!rows || rows.length < 2) return null;
    var last = rows[rows.length - 1], prev = rows[rows.length - 2];
    return {
      month: monLabel(last.month),
      dram: { latest: last.dram, mom: pct(last.dram, prev.dram) },
      nand: { latest: last.nand, mom: pct(last.nand, prev.nand) }
    };
  }

  function calcPriceMom() {
    var rows = priceRows();
    if (!rows) return null;
    var out = [];
    for (var i = 1; i < rows.length; i++) {
      out.push({ month: rows[i].month, dram_mom: pct(rows[i].dram, rows[i - 1].dram), nand_mom: pct(rows[i].nand, rows[i - 1].nand) });
    }
    return out;
  }

  function ddr5Series(s) {
    var rows = DATA.ddr5_prices;
    if (!rows) return null;
    return rows.filter(function (r) { return r.series === s && isFinite(Number(r.value)); })
      .map(function (r) { return { date: String(r.date), v: Number(r.value), basis: String(r.basis || '') }; })
      .sort(byStr('date'));
  }

  function calcDdr5Latest() {
    var c = ddr5Series('contract'), s = ddr5Series('spot');
    if (!c || !s) return null;
    var out = {};
    if (c.length > 1) out.contract = { month: monLabel(c[c.length - 1].date), latest: c[c.length - 1].v, mom: pct(c[c.length - 1].v, c[c.length - 2].v) };
    if (s.length) {
      var peak = s.reduce(function (p, r) { return r.v > p.v ? r : p; }, s[0]);
      out.spot = { date: dayLabel(s[s.length - 1].date), latest: s[s.length - 1].v, peak: peak.v, fromPeak: pct(s[s.length - 1].v, peak.v) };
    }
    return out;
  }

  function calcDrawdown(basis) {
    var s = ddr5Series(basis);
    if (!s || !s.length) return [];
    var peak = d3.max(s, function (r) { return r.v; });
    return [0, 10, 20, 30, 40, 50].map(function (lv) { return { level: -lv, price: Math.round(peak * (1 - lv / 100) * 100) / 100 }; });
  }

  function calcCapexTotals() {
    var rows = DATA.capex_guidance;
    if (!rows || !rows.length) return null;
    var g = rows.reduce(function (a, r) { return a + (Number(r.guide_2026_mid) || 0); }, 0);
    var c = rows.reduce(function (a, r) { return a + (Number(r.consensus_2027) || 0); }, 0);
    if (!g) return null;
    return { g26: g, c27: c, growth: pct(c, g) };
  }

  // ---------- 숫자 표시 ----------
  function setText(id, text, tone) {
    var el = $(id);
    if (!el) return;
    el.textContent = text == null ? '—' : text;
    el.classList.remove('up', 'down');
    if (tone > 0) el.classList.add('up');
    else if (tone < 0) el.classList.add('down');
  }

  function renderText() {
    var p = calcPriceLatest();
    setText('tk-month', p && p.month);
    setText('tk-dram', p && usd(p.dram.latest));
    setText('tk-dram-mom', p && pctS(p.dram.mom));
    setText('tk-nand', p && usd(p.nand.latest));
    setText('tk-nand-mom', p && pctS(p.nand.mom));
    setText('kpi-dram', p && usd(p.dram.latest));
    setText('kpi-dram-mom', p && pctS(p.dram.mom), p && p.dram.mom);
    setText('kpi-dram-month', p && p.month);
    setText('kpi-nand', p && usd(p.nand.latest));
    setText('kpi-nand-mom', p && pctS(p.nand.mom), p && p.nand.mom);
    setText('kpi-nand-month', p && p.month);

    var d5 = calcDdr5Latest() || {};
    var c = d5.contract, s = d5.spot;
    setText('tk-d5c', c && usd(c.latest));
    setText('tk-d5c-mom', c && pctS(c.mom));
    setText('tk-d5s', s && usd(s.latest));
    setText('tk-d5s-date', s && s.date);
    setText('tk-d5s-peak', s && pctS(s.fromPeak));
    setText('kpi-d5c', c && usd(c.latest));
    setText('kpi-d5c-mom', c && pctS(c.mom), c && c.mom);
    setText('kpi-d5c-month', c && c.month);
    setText('kpi-d5s', s && usd(s.latest));
    setText('kpi-d5s-peak', s && pctS(s.fromPeak), s && s.fromPeak);
    setText('kpi-d5s-date', s && s.date);

    var t = calcCapexTotals();
    setText('tk-c27', t && eok(t.c27));
    setText('tk-growth', t && pctS(t.growth));
    setText('kpi-g26', t && eok(t.g26));
    setText('kpi-c27', t && eok(t.c27));
    setText('kpi-growth', t && pctS(t.growth), t && t.growth);

    var asof = (META.memory_prices || []).find(function (m) { return m.label === '모은 날'; });
    setText('asof', asof ? asof.value : null);
  }

  // ---------- 차트 공통 ----------
  function begin(el, rows, what) {
    el.replaceChildren();
    if (rows == null) { msg(el, what + ' 데이터를 불러오지 못했습니다.'); return false; }
    if (!rows.length) { msg(el, '—'); return false; }
    return true;
  }
  function msg(el, text) {
    var p = document.createElement('p');
    p.className = 'err';
    p.textContent = text;
    el.append(p);
  }
  function width(el) { return Math.max(260, el.clientWidth || 0); }
  function makeSvg(el, W, H, label) {
    return d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', label);
  }
  function yGrid(svg, y, mL, mR, W, fmt) {
    svg.append('g').attr('class', 'grid').attr('transform', 'translate(' + mL + ',0)')
      .call(d3.axisLeft(y).ticks(5).tickSize(-(W - mL - mR)).tickFormat(fmt));
  }
  function xGrid(svg, x, H, mT, mB, ticks, fmt) {
    svg.append('g').attr('class', 'grid').attr('transform', 'translate(0,' + (H - mB) + ')')
      .call(d3.axisBottom(x).ticks(ticks).tickSize(-(H - mT - mB)).tickFormat(fmt));
  }
  function catLabelWidth(svg, labels) {
    var probe = svg.append('g').selectAll('text').data(labels).join('text').text(function (t) { return t; });
    var w = d3.max(probe.nodes(), function (n) { return n.getComputedTextLength(); }) || 80;
    probe.remove();
    return w;
  }
  function makeTip(el) {
    var t = document.createElement('div');
    t.className = 'tip';
    t.hidden = true;
    el.append(t);
    return t;
  }
  function showTip(tip, el, px, py, title, lines) {
    tip.replaceChildren();
    var h = document.createElement('div');
    h.className = 'tip-h';
    h.textContent = title;
    tip.append(h);
    lines.forEach(function (l) {
      var row = document.createElement('div');
      var sw = document.createElement('i');
      sw.className = 'sw';
      sw.style.background = l.color;
      row.append(sw, document.createTextNode(l.text));
      tip.append(row);
    });
    tip.hidden = false;
    var W = el.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
    var left = px + 12;
    if (left + tw > W) left = px - tw - 12;
    if (left < 0) left = Math.max(0, Math.min(W - tw, px - tw / 2));
    var top = py - th - 8;
    if (top < 0) top = py + 12;
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }
  // 마우스는 벗어나면 닫고, 터치는 다른 곳을 누를 때까지 유지
  function hover(sel, onMove, onLeave) {
    sel.on('pointermove pointerdown', onMove)
      .on('pointerleave', function (ev) { if (ev.pointerType === 'mouse') onLeave(); });
  }
  var openTips = [];
  document.addEventListener('pointerdown', function (ev) {
    openTips.forEach(function (o) { if (!o.el.contains(ev.target)) o.close(); });
  });
  function register(el, close) {
    openTips = openTips.filter(function (o) { return o.el !== el; });
    openTips.push({ el: el, close: close });
  }

  // ---------- DDR4·낸드 ----------
  function drawPrices(el) {
    var rows = priceRows();
    if (!begin(el, rows, '가격')) return;
    var W = width(el), H = 250, mT = 16, mR = 52, mB = 28, mL = 40;
    var series = [{ k: 'dram', name: 'D램 DDR4 8Gb', color: col(0) }, { k: 'nand', name: '낸드 MLC 128Gb', color: col(1) }];
    var x = d3.scalePoint().domain(rows.map(function (r) { return r.month; })).range([mL, W - mR]).padding(0.2);
    var y = d3.scaleLinear().domain([0, (d3.max(rows, function (r) { return Math.max(r.dram, r.nand); }) || 1) * 1.1]).nice().range([H - mB, mT]);
    var svg = makeSvg(el, W, H, '2026년 월별 D램 DDR4 8Gb와 낸드 MLC 128Gb 고정거래가 추이(달러)');
    yGrid(svg, y, mL, mR, W, function (v) { return '$' + v; });
    var step = W < 460 ? 2 : 1;
    svg.append('g').attr('class', 'xaxis').attr('transform', 'translate(0,' + (H - mB) + ')')
      .call(d3.axisBottom(x).tickSizeOuter(0).tickFormat(function (m, i) { return i % step === 0 ? monLabel(m) : ''; }));
    series.forEach(function (s) {
      svg.append('path').datum(rows).attr('fill', 'none').attr('stroke-width', 2).style('stroke', s.color)
        .attr('d', d3.line().x(function (r) { return x(r.month); }).y(function (r) { return y(r[s.k]); }));
      svg.append('g').selectAll('circle').data(rows).join('circle').attr('r', 3)
        .attr('cx', function (r) { return x(r.month); }).attr('cy', function (r) { return y(r[s.k]); }).style('fill', s.color);
    });
    var last = rows[rows.length - 1];
    series.slice().sort(function (a, b) { return last[b.k] - last[a.k]; }).forEach(function (s, i) {
      svg.append('text').attr('class', 'halo').attr('x', x(last.month) + 6).attr('y', y(last[s.k]) + (i === 0 ? -6 : 14))
        .style('fill', s.color).text('$' + last[s.k].toFixed(2));
    });
    var guide = svg.append('line').attr('y1', mT).attr('y2', H - mB).style('stroke', 'var(--ref)').attr('visibility', 'hidden');
    var tip = makeTip(el);
    var close = function () { tip.hidden = true; guide.attr('visibility', 'hidden'); };
    register(el, close);
    hover(svg.append('rect').attr('x', mL).attr('y', mT).attr('width', Math.max(0, W - mL - mR)).attr('height', H - mT - mB).attr('fill', 'transparent'),
      function (ev) {
        var px = d3.pointer(ev)[0];
        var r = rows[d3.minIndex(rows, function (q) { return Math.abs(x(q.month) - px); })];
        var gx = x(r.month);
        guide.attr('x1', gx).attr('x2', gx).attr('visibility', 'visible');
        showTip(tip, el, gx, y(Math.max(r.dram, r.nand)), ymLabel(r.month), series.map(function (s) {
          return { color: s.color, text: s.name + ' ' + r[s.k].toFixed(2) + '달러' };
        }));
      }, close);
  }

  function drawMom(el) {
    var rows = calcPriceMom();
    if (!begin(el, rows, '변화율')) return;
    var W = width(el), H = 250, mT = 16, mR = 8, mB = 28, mL = 40;
    var keys = [{ k: 'dram_mom', name: 'D램', color: col(0) }, { k: 'nand_mom', name: '낸드', color: col(1) }];
    var x0 = d3.scaleBand().domain(rows.map(function (r) { return r.month; })).range([mL, W - mR]).paddingInner(0.25).paddingOuter(0.1);
    var x1 = d3.scaleBand().domain(keys.map(function (k) { return k.k; })).range([0, x0.bandwidth()]).padding(0.08);
    var vals = [];
    rows.forEach(function (r) { keys.forEach(function (k) { vals.push(r[k.k]); }); });
    var y = d3.scaleLinear().domain([Math.min(0, d3.min(vals)), Math.max(0, d3.max(vals))]).nice().range([H - mB, mT]);
    var svg = makeSvg(el, W, H, '2026년 월별 D램과 낸드 고정거래가의 전월 대비 변화율(%)');
    yGrid(svg, y, mL, mR, W, function (v) { return v + '%'; });
    svg.append('line').attr('x1', mL).attr('x2', W - mR).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--axis)');
    var step = W < 460 ? 2 : 1;
    svg.append('g').attr('class', 'xaxis').attr('transform', 'translate(0,' + (H - mB) + ')')
      .call(d3.axisBottom(x0).tickSize(0).tickPadding(8).tickFormat(function (m, i) { return i % step === 0 ? monLabel(m) : ''; }))
      .call(function (g) { g.select('.domain').remove(); });
    var groups = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', function (r) { return 'translate(' + x0(r.month) + ',0)'; });
    keys.forEach(function (k) {
      groups.append('rect').attr('x', x1(k.k)).attr('width', x1.bandwidth())
        .attr('y', function (r) { return Math.min(y(r[k.k]), y(0)); })
        .attr('height', function (r) { return Math.max(1, Math.abs(y(r[k.k]) - y(0))); })
        .style('fill', k.color);
    });
    var tip = makeTip(el);
    var close = function () { tip.hidden = true; };
    register(el, close);
    hover(svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', function (r) { return x0(r.month); }).attr('y', mT).attr('width', x0.bandwidth()).attr('height', H - mT - mB).attr('fill', 'transparent'),
      function (ev, r) {
        var cx = x0(r.month) + x0.bandwidth() / 2;
        var top = d3.min(keys, function (k) { return y(Math.max(0, r[k.k])); });
        showTip(tip, el, cx, top, ymLabel(r.month), keys.map(function (k) { return { color: k.color, text: k.name + ' ' + pctS(r[k.k]) }; }));
      }, close);
  }

  // ---------- DDR5 ----------
  function drawDdr5Chip(el) {
    var raw = DATA.ddr5_prices;
    if (!begin(el, raw, 'DDR5')) return;
    var series = [{ k: 'contract', name: '고정거래가', color: col(0) }, { k: 'spot', name: '현물가', color: col(1) }].map(function (s) {
      s.pts = (ddr5Series(s.k) || []).map(function (r) { return { t: parseD(r.date), v: r.v, daily: r.basis === '일별 시세', basis: r.basis }; });
      return s;
    }).filter(function (s) { return s.pts.length; });
    if (!series.length) { msg(el, '—'); return; }
    var all = [];
    series.forEach(function (s) { all = all.concat(s.pts); });
    var W = width(el), H = 260, mT = 16, mR = 52, mB = 28, mL = 40;
    var ref = $('ddr5-ref') ? $('ddr5-ref').value : 'spot';
    var refS = series.find(function (s) { return s.k === ref; });
    var gutter = refS ? 38 : 0;
    var x = d3.scaleUtc().domain(d3.extent(all, function (p) { return p.t; })).range([mL + gutter, W - mR]);
    var y = d3.scaleLinear().domain([0, (d3.max(all, function (p) { return p.v; }) || 1) * 1.1]).nice().range([H - mB, mT]);
    var svg = makeSvg(el, W, H, '2026년 DDR5 16Gb 칩 고정거래가와 현물가 추이(달러), 고점 대비 10% 단위 하락선 포함');
    yGrid(svg, y, mL, mR, W, function (v) { return '$' + v; });
    svg.append('g').attr('class', 'xaxis').attr('transform', 'translate(0,' + (H - mB) + ')')
      .call(d3.axisBottom(x).ticks(W < 460 ? 4 : 8).tickFormat(d3.utcFormat('%-m월')).tickSizeOuter(0));
    var dd = refS ? calcDrawdown(ref) : [];
    var gref = svg.append('g');
    dd.forEach(function (r) {
      var yy = y(r.price);
      gref.append('line').attr('x1', mL).attr('x2', W - mR).attr('y1', yy).attr('y2', yy)
        .style('stroke', refS.color).attr('stroke-width', 1).attr('stroke-dasharray', r.level === 0 ? '2 3' : '6 4').attr('opacity', 0.75);
    });
    series.forEach(function (s) {
      svg.append('path').datum(s.pts).attr('fill', 'none').attr('stroke-width', 2).style('stroke', s.color)
        .attr('d', d3.line().x(function (p) { return x(p.t); }).y(function (p) { return y(p.v); }));
      svg.append('g').selectAll('circle').data(s.pts).join('circle').attr('r', function (p) { return p.daily ? 2 : 3; })
        .attr('cx', function (p) { return x(p.t); }).attr('cy', function (p) { return y(p.v); }).style('fill', s.color);
    });
    var glab = svg.append('g');
    dd.forEach(function (r) {
      glab.append('text').attr('class', 'halo').attr('x', mL + 2).attr('y', y(r.price)).attr('dominant-baseline', 'middle')
        .style('fill', refS.color).text(r.level === 0 ? '고점' : r.level + '%');
    });
    series.map(function (s) { return { s: s, p: s.pts[s.pts.length - 1] }; })
      .sort(function (a, b) { return b.p.v - a.p.v; })
      .forEach(function (o, i) {
        svg.append('text').attr('class', 'halo').attr('x', x(o.p.t) + 6).attr('y', y(o.p.v) + (i === 0 ? -6 : 14)).style('fill', o.s.color).text('$' + o.p.v.toFixed(2));
      });
    var guide = svg.append('line').attr('y1', mT).attr('y2', H - mB).style('stroke', 'var(--ref)').attr('visibility', 'hidden');
    var tip = makeTip(el);
    var close = function () { tip.hidden = true; guide.attr('visibility', 'hidden'); };
    register(el, close);
    hover(svg.append('rect').attr('x', mL).attr('y', mT).attr('width', Math.max(0, W - mL - mR)).attr('height', H - mT - mB).attr('fill', 'transparent'),
      function (ev) {
        var px = d3.pointer(ev)[0];
        var gx = Math.max(mL, Math.min(W - mR, px));
        guide.attr('x1', gx).attr('x2', gx).attr('visibility', 'visible');
        showTip(tip, el, gx, mT + 10, 'DDR5 16Gb 칩', series.map(function (s) {
          var p = s.pts[d3.minIndex(s.pts, function (q) { return Math.abs(x(q.t) - px); })];
          var line = s.name + ' ' + p.v.toFixed(2) + '달러 (' + (p.daily ? fmtDay(p.t) : fmtMon(p.t) + (p.basis === '월평균' ? ' 평균' : '')) + ')';
          if (refS && s.k === ref && dd.length) line += ' · 고점 대비 ' + pctS(pct(p.v, dd[0].price));
          return { color: s.color, text: line };
        }).concat(dd.length ? [{ color: refS.color, text: '점선: 고점 $' + dd[0].price.toFixed(2) + ', 10%마다 $' + (dd[0].price * 0.1).toFixed(2) + '씩' }] : []));
      }, close);
  }

  function drawDdr5Module(el) {
    var src = ddr5Series('module');
    if (!begin(el, src, 'DDR5 모듈')) return;
    var pts = src.map(function (r) { return { m: r.date.slice(0, 7), v: r.v }; });
    var W = width(el), H = 250, mT = 16, mR = 44, mB = 28, mL = 40;
    var x = d3.scalePoint().domain(pts.map(function (p) { return p.m; })).range([mL, W - mR]).padding(0.2);
    var y = d3.scaleLinear().domain([0, (d3.max(pts, function (p) { return p.v; }) || 1) * 1.1]).nice().range([H - mB, mT]);
    var svg = makeSvg(el, W, H, '2026년 월별 PC용 DDR5 16GB 모듈 고정거래가(달러)');
    yGrid(svg, y, mL, mR, W, function (v) { return '$' + v; });
    var step = W < 460 ? 2 : 1;
    svg.append('g').attr('class', 'xaxis').attr('transform', 'translate(0,' + (H - mB) + ')')
      .call(d3.axisBottom(x).tickSizeOuter(0).tickFormat(function (m, i) { return i % step === 0 ? monLabel(m) : ''; }));
    svg.append('path').datum(pts).attr('fill', 'none').attr('stroke-width', 2).style('stroke', col(0))
      .attr('d', d3.line().x(function (p) { return x(p.m); }).y(function (p) { return y(p.v); }));
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('r', 3)
      .attr('cx', function (p) { return x(p.m); }).attr('cy', function (p) { return y(p.v); }).style('fill', col(0));
    var lp = pts[pts.length - 1];
    svg.append('text').attr('class', 'halo').attr('x', x(lp.m) + 6).attr('y', y(lp.v) - 6).style('fill', col(0)).text('$' + lp.v);
    var guide = svg.append('line').attr('y1', mT).attr('y2', H - mB).style('stroke', 'var(--ref)').attr('visibility', 'hidden');
    var tip = makeTip(el);
    var close = function () { tip.hidden = true; guide.attr('visibility', 'hidden'); };
    register(el, close);
    hover(svg.append('rect').attr('x', mL).attr('y', mT).attr('width', Math.max(0, W - mL - mR)).attr('height', H - mT - mB).attr('fill', 'transparent'),
      function (ev) {
        var px = d3.pointer(ev)[0];
        var i = d3.minIndex(pts, function (q) { return Math.abs(x(q.m) - px); });
        var p = pts[i], gx = x(p.m);
        guide.attr('x1', gx).attr('x2', gx).attr('visibility', 'visible');
        showTip(tip, el, gx, y(p.v), ymLabel(p.m), [{ color: col(0), text: p.v + '달러' + (i > 0 ? ' (전월 대비 ' + pctS(pct(p.v, pts[i - 1].v)) + ')' : '') }]);
      }, close);
  }

  // ---------- 전망 ----------
  function drawOutlook(el) {
    var raw = DATA.tf_outlook;
    if (!begin(el, raw, '전망')) return;
    var num = function (v) { return v == null || v === '' || !isFinite(Number(v)) ? null : Number(v); };
    var prodIdx = {};
    var rows = raw.map(function (r) {
      var p = String(r.product);
      if (!(p in prodIdx)) prodIdx[p] = Object.keys(prodIdx).length;
      return { product: p, period: String(r.period), outlook: String(r.outlook), note: r.note == null ? '' : String(r.note), lo: num(r.low), hi: num(r.high),
        label: p.replace('범용 ', '') + ' ' + String(r.period).replace(/^20(\d\d)년 /, "'$1 ") };
    });
    var W = width(el), mT = 4, mB = 24, mR = 66, bandH = 32;
    var H = mT + rows.length * bandH + mB;
    var svg = makeSvg(el, W, H, '트렌드포스의 분기별 범용 D램·낸드 계약가 변화율 전망 범위(%)');
    var mL = catLabelWidth(svg, rows.map(function (r) { return r.label; })) + 12;
    var nums = [];
    rows.forEach(function (r) { if (r.lo != null) nums.push(r.lo); if (r.hi != null) nums.push(r.hi); });
    var x = d3.scaleLinear().domain([Math.min(-10, d3.min(nums) || 0), Math.max(20, d3.max(nums) || 0)]).nice().range([mL, W - mR]);
    var y = d3.scaleBand().domain(rows.map(function (r) { return r.label; })).range([mT, H - mB]).paddingInner(0.3);
    xGrid(svg, x, H, mT, mB, W < 460 ? 4 : 6, function (v) { return (v > 0 ? '+' : '') + v + '%'; });
    svg.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', mT).attr('y2', H - mB).style('stroke', 'var(--axis)');
    svg.append('g').selectAll('text').data(rows).join('text')
      .attr('x', mL - 8).attr('y', function (r) { return y(r.label) + y.bandwidth() / 2; })
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(function (r) { return r.label; });
    var g = svg.append('g');
    rows.forEach(function (r) {
      var color = col(prodIdx[r.product]);
      var cy = y(r.label) + y.bandwidth() / 2;
      var endX;
      if (r.lo != null && r.hi != null && r.lo !== r.hi) {
        g.append('rect').attr('x', x(Math.min(r.lo, r.hi))).attr('y', y(r.label)).attr('rx', 2)
          .attr('width', Math.max(2, Math.abs(x(r.hi) - x(r.lo)))).attr('height', y.bandwidth()).style('fill', color);
        endX = x(Math.max(r.lo, r.hi));
      } else if (r.lo != null) {
        g.append('circle').attr('cx', x(r.lo)).attr('cy', cy).attr('r', 5).style('fill', color);
        endX = x(r.lo) + 5;
      } else {
        var x0 = x(0);
        g.append('path').attr('d', 'M' + x0 + ',' + (cy - 6) + ' L' + (x0 - 10) + ',' + cy + ' L' + x0 + ',' + (cy + 6) + ' Z').style('fill', color);
        endX = x0;
      }
      g.append('text').attr('x', endX + 6).attr('y', cy).attr('dominant-baseline', 'middle').text(r.outlook);
    });
    var tip = makeTip(el);
    var close = function () { tip.hidden = true; };
    register(el, close);
    hover(svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', 0).attr('y', function (r) { return y(r.label); }).attr('width', W).attr('height', y.bandwidth()).attr('fill', 'transparent'),
      function (ev, r) {
        showTip(tip, el, d3.pointer(ev, el)[0], y(r.label), r.product + ' · ' + r.period,
          [{ color: col(prodIdx[r.product]), text: r.outlook + (r.note ? ' (' + r.note + ')' : '') }]);
      }, close);
  }

  // ---------- 설비투자 ----------
  function drawCapex(el) {
    var raw = DATA.capex_guidance;
    if (!begin(el, raw, '설비투자')) return;
    var rows = raw.map(function (r) { return { c: String(r.company), g: Number(r.guide_2026_mid), n: Number(r.consensus_2027) }; })
      .filter(function (r) { return isFinite(r.g) && isFinite(r.n); })
      .sort(function (a, b) { return b.n - a.n; });
    var keys = [{ k: 'g', name: '2026 가이던스(중간값)', color: col(0) }, { k: 'n', name: '2027 컨센서스', color: col(1) }];
    var W = width(el), mT = 4, mB = 24, mR = 48, bandH = 46;
    var H = mT + rows.length * bandH + mB;
    var svg = makeSvg(el, W, H, '빅테크 4사별 2026년 설비투자 가이던스 중간값과 2027년 컨센서스(억달러)');
    var mL = catLabelWidth(svg, rows.map(function (r) { return r.c; })) + 12;
    var y0 = d3.scaleBand().domain(rows.map(function (r) { return r.c; })).range([mT, H - mB]).paddingInner(0.25);
    var y1 = d3.scaleBand().domain(keys.map(function (k) { return k.k; })).range([0, y0.bandwidth()]).padding(0.1);
    var x = d3.scaleLinear().domain([0, d3.max(rows, function (r) { return Math.max(r.g, r.n); }) || 1]).nice().range([mL, W - mR]);
    xGrid(svg, x, H, mT, mB, W < 460 ? 3 : 5, nf);
    svg.append('g').selectAll('text').data(rows).join('text')
      .attr('x', mL - 8).attr('y', function (r) { return y0(r.c) + y0.bandwidth() / 2; })
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(function (r) { return r.c; });
    var groups = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', function (r) { return 'translate(0,' + y0(r.c) + ')'; });
    keys.forEach(function (k) {
      groups.append('rect').attr('x', mL).attr('y', y1(k.k)).attr('height', y1.bandwidth())
        .attr('width', function (r) { return Math.max(1, x(r[k.k]) - mL); }).style('fill', k.color);
      groups.append('text').attr('x', function (r) { return x(r[k.k]) + 4; }).attr('y', y1(k.k) + y1.bandwidth() / 2)
        .attr('dominant-baseline', 'middle').text(function (r) { return nf(r[k.k]); });
    });
    var tip = makeTip(el);
    var close = function () { tip.hidden = true; };
    register(el, close);
    hover(svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', 0).attr('y', function (r) { return y0(r.c); }).attr('width', W).attr('height', y0.bandwidth()).attr('fill', 'transparent'),
      function (ev, r) {
        showTip(tip, el, d3.pointer(ev, el)[0], y0(r.c), r.c, keys.map(function (k) { return { color: k.color, text: k.name + ' ' + nf(r[k.k]) + '억달러' }; }));
      }, close);
  }

  function drawCapexQ(el) {
    var raw = DATA.capex_guidance;
    if (!begin(el, raw, '설비투자')) return;
    var qs = [{ k: 'q1_2026', l: '1분기' }, { k: 'q2_2026', l: '2분기' }, { k: 'q3_2026', l: '3분기' }];
    var series = raw.map(function (r, i) {
      return { name: String(r.company), color: coColor(String(r.company), i),
        pts: qs.map(function (q) { return { q: q.l, v: Number(r[q.k]) }; }).filter(function (p) { return isFinite(p.v); }) };
    }).filter(function (s) { return s.pts.length; });
    if (!series.length) { msg(el, '—'); return; }
    var W = width(el), H = 250, mT = 16, mR = 44, mB = 28, mL = 44;
    var x = d3.scalePoint().domain(qs.map(function (q) { return q.l; })).range([mL, W - mR]).padding(0.3);
    var ymax = d3.max(series, function (s) { return d3.max(s.pts, function (p) { return p.v; }); }) || 1;
    var y = d3.scaleLinear().domain([0, ymax * 1.1]).nice().range([H - mB, mT]);
    var svg = makeSvg(el, W, H, '2026년 1~3분기 빅테크 4사별 설비투자 추이(억달러)');
    yGrid(svg, y, mL, mR, W, nf);
    svg.append('g').attr('class', 'xaxis').attr('transform', 'translate(0,' + (H - mB) + ')').call(d3.axisBottom(x).tickSizeOuter(0));
    series.forEach(function (s) {
      svg.append('path').datum(s.pts).attr('fill', 'none').attr('stroke-width', 2).style('stroke', s.color)
        .attr('d', d3.line().x(function (p) { return x(p.q); }).y(function (p) { return y(p.v); }));
      svg.append('g').selectAll('circle').data(s.pts).join('circle').attr('r', 3)
        .attr('cx', function (p) { return x(p.q); }).attr('cy', function (p) { return y(p.v); }).style('fill', s.color);
      var lp = s.pts[s.pts.length - 1];
      svg.append('text').attr('class', 'halo').attr('x', x(lp.q) + 6).attr('y', y(lp.v)).attr('dominant-baseline', 'middle').style('fill', s.color).text(nf(lp.v));
    });
    var guide = svg.append('line').attr('y1', mT).attr('y2', H - mB).style('stroke', 'var(--ref)').attr('visibility', 'hidden');
    var tip = makeTip(el);
    var close = function () { tip.hidden = true; guide.attr('visibility', 'hidden'); };
    register(el, close);
    hover(svg.append('rect').attr('x', mL).attr('y', mT).attr('width', Math.max(0, W - mL - mR)).attr('height', H - mT - mB).attr('fill', 'transparent'),
      function (ev) {
        var px = d3.pointer(ev)[0];
        var q = qs[d3.minIndex(qs, function (o) { return Math.abs(x(o.l) - px); })].l;
        var gx = x(q);
        guide.attr('x1', gx).attr('x2', gx).attr('visibility', 'visible');
        showTip(tip, el, gx, mT + 10, '2026년 ' + q, series.map(function (s) {
          var p = s.pts.find(function (o) { return o.q === q; });
          return { color: s.color, text: s.name + ' ' + (p ? nf(p.v) + '억달러' : '—') };
        }));
      }, close);
  }

  function drawCapexOcf(el) {
    var raw = DATA.capex_guidance;
    if (!begin(el, raw, '설비투자')) return;
    var LIMIT = 100;
    var rows = raw.map(function (r) { return { c: String(r.company), v: Number(r.capex_to_ocf_q3) }; })
      .filter(function (r) { return isFinite(r.v); }).sort(function (a, b) { return b.v - a.v; });
    var W = width(el), mT = 20, mB = 24, mR = 44, bandH = 40;
    var H = mT + rows.length * bandH + mB;
    var svg = makeSvg(el, W, H, '3분기 빅테크 4사의 영업현금흐름 대비 설비투자 비율(%), 100% 기준선 포함');
    var mL = catLabelWidth(svg, rows.map(function (r) { return r.c; })) + 12;
    var x = d3.scaleLinear().domain([0, Math.max(LIMIT * 1.1, d3.max(rows, function (r) { return r.v; }))]).nice().range([mL, W - mR]);
    var y = d3.scaleBand().domain(rows.map(function (r) { return r.c; })).range([mT, H - mB]).paddingInner(0.3);
    xGrid(svg, x, H, mT, mB, W < 460 ? 4 : 6, function (v) { return v + '%'; });
    svg.append('g').selectAll('text').data(rows).join('text')
      .attr('x', mL - 8).attr('y', function (r) { return y(r.c) + y.bandwidth() / 2; })
      .attr('text-anchor', 'end').attr('dominant-baseline', 'middle').text(function (r) { return r.c; });
    svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', mL).attr('y', function (r) { return y(r.c); })
      .attr('width', function (r) { return Math.max(1, x(r.v) - mL); }).attr('height', y.bandwidth())
      .style('fill', function (r) { return r.v > LIMIT ? 'var(--crit)' : col(0); });
    svg.append('g').selectAll('text').data(rows).join('text')
      .attr('x', function (r) { return x(r.v) + 4; }).attr('y', function (r) { return y(r.c) + y.bandwidth() / 2; })
      .attr('dominant-baseline', 'middle').text(function (r) { return r.v + '%'; });
    svg.append('line').attr('x1', x(LIMIT)).attr('x2', x(LIMIT)).attr('y1', mT - 4).attr('y2', H - mB)
      .style('stroke', 'var(--ref)').attr('stroke-dasharray', '4 3');
    svg.append('text').attr('x', x(LIMIT)).attr('y', mT - 8).attr('text-anchor', 'middle').text('100%');
    var tip = makeTip(el);
    var close = function () { tip.hidden = true; };
    register(el, close);
    hover(svg.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', 0).attr('y', function (r) { return y(r.c); }).attr('width', W).attr('height', y.bandwidth()).attr('fill', 'transparent'),
      function (ev, r) {
        showTip(tip, el, d3.pointer(ev, el)[0], y(r.c), r.c, [{ color: r.v > LIMIT ? 'var(--crit)' : col(0), text: '설비투자 / 영업현금흐름 ' + r.v + '%' }]);
      }, close);
  }

  // ---------- 표 ----------
  function fillTable(tbodyId, rows, cols, span, what) {
    var tb = $(tbodyId);
    if (!tb) return;
    tb.replaceChildren();
    if (!rows) {
      var tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = span; td.className = 'err'; td.textContent = what + ' 데이터를 불러오지 못했습니다.';
      tr.append(td); tb.append(tr);
      return;
    }
    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      cols.forEach(function (c) {
        var td = document.createElement('td');
        var out = c(r);
        if (out.cls) td.className = out.cls;
        td.textContent = out.text;
        tr.append(td);
      });
      tb.append(tr);
    });
  }

  function renderTables() {
    fillTable('outlook-rows', DATA.tf_outlook, [
      function (r) { return { text: String(r.product) }; },
      function (r) { return { text: String(r.period) }; },
      function (r) { return { text: String(r.outlook), cls: 'num' }; },
      function (r) { return { text: r.note == null ? '' : String(r.note) }; }
    ], 4, '전망');
    var capex = DATA.capex_guidance ? DATA.capex_guidance.slice().sort(function (a, b) { return Number(b.consensus_2027) - Number(a.consensus_2027); }) : null;
    fillTable('capex-rows', capex, [
      function (r) { return { text: String(r.company) }; },
      function (r) { return { text: nf(Number(r.q3_2026)), cls: 'num' }; },
      function (r) { return { text: String(r.guide_2026_range), cls: 'num' }; },
      function (r) { return { text: nf(Number(r.consensus_2027)), cls: 'num' }; },
      function (r) { var v = Number(r.capex_to_ocf_q3); return { text: v + '%', cls: v > 100 ? 'num warn' : 'num' }; },
      function (r) { return { text: String(r.statement_2027) }; }
    ], 6, '설비투자');
  }

  function renderSources() {
    var f = $('sources');
    if (!f) return;
    f.replaceChildren();
    var names = { memory_prices: 'DDR4·낸드 고정거래가', ddr5_prices: 'DDR5 가격', tf_outlook: '트렌드포스 전망', capex_guidance: '빅테크 설비투자' };
    FILES.forEach(function (k) {
      var src = (META[k] || []).find(function (m) { return m.label === '출처'; });
      if (!src) return;
      var p = document.createElement('p');
      var b = document.createElement('b');
      b.textContent = names[k] + ': ';
      p.append(b, document.createTextNode(String(src.value)));
      f.append(p);
    });
  }

  // ---------- 전체 그리기 ----------
  function renderCharts() {
    openTips = [];
    var list = [
      ['prices-chart', drawPrices], ['mom-chart', drawMom], ['ddr5-chip-chart', drawDdr5Chip], ['ddr5-module-chart', drawDdr5Module],
      ['outlook-chart', drawOutlook], ['capex-chart', drawCapex], ['capex-q-chart', drawCapexQ], ['capex-ocf-chart', drawCapexOcf]
    ];
    list.forEach(function (it) {
      var el = $(it[0]);
      if (!el) return;
      try { it[1](el); } catch (e) { console.error(it[0], e); el.replaceChildren(); msg(el, '차트를 그리지 못했습니다.'); }
    });
  }

  function renderAll() {
    renderText();
    renderCharts();
    renderTables();
    renderSources();
  }

  document.querySelectorAll('.sw[data-series]').forEach(function (el) {
    el.style.background = col(Number(el.getAttribute('data-series')));
  });

  function load() {
    return Promise.all(FILES.map(function (f) {
      return fetch('data/' + f + '.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); })
        .then(function (j) { DATA[f] = Array.isArray(j) ? j : (j.rows || []); META[f] = j.meta || []; })
        .catch(function (e) { console.warn('데이터를 불러오지 못함', e); if (!DATA[f]) DATA[f] = null; });
    })).then(renderAll);
  }

  var lastW = document.documentElement.clientWidth, rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      var w = document.documentElement.clientWidth;
      if (w !== lastW) { lastW = w; renderCharts(); }
    }, 150);
  });
  $('reload').addEventListener('click', function () { load(); });
  $('ddr5-ref').addEventListener('change', function () { drawDdr5Chip($('ddr5-chip-chart')); });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('서비스 워커 등록 실패', e); });
    });
  }

  load();
})();
