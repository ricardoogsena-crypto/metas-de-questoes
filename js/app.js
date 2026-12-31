// Controlador principal do PWA — Meta ENAMED 10K (Edição Lúdica)
import {
  SCHEDULE,
  MEDICAL_SPECIALTIES,
  STUDY_TAGS,
  todayStr,
  addDays,
  diffDays,
  formatShortBR,
  formatFriendlyDate,
  formatFullDate,
  getMondayOfWeek,
  getScheduleConfig,
  aggregateByDate,
  getScheduleWeeks,
  getThreeWeekCycles,
  getMonthlyTargets,
  computeWeekMetrics,
  computeGlobalMetrics,
  computeAchievements,
  computeResidencyRank,
} from './schedule.js';

import {
  loadProfiles,
  getActiveProfileId,
  setActiveProfileId,
  createProfile,
  deleteProfile,
  renameProfileLabel,
  loadEntries,
  saveEntries,
  loadSettings,
  saveSettings,
  createEntry,
  exportBackupJSON,
  parseBackupJSON,
  generateDemoDataset,
} from './storage.js';

import {
  escapeHtml,
  formatNum,
  formatDec,
  renderDailyGauge,
  renderWeeklyBarChart,
  renderThreeWeekCycles,
  renderMonthlyAndHeatmap,
  renderGlobalTrail,
  renderGlobalMosaic,
  renderGlobalPaceChart,
} from './charts.js';

import {
  playClickSound,
  playBlockSound,
  playGoalFanfare,
} from './sound.js';

const state = {
  profileId: getActiveProfileId(),
  entries: loadEntries(),
  settings: loadSettings(),
  activeTab: 'today', // 'today' | 'rhythm' | 'global' | 'history' | 'badges'
  rhythmSub: 'week', // 'week' | 'cycles' | 'month'
  badgeFilter: 'all', // 'all' | 'unlocked' | 'ritmo' | 'constancia' | 'intensidade' | 'ciclos' | 'marcos'
  selectedDate: todayStr(),
  selectedTag: 'geral',
  selectedWeekIdx: null,
  selectedMosaicTile: null,
  historyFilterTag: 'all',
  globalRevealed: false, // Meta Global começa ESCONDIDA por padrão
  demoMode: false,
  demoData: null,
  lastActionUndo: null,
  toastTimer: null,
};

function getRefDate() {
  return state.demoMode && state.demoData ? state.demoData.demoRefDate : todayStr();
}

function getActiveEntries() {
  return state.demoMode && state.demoData ? state.demoData.entries : state.entries;
}

function applyThemeAndSoundUI() {
  const theme = state.settings.theme || 'dark';
  document.documentElement.setAttribute('data-theme', theme);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme === 'dark' ? '#060b16' : '#eef4fa');
  }
  const themeBtn = document.getElementById('btnTheme');
  if (themeBtn) {
    themeBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
    themeBtn.title = theme === 'dark' ? 'Mudar para modo claro' : 'Mudar para modo escuro';
  }
  const soundBtn = document.getElementById('btnSound');
  if (soundBtn) {
    const on = state.settings.soundEnabled !== false;
    soundBtn.innerHTML = on
      ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>'
      : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    soundBtn.classList.toggle('sound-off', !on);
    soundBtn.title = on ? 'Silenciar sons de feedback' : 'Ativar sons de feedback';
  }
}

function applyDynamicMood(entries) {
  const byDate = aggregateByDate(entries);
  const count = byDate.get(state.selectedDate) || 0;
  const goal = state.settings.dailyGoal || SCHEDULE.DEFAULT_DAILY_GOAL;
  const pct = (count / goal) * 100;

  let mood = 'idle';
  if (count > goal) mood = 'bonus';
  else if (count >= goal) mood = 'hit';
  else if (pct >= 70) mood = 'close';
  else if (count > 0) mood = 'active';
  document.body.setAttribute('data-mood', mood);
}

function spawnFloatPop(qty) {
  const target = document.getElementById('gaugeDropTarget');
  if (!target) return;
  const pop = document.createElement('div');
  pop.className = 'float-pop';
  pop.textContent = `+${qty}!`;
  target.appendChild(pop);
  setTimeout(() => pop.remove(), 920);
}

function getTagInfo(tagId) {
  return STUDY_TAGS.find((t) => t.id === tagId) || STUDY_TAGS[0];
}

function getAvailableWeeks(entries, refDate) {
  const cfg = getScheduleConfig(state.settings);
  const scheduleWeeks = getScheduleWeeks(state.settings);
  const weeks = [];

  if (refDate < cfg.startDate) {
    const mon = getMondayOfWeek(refDate);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(mon, i);
      if (d < cfg.startDate) days.push(d);
    }
    if (days.length > 0) {
      weeks.push({
        index: 0,
        label: `Aquecimento (Pré-${formatShortBR(cfg.startDate)})`,
        startDate: days[0],
        endDate: days[days.length - 1],
        days,
        goal: Math.round(cfg.dailyGoal * days.length),
        isFull: days.length === 7,
      });
    }
  }
  return [...weeks, ...scheduleWeeks];
}

function findCurrentWeekIndex(weeks, refDate) {
  const cfg = getScheduleConfig(state.settings);
  const idx = weeks.findIndex((w) => refDate >= w.startDate && refDate <= w.endDate);
  if (idx >= 0) return idx;
  return refDate < cfg.startDate ? 0 : weeks.length - 1;
}

function showToast(message, undoFn = null) {
  const toast = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMsg');
  const toastUndo = document.getElementById('toastUndo');
  if (!toast) return;

  state.lastActionUndo = undoFn;
  toastMsg.textContent = message;
  toastUndo.style.display = undoFn ? 'inline-block' : 'none';
  toast.classList.add('show');

  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    state.lastActionUndo = null;
  }, 4500);
}

let confettiAnimId = null;

