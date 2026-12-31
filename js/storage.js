// Camada de persistência local com suporte a múltiplos perfis, backup JSON e Modo Prévia seguro
import { SCHEDULE, STUDY_TAGS, addDays, getScheduleConfig, isValidDateStr } from './schedule.js';

const STORAGE_KEYS = {
  LEGACY_ENTRIES: 'enamed10k_entries_v1',
  LEGACY_SETTINGS: 'enamed10k_settings_v1',
  PROFILES: 'enamed10k_profiles_v2',
  ACTIVE_PROFILE: 'enamed10k_active_profile_v2',
};

export const DEFAULT_SETTINGS = {
  userName: '',
  examName: SCHEDULE.DEFAULT_EXAM_NAME,
  specialty: SCHEDULE.DEFAULT_SPECIALTY,
  startDate: SCHEDULE.START_DATE,
  endDate: SCHEDULE.END_DATE,
  examDate: SCHEDULE.EXAM_DATE,
  theme: 'dark',
  soundEnabled: true,
  dailyGoal: SCHEDULE.DEFAULT_DAILY_GOAL,
  globalGoal: SCHEDULE.DEFAULT_GLOBAL_GOAL,
  quickButtons: [20, 10, 5, 50],
  reminderTime: '20:00',
  reminderEnabled: false,
  lastBackupAt: null,
};

function loadLegacyEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LEGACY_ENTRIES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadLegacySettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LEGACY_SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function entriesKey(profileId) {
  return profileId === 'default' ? STORAGE_KEYS.LEGACY_ENTRIES : `enamed10k_entries_${profileId}`;
}

function settingsKey(profileId) {
  return profileId === 'default' ? STORAGE_KEYS.LEGACY_SETTINGS : `enamed10k_settings_${profileId}`;
}

export function loadProfiles() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROFILES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  const def = [{ id: 'default', label: 'Perfil Principal' }];
  localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(def));
  return def;
}

export function saveProfiles(profiles) {
  try {
    localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(profiles));
  } catch {}
}

export function getActiveProfileId() {
  const profiles = loadProfiles();
  const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_PROFILE);
  if (saved && profiles.some((p) => p.id === saved)) return saved;
  return profiles[0].id;
}

export function setActiveProfileId(profileId) {
  localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE, profileId);
}

export function createProfile(name, specialty = SCHEDULE.DEFAULT_SPECIALTY) {
  const profiles = loadProfiles();
  const id = `p_${Date.now().toString(36)}`;
  const cleanName = (name || '').trim() || `Perfil ${profiles.length + 1}`;
  const nextProfiles = [...profiles, { id, label: cleanName }];
  saveProfiles(nextProfiles);
  const initialSettings = {
    ...DEFAULT_SETTINGS,
    userName: cleanName,
    specialty: specialty || SCHEDULE.DEFAULT_SPECIALTY,
  };
  saveSettings(initialSettings, id);
  saveEntries([], id);
  setActiveProfileId(id);
  return { id, label: cleanName, settings: initialSettings };
}

export function deleteProfile(profileId) {
  const profiles = loadProfiles();
  if (profiles.length <= 1) return false;
  const remaining = profiles.filter((p) => p.id !== profileId);
  saveProfiles(remaining);
  try {
    localStorage.removeItem(entriesKey(profileId));
    localStorage.removeItem(settingsKey(profileId));
  } catch {}
  setActiveProfileId(remaining[0].id);
  return remaining[0].id;
}

export function renameProfileLabel(profileId, newLabel) {
  const profiles = loadProfiles();
  const clean = (newLabel || '').trim();
  if (!clean) return;
  const updated = profiles.map((p) => (p.id === profileId ? { ...p, label: clean } : p));
  saveProfiles(updated);
}

