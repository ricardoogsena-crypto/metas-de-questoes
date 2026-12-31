// Motor dinâmico de calendário, metas, especialidades e conquistas
// Padrão inicial: 04/01/2027 a 14/05/2027 (131 dias corridos, 7 dias/semana) · ENAMED 16/05/2027

export const SCHEDULE = {
  START_DATE: '2027-01-04',
  END_DATE: '2027-05-14',
  EXAM_DATE: '2027-05-16',
  TOTAL_DAYS: 131,
  DEFAULT_GLOBAL_GOAL: 10000,
  DEFAULT_DAILY_GOAL: 77,
  DEFAULT_EXAM_NAME: 'ENAMED',
  DEFAULT_SPECIALTY: 'Anestesiologia',
};

export const MEDICAL_SPECIALTIES = [
  'Anestesiologia',
  'Clínica Médica',
  'Cirurgia Geral',
  'Pediatria',
  'Ginecologia e Obstetrícia',
  'Dermatologia',
  'Oftalmologia',
  'Ortopedia e Traumatologia',
  'Psiquiatria',
  'Radiologia e Diagnóstico por Imagem',
  'Medicina de Família e Comunidade',
  'Medicina de Emergência',
  'Medicina Intensiva',
  'Neurologia',
  'Otorrinolaringologia',
  'Infectologia',
  'Patologia',
  'Neurocirurgia',
  'Outra',
];

export const STUDY_TAGS = [
  { id: 'geral', label: 'Geral', color: '#10B981' },
  { id: 'clinica', label: 'Clínica Médica', color: '#06B6D4' },
  { id: 'cirurgia', label: 'Cirurgia', color: '#8B5CF6' },
  { id: 'pediatria', label: 'Pediatria', color: '#F59E0B' },
  { id: 'go', label: 'Gineco & Obs', color: '#EC4899' },
  { id: 'preventiva', label: 'Preventiva', color: '#3B82F6' },
];

const PT_MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const PT_MONTHS_SHORT = [
  'jan', 'fev', 'mar', 'abr', 'mai', 'jun',
  'jul', 'ago', 'set', 'out', 'nov', 'dez',
];
const PT_WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const PT_WEEKDAYS_FULL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function parseDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayStr() {
  return formatDate(new Date());
}

