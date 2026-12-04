/* ============================================================
   Demonstrações interativas do portfólio — dados fictícios
   ============================================================ */
(() => {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
    const sum = (list) => list.reduce((a, b) => a + b, 0);
    const brl = (n) => 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const brlShort = (n) => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
    const num = (n) => Math.round(n).toLocaleString('pt-BR');
    const oneDecimal = (n) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    function mulberry32(seed) {
        let a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // Anima um número de forma incremental (sem pular)
    function countTo(el, to, format = num, duration = 650) {
        if (!el) return;
        const from = Number(el.dataset.v || 0);
        el.dataset.v = String(to);
        if (reduceMotion || from === to) {
            el.textContent = format(to);
            return;
        }
        const started = performance.now();
        const frame = (now) => {
            const p = clamp((now - started) / duration, 0, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = format(from + (to - from) * eased);
            if (p < 1) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
    }

    function addLog(box, stamp, message) {
        if (!box) return;
        const row = document.createElement('div');
        if (stamp) {
            const time = document.createElement('span');
            time.className = 'dm-log__t';
            time.textContent = stamp;
            row.appendChild(time);
        }
        row.appendChild(document.createTextNode(message));
        box.appendChild(row);
        box.scrollTop = box.scrollHeight;
        while (box.children.length > 32) box.removeChild(box.firstChild);
    }

    // Inicia/pausa a demo conforme ela entra ou sai da tela
    function observe(el, handlers) {
        if (!el) return;
        let visible = false;
        let running = false;

        const start = () => {
            if (running) return;
            running = true;
            handlers.start();
        };
        const stop = () => {
            if (!running) return;
            running = false;
            handlers.stop();
        };
        const sync = () => {
            if (visible && !document.hidden) start();
            else stop();
        };

        if (!('IntersectionObserver' in window)) {
            visible = true;
            start();
            return;
        }

        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.target === el) visible = entry.isIntersecting;
            });
            sync();
        }, { threshold: 0.15 });

        io.observe(el);
        document.addEventListener('visibilitychange', sync);
    }

    // Dispara uma ação apenas na primeira vez que o bloco aparece
    function whenVisibleOnce(el, fn) {
        if (!el) return;
        if (!('IntersectionObserver' in window)) {
            fn();
            return;
        }
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    io.disconnect();
                    fn();
                }
            });
        }, { threshold: 0.2 });
        io.observe(el);
    }

    /* ------------------------------------------------------------
       Dados base compartilhados (vendas por hora)
       ------------------------------------------------------------ */
    const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];
    const BASE_HOURS = [1800, 2400, 3200, 3600, 2900, 2600, 3100, 3600, 4200, 4600, 4300, 3200, 2400, 1600, 900];
    const SHARE = (() => {
        const total = sum(BASE_HOURS);
        let acc = 0;
        return BASE_HOURS.map((value) => {
            acc += value;
            return acc / total;
        });
    })();

    /* ============================================================
       1. iFood Analytics
       ============================================================ */
    function initIfood() {
        const root = $('#demo-ifood');
        if (!root) return;

        const rnd = mulberry32(4815);
        const scale = 58400 / sum(BASE_HOURS);
        const current = 6; // 14h
        const expected = BASE_HOURS.map((value) => Math.round(value * scale));
        const actual = BASE_HOURS.map((value, index) => (index < current
            ? Math.round(value * scale * (0.94 + rnd() * 0.1))
            : 0));
        actual[current] = Math.round(expected[current] * 0.62);

        const kpiVendas = $('[data-kpi="vendas"]', root);
        const kpiPedidos = $('[data-kpi="pedidos"]', root);
        const kpiTicket = $('[data-kpi="ticket"]', root);
        const kpiProjecao = $('[data-kpi="projecao"]', root);
        const freshnessEl = $('[data-freshness]', root);
        const barsEl = $('[data-bars]', root);
        const axisEl = $('[data-axis]', root);
        const rankEl = $('[data-ranks]', root);
        const topEl = $('[data-top]', root);

        let orders = Math.round(sum(actual) / 79.4);
        let running = false;
        let tickTimer = null;
        let freshTimer = null;
        let lastUpdate = Date.now();

        const shops = ['Centro', 'Aldeota', 'Messejana', 'Benfica'].map((name, index) => ({
            name,
            value: Math.round(sum(actual) * [0.29, 0.23, 0.19, 0.16][index])
        }));

        const products = [
            ['Dipirona 500mg 20cp', '312 un'],
            ['Vitamina C 1g 30cp', '184 un'],
            ['Protetor Solar FPS 50', '151 un']
        ];

        const barMax = Math.max(...expected) * 1.18;

        const barEls = HOURS.map((hour, index) => {
            const bar = document.createElement('span');
            bar.className = 'dm-bar'
                + (index > current ? ' dm-bar--future' : '')
                + (index === current ? ' dm-bar--now' : '');
            bar.title = `${hour}h — ${brlShort(expected[index])} (fictício)`;
            if (barsEl) barsEl.appendChild(bar);

            const label = document.createElement('span');
            label.textContent = `${hour}h`;
            if (index % 2) label.style.visibility = 'hidden';
            if (axisEl) axisEl.appendChild(label);

            return bar;
        });

        const shopEls = shops.map((shop) => {
            const li = document.createElement('li');
            const name = document.createElement('span');
            name.className = 'dm-rank__name';
            name.textContent = shop.name;
            const value = document.createElement('span');
            value.className = 'dm-rank__val';
            value.textContent = brlShort(shop.value);
            const track = document.createElement('span');
            track.className = 'dm-rank__track';
            const fill = document.createElement('span');
            fill.className = 'dm-rank__fill';
            track.appendChild(fill);
            li.append(name, value, track);
            if (rankEl) rankEl.appendChild(li);
            return { value, fill };
        });

        products.forEach(([name, units]) => {
            const li = document.createElement('li');
            const nameEl = document.createElement('span');
            nameEl.className = 'dm-rank__name';
            nameEl.textContent = name;
            const unitsEl = document.createElement('span');
            unitsEl.className = 'dm-rank__val';
            unitsEl.textContent = units;
            li.append(nameEl, unitsEl);
            if (topEl) topEl.appendChild(li);
        });

        function paintBars() {
            HOURS.forEach((_, index) => {
                const value = index <= current ? actual[index] : expected[index];
                barEls[index].style.height = clamp((value / barMax) * 100, 2, 100) + '%';
            });
        }

        function paintRanks() {
            const max = Math.max(...shops.map((shop) => shop.value)) || 1;
            shops.forEach((shop, index) => {
                const el = shopEls[index];
                el.value.textContent = brlShort(shop.value);
                el.fill.style.width = clamp((shop.value / max) * 100, 4, 100) + '%';
            });
        }

        function projection() {
            const remaining = Math.max(0, expected[current] - actual[current]);
            return sum(actual) + remaining + sum(expected.slice(current + 1));
        }

        function setNumber(el, value, format, animate) {
            if (!el) return;
            if (animate) {
                countTo(el, value, format);
            } else {
                el.dataset.v = String(value);
                el.textContent = format(value);
            }
        }

        function renderNumbers(animate) {
            const total = sum(actual);
            setNumber(kpiVendas, total, brlShort, animate);
            setNumber(kpiPedidos, orders, num, animate);
            setNumber(kpiTicket, total / orders, brl, animate);
            setNumber(kpiProjecao, projection(), brlShort, animate);
        }

        function updateFreshness() {
            if (!freshnessEl) return;
            const seconds = Math.floor((Date.now() - lastUpdate) / 1000);
            freshnessEl.textContent = seconds <= 1 ? 'atualizado agora' : `atualizado há ${seconds}s`;
        }

        function tick() {
            if (!running) return;
            const inc = 160 + rnd() * 340;
            actual[current] += inc;
            if (rnd() > 0.35) orders += 1 + Math.floor(rnd() * 2);

            const shop = shops[Math.floor(rnd() * shops.length)];
            shop.value += inc * 0.34;

            lastUpdate = Date.now();
            paintBars();
            paintRanks();
            renderNumbers(true);
            updateFreshness();
        }

        paintBars();
        paintRanks();

        observe(root, {
            start() {
                running = true;
                lastUpdate = Date.now();
                renderNumbers(true);
                updateFreshness();
                if (reduceMotion) return;
                tickTimer = setInterval(tick, 2800);
                freshTimer = setInterval(updateFreshness, 1000);
            },
            stop() {
                running = false;
                if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
                if (freshTimer) { clearInterval(freshTimer); freshTimer = null; }
            }
        });
    }

    /* ============================================================
       2. Pricing BI
       ============================================================ */
    function initPricing() {
        const root = $('#demo-pricing');
        if (!root) return;

        const slider = $('[data-p-slider]', root);
        const playBtn = $('[data-p-play]', root);
        const clockEls = $$('[data-p-clock]', root);
        const forecastEl = $('[data-p-forecast]', root);
        const realizedEl = $('[data-p-realized]', root);
        const accEl = $('[data-p-acc]', root);
        const bandEl = $('[data-p-band]', root);
        const captionEl = $('[data-p-caption]', root);
        const plotEl = $('[data-p-plot]', root);

        const dayTotal = 58400;
        const noise = mulberry32(20771);
        const realized = SHARE.map((share, index) => (index === SHARE.length - 1
            ? dayTotal
            : dayTotal * share * (1 + (noise() - 0.5) * 0.026)));

        for (let i = 1; i < realized.length - 1; i++) {
            if (realized[i] <= realized[i - 1]) realized[i] = realized[i - 1] * 1.015;
        }

        const revisions = SHARE.map((share, index) => {
            const amplitude = 0.17 * Math.pow(1 - share, 1.25);
            const r = mulberry32(9100 + index)();
            return (r - 0.5) * 2 * amplitude;
        });

        const forecastAt = (index) => (realized[index] / SHARE[index]) * (1 + revisions[index]);
        const accuracyAt = (index) => clamp(100 - Math.abs(forecastAt(index) - dayTotal) / dayTotal * 100, 80, 99.6);
        const bandAt = (index) => 0.11 * (1 - SHARE[index] * 0.8);

        const NS = 'http://www.w3.org/2000/svg';
        const Y_MAX = 80000;

        const svgNode = (tag, attrs, className) => {
            const node = document.createElementNS(NS, tag);
            if (attrs) Object.keys(attrs).forEach((key) => node.setAttribute(key, attrs[key]));
            if (className) node.setAttribute('class', className);
            return node;
        };

        const pathFrom = (points) => points
            .map((point, index) => `${index ? 'L' : 'M'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`)
            .join(' ');

        function draw(index, forecast, band) {
            if (!plotEl) return;
            plotEl.textContent = '';

            // O gráfico mede a largura disponível: assim ocupa a tela no desktop
            // e continua legível no mobile, sem esticar os rótulos.
            const W = Math.max(320, Math.round(plotEl.clientWidth || 640));
            const H = W < 520 ? 225 : 260;
            const L = 54;
            const R = 18;
            const T = 20;
            const B = 34;

            const x = (idx) => L + (idx / (HOURS.length - 1)) * (W - L - R);
            const y = (value) => T + (1 - clamp(value, 0, Y_MAX) / Y_MAX) * (H - T - B);

            const svg = svgNode('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' });
            svg.setAttribute('aria-label', `Previsão versus realizado até as ${HOURS[index]}h — dados fictícios`);

            if (index < HOURS.length - 1) {
                svg.appendChild(svgNode('rect', {
                    x: x(index),
                    y: T,
                    width: (W - R) - x(index),
                    height: (H - T - B)
                }, 'future'));
            }

            for (let g = 0; g <= 4; g++) {
                const value = (Y_MAX * g) / 4;
                const yy = y(value);
                svg.appendChild(svgNode('line', { x1: L, y1: yy, x2: W - R, y2: yy }, 'grid'));

                const label = svgNode('text', { x: L - 8, y: yy + 3.5, 'text-anchor': 'end' }, 'axis-label');
                label.textContent = value === 0 ? '0' : `${Math.round(value / 1000)} mil`;
                svg.appendChild(label);
            }

            HOURS.forEach((hour, idx) => {
                if (idx % 2) return;
                const label = svgNode('text', { x: x(idx), y: H - B + 18, 'text-anchor': 'middle' }, 'axis-label');
                label.textContent = `${hour}h`;
                svg.appendChild(label);
            });

            const upper = HOURS.map((_, idx) => [x(idx), y(forecast * SHARE[idx] * (1 + band))]);
            const lower = HOURS.map((_, idx) => [x(idx), y(forecast * SHARE[idx] * (1 - band))]).reverse();
            svg.appendChild(svgNode('path', { d: `${pathFrom(upper.concat(lower))} Z` }, 'band'));

            svg.appendChild(svgNode('path', {
                d: pathFrom(HOURS.map((_, idx) => [x(idx), y(forecast * SHARE[idx])]))
            }, 'fc'));

            const realizedPoints = [];
            for (let idx = 0; idx <= index; idx++) {
                realizedPoints.push([x(idx), y(realized[idx])]);
            }
            svg.appendChild(svgNode('path', { d: pathFrom(realizedPoints) }, 'real'));

            svg.appendChild(svgNode('line', { x1: x(index), y1: T, x2: x(index), y2: H - B }, 'now-line'));
            svg.appendChild(svgNode('circle', { cx: x(index), cy: y(realized[index]), r: 3.8 }, 'now-dot'));

            plotEl.appendChild(svg);
        }

        let index = 6;
        let playing = false;
        let timer = null;

        function syncButton() {
            if (!playBtn) return;
            if (playing) playBtn.textContent = 'Pausar';
            else playBtn.textContent = index >= HOURS.length - 1 ? 'Repetir' : 'Rodar o dia';
        }

        function stopPlay() {
            playing = false;
            if (timer) { clearInterval(timer); timer = null; }
            syncButton();
        }

        function render(idx) {
            const forecast = forecastAt(idx);
            const accuracy = accuracyAt(idx);
            const band = bandAt(idx);
            const low = forecast * (1 - band);
            const high = forecast * (1 + band);

            clockEls.forEach((el) => { el.textContent = `${HOURS[idx]}h00`; });
            if (forecastEl) forecastEl.textContent = brl(forecast);
            if (realizedEl) realizedEl.textContent = brl(realized[idx]);
            if (accEl) accEl.textContent = `${oneDecimal(accuracy)}%`;
            if (bandEl) bandEl.textContent = `faixa provável ${brlShort(low)} – ${brlShort(high)}`;
            if (captionEl) {
                captionEl.textContent = `Previsão revisada às ${HOURS[idx]}h · erro médio dos últimos 30 dias: 7,71%`;
            }

            draw(idx, forecast, band);
        }

        function goTo(idx) {
            index = clamp(idx, 0, HOURS.length - 1);
            if (slider) slider.value = String(HOURS[index]);
            render(index);
            syncButton();
        }

        function play() {
            if (playing) {
                stopPlay();
                return;
            }
            if (index >= HOURS.length - 1) goTo(0);
            playing = true;
            syncButton();
            timer = setInterval(() => {
                const next = index + 1;
                goTo(next);
                if (next >= HOURS.length - 1) stopPlay();
            }, 1300);
        }

        if (playBtn) playBtn.addEventListener('click', play);
        if (slider) {
            slider.addEventListener('input', () => {
                if (playing) stopPlay();
                goTo(Number(slider.value) - HOURS[0]);
            });
        }

        goTo(index);

        // Redesenha quando a largura disponível muda (ex.: rotação no celular)
        if (plotEl && 'ResizeObserver' in window) {
            let raf = 0;
            const resizeObserver = new ResizeObserver(() => {
                if (raf) cancelAnimationFrame(raf);
                raf = requestAnimationFrame(() => render(index));
            });
            resizeObserver.observe(plotEl);
        }

        observe(root, {
            start() { },
            stop() { stopPlay(); }
        });
    }

    /* ============================================================
       3. Coleta E-commerce
       ============================================================ */
    function initColeta() {
        const root = $('#demo-coleta');
        if (!root) return;

        const TOTAL = 56390;
        const startBtn = $('[data-c-start]', root);
        const statusEl = $('[data-c-status]', root);
        const barEl = $('[data-c-bar]', root);
        const countEl = $('[data-c-count]', root);
        const pagesEl = $('[data-c-pages]', root);
        const failsEl = $('[data-c-fails]', root);
        const pctEl = $('[data-c-pct]', root);
        const logEl = $('[data-c-log]', root);
        const resultEl = $('[data-c-result]', root);
        const summaryEl = $('[data-c-summary]', root);
        const chips = $$('[data-c-target]', root);
        const rnd = mulberry32(9317);

        let phase = 'idle';
        let progress = 0;
        let timer = null;
        let logged = 0;
        let target = 'Departamentos';

        const SCRIPT = [
            [0, () => `alvo: ${target} · job #1487 criado`],
            [6, () => 'mapeando departamentos… 14 encontrados'],
            [14, () => 'fila: 14 departamentos · 312 categorias'],
            [24, () => 'GET /graphql · medicamentos p.1 → 48 itens'],
            [36, () => 'deduplicando por EAN · 0 duplicados'],
            [47, () => 'retry 1/3 · subcategoria "dermocosméticos"'],
            [61, () => 'ofertas aplicadas · 9.812 preços promocionais'],
            [74, () => 'GET /graphql · higiene p.37 → 48 itens'],
            [86, () => 'gerando catalogo_pague_menos.xlsx'],
            [96, () => 'validando planilha · 56.390 linhas'],
            [100, () => 'concluído · 56.390 produtos · 98,2% de sucesso']
        ];

        const clock = (second) => {
            const total = 10 * 3600 + 42 * 60 + Math.round(second);
            const h = Math.floor(total / 3600) % 24;
            const m = Math.floor(total / 60) % 60;
            const s = total % 60;
            return [h, m, s].map((value) => String(value).padStart(2, '0')).join(':');
        };

        function appendLogs() {
            while (logged < SCRIPT.length && progress >= SCRIPT[logged][0]) {
                const item = SCRIPT[logged];
                addLog(logEl, clock((item[0] / 100) * 10680), item[1]());
                logged += 1;
            }
        }

        function render() {
            const count = Math.floor((TOTAL * progress) / 100);
            if (barEl) barEl.style.width = `${progress}%`;
            if (countEl) countEl.textContent = num(count);
            if (pagesEl) pagesEl.textContent = num(Math.floor(count / 4.756));
            if (failsEl) failsEl.textContent = num(Math.floor(count * 0.018));
            if (pctEl) pctEl.textContent = `${Math.floor(progress)}%`;
        }

        function finish() {
            phase = 'done';
            if (timer) { clearInterval(timer); timer = null; }
            progress = 100;
            render();
            appendLogs();
            if (statusEl) statusEl.textContent = 'concluído';
            if (startBtn) {
                startBtn.disabled = false;
                startBtn.textContent = 'Nova coleta';
            }
            chips.forEach((chip) => { chip.disabled = false; });
            if (resultEl) resultEl.hidden = false;
            if (summaryEl) summaryEl.textContent = `${num(TOTAL)} produtos · 98,2% de sucesso · 2h58`;
        }

        function step() {
            progress = Math.min(100, progress + 0.9 + rnd() * 1.5);
            render();
            appendLogs();
            if (progress >= 100) finish();
        }

        function startRun() {
            if (phase === 'running') return;

            if (phase === 'paused') {
                phase = 'running';
                if (startBtn) { startBtn.disabled = true; startBtn.textContent = 'Coletando…'; }
                if (statusEl) statusEl.textContent = 'coletando';
                timer = setInterval(step, 120);
                return;
            }

            progress = 0;
            logged = 0;
            if (logEl) logEl.textContent = '';
            if (resultEl) resultEl.hidden = true;
            phase = 'running';
            chips.forEach((chip) => { chip.disabled = true; });
            if (startBtn) { startBtn.disabled = true; startBtn.textContent = 'Coletando…'; }
            if (statusEl) statusEl.textContent = 'coletando';
            render();
            appendLogs();

            if (reduceMotion) {
                finish();
                return;
            }

            timer = setInterval(step, 120);
        }

        if (startBtn) startBtn.addEventListener('click', startRun);

        chips.forEach((chip) => {
            chip.addEventListener('click', () => {
                if (phase === 'running') return;
                chips.forEach((item) => {
                    const active = item === chip;
                    item.classList.toggle('is-on', active);
                    item.setAttribute('aria-pressed', String(active));
                });
                target = chip.dataset.cTarget || 'Departamentos';
            });
        });

        render();
        addLog(logEl, null, 'aguardando início · escolha um alvo e clique em "Iniciar coleta"');

        observe(root, {
            start() {
                if (phase === 'paused') {
                    phase = 'running';
                    if (startBtn) { startBtn.disabled = true; startBtn.textContent = 'Coletando…'; }
                    if (statusEl) statusEl.textContent = 'coletando';
                    timer = setInterval(step, 120);
                }
            },
            stop() {
                if (phase === 'running') {
                    phase = 'paused';
                    if (timer) { clearInterval(timer); timer = null; }
                    if (startBtn) { startBtn.disabled = false; startBtn.textContent = 'Retomar'; }
                    if (statusEl) statusEl.textContent = 'pausado';
                }
            }
        });

        // Primeira exibição: roda a coleta automaticamente (o botão permite repetir)
        whenVisibleOnce(root, () => {
            if (phase === 'idle') startRun();
        });
    }

    /* ============================================================
       4. Consulta Estoque SB (pipeline)
       ============================================================ */
    function initEstoque() {
        const root = $('#demo-estoque');
        if (!root) return;

        const logEl = $('[data-e-log]', root);
        const runBtn = $('[data-e-run]', root);
        const stampEl = $('[data-e-stamp]', root);
        const stepEls = $$('[data-e-step]', root);
        const itensEl = $('[data-e-itens]', root);
        const novosEl = $('[data-e-novos]', root);
        const tempoEl = $('[data-e-tempo]', root);

        const byKey = {};
        stepEls.forEach((el) => { byKey[el.dataset.eStep] = el; });

        const steps = {
            extract: { time: '00:12' },
            load: { time: '00:35' },
            notify: { time: '00:07' },
            cleanup: { time: '00:01' }
        };

        const clockAt = (at) => {
            const total = 4 * 3600 + 30 * 60 + Math.round(at);
            const h = Math.floor(total / 3600) % 24;
            const m = Math.floor(total / 60) % 60;
            const s = total % 60;
            return [h, m, s].map((value) => String(value).padStart(2, '0')).join(':');
        };

        const script = [
            { at: 0, step: 'extract', state: 'running', msg: 'schedule disparado · sb-estoque-diario' },
            { at: 1, msg: 'extract: SQL consolidada (estoque + cadastro + vendas)' },
            { at: 12, step: 'extract', state: 'done', msg: 'extract ok · 38.265 linhas · 4 tabelas' },
            { at: 12, step: 'load', state: 'running', msg: 'load: parquet 12,4 MB · excel 3,1 MB' },
            { at: 38, msg: 'enrich: radar semântico · 1.284 novidades' },
            { at: 47, step: 'load', state: 'done', msg: 'load ok · manifest gravado' },
            { at: 47, step: 'notify', state: 'running', msg: 'notify: email com anexo · operacao@fictício' },
            { at: 54, step: 'notify', state: 'done', msg: 'notify ok · entregue' },
            { at: 54, step: 'cleanup', state: 'running', msg: 'cleanup: temporários removidos' },
            { at: 55, step: 'cleanup', state: 'done', msg: 'run concluída · status: sucesso' }
        ];

        const SCALE = 6000 / 55;
        let timers = [];
        let phase = 'idle';

        function clearTimers() {
            timers.forEach((id) => clearTimeout(id));
            timers = [];
        }

        function setStep(key, state) {
            const el = byKey[key];
            if (!el) return;
            el.dataset.state = state;
            const stateEl = el.querySelector('[data-e-state]');
            if (stateEl) {
                stateEl.textContent = state === 'running' ? 'executando' : state === 'done' ? 'concluído' : 'aguardando';
            }
            const timeEl = el.querySelector('[data-e-time]');
            if (timeEl) {
                timeEl.textContent = state === 'done'
                    ? (steps[key] ? steps[key].time : 'ok')
                    : state === 'running' ? '…' : '—';
            }
        }

        function resetVisual() {
            if (logEl) logEl.textContent = '';
            stepEls.forEach((el) => setStep(el.dataset.eStep, 'idle'));
            [itensEl, novosEl, tempoEl].forEach((el) => {
                if (!el) return;
                el.textContent = '—';
                delete el.dataset.v;
            });
            if (stampEl) stampEl.textContent = 'aguardando';
        }

        function finish() {
            phase = 'done';
            if (stampEl) stampEl.textContent = 'concluído · 55 s';
            if (runBtn) runBtn.disabled = false;
            countTo(itensEl, 38265, num, 900);
            countTo(novosEl, 1284, num, 900);
            countTo(tempoEl, 55, (value) => `${Math.round(value)} s`, 900);
        }

        function run() {
            if (phase === 'running') return;
            clearTimers();
            resetVisual();
            phase = 'running';
            if (runBtn) runBtn.disabled = true;
            if (stampEl) stampEl.textContent = 'executando';

            if (reduceMotion) {
                script.forEach((item) => {
                    if (item.step) setStep(item.step, item.state);
                    addLog(logEl, clockAt(item.at), item.msg);
                });
                finish();
                return;
            }

            script.forEach((item) => {
                timers.push(setTimeout(() => {
                    if (item.step) setStep(item.step, item.state);
                    addLog(logEl, clockAt(item.at), item.msg);
                    if (item.at >= 55) finish();
                }, item.at * SCALE));
            });
        }

        if (runBtn) {
            runBtn.addEventListener('click', () => {
                phase = 'idle';
                run();
            });
        }

        whenVisibleOnce(root, () => {
            if (phase === 'idle') run();
        });
    }

    /* ============================================================
       5. Análise de Cupons Fiscais
       ============================================================ */
    function initCupons() {
        const root = $('#demo-cupons');
        if (!root) return;

        const chips = $$('[data-k-chip]', root);
        const productEl = $('[data-k-product]', root);
        const elasticEl = $('[data-k-elastic]', root);
        const listEl = $('[data-k-rules]', root);
        const ruleEl = $('[data-k-rule]', root);

        const data = {
            dipirona: {
                product: 'Dipirona 500mg 20cp',
                short: 'Dipirona',
                elastic: '−1,8 · reduzir 10% no preço eleva a demanda em ~18%',
                rules: [
                    ['Cimegripe 20cp', 38, 2.7, 4.2],
                    ['Soro nasal 30ml', 27, 2.1, 3.1],
                    ['Vitamina C 1g 30cp', 19, 1.6, 2.4]
                ]
            },
            whey: {
                product: 'Whey Protein 900g',
                short: 'Whey',
                elastic: '−1,2 · reduzir 10% no preço eleva a demanda em ~12%',
                rules: [
                    ['Creatina 300g', 44, 3.1, 4.6],
                    ['Coqueteleira 600ml', 31, 2.4, 3.3],
                    ['BCAA 2400mg', 22, 1.8, 2.2]
                ]
            },
            protetor: {
                product: 'Protetor Solar FPS 50',
                short: 'Protetor solar',
                elastic: '−0,9 · reduzir 10% no preço eleva a demanda em ~9%',
                rules: [
                    ['Hidratante pós-sol', 35, 2.5, 3.8],
                    ['Protetor labial FPS 30', 28, 2.2, 3.0],
                    ['Água termal 150ml', 17, 1.5, 1.9]
                ]
            },
            fralda: {
                product: 'Fralda Pampers M 30un',
                short: 'Fralda',
                elastic: '−1,5 · reduzir 10% no preço eleva a demanda em ~15%',
                rules: [
                    ['Lenço umedecido 100un', 52, 3.4, 5.1],
                    ['Pomada antiassadura', 33, 2.6, 3.6],
                    ['Sabonete líquido 200ml', 21, 1.7, 2.3]
                ]
            }
        };

        function render(key) {
            const basket = data[key];
            if (!basket) return;
            if (productEl) productEl.textContent = basket.product;
            if (elasticEl) elasticEl.textContent = basket.elastic;
            if (ruleEl) {
                ruleEl.textContent = `Regra ${basket.short} → ${basket.rules[0][0]} · 12.480 cestas analisadas (fictício)`;
            }
            if (!listEl) return;

            listEl.textContent = '';
            basket.rules.forEach(([name, confidence, lift, support], index) => {
                const li = document.createElement('li');
                li.className = 'dm-rule';

                const nameEl = document.createElement('span');
                nameEl.className = 'dm-rule__name';
                nameEl.textContent = name;

                const confEl = document.createElement('span');
                confEl.className = 'dm-rule__conf';
                confEl.textContent = `${confidence}%`;

                const track = document.createElement('span');
                track.className = 'dm-rule__track';
                const fill = document.createElement('span');
                fill.className = 'dm-rule__fill';
                fill.style.transitionDelay = `${index * 70}ms`;
                track.appendChild(fill);

                const liftEl = document.createElement('span');
                liftEl.className = 'dm-rule__lift';
                liftEl.textContent = `lift ${oneDecimal(lift)} · suporte ${oneDecimal(support)}%`;

                li.append(nameEl, confEl, track, liftEl);
                listEl.appendChild(li);

                requestAnimationFrame(() => { fill.style.width = `${confidence}%`; });
            });
        }

        chips.forEach((chip) => {
            chip.addEventListener('click', () => {
                chips.forEach((item) => {
                    const active = item === chip;
                    item.classList.toggle('is-on', active);
                    item.setAttribute('aria-pressed', String(active));
                });
                render(chip.dataset.kChip);
            });
        });

        render('dipirona');
    }

    function boot() {
        initIfood();
        initPricing();
        initColeta();
        initEstoque();
        initCupons();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
