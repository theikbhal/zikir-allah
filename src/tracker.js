// Key names in localStorage
const KEYS = {
  LOGS: 'zk_logs',
  GOALS: 'zk_goals',
  NOTES: 'zk_notes',
  PROFILE: 'zk_profile',
  THEME: 'zk_theme',
};

// Default goals (Max 5)
const DEFAULT_GOALS = [
  { id: '1', zikir: 'Darood', target: 1000, period: 'daily' },
  { id: '2', zikir: 'Lailaha Illallah', target: 1000, period: 'daily' },
  { id: '3', zikir: 'Astagfirullah', target: 1000, period: 'daily' },
  { id: '4', zikir: 'Astagfirullah', target: 12000, period: 'weekly' }
];

// Helper to get formatted date string (YYYY-MM-DD)
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Get ISO Week string (e.g. 2026-W24)
export function getLocalWeekString(date = new Date()) {
  const tempDate = new Date(date.getTime());
  tempDate.setHours(0, 0, 0, 0);
  // Thursday in current week decides the year.
  tempDate.setDate(tempDate.getDate() + 3 - (tempDate.getDay() + 6) % 7);
  const week1 = new Date(tempDate.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((tempDate.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
  return `${tempDate.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

// Get Year-Month string (e.g. 2026-M06)
export function getLocalMonthString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-M${month}`;
}

// Database Getters & Setters
export function getZikirLogs() {
  const logs = localStorage.getItem(KEYS.LOGS);
  return logs ? JSON.parse(logs) : {};
}

export function saveZikirLogs(logs) {
  localStorage.setItem(KEYS.LOGS, JSON.stringify(logs));
}

export function getGoals() {
  const goals = localStorage.getItem(KEYS.GOALS);
  return goals ? JSON.parse(goals) : DEFAULT_GOALS;
}

export function saveGoals(goals) {
  if (goals.length > 5) {
    throw new Error('You can set at most 5 goals.');
  }
  localStorage.setItem(KEYS.GOALS, JSON.stringify(goals));
}

export function getNotes() {
  const notes = localStorage.getItem(KEYS.NOTES);
  return notes ? JSON.parse(notes) : {};
}

export function saveNotes(notes) {
  localStorage.setItem(KEYS.NOTES, JSON.stringify(notes));
}

export function getProfile() {
  const profile = localStorage.getItem(KEYS.PROFILE);
  return profile ? JSON.parse(profile) : { name: '', email: '' };
}

export function saveProfile(profile) {
  localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
}

export function getTheme() {
  return localStorage.getItem(KEYS.THEME) || 'dark';
}

export function saveTheme(theme) {
  localStorage.setItem(KEYS.THEME, theme);
}

// Increment zikir count for today
export function incrementZikir(zikir, amount = 1, dateStr = getLocalDateString()) {
  const logs = getZikirLogs();
  if (!logs[dateStr]) {
    logs[dateStr] = {};
  }
  if (!logs[dateStr][zikir]) {
    logs[dateStr][zikir] = 0;
  }
  logs[dateStr][zikir] += amount;
  if (logs[dateStr][zikir] < 0) {
    logs[dateStr][zikir] = 0;
  }
  saveZikirLogs(logs);
  return logs[dateStr][zikir];
}

// Calculate sum of counts for a specific zikir over a period
export function getPeriodSum(period, zikir, referenceDate = new Date()) {
  const logs = getZikirLogs();
  let total = 0;
  
  if (period === 'daily') {
    const key = getLocalDateString(referenceDate);
    return (logs[key] && logs[key][zikir]) || 0;
  }
  
  if (period === 'weekly') {
    // Get start of week (Monday)
    const ref = new Date(referenceDate.getTime());
    const day = ref.getDay();
    const diff = ref.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    const startOfWeek = new Date(ref.setDate(diff));
    
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek.getTime());
      d.setDate(startOfWeek.getDate() + i);
      const key = getLocalDateString(d);
      total += (logs[key] && logs[key][zikir]) || 0;
    }
    return total;
  }
  
  if (period === 'monthly') {
    const year = referenceDate.getFullYear();
    const month = referenceDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month, i);
      const key = getLocalDateString(d);
      total += (logs[key] && logs[key][zikir]) || 0;
    }
    return total;
  }
  
  if (period === 'yearly') {
    const year = referenceDate.getFullYear();
    // Loop through all logs and sum those matching the year prefix
    Object.keys(logs).forEach(dateKey => {
      if (dateKey.startsWith(`${year}-`)) {
        total += logs[dateKey][zikir] || 0;
      }
    });
    return total;
  }
  
  return 0;
}

// Check completion rates for daily goals on a specific date (0 to 1)
export function getDayCompletionRate(dateStr) {
  const logs = getZikirLogs();
  const goals = getGoals().filter(g => g.period === 'daily');
  if (goals.length === 0) return 1; // no daily goals, assume complete
  
  const dayLogs = logs[dateStr] || {};
  let totalRate = 0;
  
  goals.forEach(goal => {
    const count = dayLogs[goal.zikir] || 0;
    const rate = Math.min(count / goal.target, 1);
    totalRate += rate;
  });
  
  return totalRate / goals.length;
}

// Export/Import database functions
export function exportDataAsJson() {
  const data = {
    logs: getZikirLogs(),
    goals: getGoals(),
    notes: getNotes(),
    profile: getProfile(),
    theme: getTheme(),
  };
  return JSON.stringify(data, null, 2);
}

export function importDataFromJson(jsonString) {
  try {
    const data = JSON.parse(jsonString);
    if (data.logs) saveZikirLogs(data.logs);
    if (data.goals) saveGoals(data.goals);
    if (data.notes) saveNotes(data.notes);
    if (data.profile) saveProfile(data.profile);
    if (data.theme) saveTheme(data.theme);
    return true;
  } catch (e) {
    console.error('Failed to import data:', e);
    return false;
  }
}
