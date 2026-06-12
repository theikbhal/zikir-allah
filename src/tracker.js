const KEYS = {
  COUNTS: 'zk_astagfirullah_counts',
  NOTES: 'zk_notes',
  THEME: 'zk_theme',
  TARGET: 'zk_target'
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

export function getDayCount(dateStr = getLocalDateString()) {
  return getCounts()[dateStr] || 0;
}

export function incrementCount(amount = 1, dateStr = getLocalDateString()) {
  const counts = getCounts();
  counts[dateStr] = (counts[dateStr] || 0) + amount;
  if (counts[dateStr] < 0) counts[dateStr] = 0;
  saveCounts(counts);
  return counts[dateStr];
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

// Targets database
export function getTarget() {
  const val = localStorage.getItem(KEYS.TARGET);
  return val ? parseInt(val, 10) : 1000;
}

export function saveTarget(val) {
  localStorage.setItem(KEYS.TARGET, val);
}

// Theme settings
export function getTheme() {
  return localStorage.getItem(KEYS.THEME) || 'dark';
}

export function saveTheme(theme) {
  localStorage.setItem(KEYS.THEME, theme);
}
