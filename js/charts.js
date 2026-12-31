// Gráficos SVG lúdicos, animados e interativos (zero dependências externas, 100% offline)
import { formatShortBR, SCHEDULE } from './schedule.js';

export function formatNum(n) {
  return Math.round(n).toLocaleString('pt-BR');
}

export function formatDec(n) {
  return Number(n).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 1. Medidor Lúdico da Meta Diária (Líquido Vivo com ondas + Anel luminoso + 4 blocos adaptativos)
export function renderDailyGauge({ count, goal, primaryQuick = 20 }) {
  const safeGoal = Math.max(1, Number(goal) || 77);
  const pctRaw = (count / safeGoal) * 100;
  const pctClamped = Math.min(100, pctRaw);
  const hit = count >= safeGoal;
  const bonus = Math.max(0, count - safeGoal);
  const remaining = Math.max(0, safeGoal - count);

  const radius = 94;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - pctClamped / 100);

  // Nível vertical da água dentro do círculo interno (r=78, centro y=114 -> base y=192, topo y=36)
  const innerTop = 36;
  const innerH = 156;
  const waterY = count === 0 ? 198 : innerTop + innerH * (1 - Math.min(1, pctClamped / 100));

  let moodIcon = '🌅';
  let moodBadge = 'Aquecendo';
  let statusText = `Toque em +${primaryQuick} para acender o primeiro bloco!`;
  let statusTone = 'muted';

  if (count > 0 && pctRaw < 35) {
    moodIcon = '⚡';
    moodBadge = 'Em movimento';
    statusText = `Ótimo começo! Faltam ${remaining} questões`;
    statusTone = 'info';
  } else if (pctRaw >= 35 && pctRaw < 70) {
    moodIcon = '🌊';
    moodBadge = 'Ritmo firme';
    statusText = `No fluxo! Faltam ${remaining} para a meta`;
    statusTone = 'info';
  } else if (pctRaw >= 70 && !hit) {
    moodIcon = '🚀';
    moodBadge = 'Reta final';
    statusText = `Quase lá! Só mais ${remaining} questões`;
    statusTone = 'warn';
  } else if (hit && bonus === 0) {
    moodIcon = '🎯';
    moodBadge = 'Meta cravada!';
    statusText = 'Meta diária batida com precisão cirúrgica!';
    statusTone = 'success';
  } else if (hit && bonus > 0) {
    moodIcon = '👑';
    moodBadge = `Modo Bônus +${bonus}`;
    statusText = `Além da meta! +${bonus} questões de folga no saldo 🔥`;
    statusTone = 'gold';
  }

  const waveFrontColor = bonus > 0 ? '#F59E0B' : hit ? '#10B981' : '#06B6D4';
  const waveBackColor = bonus > 0 ? '#34D399' : hit ? '#34D399' : '#38BDF8';

  // Para metas entre 65 e 95 (ex.: 77), mantém os 4 blocos intuitivos de 20 em 20; fora disso, divide em 4 quartis proporcionais
  const useStep20 = safeGoal >= 65 && safeGoal <= 95;
  const b1 = useStep20 ? 20 : Math.max(1, Math.round(safeGoal * 0.25));
  const b2 = useStep20 ? 40 : Math.max(b1 + 1, Math.round(safeGoal * 0.5));
  const b3 = useStep20 ? 60 : Math.max(b2 + 1, Math.round(safeGoal * 0.75));
  const blockBounds = safeGoal < 4
    ? [{ start: 0, end: safeGoal, label: `${safeGoal}` }]
    : [
        { start: 0, end: b1, label: `${b1}` },
        { start: b1, end: b2, label: `${b2}` },
        { start: b2, end: b3, label: `${b3}` },
        { start: b3, end: safeGoal, label: `${safeGoal}` },
      ];

  const blocksHtml = blockBounds
    .map((b, idx) => {
      const span = Math.max(1, b.end - b.start);
      const fillPct = Math.max(0, Math.min(100, ((count - b.start) / span) * 100));
      const done = count >= b.end;
      return `
        <div class="block-pill ${done ? 'done' : fillPct > 0 ? 'active' : ''}">
          <div class="block-track">
            <div class="block-fill" style="width:${fillPct}%"></div>
          </div>
          <div class="block-meta">
            <span>Bloco ${idx + 1}</span>
            <strong>${done ? '✓ ' : ''}${b.label}</strong>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="daily-gauge-wrap ${hit ? 'goal-hit' : ''} ${bonus > 0 ? 'bonus-mode' : ''}">
      <div class="gauge-svg-box" id="gaugeDropTarget">
        <svg viewBox="0 0 228 228" class="gauge-svg" aria-label="Progresso diário">
          <defs>
            <linearGradient id="dailyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${bonus > 0 ? '#FBBF24' : hit ? '#34D399' : '#38BDF8'}"/>
              <stop offset="52%" stop-color="${bonus > 0 ? '#34D399' : hit ? '#10B981' : '#06B6D4'}"/>
              <stop offset="100%" stop-color="${bonus > 0 ? '#F59E0B' : hit ? '#A3E635' : '#10B981'}"/>
            </linearGradient>
            <linearGradient id="liquidFillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="${waveFrontColor}" stop-opacity="0.46"/>
              <stop offset="100%" stop-color="${waveFrontColor}" stop-opacity="0.16"/>
            </linearGradient>
            <clipPath id="liquidClip">
              <circle cx="114" cy="114" r="78"/>
            </clipPath>
            <filter id="ringGlow" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="4.5" result="blur"/>
              <feMerge>
                <feMergeNode in="blur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>

          <!-- Fundo interno suave -->
          <circle cx="114" cy="114" r="78" class="gauge-inner-bg"/>

          <!-- Ondas líquidas animadas -->
          <g clip-path="url(#liquidClip)">
            <g class="liquid-level-group" style="transform: translateY(${waterY.toFixed(1)}px);">
              <path
                class="liquid-wave wave-back"
                d="M -228 6 Q -171 -6 -114 6 T 0 6 T 114 6 T 228 6 T 342 6 T 456 6 L 456 220 L -228 220 Z"
                fill="${waveBackColor}"
                fill-opacity="0.22"
              />
              <path
                class="liquid-wave wave-front"
                d="M -228 2 Q -171 14 -114 2 T 0 2 T 114 2 T 228 2 T 342 2 T 456 2 L 456 220 L -228 220 Z"
                fill="url(#liquidFillGrad)"
              />
            </g>
          </g>

          <!-- Anel externo de progresso -->
          <circle cx="114" cy="114" r="${radius}" class="gauge-track"/>
          <circle
            cx="114" cy="114" r="${radius}"
            class="gauge-progress"
            stroke="url(#dailyGrad)"
            stroke-dasharray="${circ.toFixed(1)}"
            stroke-dashoffset="${offset.toFixed(1)}"
            filter="url(#ringGlow)"
            transform="rotate(-90 114 114)"
          />
        </svg>

        <div class="gauge-center">
          <span class="gauge-pct ${bonus > 0 ? 'gold' : hit ? 'hit' : ''}">${Math.round(pctRaw)}%</span>
          <div class="gauge-count">${formatNum(count)}</div>
          <div class="gauge-sub">de ${formatNum(safeGoal)} questões</div>
        </div>
      </div>

      <div class="mood-companion tone-${statusTone}">
        <span class="mood-orb">${moodIcon}</span>
        <div class="mood-copy">
          <strong>${moodBadge}</strong>
          <span>${statusText}</span>
        </div>
      </div>

      <div class="blocks-20-grid" aria-label="Blocos de 20 questões">
        ${blocksHtml}
      </div>
    </div>
  `;
}

// 2. Gráfico de Barras da Meta Semanal (com coroa/estrela nos dias batidos)
export function renderWeeklyBarChart(weekMetrics, selectedDate) {
  const maxVal = Math.max(
    weekMetrics.days[0]?.goal * 1.28 || 100,
    ...weekMetrics.days.map((d) => d.count),
    95
  );
  const goal = weekMetrics.days[0]?.goal || 77;

  const svgW = 340;
  const svgH = 204;
  const padTop = 34;
  const padBottom = 38;
  const padX = 12;
  const chartH = svgH - padTop - padBottom;
  const countDays = weekMetrics.days.length;
  const slotW = (svgW - padX * 2) / countDays;
  const barW = Math.min(30, slotW * 0.56);

  const goalY = padTop + chartH * (1 - goal / maxVal);

  const bars = weekMetrics.days
    .map((day, idx) => {
      const cx = padX + slotW * idx + slotW / 2;
      const barH = Math.max(day.count > 0 ? 7 : 3, (day.count / maxVal) * chartH);
      const y = padTop + chartH - barH;
      const hit = day.count >= day.goal;
      const turbo = day.count >= day.goal * 1.25;
      const isSelected = day.date === selectedDate;
      const fill = turbo
        ? 'url(#barTurboGrad)'
        : hit
          ? 'url(#barHitGrad)'
          : day.count > 0
            ? 'url(#barMidGrad)'
            : 'var(--bar-empty)';

      return `
        <g class="week-bar-group ${isSelected ? 'selected' : ''}" data-date="${day.date}" role="button" tabindex="0">
          <rect x="${(cx - slotW / 2 + 2).toFixed(1)}" y="${padTop - 16}" width="${(slotW - 4).toFixed(1)}" height="${chartH + 48}" rx="10" class="bar-hit-area"/>
          <rect
            x="${(cx - barW / 2).toFixed(1)}"
            y="${y.toFixed(1)}"
            width="${barW.toFixed(1)}"
            height="${barH.toFixed(1)}"
            rx="9"
            fill="${fill}"
            class="week-bar-rect ${hit ? 'hit' : ''}"
          />
          ${
            hit
              ? `<text x="${cx.toFixed(1)}" y="${Math.max(12, y - 18).toFixed(1)}" text-anchor="middle" class="bar-star">${turbo ? '👑' : '★'}</text>`
              : ''
          }
          ${
            day.count > 0
              ? `<text x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle" class="bar-val ${hit ? 'hit' : ''}">${day.count}</text>`
              : ''
          }
          <text x="${cx.toFixed(1)}" y="${svgH - 18}" text-anchor="middle" class="bar-day ${day.isToday ? 'today' : ''}">${day.weekday}</text>
          <text x="${cx.toFixed(1)}" y="${svgH - 5}" text-anchor="middle" class="bar-date">${day.shortDate}</text>
          ${day.isToday ? `<circle cx="${cx.toFixed(1)}" cy="${svgH - 31}" r="2.5" fill="var(--accent-bright)"/>` : ''}
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-card-svg">
      <svg viewBox="0 0 ${svgW} ${svgH}" class="weekly-svg" aria-label="Gráfico semanal de questões">
        <defs>
          <linearGradient id="barHitGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#34D399"/>
            <stop offset="100%" stop-color="#059669"/>
          </linearGradient>
          <linearGradient id="barTurboGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FBBF24"/>
            <stop offset="50%" stop-color="#34D399"/>
            <stop offset="100%" stop-color="#059669"/>
          </linearGradient>
          <linearGradient id="barMidGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38BDF8"/>
            <stop offset="100%" stop-color="#0284C7"/>
          </linearGradient>
        </defs>
        <line x1="${padX}" y1="${goalY.toFixed(1)}" x2="${svgW - padX}" y2="${goalY.toFixed(1)}" class="goal-line"/>
        <text x="${svgW - padX}" y="${(goalY - 5).toFixed(1)}" text-anchor="end" class="goal-line-label">Meta ${goal}/dia</text>
        ${bars}
      </svg>
      <p class="chart-hint">★ Meta batida · 👑 Dia turbo (125%+) · Toque em uma barra para abrir o dia.</p>
    </div>
  `;
}

// 3. Ciclos de 3 Semanas (6 ciclos + Sprint Final)
export function renderThreeWeekCycles(cycles, byDate, refDate) {
  return `
    <div class="cycles-list">
      ${cycles
        .map((c) => {
          const total = c.days.reduce((sum, d) => sum + (byDate.get(d) || 0), 0);
          const pct = Math.min(100, Math.round((total / c.goal) * 100));
          const realPct = Math.round((total / c.goal) * 100);
          const isActive = refDate >= c.startDate && refDate <= c.endDate;
          const isPast = refDate > c.endDate;
          const hit = total >= c.goal;
          let badge = 'Futuro';
          let badgeCls = 'future';
          if (hit) {
            badge = 'Concluído ✓';
            badgeCls = 'done';
          } else if (isActive) {
            badge = 'Em andamento';
            badgeCls = 'active';
          } else if (isPast) {
            badge = `Faltaram ${formatNum(c.goal - total)}`;
            badgeCls = 'warn';
          }
          return `
            <div class="cycle-card ${isActive ? 'is-active' : ''} ${hit ? 'is-done' : ''}">
              <div class="cycle-head">
                <div>
                  <strong>${c.label}</strong>
                  <span class="cycle-dates">${formatShortBR(c.startDate)} – ${formatShortBR(c.endDate)} · ${c.subtitle}</span>
                </div>
                <span class="pill-badge ${badgeCls}">${badge}</span>
              </div>
              <div class="progress-bar-lg">
                <div class="progress-fill ${hit ? 'hit' : ''}" style="width:${pct}%"></div>
              </div>
              <div class="cycle-foot">
                <span><strong>${formatNum(total)}</strong> / ${formatNum(c.goal)} questões</span>
                <span>${realPct}%</span>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

// 4. Metas Mensais + Heatmap de Consistência
export function renderMonthlyAndHeatmap(months, byDate, dailyGoal, refDate) {
  const cards = months
    .map((m) => {
      const total = m.dayList.reduce((sum, d) => sum + (byDate.get(d) || 0), 0);
      const pct = Math.min(100, Math.round((total / m.goal) * 100));
      const realPct = Math.round((total / m.goal) * 100);
      const hit = total >= m.goal;
      const isActive = refDate >= m.start && refDate <= m.end;

      const heatCells = m.dayList
        .map((dateStr) => {
          const c = byDate.get(dateStr) || 0;
          const ratio = c / dailyGoal;
          let level = 0;
          if (c > 0 && ratio < 0.5) level = 1;
          else if (ratio >= 0.5 && ratio < 1) level = 2;
          else if (ratio >= 1 && ratio < 1.25) level = 3;
          else if (ratio >= 1.25) level = 4;
          const isToday = dateStr === refDate;
          const dayNum = dateStr.slice(8);
          return `<button type="button" class="heat-cell lvl-${level} ${isToday ? 'today' : ''}" data-date="${dateStr}" title="${formatShortBR(dateStr)}: ${c} questões">${dayNum}</button>`;
        })
        .join('');

      return `
        <div class="month-card ${isActive ? 'is-active' : ''}">
          <div class="month-head">
            <div>
              <strong>${m.name}</strong>
              <span class="month-dates">${formatShortBR(m.start)} – ${formatShortBR(m.end)} (${m.days} dias)</span>
            </div>
            <div class="month-nums">
              <strong>${formatNum(total)}</strong><span> / ${formatNum(m.goal)}</span>
            </div>
          </div>
          <div class="progress-bar-sm">
            <div class="progress-fill ${hit ? 'hit' : ''}" style="width:${pct}%"></div>
          </div>
          <div class="heatmap-grid">${heatCells}</div>
          <div class="month-foot">
            <span>${realPct}% da meta mensal</span>
            <span>Média: ${formatDec(total / m.days)} q/dia</span>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="heatmap-legend">
      <span>Intensidade diária:</span>
      <span class="lg-dot lvl-0"></span><small>0</small>
      <span class="lg-dot lvl-1"></span><small>&lt;50%</small>
      <span class="lg-dot lvl-2"></span><small>50–99%</small>
      <span class="lg-dot lvl-3"></span><small>Meta ✓</small>
      <span class="lg-dot lvl-4"></span><small>Turbo</small>
    </div>
    <div class="months-list">${cards}</div>
  `;
}

// 5A. Global Lúdico: Trilha Noturna Estrelada com Bandeirinhas (10 marcos dinâmicos)
export function renderGlobalTrail(globalMetrics) {
  const { totalAll, globalGoal, examName } = globalMetrics;
  const step = globalGoal / 10;
  const progress = Math.min(1, totalAll / globalGoal);
  const fmtK = (val) => (val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}K` : `${Math.round(val)}`);

  const nodes = [
    { x: 52, y: 312, label: 'Partida' },
    { x: 130, y: 288, label: fmtK(step * 1) },
    { x: 228, y: 266, label: fmtK(step * 2) },
    { x: 286, y: 234, label: fmtK(step * 3) },
    { x: 196, y: 204, label: fmtK(step * 4) },
    { x: 96, y: 178, label: fmtK(step * 5) },
    { x: 64, y: 142, label: fmtK(step * 6) },
    { x: 160, y: 118, label: fmtK(step * 7) },
    { x: 262, y: 94, label: fmtK(step * 8) },
    { x: 212, y: 60, label: fmtK(step * 9) },
    { x: 168, y: 28, label: `${fmtK(globalGoal)} 🏆` },
  ];

  const stars = [
    [28, 36, 1.5], [76, 22, 1.2], [116, 48, 1.8], [268, 28, 1.6], [308, 56, 1.4],
    [42, 82, 1.3], [296, 128, 1.2], [24, 152, 1.5], [312, 182, 1.3], [142, 66, 1.1],
  ];

  const pathPoints = nodes.map((n, i) => (i === 0 ? `M ${n.x} ${n.y}` : `L ${n.x} ${n.y}`)).join(' ');
  const exactSeg = progress * 10;
  const segIdx = Math.min(9, Math.floor(exactSeg));
  const segT = exactSeg - segIdx;
  const curX = nodes[segIdx].x + (nodes[segIdx + 1].x - nodes[segIdx].x) * segT;
  const curY = nodes[segIdx].y + (nodes[segIdx + 1].y - nodes[segIdx].y) * segT;

  const activePts = nodes.slice(0, segIdx + 1).map((n) => `${n.x} ${n.y}`);
  activePts.push(`${curX.toFixed(1)} ${curY.toFixed(1)}`);
  const activePath = `M ${activePts.join(' L ')}`;

  const stopsSvg = nodes
    .map((n, idx) => {
      const targetVal = idx * step;
      const reached = totalAll >= targetVal && (idx === 0 || totalAll > 0);
      const isSummit = idx === 10;
      const r = isSummit ? 9.5 : idx === 0 || idx === 5 ? 7 : 5.5;
      const labelOffset = idx % 2 === 0 ? 15 : -14;
      const flag = reached && idx > 0
        ? `<g class="camp-flag">
             <line x1="${n.x}" y1="${n.y - r}" x2="${n.x}" y2="${n.y - r - 12}" stroke="${isSummit ? '#FBBF24' : '#34D399'}" stroke-width="1.6"/>
             <polygon points="${n.x},${n.y - r - 12} ${n.x + 10},${n.y - r - 8.5} ${n.x},${n.y - r - 5}" fill="${isSummit ? '#FBBF24' : '#10B981'}"/>
           </g>`
        : '';
      return `
        <g class="trail-node ${reached ? 'reached' : ''}">
          ${flag}
          <circle cx="${n.x}" cy="${n.y}" r="${r}" class="trail-dot ${isSummit ? 'summit' : ''}"/>
          <text x="${n.x + (isSummit ? 16 : 0)}" y="${isSummit ? n.y + 4 : n.y + labelOffset}" text-anchor="${isSummit ? 'start' : 'middle'}" class="trail-lbl ${isSummit ? 'summit' : ''}">${n.label}</text>
        </g>
      `;
    })
    .join('');

  const nextMilestone = Math.min(globalGoal, (Math.floor(totalAll / step) + 1) * step);
  const toNext = Math.max(0, nextMilestone - totalAll);

  return `
    <div class="global-visual-card trail-scene">
      <div class="visual-card-head">
        <h4>🏔️ Escalada até ${escapeHtml(examName || 'ENAMED')} (10 Marcos)</h4>
        <span>${totalAll >= globalGoal ? 'Topo conquistado! 🏆' : `Faltam ${formatNum(toNext)} para ${formatNum(nextMilestone)}`}</span>
      </div>
      <svg viewBox="0 0 336 336" class="trail-svg" aria-label="Trilha estrelada de 10 marcos até 10.000 questões">
        <defs>
          <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="mtnBack" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#06B6D4" stop-opacity="0.14"/>
            <stop offset="100%" stop-color="#0F172A" stop-opacity="0.02"/>
          </linearGradient>
          <linearGradient id="mtnFront" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10B981" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="#06B6D4" stop-opacity="0.03"/>
          </linearGradient>
          <linearGradient id="trailGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stop-color="#38BDF8"/>
            <stop offset="55%" stop-color="#10B981"/>
            <stop offset="100%" stop-color="#FBBF24"/>
          </linearGradient>
        </defs>

        <!-- Estrelas e halo lunar -->
        <circle cx="282" cy="44" r="34" fill="url(#moonGlow)"/>
        <circle cx="282" cy="44" r="9" fill="#E0F2FE" fill-opacity="0.85"/>
        ${stars.map(([sx, sy, sr], i) => `<circle cx="${sx}" cy="${sy}" r="${sr}" class="twinkle-star" style="animation-delay:${(i * 0.35).toFixed(2)}s"/>`).join('')}

        <!-- Montanhas em camadas -->
        <polygon points="-10,336 74,158 148,248 232,126 346,336" fill="url(#mtnBack)"/>
        <polygon points="10,336 112,130 168,26 244,142 326,336" fill="url(#mtnFront)"/>
        <polygon points="168,26 146,68 160,60 168,72 178,61 191,70" fill="#F8FAFC" fill-opacity="0.2"/>

        <path d="${pathPoints}" class="trail-bg-line"/>
        <path d="${activePath}" class="trail-active-line" stroke="url(#trailGrad)"/>
        ${stopsSvg}

        <!-- Marcador animado da posição atual -->
        <g class="climber-marker">
          <circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="15" class="climber-pulse"/>
          <circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="6.5" class="climber-core"/>
        </g>
      </svg>
    </div>
  `;
}

// 5B. Global Lúdico: Mosaico de 100 Blocos Interativo (destaque dourado nos múltiplos de 10%)
export function renderGlobalMosaic(globalMetrics, selectedTileIdx = null) {
  const { totalAll, globalGoal } = globalMetrics;
  const blockSize = globalGoal / 100;
  const fullBlocks = Math.min(100, Math.floor(totalAll / blockSize));
  const activeStart = Math.round(fullBlocks * blockSize);
  const activeEnd = Math.round((fullBlocks + 1) * blockSize);
  const activeSpan = Math.max(1, activeEnd - activeStart);
  const partialCount = fullBlocks >= 100 ? 0 : Math.max(0, totalAll - activeStart);
  const partialPct = fullBlocks >= 100 ? 0 : Math.min(99, Math.round((partialCount / activeSpan) * 100));

  let tiles = '';
  for (let i = 0; i < 100; i++) {
    const startQ = Math.round(i * blockSize) + 1;
    const endQ = Math.round((i + 1) * blockSize);
    const isMilestone = (i + 1) % 10 === 0;
    const isSelected = selectedTileIdx === i;

    if (i < fullBlocks) {
      const tier = isMilestone ? 'tier-gold' : i >= 50 ? 'tier-emerald' : 'tier-cyan';
      tiles += `<button type="button" class="mosaic-tile filled ${tier} ${isMilestone ? 'is-milestone' : ''} ${isSelected ? 'selected' : ''}" data-tile="${i}" title="Bloco ${i + 1}: ${formatNum(startQ)}–${formatNum(endQ)} ✓"></button>`;
    } else if (i === fullBlocks && partialPct > 0) {
      tiles += `<button type="button" class="mosaic-tile partial ${isMilestone ? 'is-milestone' : ''} ${isSelected ? 'selected' : ''}" data-tile="${i}" title="Bloco ${i + 1}: ${partialPct}%"><span style="height:${partialPct}%"></span></button>`;
    } else {
      tiles += `<button type="button" class="mosaic-tile ${isMilestone ? 'is-milestone' : ''} ${isSelected ? 'selected' : ''}" data-tile="${i}" title="Bloco ${i + 1}: ${formatNum(startQ)}–${formatNum(endQ)}"></button>`;
    }
  }

  const milestoneStep = Math.round(globalGoal / 10);
  let detailHtml = `<div class="mosaic-detail">Toque em qualquer bloco para inspecionar · Bordas douradas = marcos de ${formatNum(milestoneStep)}.</div>`;
  if (selectedTileIdx !== null && selectedTileIdx >= 0 && selectedTileIdx < 100) {
    const startQ = Math.round(selectedTileIdx * blockSize) + 1;
    const endQ = Math.round((selectedTileIdx + 1) * blockSize);
    const isMilestone = (selectedTileIdx + 1) % 10 === 0;
    let status = 'A conquistar';
    if (selectedTileIdx < fullBlocks) status = 'Concluído ✓';
    else if (selectedTileIdx === fullBlocks && partialPct > 0) status = `Em progresso (${formatNum(partialCount)}/${formatNum(activeSpan)} · ${partialPct}%)`;
    detailHtml = `<div class="mosaic-detail active"><strong>Bloco ${selectedTileIdx + 1}${isMilestone ? ` · Marco ${formatNum(endQ)} 🏆` : ''}</strong> — Questões ${formatNum(startQ)} a ${formatNum(endQ)}: <span>${status}</span></div>`;
  }

  const goalLabel = globalGoal >= 1000 ? `${(globalGoal / 1000).toFixed(globalGoal % 1000 === 0 ? 0 : 1)}K` : formatNum(globalGoal);
  const blockLabel = Number.isInteger(blockSize) ? formatNum(blockSize) : formatDec(blockSize);
  return `
    <div class="global-visual-card">
      <div class="visual-card-head">
        <h4>🟩 Mosaico ${goalLabel} (100 Blocos)</h4>
        <span>${fullBlocks}/100 completos · 1 bloco = ${blockLabel} q.</span>
      </div>
      <div class="mosaic-grid">${tiles}</div>
      ${detailHtml}
    </div>
  `;
}

// 5C. Global Analítico: Curva Acumulada Real vs. Meta Ideal (04/01 a 14/05)
export function renderGlobalPaceChart(globalMetrics) {
  const { curvePoints, globalGoal } = globalMetrics;
  const svgW = 340;
  const svgH = 185;
  const padL = 38;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const w = svgW - padL - padR;
  const h = svgH - padT - padB;

  const maxY = Math.max(
    globalGoal,
    ...curvePoints.map((p) => (p.actual !== null ? p.actual : 0))
  );

  const denom = Math.max(1, curvePoints.length - 1);
  const xOf = (idx) => (curvePoints.length <= 1 ? padL + w / 2 : padL + (idx / denom) * w);
  const yOf = (val) => padT + h * (1 - val / maxY);

  const idealPath = curvePoints.length <= 1
    ? `M ${padL} ${yOf(globalGoal).toFixed(1)} L ${(svgW - padR).toFixed(1)} ${yOf(globalGoal).toFixed(1)}`
    : `M ${xOf(0).toFixed(1)} ${yOf(curvePoints[0].ideal).toFixed(1)} L ${xOf(curvePoints.length - 1).toFixed(1)} ${yOf(globalGoal).toFixed(1)}`;

  const actualPts = curvePoints
    .map((p, idx) => (p.actual !== null ? { x: xOf(idx), y: yOf(p.actual), val: p.actual } : null))
    .filter(Boolean);

  let actualPath = '';
  let actualArea = '';
  let lastPt = null;
  if (actualPts.length > 0) {
    actualPath = actualPts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
    const baseY = padT + h;
    actualArea = `${actualPath} L ${actualPts[actualPts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${actualPts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`;
    lastPt = actualPts[actualPts.length - 1];
  }

  const yTicks = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => {
      const val = Math.round(maxY * t);
      const y = yOf(val);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${svgW - padR}" y2="${y.toFixed(1)}" class="pace-grid-line"/>
        <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" class="pace-axis">${val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : val}</text>
      `;
    })
    .join('');

  const lastIdx = Math.max(0, curvePoints.length - 1);
  const tickPositions = [...new Set([0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(lastIdx * t)))];
  const xLabels = tickPositions
    .map((idx) => {
      const pt = curvePoints[idx] || curvePoints[0];
      return `<text x="${xOf(idx).toFixed(1)}" y="${svgH - 8}" text-anchor="middle" class="pace-axis">${formatShortBR(pt.date)}</text>`;
    })
    .join('');

  const deltaLabel =
    globalMetrics.elapsedScheduleDays === 0
      ? `Início em ${formatShortBR(globalMetrics.startDate || SCHEDULE.START_DATE)}`
      : globalMetrics.deltaVsIdeal >= 0
        ? `+${formatNum(globalMetrics.deltaVsIdeal)} acima da linha ideal`
        : `${formatNum(Math.abs(globalMetrics.deltaVsIdeal))} abaixo da linha ideal`;

  return `
    <div class="global-visual-card">
      <div class="visual-card-head">
        <h4>📈 Ritmo Real vs. Meta Ideal</h4>
        <span class="${globalMetrics.deltaVsIdeal >= 0 ? 'txt-good' : 'txt-warn'}">${deltaLabel}</span>
      </div>
      <svg viewBox="0 0 ${svgW} ${svgH}" class="pace-svg" aria-label="Curva acumulada real versus meta ideal">
        <defs>
          <linearGradient id="paceAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10B981" stop-opacity="0.42"/>
            <stop offset="100%" stop-color="#10B981" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        ${yTicks}
        <path d="${idealPath}" class="pace-ideal-line"/>
        ${actualArea ? `<path d="${actualArea}" fill="url(#paceAreaGrad)"/>` : ''}
        ${actualPath ? `<path d="${actualPath}" class="pace-actual-line"/>` : ''}
        ${lastPt ? `<circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="4.5" fill="#34D399" stroke="var(--card-bg)" stroke-width="2"/>` : ''}
        ${xLabels}
      </svg>
      <div class="pace-legend">
        <span><i class="dot-actual"></i> Seu avanço acumulado</span>
        <span><i class="dot-ideal"></i> Linha ideal (${formatNum(globalGoal)})</span>
      </div>
    </div>
  `;
}
