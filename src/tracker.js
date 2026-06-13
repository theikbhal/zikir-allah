export const ZIKIRS = ['Astagfirullah', 'Subhanallah', 'Alhamdulillah', 'Darood', 'Lailaha Illallah'];

const KEYS = {
  COUNTS: 'zk_counts_v2',
  TARGETS: 'zk_targets_v2',
  NOTES: 'zk_notes',
  THEME: 'zk_theme'
};

// Get formatted date string YYYY-MM-DD
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Counts database
export function getCounts() {
  const data = localStorage.getItem(KEYS.COUNTS);
  return data ? JSON.parse(data) : {};
}

export function saveCounts(counts) {
  localStorage.setItem(KEYS.COUNTS, JSON.stringify(counts));
}

export function getZikirCount(zikir, dateStr = getLocalDateString()) {
  const counts = getCounts();
  return (counts[dateStr] && counts[dateStr][zikir]) || 0;
}

export function incrementCount(zikir, amount = 1, dateStr = getLocalDateString()) {
  const counts = getCounts();
  if (!counts[dateStr]) {
    counts[dateStr] = {};
  }
  counts[dateStr][zikir] = (counts[dateStr][zikir] || 0) + amount;
  if (counts[dateStr][zikir] < 0) {
    counts[dateStr][zikir] = 0;
  }
  saveCounts(counts);
  return counts[dateStr][zikir];
}

// Targets database per date and zikir
export function getTargets() {
  const data = localStorage.getItem(KEYS.TARGETS);
  return data ? JSON.parse(data) : {};
}

export function saveTargets(targets) {
  localStorage.setItem(KEYS.TARGETS, JSON.stringify(targets));
}

export function getZikirTarget(zikir, dateStr = getLocalDateString()) {
  const targets = getTargets();
  return (targets[dateStr] && targets[dateStr][zikir]) || 1000;
}

export function saveZikirTarget(zikir, target, dateStr = getLocalDateString()) {
  const targets = getTargets();
  if (!targets[dateStr]) {
    targets[dateStr] = {};
  }
  targets[dateStr][zikir] = target;
  saveTargets(targets);
}

// Notes database
export function getNotes() {
  const data = localStorage.getItem(KEYS.NOTES);
  return data ? JSON.parse(data) : {};
}

export function saveNotes(notes) {
  localStorage.setItem(KEYS.NOTES, JSON.stringify(notes));
}

export function getDayNote(dateStr = getLocalDateString()) {
  return getNotes()[dateStr] || '';
}

export function saveDayNote(text, dateStr = getLocalDateString()) {
  const notes = getNotes();
  if (text.trim()) {
    notes[dateStr] = text;
  } else {
    delete notes[dateStr];
  }
  saveNotes(notes);
}

// Theme settings
export function getTheme() {
  return localStorage.getItem(KEYS.THEME) || 'night';
}

export function saveTheme(theme) {
  localStorage.setItem(KEYS.THEME, theme);
}

// Day completion rate calculated across all 5 Zikirs
export function getDayCompletionRate(dateStr) {
  const counts = getCounts()[dateStr] || {};
  const targets = getTargets()[dateStr] || {};
  
  let totalRate = 0;
  ZIKIRS.forEach(zikir => {
    const count = counts[zikir] || 0;
    const target = targets[zikir] || 1000;
    totalRate += Math.min(count / target, 1.0);
  });
  
  return totalRate / ZIKIRS.length;
}