function launchConfetti() {
  const canvas = document.getElementById('confettiCanvas');
  if (!canvas) return;
  if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#10B981', '#34D399', '#06B6D4', '#FBBF24', '#A3E635', '#F472B6'];
  const particles = Array.from({ length: 72 }, () => ({
    x: canvas.width * (0.18 + Math.random() * 0.64),
    y: canvas.height * 0.3,
    vx: (Math.random() - 0.5) * 10,
    vy: -Math.random() * 9.5 - 3,
    size: Math.random() * 6 + 4,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.25,
    alpha: 1,
  }));

  let frame = 0;
  function step() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    frame++;
    let alive = false;
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.rot += p.vrot;
      p.alpha -= 0.014;
      if (p.alpha > 0) {
        alive = true;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
    }
    if (alive && frame < 115) {
      confettiAnimId = requestAnimationFrame(step);
    } else {
      confettiAnimId = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  confettiAnimId = requestAnimationFrame(step);
}

function addQuestions(count, note = '') {
  const qty = Math.round(Number(count));
  if (!qty || qty <= 0) {
    showToast('Informe um número válido de questões.');
    return;
  }

  const soundOn = state.settings.soundEnabled !== false;
  const refDate = getRefDate();
  const list = getActiveEntries();
  const byDateBefore = aggregateByDate(list);
  const prevDayTotal = byDateBefore.get(state.selectedDate) || 0;
  const prevBadges = computeAchievements(list, state.settings, refDate).unlockedCount;

  const entry = createEntry({
    date: state.selectedDate,
    count: qty,
    tag: state.selectedTag,
    note,
  });

  if (state.demoMode && state.demoData) {
    state.demoData.entries = [entry, ...state.demoData.entries];
  } else {
    state.entries = [entry, ...state.entries];
    saveEntries(state.entries, state.profileId);
  }

  const updatedList = getActiveEntries();
  const newDayTotal = prevDayTotal + qty;
  const dailyGoal = state.settings.dailyGoal || SCHEDULE.DEFAULT_DAILY_GOAL;
  const newBadges = computeAchievements(updatedList, state.settings, refDate).unlockedCount;

  const justHitDaily = prevDayTotal < dailyGoal && newDayTotal >= dailyGoal;
  const hitBlock20 = Math.floor(prevDayTotal / 20) < Math.floor(newDayTotal / 20);

  if (justHitDaily || newBadges > prevBadges) {
    playGoalFanfare(soundOn);
    launchConfetti();
  } else if (hitBlock20) {
    playBlockSound(soundOn);
  } else {
    playClickSound(soundOn);
  }

  const msg = justHitDaily
    ? `🎯 +${qty} questões! Meta diária batida!`
    : newBadges > prevBadges
      ? `🏅 +${qty} questões e nova conquista desbloqueada!`
      : `+${qty} questões registradas (${formatShortBR(state.selectedDate)})`;

  showToast(msg, () => {
    deleteEntry(entry.id, true);
  });

  render();
  spawnFloatPop(qty);
}

function deleteEntry(id, silent = false) {
  const list = getActiveEntries();
  const target = list.find((e) => e.id === id);
  if (!target) return;

  if (state.demoMode && state.demoData) {
    state.demoData.entries = state.demoData.entries.filter((e) => e.id !== id);
  } else {
    state.entries = state.entries.filter((e) => e.id !== id);
    saveEntries(state.entries, state.profileId);
  }

  if (!silent) {
    showToast(`Registro de ${target.count} questões removido.`, () => {
      if (state.demoMode && state.demoData) {
        state.demoData.entries = [target, ...state.demoData.entries];
      } else {
        state.entries = [target, ...state.entries];
        saveEntries(state.entries, state.profileId);
      }
      render();
    });
  }
  render();
}

function toggleDemoMode() {
  state.demoMode = !state.demoMode;
  state.selectedMosaicTile = null;
  if (state.demoMode) {
    state.demoData = generateDemoDataset(state.settings);
    state.selectedDate = state.demoData.demoRefDate;
    state.selectedWeekIdx = null;
    showToast('Modo Prévia ativado — seus dados reais estão intactos.');
  } else {
    state.demoData = null;
    state.selectedDate = todayStr();
    state.selectedWeekIdx = null;
    showToast('Voltando para seus dados reais.');
  }
  render();
}

function openBadgeModal(badge) {
  const modal = document.getElementById('badgeModal');
  const body = document.getElementById('badgeModalBody');
  if (!modal || !body || !badge) return;

  body.innerHTML = `
    <div class="badge-modal-body">
      <div class="badge-modal-big-icon">${badge.icon}</div>
      <span class="pill-badge ${badge.unlocked ? 'done' : 'active'}">${badge.unlocked ? 'Conquista Desbloqueada ✓' : `Em progresso · ${badge.progress}%`}</span>
      <h3 style="margin:10px 0 6px; font-size:19px;">${escapeHtml(badge.title)}</h3>
      <p style="margin:0 0 14px; font-size:13.5px; color:var(--text-soft);">${escapeHtml(badge.desc)}</p>
      <div class="progress-bar-lg" style="margin:0 0 16px;">
        <div class="progress-fill ${badge.unlocked ? 'hit' : ''}" style="width:${badge.progress}%"></div>
      </div>
      <button type="button" class="btn-solid" id="btnCloseBadgeModalInner" style="width:100%;">Fechar</button>
    </div>
  `;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.getElementById('btnCloseBadgeModalInner').addEventListener('click', () => {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  });
}

// ---------- RENDERERS POR ABA ----------

function renderTodayTab(entries, refDate) {
  const byDate = aggregateByDate(entries);
  const dailyGoal = state.settings.dailyGoal || SCHEDULE.DEFAULT_DAILY_GOAL;
  const global = computeGlobalMetrics(entries, state.settings, refDate);
  const rank = computeResidencyRank(global.totalAll, state.settings);
  const dayCount = byDate.get(state.selectedDate) || 0;
  const remainingToday = Math.max(0, dailyGoal - dayCount);
  const dayEntries = entries.filter((e) => e.date === state.selectedDate);
  const isToday = state.selectedDate === refDate;

  const qBtns = Array.isArray(state.settings.quickButtons) && state.settings.quickButtons.length === 4
    ? state.settings.quickButtons
    : [20, 10, 5, 50];
  const qLabels = ['bloco padrão', 'rápido', 'ajuste', 'intensivo'];
  const quickBtnsHtml = qBtns
    .map(
      (val, i) => `
        <button type="button" class="quick-btn ${i === 0 ? 'primary' : ''}" data-quick="${val}">
          <strong>+${val}</strong>
          <span>${qLabels[i]}</span>
        </button>
      `
    )
    .join('');

  const finishDayBtnHtml =
    remainingToday > 0 && remainingToday <= 39
      ? `<button type="button" class="finish-day-btn" data-quick="${remainingToday}">🎯 Fechar meta de hoje (+${remainingToday})</button>`
      : '';

  // Lembrete diário discreto (quando ativado e já passou do horário)
  let nudgeHtml = '';
  if (isToday && remainingToday > 0 && state.settings.reminderEnabled && state.settings.reminderTime) {
    const now = new Date();
    const curHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (curHHMM >= state.settings.reminderTime) {
      nudgeHtml += `<div class="soft-nudge"><span>⏰ Lembrete (${state.settings.reminderTime}) · faltam <strong>${remainingToday}</strong> questões hoje.</span></div>`;
    }
  }
  // Lembrete suave de backup semanal (somente para dados reais com >= 100 questões)
  if (!state.demoMode && global.totalAll >= 100) {
    const lastBk = state.settings.lastBackupAt ? new Date(state.settings.lastBackupAt).getTime() : 0;
    const daysSinceBk = (Date.now() - lastBk) / 86400000;
    if (!lastBk || daysSinceBk >= 7) {
      nudgeHtml += `<div class="soft-nudge"><span>💾 Guarde seu avanço com um backup rápido em JSON.</span><button type="button" id="btnQuickBackup">Exportar</button></div>`;
    }
  }

  const tagsHtml = STUDY_TAGS.map(
    (t) =>
      `<button type="button" class="tag-chip ${state.selectedTag === t.id ? 'selected' : ''}" data-tag="${t.id}">${t.label}</button>`
  ).join('');

  const logsHtml =
    dayEntries.length === 0
      ? `<div class="empty-state">Nenhum lançamento em ${formatFriendlyDate(state.selectedDate)}.<br/>Toque em <strong>+${qBtns[0]}</strong> ou digite o total acima para começar!</div>`
      : `<div class="mini-log-list">
          ${dayEntries
            .map((e) => {
              const tag = getTagInfo(e.tag);
              const timeStr = e.createdAt
                ? new Date(e.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                : '';
              return `
                <div class="log-item">
                  <div class="log-left">
                    <span class="log-count-badge">+${e.count}</span>
                    <div class="log-meta">
                      <strong>${tag.label}${e.note ? ` · ${escapeHtml(e.note)}` : ''}</strong>
                      <span>${timeStr || formatShortBR(e.date)}</span>
                    </div>
                  </div>
                  <button type="button" class="log-del-btn" data-del="${e.id}" title="Remover lançamento">✕</button>
                </div>
              `;
            })
            .join('')}
        </div>`;

  const onboardingHint =
    !state.demoMode && entries.length === 0
      ? `
        <div class="card" style="text-align:center; padding:14px;">
          <p style="margin:0 0 10px; font-size:13px; color:var(--text-soft);">
            Quer explorar o <strong>visual completo preenchido</strong> (ondas, trilha estrelada e conquistas)?
          </p>
          <button type="button" class="btn-outline" id="btnTryDemoInline">✨ Ver Exemplo Visual (Modo Prévia)</button>
        </div>
      `
      : '';

  return `
    ${nudgeHtml}
    <section class="card">
      <div class="card-title-row">
        <h2>🎯 Meta Diária</h2>
        <div class="chip-group">
          <button type="button" class="rank-pill" id="btnOpenRanks" title="Ver sua patente e conquistas">${rank.icon} Nv.${rank.level}</button>
          <span class="streak-chip" title="Dias seguidos batendo a meta">🔥 ${global.currentStreak}d</span>
        </div>
      </div>

      <div class="date-bar">
        <button type="button" class="date-nav-btn" id="btnPrevDay" aria-label="Dia anterior">‹</button>
        <div class="date-center">
          <strong>${isToday ? 'Hoje · ' : ''}${formatFriendlyDate(state.selectedDate)}</strong>
          <span>${isToday ? formatFullDate(state.selectedDate) : 'Toque para trocar a data'}</span>
          <input type="date" class="date-picker-hidden" id="datePicker" value="${state.selectedDate}" aria-label="Selecionar data"/>
        </div>
        <button type="button" class="date-nav-btn" id="btnNextDay" aria-label="Próximo dia">›</button>
      </div>

      ${renderDailyGauge({ count: dayCount, goal: dailyGoal, primaryQuick: qBtns[0] })}
    </section>

    <section class="card">
      <div class="card-title-row">
        <h3>⚡ Lançar Questões</h3>
        ${!isToday ? `<button type="button" class="btn-outline" id="btnJumpToday" style="padding:5px 10px;font-size:11.5px;">Voltar p/ Hoje</button>` : `<span style="font-size:11.5px;color:var(--text-soft);">De ${qBtns[0]} em ${qBtns[0]} ou tudo de vez</span>`}
      </div>

      <div class="quick-grid">
        ${quickBtnsHtml}
      </div>

      ${finishDayBtnHtml}

      <form id="customAddForm" class="custom-add-row">
        <input type="number" id="customCountInput" class="custom-input" min="1" max="1000" inputmode="numeric" placeholder="Ou digite todas de vez (ex: ${dailyGoal})"/>
        <button type="submit" class="btn-solid">Somar</button>
      </form>

      <div class="tag-row" aria-label="Grande área (opcional)">
        ${tagsHtml}
      </div>
    </section>

    ${onboardingHint}

    <section class="card">
      <div class="card-title-row">
        <h3>📝 Lançamentos do Dia</h3>
        <span style="font-size:12px;color:var(--text-soft);">${dayEntries.length} ${dayEntries.length === 1 ? 'registro' : 'registros'}</span>
      </div>
      ${logsHtml}
    </section>
  `;
}

function renderRhythmTab(entries, refDate) {
  const byDate = aggregateByDate(entries);
  const dailyGoal = state.settings.dailyGoal || SCHEDULE.DEFAULT_DAILY_GOAL;

  const subNav = `
    <div class="sub-tabs" role="tablist">
      <button type="button" class="sub-tab ${state.rhythmSub === 'week' ? 'active' : ''}" data-rsub="week">Semanal</button>
      <button type="button" class="sub-tab ${state.rhythmSub === 'cycles' ? 'active' : ''}" data-rsub="cycles">3 Semanas</button>
      <button type="button" class="sub-tab ${state.rhythmSub === 'month' ? 'active' : ''}" data-rsub="month">Mensal</button>
    </div>
  `;

  if (state.rhythmSub === 'week') {
    const weeks = getAvailableWeeks(entries, refDate);
    if (state.selectedWeekIdx === null || state.selectedWeekIdx >= weeks.length) {
      state.selectedWeekIdx = findCurrentWeekIndex(weeks, refDate);
    }
    const wk = computeWeekMetrics(weeks[state.selectedWeekIdx], byDate, dailyGoal, refDate);
    const pctClamped = Math.min(100, wk.pct);

    let balanceHtml = '';
    if (wk.elapsedDays > 0) {
      if (wk.total >= wk.goal) {
        balanceHtml = `<div class="balance-pill ahead"><span>✨ Meta da semana fechada!</span><strong>+${formatNum(wk.total - wk.goal)} de folga</strong></div>`;
      } else if (wk.balance > 0) {
        balanceHtml = `<div class="balance-pill ahead"><span>✨ Saldo positivo na semana</span><strong>+${formatNum(wk.balance)} questões</strong></div>`;
      } else if (wk.balance === 0) {
        balanceHtml = `<div class="balance-pill"><span>✓ Ritmo exatamente na linha da semana</span><strong>0 saldo</strong></div>`;
      } else {
        const compText =
          wk.daysLeftToCompensate > 0
            ? `~${Math.ceil(wk.neededPerRemainingDay)}/dia nos próximos ${wk.daysLeftToCompensate}d`
            : `Semana encerrada`;
        balanceHtml = `<div class="balance-pill behind"><span>⚖️ Saldo ${formatNum(wk.balance)} na semana</span><strong>${compText}</strong></div>`;
      }
    }

    return `
      ${subNav}
      <section class="card">
        <div class="date-bar" style="margin-bottom:14px;">
          <button type="button" class="date-nav-btn" id="btnPrevWeek" ${state.selectedWeekIdx <= 0 ? 'disabled style="opacity:0.35"' : ''}>‹</button>
          <div class="date-center">
            <strong>${wk.label}</strong>
            <span>${formatShortBR(wk.startDate)} a ${formatShortBR(wk.endDate)} (${wk.days.length} dias)</span>
          </div>
          <button type="button" class="date-nav-btn" id="btnNextWeek" ${state.selectedWeekIdx >= weeks.length - 1 ? 'disabled style="opacity:0.35"' : ''}>›</button>
        </div>

        <div class="kpi-grid-3">
          <div class="kpi-box">
            <span>Total Semana</span>
            <strong>${formatNum(wk.total)}</strong>
            <small>de ${formatNum(wk.goal)}</small>
          </div>
          <div class="kpi-box">
            <span>Média Semanal</span>
            <strong style="color:var(--cyan);">${formatDec(wk.avgElapsed)}</strong>
            <small>q/dia decorrido</small>
          </div>
          <div class="kpi-box">
            <span>Dias na Meta</span>
            <strong style="color:var(--accent-bright);">${wk.daysHit}/${wk.days.length}</strong>
            <small>${wk.pct}% da semana</small>
          </div>
        </div>

        <div class="progress-bar-lg">
          <div class="progress-fill ${wk.total >= wk.goal ? 'hit' : ''}" style="width:${pctClamped}%"></div>
        </div>
        <div class="cycle-foot" style="margin-bottom:10px;">
          <span>${wk.total >= wk.goal ? `Semana concluída! +${formatNum(wk.total - wk.goal)} extras` : `Faltam ${formatNum(wk.remaining)} questões na semana`}</span>
          <span>Média cheia: ${formatDec(wk.avgFullWeek)}/d</span>
        </div>

        ${balanceHtml}

        ${renderWeeklyBarChart(wk, state.selectedDate)}
      </section>
    `;
  }

  if (state.rhythmSub === 'cycles') {
    const cycles = getThreeWeekCycles(state.settings);
    return `
      ${subNav}
      <section class="card">
        <div class="card-title-row">
          <h2>🧭 Ciclos de 3 Semanas</h2>
          <span style="font-size:11.5px;color:var(--text-soft);">${cycles.length} blocos no cronograma</span>
        </div>
        ${renderThreeWeekCycles(cycles, byDate, refDate)}
      </section>
    `;
  }

  const months = getMonthlyTargets(state.settings);
  const firstM = months[0]?.name?.slice(0, 3) || '';
  const lastM = months[months.length - 1]?.name?.slice(0, 3) || '';
  return `
    ${subNav}
    <section class="card">
      <div class="card-title-row">
        <h2>📆 Metas Mensais & Mapa de Calor</h2>
        <span style="font-size:11.5px;color:var(--text-soft);">${firstM} – ${lastM}</span>
      </div>
      ${renderMonthlyAndHeatmap(months, byDate, dailyGoal, refDate)}
    </section>
  `;
}

function renderGlobalTab(entries, refDate) {
  const cfg = getScheduleConfig(state.settings);
  if (!state.globalRevealed) {
    return `
      <section class="global-veil">
        <div class="veil-icon">🏔️</div>
        <h2>Meta Global Oculta</h2>
        <p>
          O painel das <strong>${formatNum(cfg.globalGoal)} questões</strong> até ${formatShortBR(cfg.endDate)} (${escapeHtml(cfg.specialty)}) fica guardado por padrão para manter sua mente leve no dia de hoje.
        </p>
        <button type="button" class="btn-reveal" id="btnRevealGlobal">👁️ Revelar Jornada</button>
      </section>

      <section class="card" style="text-align:center;">
        <p style="margin:0; font-size:13px; color:var(--text-soft);">
          Ao revelar, você acompanha sua <strong>Média Global</strong>, a <strong>Escalada Estrelada de 10 Marcos</strong>, o <strong>Mosaico Interativo</strong> e a <strong>Curva de Ritmo</strong> até ${escapeHtml(cfg.examName)} (${formatShortBR(cfg.examDate)}).
        </p>
      </section>
    `;
  }

  const g = computeGlobalMetrics(entries, state.settings, refDate);
  const pctClamped = Math.min(100, g.pct);

  return `
    <section class="card">
      <div class="card-title-row">
        <h2>🏔️ ${escapeHtml(g.examName)} · ${escapeHtml(g.specialty)}</h2>
        <button type="button" class="btn-outline" id="btnHideGlobal" style="padding:6px 10px;font-size:12px;">🙈 Ocultar</button>
      </div>

      <div class="kpi-grid-2">
        <div class="kpi-box">
          <span>Acumulado Global</span>
          <strong style="color:var(--accent-bright);">${formatNum(g.totalAll)}</strong>
          <small>de ${formatNum(g.globalGoal)} (${formatDec(g.pct)}%)</small>
        </div>
        <div class="kpi-box">
          <span>Média Global</span>
          <strong style="color:var(--cyan);">${formatDec(g.globalAvgActive)}</strong>
          <small>q/dia estudado (${g.activeDays}d)</small>
        </div>
        <div class="kpi-box">
          <span>Ritmo Necessário</span>
          <strong style="color:${g.requiredPace > g.dailyGoal + 4 ? 'var(--amber)' : 'var(--text)'};">${formatDec(g.requiredPace)}</strong>
          <small>q/dia até ${formatShortBR(g.endDate)}</small>
        </div>
        <div class="kpi-box">
          <span>Prova ${escapeHtml(g.examName)}</span>
          <strong style="color:var(--amber);">${g.daysUntilExam}d</strong>
          <small>${formatShortBR(g.examDate)} · Meta encerra ${formatShortBR(g.endDate)}</small>
        </div>
      </div>

      <div class="progress-bar-lg">
        <div class="progress-fill ${g.totalAll >= g.globalGoal ? 'hit' : ''}" style="width:${pctClamped}%"></div>
      </div>
      <div class="cycle-foot">
        <span>Faltam <strong>${formatNum(g.remaining)}</strong> questões</span>
        <span>Melhor dia: <strong>${formatNum(g.bestDay.count)}</strong> · Melhor seq.: <strong>${g.bestStreak}d</strong></span>
      </div>
    </section>

    ${renderGlobalTrail(g)}
    ${renderGlobalMosaic(g, state.selectedMosaicTile)}
    ${renderGlobalPaceChart(g)}
  `;
}

function renderHistoryTab(entries) {
  // Barra minimalista de distribuição entre as grandes áreas
  const areaTotals = new Map();
  let grandTotal = 0;
  for (const e of entries) {
    const c = Number(e.count || 0);
    areaTotals.set(e.tag || 'geral', (areaTotals.get(e.tag || 'geral') || 0) + c);
    grandTotal += c;
  }

  let areaBarHtml = '';
  if (grandTotal > 0) {
    const activeTags = STUDY_TAGS.map((t) => ({
      ...t,
      total: areaTotals.get(t.id) || 0,
    })).filter((t) => t.total > 0);

    const segs = activeTags
      .map(
        (t) =>
          `<div class="area-bar-seg" style="width:${((t.total / grandTotal) * 100).toFixed(1)}%; background:${t.color};" title="${t.label}: ${formatNum(t.total)} (${Math.round((t.total / grandTotal) * 100)}%)"></div>`
      )
      .join('');

    const legend = activeTags
      .map(
        (t) =>
          `<span><i style="background:${t.color}"></i>${t.label.split(' ')[0]} <strong>${Math.round((t.total / grandTotal) * 100)}%</strong></span>`
      )
      .join('');

    areaBarHtml = `
      <div class="area-bar-wrap">
        <div class="area-bar-head">
          <span>Equilíbrio por Grande Área</span>
          <strong>${formatNum(grandTotal)} questões</strong>
        </div>
        <div class="area-bar-track">${segs}</div>
        <div class="area-bar-legend">${legend}</div>
      </div>
    `;
  }

  const filterChips = [
    `<button type="button" class="tag-chip ${state.historyFilterTag === 'all' ? 'selected' : ''}" data-hfilter="all">Todas áreas</button>`,
    ...STUDY_TAGS.map(
      (t) =>
        `<button type="button" class="tag-chip ${state.historyFilterTag === t.id ? 'selected' : ''}" data-hfilter="${t.id}">${t.label}</button>`
    ),
  ].join('');

  const filtered =
    state.historyFilterTag === 'all'
      ? entries
      : entries.filter((e) => e.tag === state.historyFilterTag);

  const grouped = new Map();
  for (const e of filtered) {
    if (!grouped.has(e.date)) grouped.set(e.date, []);
    grouped.get(e.date).push(e);
  }
  const sortedDates = [...grouped.keys()].sort((a, b) => (a < b ? 1 : -1));
  const dailyGoal = state.settings.dailyGoal || SCHEDULE.DEFAULT_DAILY_GOAL;

  const groupsHtml =
    sortedDates.length === 0
      ? `<div class="empty-state">Nenhum registro encontrado ainda.</div>`
      : sortedDates
          .map((dateStr) => {
            const list = grouped.get(dateStr);
            const sum = list.reduce((acc, item) => acc + Number(item.count), 0);
            const hit = sum >= dailyGoal;
            return `
              <div class="history-day-group">
                <div class="history-day-head">
                  <strong>${formatFriendlyDate(dateStr)}</strong>
                  <span class="pill-badge ${hit ? 'done' : 'active'}">${formatNum(sum)} questões${hit ? ' ✓' : ''}</span>
                </div>
                <div class="mini-log-list">
                  ${list
                    .map((e) => {
                      const tag = getTagInfo(e.tag);
                      const timeStr = e.createdAt
                        ? new Date(e.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                        : '';
                      return `
                        <div class="log-item">
                          <div class="log-left">
                            <span class="log-count-badge">+${e.count}</span>
                            <div class="log-meta">
                              <strong>${tag.label}${e.note ? ` · ${escapeHtml(e.note)}` : ''}</strong>
                              <span>${timeStr}</span>
                            </div>
                          </div>
                          <button type="button" class="log-del-btn" data-del="${e.id}" title="Remover">✕</button>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `;
          })
          .join('');

  return `
    <section class="card">
      <div class="card-title-row">
        <h2>📜 Histórico Detalhado</h2>
        <span style="font-size:12px;color:var(--text-soft);">${filtered.length} reg. · ${formatNum(filtered.reduce((s, e) => s + Number(e.count), 0))} q.</span>
      </div>
      ${areaBarHtml}
      <div class="tag-row" style="padding-top:0; margin-bottom:12px;">${filterChips}</div>
      ${groupsHtml}
    </section>
  `;
}

function renderBadgesTab(entries, refDate) {
  const ach = computeAchievements(entries, state.settings, refDate);
  const g = computeGlobalMetrics(entries, state.settings, refDate);
  const rank = computeResidencyRank(g.totalAll, state.settings);

  const badgeCats = [
    { id: 'all', label: `Todas (${ach.totalCount})` },
    { id: 'unlocked', label: `Desbloqueadas (${ach.unlockedCount})` },
    { id: 'ritmo', label: 'Ritmo' },
    { id: 'constancia', label: 'Constância' },
    { id: 'intensidade', label: 'Intensidade' },
    { id: 'ciclos', label: 'Ciclos' },
    { id: 'marcos', label: 'Marcos' },
  ];

  const filterChips = badgeCats
    .map(
      (c) =>
        `<button type="button" class="tag-chip ${state.badgeFilter === c.id ? 'selected' : ''}" data-bfilter="${c.id}">${c.label}</button>`
    )
    .join('');

  const visibleList = ach.list.filter((b) => {
    if (state.badgeFilter === 'all') return true;
    if (state.badgeFilter === 'unlocked') return b.unlocked;
    return b.cat === state.badgeFilter;
  });

  const cards =
    visibleList.length === 0
      ? `<div class="empty-state" style="grid-column:1 / -1;">Nenhuma conquista nessa categoria ainda — continue lançando questões!</div>`
      : visibleList
          .map(
            (b) => `
              <button type="button" class="badge-card ${b.unlocked ? 'unlocked' : ''}" data-badge="${b.id}">
                <div class="badge-top">
                  <span class="badge-emoji">${b.icon}</span>
                  <span class="pill-badge ${b.unlocked ? 'done' : 'future'}">${b.unlocked ? 'Desbloqueada' : `${b.progress}%`}</span>
                </div>
                <h4>${escapeHtml(b.title)}</h4>
                <p>${escapeHtml(b.desc)}</p>
                <div class="progress-bar-sm" style="margin:8px 0 0;">
                  <div class="progress-fill ${b.unlocked ? 'hit' : ''}" style="width:${b.progress}%"></div>
                </div>
              </button>
            `
          )
          .join('');

  return `
    <section class="rank-hero-card">
      <div class="rank-hero-top">
        <div class="rank-emblem">${rank.icon}</div>
        <div style="min-width:0; flex:1;">
          <span class="pill-badge active">Patente Nível ${rank.level}</span>
          <h3 style="margin-top:4px;">${escapeHtml(rank.title)}</h3>
          <p>${escapeHtml(rank.quote)}</p>
        </div>
      </div>
      <div class="progress-bar-lg" style="margin:12px 0 6px;">
        <div class="progress-fill hit" style="width:${rank.pctToNext}%"></div>
      </div>
      <div class="cycle-foot">
        <span>${rank.nextRank ? `Próxima patente: <strong>${rank.nextRank.icon} ${escapeHtml(rank.nextRank.title)}</strong>` : 'Patente máxima alcançada! 🏆'}</span>
        <span>${rank.nextRank ? `${rank.pctToNext}%` : '100%'}</span>
      </div>
    </section>

    <section class="card">
      <div class="card-title-row">
        <h2>🏅 Conquistas & Medalhas</h2>
        <span style="font-size:12px;color:var(--accent-bright);font-weight:750;">${ach.unlockedCount} de ${ach.totalCount}</span>
      </div>
      <div class="tag-row" style="padding-top:0; margin-bottom:12px;">${filterChips}</div>
      <div class="badges-grid">${cards}</div>
    </section>
  `;
}

// ---------- RENDER PRINCIPAL E EVENTOS ----------

function render() {
  applyThemeAndSoundUI();
  const entries = getActiveEntries();
  const refDate = getRefDate();
  applyDynamicMood(entries);

  const demoBanner = document.getElementById('demoBanner');
  const demoBtn = document.getElementById('btnDemo');
  if (demoBanner) demoBanner.style.display = state.demoMode ? 'flex' : 'none';
  if (demoBtn) demoBtn.classList.toggle('active-demo', state.demoMode);

  const g = computeGlobalMetrics(entries, state.settings, refDate);
  const brandBadge = document.getElementById('brandBadge');
  const headerTitle = document.getElementById('headerTitle');
  const subtitle = document.getElementById('headerSub');
  if (brandBadge) {
    const kTxt = g.globalGoal >= 1000
      ? `${(g.globalGoal / 1000).toFixed(g.globalGoal % 1000 === 0 ? 0 : 1)}K`
      : `${g.globalGoal}`;
    brandBadge.textContent = kTxt;
  }
  if (headerTitle) {
    headerTitle.textContent = `${g.examName} · ${g.specialty}`;
  }
  if (subtitle) {
    const namePrefix = state.settings.userName?.trim() ? `${state.settings.userName.trim()} · ` : '';
    subtitle.textContent =
      g.daysUntilStart > 0
        ? `${namePrefix}Início em ${g.daysUntilStart}d (${formatShortBR(g.startDate)}) · Prova ${formatShortBR(g.examDate)}`
        : `${namePrefix}Faltam ${g.daysUntilExam}d para ${g.examName} (${formatShortBR(g.examDate)})`;
  }
  document.title = `${g.examName} · ${g.specialty}`;

  const main = document.getElementById('mainContent');
  if (state.activeTab === 'today') {
    main.innerHTML = renderTodayTab(entries, refDate);
  } else if (state.activeTab === 'rhythm') {
    main.innerHTML = renderRhythmTab(entries, refDate);
  } else if (state.activeTab === 'global') {
    main.innerHTML = renderGlobalTab(entries, refDate);
  } else if (state.activeTab === 'history') {
    main.innerHTML = renderHistoryTab(entries);
  } else if (state.activeTab === 'badges') {
    main.innerHTML = renderBadgesTab(entries, refDate);
  }

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
  });

  bindDynamicEvents(entries, refDate);
}

function bindDynamicEvents(entries, refDate) {
  document.querySelectorAll('[data-quick]').forEach((btn) => {
    btn.addEventListener('click', () => addQuestions(Number(btn.dataset.quick)));
  });

  const form = document.getElementById('customAddForm');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('customCountInput');
      const val = Number(input.value);
      if (val > 0) {
        addQuestions(val, val >= 40 ? 'Lançamento completo' : '');
        input.value = '';
      }
    });
  }

  document.querySelectorAll('[data-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedTag = btn.dataset.tag;
      render();
    });
  });

  const openRanks = document.getElementById('btnOpenRanks');
  if (openRanks) {
    openRanks.addEventListener('click', () => {
      state.activeTab = 'badges';
      render();
    });
  }

  const prevDay = document.getElementById('btnPrevDay');
  const nextDay = document.getElementById('btnNextDay');
  const datePicker = document.getElementById('datePicker');
  const jumpToday = document.getElementById('btnJumpToday');
  if (prevDay) prevDay.addEventListener('click', () => { state.selectedDate = addDays(state.selectedDate, -1); render(); });
  if (nextDay) nextDay.addEventListener('click', () => { state.selectedDate = addDays(state.selectedDate, 1); render(); });
  if (datePicker) datePicker.addEventListener('change', (e) => { if (e.target.value) { state.selectedDate = e.target.value; render(); } });
  if (jumpToday) jumpToday.addEventListener('click', () => { state.selectedDate = getRefDate(); render(); });

  document.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', () => deleteEntry(btn.dataset.del));
  });

  const tryDemo = document.getElementById('btnTryDemoInline');
  if (tryDemo) tryDemo.addEventListener('click', toggleDemoMode);

  const quickBackup = document.getElementById('btnQuickBackup');
  if (quickBackup) quickBackup.addEventListener('click', triggerExportBackup);

  document.querySelectorAll('[data-rsub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.rhythmSub = btn.dataset.rsub;
      render();
    });
  });

  const prevWeek = document.getElementById('btnPrevWeek');
  const nextWeek = document.getElementById('btnNextWeek');
  if (prevWeek) {
    prevWeek.addEventListener('click', () => {
      if (state.selectedWeekIdx > 0) {
        state.selectedWeekIdx--;
        render();
      }
    });
  }
  if (nextWeek) {
    const totalWeeks = getAvailableWeeks(entries, refDate).length;
    nextWeek.addEventListener('click', () => {
      if (state.selectedWeekIdx < totalWeeks - 1) {
        state.selectedWeekIdx++;
        render();
      }
    });
  }

  document.querySelectorAll('.week-bar-group, .heat-cell').forEach((el) => {
    el.addEventListener('click', () => {
      if (el.dataset.date) {
        state.selectedDate = el.dataset.date;
        state.activeTab = 'today';
        render();
      }
    });
  });

  const revealBtn = document.getElementById('btnRevealGlobal');
  const hideBtn = document.getElementById('btnHideGlobal');
  if (revealBtn) revealBtn.addEventListener('click', () => { state.globalRevealed = true; playClickSound(state.settings.soundEnabled !== false); render(); });
  if (hideBtn) hideBtn.addEventListener('click', () => { state.globalRevealed = false; state.selectedMosaicTile = null; render(); });

  // Interactive Mosaic 10K tile inspection
  document.querySelectorAll('[data-tile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.tile);
      state.selectedMosaicTile = state.selectedMosaicTile === idx ? null : idx;
      playClickSound(state.settings.soundEnabled !== false);
      render();
    });
  });

  document.querySelectorAll('[data-hfilter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.historyFilterTag = btn.dataset.hfilter;
      render();
    });
  });

  document.querySelectorAll('[data-bfilter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.badgeFilter = btn.dataset.bfilter;
      render();
    });
  });

  // Interactive Badges modal (computado apenas quando a aba Conquistas está ativa)
  if (state.activeTab === 'badges') {
    const ach = computeAchievements(entries, state.settings, refDate);
    document.querySelectorAll('[data-badge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = ach.list.find((b) => b.id === btn.dataset.badge);
        if (found) {
          playClickSound(state.settings.soundEnabled !== false);
          openBadgeModal(found);
        }
      });
    });
  }
}

function triggerExportBackup() {
  const json = exportBackupJSON(state.entries, state.settings);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `enamed-10k-backup-${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  state.settings.lastBackupAt = new Date().toISOString();
  saveSettings(state.settings, state.profileId);
  showToast('Backup JSON exportado!');
  render();
}

function switchProfile(profileId) {
  setActiveProfileId(profileId);
  state.profileId = profileId;
  state.entries = loadEntries(profileId);
  state.settings = loadSettings(profileId);
  state.demoMode = false;
  state.demoData = null;
  state.selectedWeekIdx = null;
  state.selectedMosaicTile = null;
  state.globalRevealed = false;
  state.selectedDate = todayStr();
}

// ---------- INICIALIZAÇÃO E MODAIS ----------

function init() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTab = btn.dataset.tab;
      if (state.activeTab === 'global' && nextTab !== 'global') {
        state.globalRevealed = false;
        state.selectedMosaicTile = null;
      }
      state.activeTab = nextTab;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      render();
    });
  });

  document.getElementById('btnSound').addEventListener('click', () => {
    const next = state.settings.soundEnabled === false;
    state.settings.soundEnabled = next;
    saveSettings(state.settings, state.profileId);
    applyThemeAndSoundUI();
    if (next) playClickSound(true);
    showToast(next ? '🔊 Sons de feedback ativados.' : '🔇 Sons de feedback silenciados.');
  });

  document.getElementById('btnTheme').addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    saveSettings(state.settings, state.profileId);
    applyThemeAndSoundUI();
  });

  document.getElementById('btnDemo').addEventListener('click', toggleDemoMode);
  document.getElementById('btnExitDemo').addEventListener('click', toggleDemoMode);

  document.getElementById('toastUndo').addEventListener('click', () => {
    if (state.lastActionUndo) {
      const fn = state.lastActionUndo;
      state.lastActionUndo = null;
      document.getElementById('toast').classList.remove('show');
      fn();
    }
  });

  // Badge Modal close on backdrop + Escape key
  const badgeModal = document.getElementById('badgeModal');
  const closeBadgeModal = () => {
    badgeModal.classList.remove('open');
    badgeModal.setAttribute('aria-hidden', 'true');
  };
  badgeModal.addEventListener('click', (e) => {
    if (e.target === badgeModal) closeBadgeModal();
  });

  // Settings & Profile Modal
  const modal = document.getElementById('settingsModal');
  const specialtySelect = document.getElementById('setSpecialty');
  const customSpecWrap = document.getElementById('customSpecialtyWrap');
  const customSpecInput = document.getElementById('setCustomSpecialty');
  const profileSelect = document.getElementById('profileSelect');
  const delProfileBtn = document.getElementById('btnDelProfile');

  specialtySelect.innerHTML = MEDICAL_SPECIALTIES.map(
    (sp) => `<option value="${sp}">${sp === 'Outra' ? 'Outra (digitar)' : sp}</option>`
  ).join('');

  specialtySelect.addEventListener('change', () => {
    customSpecWrap.style.display = specialtySelect.value === 'Outra' ? 'block' : 'none';
  });

  function updateAutoCalcHint() {
    const sDate = document.getElementById('setStartDate').value || SCHEDULE.START_DATE;
    const eDate = document.getElementById('setEndDate').value || SCHEDULE.END_DATE;
    const gVal = Math.max(100, Number(document.getElementById('setGlobalGoal').value) || 10000);
    const days = Math.max(1, diffDays(sDate, eDate) + 1);
    const ideal = Math.ceil(gVal / days);
    document.getElementById('autoCalcHint').textContent = `${days} dias · ritmo ideal ~${ideal} q/dia`;
    return ideal;
  }

  ['setStartDate', 'setEndDate', 'setGlobalGoal'].forEach((id) => {
    document.getElementById(id).addEventListener('input', updateAutoCalcHint);
  });

  document.getElementById('btnAutoCalcDaily').addEventListener('click', () => {
    const ideal = updateAutoCalcHint();
    document.getElementById('setDailyGoal').value = ideal;
    playClickSound(state.settings.soundEnabled !== false);
  });

  function populateSettingsFields() {
    const cfg = getScheduleConfig(state.settings);
    const profiles = loadProfiles();
    profileSelect.innerHTML = profiles
      .map((p) => {
        const ps = loadSettings(p.id);
        const tag = ps.specialty || SCHEDULE.DEFAULT_SPECIALTY;
        return `<option value="${p.id}" ${p.id === state.profileId ? 'selected' : ''}>${escapeHtml(p.label)} (${escapeHtml(tag)})</option>`;
      })
      .join('');
    delProfileBtn.style.display = profiles.length > 1 ? 'inline-block' : 'none';

    document.getElementById('setUserName').value = state.settings.userName || '';
    document.getElementById('setExamName').value = cfg.examName;

    if (MEDICAL_SPECIALTIES.includes(cfg.specialty) && cfg.specialty !== 'Outra') {
      specialtySelect.value = cfg.specialty;
      customSpecWrap.style.display = 'none';
      customSpecInput.value = '';
    } else {
      specialtySelect.value = 'Outra';
      customSpecWrap.style.display = 'block';
      customSpecInput.value = cfg.specialty;
    }

    document.getElementById('setDailyGoal').value = cfg.dailyGoal;
    document.getElementById('setGlobalGoal').value = cfg.globalGoal;
    document.getElementById('setStartDate').value = cfg.startDate;
    document.getElementById('setEndDate').value = cfg.endDate;
    document.getElementById('setExamDate').value = cfg.examDate;

    const qb = Array.isArray(state.settings.quickButtons) && state.settings.quickButtons.length === 4
      ? state.settings.quickButtons
      : [20, 10, 5, 50];
    qb.forEach((v, i) => {
      const el = document.getElementById(`setQuick${i}`);
      if (el) el.value = v;
    });
    document.getElementById('setReminderToggle').checked = Boolean(state.settings.reminderEnabled);
    document.getElementById('setReminderTime').value = state.settings.reminderTime || '20:00';
    updateAutoCalcHint();
  }

  const openSettings = () => {
    populateSettingsFields();
    document.getElementById('newProfileRow').style.display = 'none';
    disarmDangerButtons();
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
  };
  const closeSettings = () => {
    document.getElementById('newProfileRow').style.display = 'none';
    disarmDangerButtons();
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (badgeModal.classList.contains('open')) closeBadgeModal();
      if (modal.classList.contains('open')) closeSettings();
    }
  });

  profileSelect.addEventListener('change', (e) => {
    switchProfile(e.target.value);
    populateSettingsFields();
    render();
    showToast('Perfil alternado!');
  });

  // Inline Novo Perfil (100% compatível com iOS PWA standalone, sem window.prompt)
  const newProfileRow = document.getElementById('newProfileRow');
  const newProfileInput = document.getElementById('newProfileNameInput');
  document.getElementById('btnNewProfile').addEventListener('click', () => {
    newProfileRow.style.display = 'flex';
    newProfileInput.value = '';
    newProfileInput.focus();
  });
  document.getElementById('btnCancelNewProfile').addEventListener('click', () => {
    newProfileRow.style.display = 'none';
  });
  const confirmCreateProfile = () => {
    const created = createProfile(newProfileInput.value, 'Clínica Médica');
    newProfileRow.style.display = 'none';
    switchProfile(created.id);
    populateSettingsFields();
    render();
    showToast(`Perfil "${created.label}" criado! Escolha a especialidade e salve.`);
  };
  document.getElementById('btnConfirmNewProfile').addEventListener('click', confirmCreateProfile);
  newProfileInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmCreateProfile();
    }
  });

  // Confirmação em 2 toques (sem window.confirm, ideal para iOS PWA)
  const resetBtn = document.getElementById('btnResetAll');
  let delArmedTimer = null;
  let resetArmedTimer = null;

  function disarmDangerButtons() {
    clearTimeout(delArmedTimer);
    clearTimeout(resetArmedTimer);
    delProfileBtn.dataset.armed = '';
    delProfileBtn.textContent = '🗑️';
    resetBtn.dataset.armed = '';
    resetBtn.textContent = '🗑️ Zerar Dados';
  }

  delProfileBtn.addEventListener('click', () => {
    if (delProfileBtn.dataset.armed !== '1') {
      delProfileBtn.dataset.armed = '1';
      delProfileBtn.textContent = 'Confirmar?';
      clearTimeout(delArmedTimer);
      delArmedTimer = setTimeout(disarmDangerButtons, 4000);
      return;
    }
    disarmDangerButtons();
    const nextId = deleteProfile(state.profileId);
    if (nextId) {
      switchProfile(nextId);
      populateSettingsFields();
      render();
      showToast('Perfil removido.');
    }
  });

  document.getElementById('btnSettings').addEventListener('click', openSettings);
  document.getElementById('btnCloseSettings').addEventListener('click', closeSettings);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeSettings(); });

  document.getElementById('settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const userName = document.getElementById('setUserName').value.trim();
    const examName = document.getElementById('setExamName').value.trim() || SCHEDULE.DEFAULT_EXAM_NAME;
    const chosenSpec = specialtySelect.value === 'Outra'
      ? (customSpecInput.value.trim() || SCHEDULE.DEFAULT_SPECIALTY)
      : specialtySelect.value;

    const startDate = document.getElementById('setStartDate').value || SCHEDULE.START_DATE;
    const rawEnd = document.getElementById('setEndDate').value || SCHEDULE.END_DATE;
    const endDate = rawEnd >= startDate ? rawEnd : addDays(startDate, 30);
    const examDate = document.getElementById('setExamDate').value || SCHEDULE.EXAM_DATE;

    const dGoal = Math.max(1, Math.round(Number(document.getElementById('setDailyGoal').value)));
    const gGoal = Math.max(100, Math.round(Number(document.getElementById('setGlobalGoal').value)));
    const quickButtons = [0, 1, 2, 3].map((i) =>
      Math.max(1, Math.min(500, Math.round(Number(document.getElementById(`setQuick${i}`).value) || 20)))
    );

    state.settings.userName = userName;
    state.settings.examName = examName;
    state.settings.specialty = chosenSpec;
    state.settings.startDate = startDate;
    state.settings.endDate = endDate;
    state.settings.examDate = examDate;
    state.settings.dailyGoal = dGoal;
    state.settings.globalGoal = gGoal;
    state.settings.quickButtons = quickButtons;
    state.settings.reminderEnabled = document.getElementById('setReminderToggle').checked;
    state.settings.reminderTime = document.getElementById('setReminderTime').value || '20:00';

    if (userName) renameProfileLabel(state.profileId, userName);
    saveSettings(state.settings, state.profileId);
    state.selectedWeekIdx = null;
    closeSettings();
    showToast(`Perfil salvo (${examName} · ${chosenSpec})!`);
    render();
  });

  document.getElementById('btnExportBackup').addEventListener('click', triggerExportBackup);

  const importInput = document.getElementById('importFileInput');
  document.getElementById('btnImportBackup').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { entries, settings } = parseBackupJSON(text);
      state.entries = entries;
      state.settings = settings;
      state.selectedWeekIdx = null;
      state.selectedMosaicTile = null;
      if (settings.userName) renameProfileLabel(state.profileId, settings.userName);
      saveEntries(state.entries, state.profileId);
      saveSettings(state.settings, state.profileId);
      closeSettings();
      showToast(`Backup restaurado (${entries.length} registros)!`);
      render();
    } catch {
      showToast('Erro ao importar arquivo JSON.');
    }
    importInput.value = '';
  });

  resetBtn.addEventListener('click', () => {
    if (resetBtn.dataset.armed !== '1') {
      resetBtn.dataset.armed = '1';
      resetBtn.textContent = '⚠️ Toque de novo p/ zerar';
      clearTimeout(resetArmedTimer);
      resetArmedTimer = setTimeout(disarmDangerButtons, 4000);
      return;
    }
    disarmDangerButtons();
    state.entries = [];
    saveEntries([], state.profileId);
    closeSettings();
    showToast('Dados do perfil zerados.');
    render();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  render();
}

document.addEventListener('DOMContentLoaded', init);