export function addDays(dateStr, days) {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

export function diffDays(startStr, endStr) {
  const a = parseDate(startStr);
  const b = parseDate(endStr);
  return Math.round((b - a) / 86400000);
}

export function formatShortBR(dateStr) {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function formatFriendlyDate(dateStr) {
  const d = parseDate(dateStr);
  const wd = PT_WEEKDAYS_SHORT[d.getDay()];
  const day = String(d.getDate()).padStart(2, '0');
  const mon = PT_MONTHS_SHORT[d.getMonth()];
  return `${wd}, ${day} ${mon}`;
}

export function formatFullDate(dateStr) {
  const d = parseDate(dateStr);
  const wd = PT_WEEKDAYS_FULL[d.getDay()];
  const day = d.getDate();
  const mon = PT_MONTHS[d.getMonth()];
  return `${wd}, ${day} de ${mon}`;
}

export function getMondayOfWeek(dateStr) {
  const d = parseDate(dateStr);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return formatDate(d);
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateStr(str) {
  if (typeof str !== 'string' || !ISO_DATE_RE.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function getScheduleConfig(settings = {}) {
  const startDate = isValidDateStr(settings.startDate) ? settings.startDate : SCHEDULE.START_DATE;
  const rawEnd = isValidDateStr(settings.endDate) ? settings.endDate : SCHEDULE.END_DATE;
  const endDate = rawEnd >= startDate ? rawEnd : addDays(startDate, 30);
  const examDate = isValidDateStr(settings.examDate) ? settings.examDate : SCHEDULE.EXAM_DATE;
  const totalDays = Math.max(1, diffDays(startDate, endDate) + 1);
  const globalGoal = Math.max(100, Math.min(100000, Math.round(Number(settings.globalGoal)) || SCHEDULE.DEFAULT_GLOBAL_GOAL));
  const dailyGoal = Math.max(1, Math.min(1000, Math.round(Number(settings.dailyGoal)) || Math.ceil(globalGoal / totalDays)));
  const examName = String(settings.examName || SCHEDULE.DEFAULT_EXAM_NAME).trim().slice(0, 24) || SCHEDULE.DEFAULT_EXAM_NAME;
  const specialty = String(settings.specialty || SCHEDULE.DEFAULT_SPECIALTY).trim().slice(0, 40) || SCHEDULE.DEFAULT_SPECIALTY;
  const isDefaultSchedule =
    startDate === SCHEDULE.START_DATE &&
    endDate === SCHEDULE.END_DATE &&
    globalGoal === SCHEDULE.DEFAULT_GLOBAL_GOAL;

  return {
    startDate,
    endDate,
    examDate,
    totalDays,
    globalGoal,
    dailyGoal,
    examName,
    specialty,
    isDefaultSchedule,
  };
}

export function getAllScheduleDates(settings = {}) {
  const cfg = getScheduleConfig(settings);
  const list = [];
  for (let i = 0; i < cfg.totalDays; i++) {
    list.push(addDays(cfg.startDate, i));
  }
  return list;
}

export function aggregateByDate(entries) {
  const map = new Map();
  for (const e of entries) {
    map.set(e.date, (map.get(e.date) || 0) + Number(e.count || 0));
  }
  return map;
}

export function getScheduleWeeks(settings = {}) {
  const cfg = getScheduleConfig(settings);
  const weeks = [];
  let cursor = cfg.startDate;
  let index = 1;
  while (cursor <= cfg.endDate) {
    const days = [];
    for (let i = 0; i < 7 && cursor <= cfg.endDate; i++) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    const isFull = days.length === 7;
    const goal = cfg.isDefaultSchedule
      ? (isFull ? 535 : 370)
      : Math.round((cfg.globalGoal * days.length) / cfg.totalDays);

    weeks.push({
      index,
      label: isFull ? `Semana ${index}` : `Semana ${index} (Final)`,
      startDate: days[0],
      endDate: days[days.length - 1],
      days,
      goal: Math.max(1, goal),
      isFull,
    });
    index++;
  }
  return weeks;
}

export function getThreeWeekCycles(settings = {}) {
  const cfg = getScheduleConfig(settings);
  const cycles = [];
  let cursor = cfg.startDate;
  let idx = 1;
  while (cursor <= cfg.endDate) {
    const days = [];
    for (let i = 0; i < 21 && cursor <= cfg.endDate; i++) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    const isFull = days.length === 21;
    const goal = cfg.isDefaultSchedule
      ? (isFull ? 1603 : 382)
      : Math.round((cfg.globalGoal * days.length) / cfg.totalDays);
    cycles.push({
      index: idx,
      label: isFull ? `Ciclo ${idx}` : 'Sprint Final',
      subtitle: isFull ? '3 semanas (21 dias)' : `${days.length} dias finais`,
      startDate: days[0],
      endDate: days[days.length - 1],
      days,
      goal: Math.max(1, goal),
      isFull,
    });
    idx++;
  }
  return cycles;
}

export function getMonthlyTargets(settings = {}) {
  const cfg = getScheduleConfig(settings);
  const allDates = getAllScheduleDates(settings);
  const buckets = new Map();

  for (const dateStr of allDates) {
    const key = dateStr.slice(0, 7); // YYYY-MM
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(dateStr);
  }

  const defaultMonthGoals = {
    '2027-01': 2138,
    '2027-02': 2138,
    '2027-03': 2366,
    '2027-04': 2290,
    '2027-05': 1068,
  };

  const result = [];
  let assignedSum = 0;
  const keys = [...buckets.keys()].sort();

  keys.forEach((key, idx) => {
    const dayList = buckets.get(key);
    const [, monthStr] = key.split('-');
    const name = PT_MONTHS[Number(monthStr) - 1] || key;
    let goal;
    if (cfg.isDefaultSchedule && defaultMonthGoals[key]) {
      goal = defaultMonthGoals[key];
    } else if (idx === keys.length - 1) {
      goal = Math.max(1, cfg.globalGoal - assignedSum);
    } else {
      goal = Math.max(1, Math.round((cfg.globalGoal * dayList.length) / cfg.totalDays));
    }
    assignedSum += goal;
    result.push({
      key,
      name,
      start: dayList[0],
      end: dayList[dayList.length - 1],
      days: dayList.length,
      goal,
      dayList,
    });
  });

  return result;
}

export function computeStreaks(byDate, dailyGoal, refDate) {
  let currentStreak = 0;
  let cursor = refDate;
  if ((byDate.get(cursor) || 0) < dailyGoal) {
    cursor = addDays(cursor, -1);
  }
  while ((byDate.get(cursor) || 0) >= dailyGoal) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  const hitDates = [...byDate.entries()]
    .filter(([, count]) => count >= dailyGoal)
    .map(([d]) => d)
    .sort();

  let bestStreak = 0;
  let run = 0;
  for (let i = 0; i < hitDates.length; i++) {
    if (i === 0 || diffDays(hitDates[i - 1], hitDates[i]) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
  }

  return { currentStreak, bestStreak };
}

export function computeWeekMetrics(week, byDate, dailyGoal, refDate) {
  let total = 0;
  let daysHit = 0;
  let activeDays = 0;
  let elapsedDays = 0;

  const days = week.days.map((dateStr) => {
    const d = parseDate(dateStr);
    const count = byDate.get(dateStr) || 0;
    const isToday = dateStr === refDate;
    const isFuture = dateStr > refDate;
    if (count > 0) activeDays++;
    if (count >= dailyGoal) daysHit++;
    if (!isFuture) elapsedDays++;
    total += count;
    return {
      date: dateStr,
      weekday: PT_WEEKDAYS_SHORT[d.getDay()],
      shortDate: formatShortBR(dateStr),
      count,
      goal: dailyGoal,
      pct: Math.round((count / dailyGoal) * 100),
      isToday,
      isFuture,
    };
  });

  const denom = elapsedDays > 0 ? elapsedDays : week.days.length;
  const avgElapsed = total / denom;
  const avgFullWeek = total / week.days.length;
  const avgActive = activeDays > 0 ? total / activeDays : 0;
  const pct = Math.round((total / week.goal) * 100);
  const remaining = Math.max(0, week.goal - total);

  const idealSoFar = Math.min(week.goal, Math.round((week.goal * elapsedDays) / week.days.length));
  const balance = elapsedDays > 0 ? total - idealSoFar : 0;
  const futureDaysCount = days.filter((d) => d.isFuture).length;
  const todayObj = days.find((d) => d.isToday);
  const daysLeftToCompensate = futureDaysCount + (todayObj && todayObj.count < dailyGoal ? 1 : 0);
  const neededPerRemainingDay =
    remaining > 0 && daysLeftToCompensate > 0 ? remaining / daysLeftToCompensate : 0;

  return {
    ...week,
    days,
    total,
    remaining,
    pct,
    daysHit,
    activeDays,
    elapsedDays,
    avgElapsed,
    avgFullWeek,
    avgActive,
    idealSoFar,
    balance,
    daysLeftToCompensate,
    neededPerRemainingDay,
  };
}

export function computeGlobalMetrics(entries, settings, refDate) {
  const byDate = aggregateByDate(entries);
  const cfg = getScheduleConfig(settings);
  const { dailyGoal, globalGoal, startDate, endDate, examDate, totalDays, examName, specialty } = cfg;

  let totalAll = 0;
  let activeDays = 0;
  let daysHit = 0;
  let bestDay = { date: null, count: 0 };

  for (const [dateStr, count] of byDate.entries()) {
    totalAll += count;
    if (count > 0) activeDays++;
    if (count >= dailyGoal) daysHit++;
    if (count > bestDay.count) bestDay = { date: dateStr, count };
  }

  let elapsedScheduleDays = 0;
  if (refDate >= startDate) {
    const capped = refDate > endDate ? endDate : refDate;
    elapsedScheduleDays = diffDays(startDate, capped) + 1;
  }
  const remainingScheduleDays = Math.max(0, totalDays - elapsedScheduleDays);
  const daysUntilStart = refDate < startDate ? diffDays(refDate, startDate) : 0;
  const daysUntilEnd = Math.max(0, diffDays(refDate, endDate));
  const daysUntilExam = Math.max(0, diffDays(refDate, examDate));

  const remaining = Math.max(0, globalGoal - totalAll);
  const pct = (totalAll / globalGoal) * 100;

  const globalAvgActive = activeDays > 0 ? totalAll / activeDays : 0;
  const globalAvgElapsed = elapsedScheduleDays > 0
    ? totalAll / elapsedScheduleDays
    : (activeDays > 0 ? totalAll / activeDays : 0);

  const effectiveRemainingDays = refDate < startDate
    ? totalDays
    : Math.max(1, diffDays(refDate, endDate) + 1);
  const requiredPace = remaining > 0 ? remaining / effectiveRemainingDays : 0;

  const idealSoFar = Math.round((globalGoal * elapsedScheduleDays) / totalDays);
  const deltaVsIdeal = totalAll - idealSoFar;

  const scheduleDates = getAllScheduleDates(settings);
  let running = 0;
  for (const [d, c] of byDate.entries()) {
    if (d < startDate) running += c;
  }
  const curvePoints = [];
  for (let i = 0; i < scheduleDates.length; i++) {
    const d = scheduleDates[i];
    const ideal = ((i + 1) / totalDays) * globalGoal;
    const isFuture = d > refDate;
    if (!isFuture) {
      running += byDate.get(d) || 0;
    }
    curvePoints.push({
      dayIndex: i + 1,
      date: d,
      ideal,
      actual: isFuture ? null : running,
    });
  }

  const streaks = computeStreaks(byDate, dailyGoal, refDate);

  return {
    totalAll,
    remaining,
    pct,
    globalGoal,
    dailyGoal,
    startDate,
    endDate,
    examDate,
    totalDays,
    examName,
    specialty,
    activeDays,
    daysHit,
    bestDay,
    elapsedScheduleDays,
    remainingScheduleDays,
    daysUntilStart,
    daysUntilEnd,
    daysUntilExam,
    globalAvgActive,
    globalAvgElapsed,
    requiredPace,
    idealSoFar,
    deltaVsIdeal,
    curvePoints,
    ...streaks,
  };
}

export function computeAchievements(entries, settings, refDate) {
  const byDate = aggregateByDate(entries);
  const global = computeGlobalMetrics(entries, settings, refDate);
  const weeks = getScheduleWeeks(settings).map((w) =>
    computeWeekMetrics(w, byDate, global.dailyGoal, refDate)
  );
  const cycles = getThreeWeekCycles(settings).map((c) => {
    const sum = c.days.reduce((acc, d) => acc + (byDate.get(d) || 0), 0);
    return { ...c, total: sum };
  });
  const months = getMonthlyTargets(settings).map((m) => {
    const sum = m.dayList.reduce((acc, d) => acc + (byDate.get(d) || 0), 0);
    return { ...m, total: sum };
  });

  const weekGoalRef = weeks[0]?.goal || Math.round(global.dailyGoal * 7);
  const cycleGoalRef = cycles[0]?.goal || Math.round(global.dailyGoal * 21);

  const maxWeek = weeks.reduce((m, w) => Math.max(m, w.total), 0);
  const weeksHitCount = weeks.filter((w) => w.total >= w.goal).length;
  const maxCycle = cycles.reduce((m, c) => Math.max(m, c.total), 0);
  const monthsHitCount = months.filter((m) => m.total >= m.goal).length;
  const maxMonthPct = months.reduce((m, mo) => Math.max(m, Math.round((mo.total / mo.goal) * 100)), 0);

  const hasBlock20 = entries.some((e) => Number(e.count) >= 20);
  const bestStreak = Math.max(global.currentStreak, global.bestStreak);

  const logsPerDate = new Map();
  for (const e of entries) {
    logsPerDate.set(e.date, (logsPerDate.get(e.date) || 0) + 1);
  }
  const maxBlocksInDay = [...logsPerDate.values()].reduce((m, v) => Math.max(m, v), 0);

  const coreAreas = ['clinica', 'cirurgia', 'pediatria', 'go', 'preventiva'];
  const coveredAreas = new Set(entries.map((e) => e.tag).filter((t) => coreAreas.includes(t)));

  const q1 = Math.round(global.globalGoal * 0.1);
  const q25 = Math.round(global.globalGoal * 0.25);
  const q50 = Math.round(global.globalGoal * 0.5);
  const q75 = Math.round(global.globalGoal * 0.75);

  const list = [
    {
      id: 'first_log',
      cat: 'ritmo',
      icon: '🌱',
      title: 'Primeiro Passo',
      desc: 'Faça o primeiro registro de questões',
      unlocked: entries.length > 0,
      progress: entries.length > 0 ? 100 : 0,
    },
    {
      id: 'block_20',
      cat: 'ritmo',
      icon: '⚡',
      title: 'Ritmo 20 em 20',
      desc: 'Lance um bloco de 20+ questões',
      unlocked: hasBlock20,
      progress: hasBlock20 ? 100 : 0,
    },
    {
      id: 'four_blocks',
      cat: 'ritmo',
      icon: '🧩',
      title: '4 Blocos no Dia',
      desc: 'Faça 4 ou mais registros em um único dia',
      unlocked: maxBlocksInDay >= 4,
      progress: Math.min(100, Math.round((maxBlocksInDay / 4) * 100)),
    },
    {
      id: 'daily_hit',
      cat: 'ritmo',
      icon: '🎯',
      title: 'Meta Diária Batida',
      desc: `Alcance ${global.dailyGoal}+ questões em um dia`,
      unlocked: global.daysHit >= 1,
      progress: Math.min(100, Math.round((global.bestDay.count / global.dailyGoal) * 100)),
    },
    {
      id: 'all_areas',
      cat: 'ritmo',
      icon: '📚',
      title: 'Polivalente',
      desc: 'Estude as 5 grandes áreas médicas',
      unlocked: coveredAreas.size >= 5,
      progress: Math.round((coveredAreas.size / 5) * 100),
    },
    {
      id: 'centurion',
      cat: 'intensidade',
      icon: '💯',
      title: 'Centurião',
      desc: 'Complete 100+ questões em um único dia',
      unlocked: global.bestDay.count >= 100,
      progress: Math.min(100, Math.round((global.bestDay.count / 100) * 100)),
    },
    {
      id: 'marathon_120',
      cat: 'intensidade',
      icon: '🏃',
      title: 'Maratonista 120',
      desc: 'Complete 120+ questões em um único dia',
      unlocked: global.bestDay.count >= 120,
      progress: Math.min(100, Math.round((global.bestDay.count / 120) * 100)),
    },
    {
      id: 'beast_150',
      cat: 'intensidade',
      icon: '🦁',
      title: 'Plantão de Ferro',
      desc: 'Ultrapasse 150+ questões em um único dia',
      unlocked: global.bestDay.count >= 150,
      progress: Math.min(100, Math.round((global.bestDay.count / 150) * 100)),
    },
    {
      id: 'streak_3',
      cat: 'constancia',
      icon: '🔥',
      title: 'Embala que Vai',
      desc: '3 dias seguidos batendo a meta',
      unlocked: bestStreak >= 3,
      progress: Math.min(100, Math.round((bestStreak / 3) * 100)),
    },
    {
      id: 'streak_7',
      cat: 'constancia',
      icon: '🛡️',
      title: 'Semana de Ferro',
      desc: '7 dias seguidos batendo a meta',
      unlocked: bestStreak >= 7,
      progress: Math.min(100, Math.round((bestStreak / 7) * 100)),
    },
    {
      id: 'streak_14',
      cat: 'constancia',
      icon: '⚙️',
      title: 'Quinzena Sólida',
      desc: '14 dias seguidos batendo a meta',
      unlocked: bestStreak >= 14,
      progress: Math.min(100, Math.round((bestStreak / 14) * 100)),
    },
    {
      id: 'streak_21',
      cat: 'constancia',
      icon: '💎',
      title: 'Hábito Blindado',
      desc: '21 dias seguidos batendo a meta',
      unlocked: bestStreak >= 21,
      progress: Math.min(100, Math.round((bestStreak / 21) * 100)),
    },
    {
      id: 'streak_30',
      cat: 'constancia',
      icon: '👑',
      title: 'Mês Invicto',
      desc: '30 dias seguidos batendo a meta',
      unlocked: bestStreak >= 30,
      progress: Math.min(100, Math.round((bestStreak / 30) * 100)),
    },
    {
      id: 'days_10',
      cat: 'constancia',
      icon: '📆',
      title: '10 Dias na Rota',
      desc: 'Registre estudos em 10 dias diferentes',
      unlocked: global.activeDays >= 10,
      progress: Math.min(100, Math.round((global.activeDays / 10) * 100)),
    },
    {
      id: 'days_50',
      cat: 'constancia',
      icon: '🗓️',
      title: '50 Dias de Treino',
      desc: 'Registre estudos em 50 dias diferentes',
      unlocked: global.activeDays >= 50,
      progress: Math.min(100, Math.round((global.activeDays / 50) * 100)),
    },
    {
      id: 'days_100',
      cat: 'constancia',
      icon: '🌟',
      title: 'Clube dos 100 Dias',
      desc: 'Registre estudos em 100 dias diferentes',
      unlocked: global.activeDays >= 100,
      progress: Math.min(100, Math.round((global.activeDays / 100) * 100)),
    },
    {
      id: 'week_hit',
      cat: 'ciclos',
      icon: '📅',
      title: 'Semana Impecável',
      desc: `Feche ${weekGoalRef.toLocaleString('pt-BR')}+ questões em uma semana`,
      unlocked: weeksHitCount >= 1,
      progress: Math.min(100, Math.round((maxWeek / weekGoalRef) * 100)),
    },
    {
      id: 'two_weeks_hit',
      cat: 'ciclos',
      icon: '🔗',
      title: 'Dobradinha Semanal',
      desc: 'Bata a meta em 2 semanas do cronograma',
      unlocked: weeksHitCount >= 2,
      progress: Math.min(100, Math.round((weeksHitCount / 2) * 100)),
    },
    {
      id: 'cycle_hit',
      cat: 'ciclos',
      icon: '🧭',
      title: 'Ciclo de 3 Semanas',
      desc: `Complete ${cycleGoalRef.toLocaleString('pt-BR')}+ questões em 21 dias`,
      unlocked: maxCycle >= cycleGoalRef,
      progress: Math.min(100, Math.round((maxCycle / cycleGoalRef) * 100)),
    },
    {
      id: 'month_hit',
      cat: 'ciclos',
      icon: '🌕',
      title: 'Mês Concluído',
      desc: 'Alcance 100% da meta de um mês inteiro',
      unlocked: monthsHitCount >= 1,
      progress: Math.min(100, maxMonthPct),
    },
    {
      id: 'k1',
      cat: 'marcos',
      icon: '🏔️',
      title: 'Acampamento 10%',
      desc: `Ultrapasse ${q1.toLocaleString('pt-BR')} questões totais`,
      unlocked: global.totalAll >= q1,
      progress: Math.min(100, Math.round((global.totalAll / q1) * 100)),
    },
    {
      id: 'k25',
      cat: 'marcos',
      icon: '⛺',
      title: 'Quarto da Escalada',
      desc: `Chegue a ${q25.toLocaleString('pt-BR')} questões resolvidas`,
      unlocked: global.totalAll >= q25,
      progress: Math.min(100, Math.round((global.totalAll / q25) * 100)),
    },
    {
      id: 'k5',
      cat: 'marcos',
      icon: '🚀',
      title: 'Meio Caminho (50%)',
      desc: `Chegue a ${q50.toLocaleString('pt-BR')} questões resolvidas`,
      unlocked: global.totalAll >= q50,
      progress: Math.min(100, Math.round((global.totalAll / q50) * 100)),
    },
    {
      id: 'k75',
      cat: 'marcos',
      icon: '🦅',
      title: 'Reta Final (75%)',
      desc: `Ultrapasse ${q75.toLocaleString('pt-BR')} questões resolvidas`,
      unlocked: global.totalAll >= q75,
      progress: Math.min(100, Math.round((global.totalAll / q75) * 100)),
    },
    {
      id: 'k10',
      cat: 'marcos',
      icon: '🏆',
      title: `${global.examName} · Meta Global`,
      desc: `Conclua ${global.globalGoal.toLocaleString('pt-BR')} questões — Rumo à ${global.specialty}!`,
      unlocked: global.totalAll >= global.globalGoal,
      progress: Math.min(100, Math.round((global.totalAll / global.globalGoal) * 100)),
    },
  ];

  return {
    list,
    unlockedCount: list.filter((a) => a.unlocked).length,
    totalCount: list.length,
  };
}

// Patentes médicas dinâmicas adaptadas à especialidade e meta global escolhidas
export function computeResidencyRank(totalQuestions, settings = {}) {
  const cfg = getScheduleConfig(settings);
  const g = cfg.globalGoal;
  const ranks = [
    { level: 1, min: 0, title: 'Aquecimento', icon: '🌱', quote: 'Todo grande especialista começa na primeira questão.' },
    { level: 2, min: Math.round(g * 0.05), title: 'Interno Dedicado', icon: '📘', quote: 'Constância construída bloco a bloco!' },
    { level: 3, min: Math.round(g * 0.15), title: 'R1 em Formação', icon: '💉', quote: 'Ritmo sólido — a base já está ficando afiada.' },
    { level: 4, min: Math.round(g * 0.3), title: 'R2 de Excelência', icon: '🫀', quote: 'Domínio crescente sob pressão!' },
    { level: 5, min: Math.round(g * 0.5), title: 'R3 Sênior', icon: '⚡', quote: 'Metade da montanha vencida — segue firme!' },
    { level: 6, min: Math.round(g * 0.75), title: 'Chefe de Plantão', icon: '🏅', quote: 'Reta final com excelência de alto nível.' },
    {
      level: 7,
      min: g,
      title: `Pronto p/ ${cfg.specialty}`,
      icon: '🏆',
      quote: `${g.toLocaleString('pt-BR')} questões concluídas — rumo ao ${cfg.examName}!`,
    },
  ];

  let current = ranks[0];
  for (const r of ranks) {
    if (totalQuestions >= r.min) current = r;
  }
  const next = ranks.find((r) => r.level === current.level + 1) || null;
  if (!next) {
    return { ...current, nextRank: null, pctToNext: 100, toNext: 0 };
  }
  const span = Math.max(1, next.min - current.min);
  const pctToNext = Math.min(100, Math.round(((totalQuestions - current.min) / span) * 100));
  return {
    ...current,
    nextRank: next,
    pctToNext,
    toNext: Math.max(0, next.min - totalQuestions),
  };
}