export function loadEntries(profileId = getActiveProfileId()) {
  if (profileId === 'default') return loadLegacyEntries();
  try {
    const raw = localStorage.getItem(entriesKey(profileId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEntries(entries, profileId = getActiveProfileId()) {
  try {
    localStorage.setItem(entriesKey(profileId), JSON.stringify(entries));
  } catch (err) {
    console.error('Erro ao salvar lançamentos:', err);
  }
}

export function loadSettings(profileId = getActiveProfileId()) {
  if (profileId === 'default') return loadLegacySettings();
  try {
    const raw = localStorage.getItem(settingsKey(profileId));
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings, profileId = getActiveProfileId()) {
  try {
    localStorage.setItem(settingsKey(profileId), JSON.stringify(settings));
  } catch (err) {
    console.error('Erro ao salvar configurações:', err);
  }
}

export function createEntry({ date, count, tag = 'geral', note = '' }) {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    date,
    count: Math.max(1, Math.round(Number(count))),
    tag,
    note: note.trim(),
    createdAt: new Date().toISOString(),
  };
}

export function exportBackupJSON(entries, settings) {
  return JSON.stringify(
    {
      app: 'Meta Questões Residência',
      version: 2,
      exportedAt: new Date().toISOString(),
      settings,
      entries,
    },
    null,
    2
  );
}

export function parseBackupJSON(jsonText) {
  const data = JSON.parse(jsonText);
  if (!data || !Array.isArray(data.entries)) {
    throw new Error('Arquivo de backup inválido.');
  }
  const validTags = new Set(STUDY_TAGS.map((t) => t.id));
  const cleanEntries = data.entries
    .filter((e) => e && isValidDateStr(e.date) && Number.isFinite(Number(e.count)) && Number(e.count) > 0)
    .map((e) => ({
      id: typeof e.id === 'string' && e.id ? e.id : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      date: e.date,
      count: Math.min(2000, Math.max(1, Math.round(Number(e.count)))),
      tag: validTags.has(e.tag) ? e.tag : 'geral',
      note: typeof e.note === 'string' ? e.note.slice(0, 120) : '',
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
    }));

  const rawSet = data.settings && typeof data.settings === 'object' ? data.settings : {};
  const cfg = getScheduleConfig(rawSet);
  const rawQuick = Array.isArray(rawSet.quickButtons) && rawSet.quickButtons.length === 4
    ? rawSet.quickButtons.map((v) => Math.max(1, Math.min(500, Math.round(Number(v)) || 20)))
    : [...DEFAULT_SETTINGS.quickButtons];

  const cleanSettings = {
    ...DEFAULT_SETTINGS,
    userName: typeof rawSet.userName === 'string' ? rawSet.userName.trim().slice(0, 32) : '',
    examName: cfg.examName,
    specialty: cfg.specialty,
    startDate: cfg.startDate,
    endDate: cfg.endDate,
    examDate: cfg.examDate,
    dailyGoal: cfg.dailyGoal,
    globalGoal: cfg.globalGoal,
    theme: rawSet.theme === 'light' ? 'light' : 'dark',
    soundEnabled: rawSet.soundEnabled !== false,
    quickButtons: rawQuick,
    reminderEnabled: Boolean(rawSet.reminderEnabled),
    reminderTime: typeof rawSet.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(rawSet.reminderTime)
      ? rawSet.reminderTime
      : DEFAULT_SETTINGS.reminderTime,
    lastBackupAt: typeof rawSet.lastBackupAt === 'string' ? rawSet.lastBackupAt : null,
  };
  return { entries: cleanEntries, settings: cleanSettings };
}

// Gera dados de exemplo adaptados à data de início e meta diária do perfil ativo
export function generateDemoDataset(settings = {}) {
  const cfg = getScheduleConfig(settings);
  const simDays = Math.min(34, Math.max(7, cfg.totalDays - 1));
  const demoRefDate = addDays(cfg.startDate, simDays - 1);
  const tags = ['clinica', 'cirurgia', 'pediatria', 'go', 'preventiva', 'geral'];
  const baseFactors = [
    1.04, 1.04, 0.78, 1.3, 1.04, 1.1, 0.78,
    1.04, 1.17, 1.0, 1.04, 1.3, 0.78, 1.04,
    1.04, 1.04, 1.36, 1.04, 1.01, 1.04, 0.78,
    1.04, 1.1, 1.04, 1.24, 1.04, 1.04, 1.0,
    1.04, 1.3, 1.04, 1.06, 1.04, 0.78,
  ];
  const entries = [];
  let seq = 1;
  for (let i = 0; i < simDays; i++) {
    const dateStr = addDays(cfg.startDate, i);
    const factor = i === simDays - 1 ? 0.78 : baseFactors[i % baseFactors.length];
    let rem = Math.max(20, Math.round(cfg.dailyGoal * factor));
    let hour = 9;
    while (rem > 0) {
      const chunk = rem >= 20 ? 20 : rem;
      const tag = tags[(i + seq) % tags.length];
      entries.push({
        id: `demo_${seq++}`,
        date: dateStr,
        count: chunk,
        tag,
        note: chunk === 20 ? 'Bloco rápido' : 'Complemento do dia',
        createdAt: `${dateStr}T${String(hour).padStart(2, '0')}:30:00.000Z`,
      });
      rem -= chunk;
      hour = Math.min(22, hour + 3);
    }
  }
  return { entries, demoRefDate };
}
