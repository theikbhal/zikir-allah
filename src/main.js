import * as db from './tracker.js';

// Global variables
let activeDate = new Date();
let activeZikir = '';
let audioCtx = null;

// Synthesize premium woodblock tap click sound using Web Audio API
function playTapSound() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume context if suspended (browser security autoplays)
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.06);
    
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.06);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.06);
  } catch (err) {
    console.warn('Audio synth failed:', err);
  }
}

// Trigger mobile haptic feedback vibration if API supported
function triggerHaptic() {
  if (navigator.vibrate) {
    navigator.vibrate(12);
  }
}

// Set active theme style
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  db.saveTheme(theme);
  
  // Update theme selectors UI
  document.querySelectorAll('.theme-card').forEach(card => {
    if (card.getAttribute('data-theme') === theme) {
      card.classList.add('active');
    } else {
      card.classList.remove('active');
    }
  });
}

// Set active profile details
function renderProfile() {
  const profile = db.getProfile();
  const nameInput = document.getElementById('txt-profile-name');
  const emailInput = document.getElementById('txt-profile-email');
  const avatar = document.getElementById('avatar-display');
  
  if (nameInput) nameInput.value = profile.name;
  if (emailInput) emailInput.value = profile.email;
  
  if (avatar) {
    avatar.textContent = profile.name ? profile.name.trim().substring(0, 1).toUpperCase() : 'Z';
  }
}

// Render tabs list switches
function initTabSwitcher() {
  const tabs = document.querySelectorAll('.tab-btn');
  const sections = document.querySelectorAll('.tab-section');
  
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));
      
      tab.classList.add('active');
      const targetId = tab.getAttribute('data-target');
      const section = document.getElementById(targetId);
      if (section) {
        section.classList.add('active');
      }
      
      // Perform tab-specific refreshes
      if (targetId === 'section-tracker') {
        refreshTrackerTab();
      } else if (targetId === 'section-goals') {
        refreshGoalsTab();
      } else if (targetId === 'section-calendar') {
        refreshCalendarTab();
      } else if (targetId === 'section-notes') {
        refreshNotesTab();
      }
    });
  });
}

// Initialize active Zikir select choices based on goals
function populateZikirDropdown() {
  const select = document.getElementById('select-active-zikir');
  if (!select) return;
  
  const goals = db.getGoals();
  // Filter unique Zikirs
  const uniqueZikirs = [...new Set(goals.map(g => g.zikir))];
  
  // Fallbacks if no goals are set
  if (uniqueZikirs.length === 0) {
    uniqueZikirs.push('Darood');
  }
  
  // Remember previous selected value
  const prevVal = select.value || uniqueZikirs[0];
  
  select.innerHTML = uniqueZikirs.map(z => `<option value="${escapeHtml(z)}">${escapeHtml(z)}</option>`).join('');
  
  if (uniqueZikirs.includes(prevVal)) {
    select.value = prevVal;
  }
  
  activeZikir = select.value;
  updateClickerDisplay();
}

// Helper to escape HTML characters
function escapeHtml(text) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return String(text).replace(/[&<>"']/g, m => map[m]);
}

// Update primary clicker display
function updateClickerDisplay() {
  const select = document.getElementById('select-active-zikir');
  if (!select) return;
  activeZikir = select.value;
  
  const dateStr = db.getLocalDateString(activeDate);
  const logs = db.getZikirLogs();
  const currentCount = (logs[dateStr] && logs[dateStr][activeZikir]) || 0;
  
  // Find target from goals matching active zikir
  const goals = db.getGoals();
  const dailyGoal = goals.find(g => g.zikir === activeZikir && g.period === 'daily');
  const target = dailyGoal ? dailyGoal.target : 1000;
  
  // Update elements
  document.getElementById('lbl-zikir-count').textContent = currentCount;
  document.getElementById('lbl-active-zikir-name').textContent = activeZikir;
  document.getElementById('lbl-active-zikir-target').textContent = `Goal: ${target}`;
  
  // Update SVG Progress ring
  const circle = document.getElementById('ring-progress-bar');
  if (circle) {
    const radius = 110;
    const circumference = 2 * Math.PI * radius; // ~691.15
    const progress = Math.min(currentCount / target, 1);
    const offset = circumference - (progress * circumference);
    circle.style.strokeDashoffset = offset;
  }
}

// Populate Daily goal progress cards under Tracker tab
function refreshTrackerTab() {
  populateZikirDropdown();
  updateClickerDisplay();
  
  const goalsList = document.getElementById('tracker-daily-goals-list');
  if (!goalsList) return;
  
  const goals = db.getGoals().filter(g => g.period === 'daily');
  const dateStr = db.getLocalDateString(activeDate);
  const logs = db.getZikirLogs();
  const dayLogs = logs[dateStr] || {};
  
  document.getElementById('lbl-tracker-date').textContent = activeDate.toDateString();
  
  if (goals.length === 0) {
    goalsList.innerHTML = `
      <div style="text-align: center; padding: 2rem 0; color: var(--text-dim); font-size: 0.9rem;">
        No active daily goals configured. Add some in the Goals tab!
      </div>
    `;
    return;
  }
  
  goalsList.innerHTML = goals.map(goal => {
    const count = dayLogs[goal.zikir] || 0;
    const progressPercent = Math.min((count / goal.target) * 100, 100);
    const completedClass = count >= goal.target ? 'completed' : '';
    
    return `
      <div class="goal-card ${completedClass}">
        <div class="goal-header">
          <span class="goal-title">${escapeHtml(goal.zikir)}</span>
          <span class="goal-counts"><span>${count}</span> / ${goal.target}</span>
        </div>
        <div class="progress-track-linear">
          <div class="progress-bar-linear" style="width: ${progressPercent}%;"></div>
        </div>
      </div>
    `;
  }).join('');
}

// Populate Goals Manager tab lists
function refreshGoalsTab() {
  const goalsList = document.getElementById('goals-manager-list');
  if (!goalsList) return;
  
  const goals = db.getGoals();
  
  if (goals.length === 0) {
    goalsList.innerHTML = `
      <div style="text-align: center; padding: 3rem 0; color: var(--text-dim); font-size: 0.9rem;">
        No active goals. Click "+ Add Goal" above to create one.
      </div>
    `;
    return;
  }
  
  // Show active counts based on period
  goalsList.innerHTML = goals.map(goal => {
    const sum = db.getPeriodSum(goal.period, goal.zikir, activeDate);
    const progressPercent = Math.min((sum / goal.target) * 100, 100);
    const completedClass = sum >= goal.target ? 'completed' : '';
    
    return `
      <div class="goal-card ${completedClass}" style="cursor: pointer;" data-id="${goal.id}">
        <div class="goal-header">
          <div>
            <span class="goal-title">${escapeHtml(goal.zikir)}</span>
            <span class="goal-period">${goal.period}</span>
          </div>
          <span class="goal-counts"><span>${sum}</span> / ${goal.target}</span>
        </div>
        <div class="progress-track-linear">
          <div class="progress-bar-linear" style="width: ${progressPercent}%;"></div>
        </div>
      </div>
    `;
  }).join('');
  
  // Bind click handlers to edit goals
  goalsList.querySelectorAll('.goal-card').forEach(card => {
    card.addEventListener('click', () => {
      const goalId = card.getAttribute('data-id');
      const goal = goals.find(g => g.id === goalId);
      if (goal) {
        showGoalModal(goal);
      }
    });
  });
}

// Render Calendar tab heatmaps
let calendarPivotDate = new Date();

function refreshCalendarTab() {
  const grid = document.getElementById('cal-days-grid');
  const monthLabel = document.getElementById('lbl-cal-month');
  if (!grid || !monthLabel) return;
  
  const year = calendarPivotDate.getFullYear();
  const month = calendarPivotDate.getMonth();
  
  // Format Month Title
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  monthLabel.textContent = `${months[month]} ${year}`;
  
  // Calculate first day and total days
  // JS getDay(): 0 is Sunday, adjust to 1 (Monday) as first weekday
  const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7;
  const totalDays = new Date(year, month + 1, 0).getDate();
  const prevMonthTotalDays = new Date(year, month, 0).getDate();
  
  let gridHtml = '';
  
  // Previous month trailing days
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const dayNum = prevMonthTotalDays - i;
    gridHtml += `<div class="calendar-day-cell other-month">${dayNum}</div>`;
  }
  
  // Active month days
  const todayStr = db.getLocalDateString(new Date());
  for (let d = 1; d <= totalDays; d++) {
    const cellDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = cellDateStr === todayStr ? 'today' : '';
    
    // Get completion rate (0.0 to 1.0)
    const rate = db.getDayCompletionRate(cellDateStr);
    let completeClass = 'day-complete-0';
    if (rate >= 1.0) completeClass = 'day-complete-100';
    else if (rate >= 0.75) completeClass = 'day-complete-77';
    else if (rate >= 0.5) completeClass = 'day-complete-50';
    else if (rate >= 0.25) completeClass = 'day-complete-25';
    
    // Remap rate names to standard CSS ranges
    if (completeClass === 'day-complete-77') completeClass = 'day-complete-75';
    
    gridHtml += `<div class="calendar-day-cell ${isToday} ${completeClass}" data-date="${cellDateStr}">${d}</div>`;
  }
  
  grid.innerHTML = gridHtml;
  
  // Bind date cells to open details/notes on click
  grid.querySelectorAll('.calendar-day-cell[data-date]').forEach(cell => {
    cell.addEventListener('click', () => {
      const selectedStr = cell.getAttribute('data-date');
      activeDate = new Date(selectedStr);
      
      // Navigate to Tracker and refresh to display that day
      document.querySelector('.tab-btn[data-target="section-tracker"]').click();
    });
  });
  
  // Update Timeline Stat summary counters
  const logs = db.getZikirLogs();
  
  // Today's total count
  const todayStrKey = db.getLocalDateString(activeDate);
  const todayVal = Object.values(logs[todayStrKey] || {}).reduce((a, b) => a + b, 0);
  document.getElementById('lbl-stats-today').textContent = todayVal;
  
  // Weekly total count
  let weeklyVal = 0;
  const startOfWeek = new Date(activeDate.getTime());
  const day = startOfWeek.getDay();
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
  const weekMon = new Date(startOfWeek.setDate(diff));
  
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekMon.getTime());
    d.setDate(weekMon.getDate() + i);
    const key = db.getLocalDateString(d);
    weeklyVal += Object.values(logs[key] || {}).reduce((a, b) => a + b, 0);
  }
  document.getElementById('lbl-stats-weekly').textContent = weeklyVal;
  
  // Monthly total count
  let monthlyVal = 0;
  for (let i = 1; i <= totalDays; i++) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    monthlyVal += Object.values(logs[key] || {}).reduce((a, b) => a + b, 0);
  }
  document.getElementById('lbl-stats-monthly').textContent = monthlyVal;
  
  // Yearly total count
  let yearlyVal = 0;
  Object.keys(logs).forEach(dateKey => {
    if (dateKey.startsWith(`${year}-`)) {
      yearlyVal += Object.values(logs[dateKey]).reduce((a, b) => a + b, 0);
    }
  });
  document.getElementById('lbl-stats-yearly').textContent = yearlyVal;
}

// Render Notes tab text fields
function refreshNotesTab() {
  const dailyText = document.getElementById('txt-note-daily');
  const weeklyText = document.getElementById('txt-note-weekly');
  const monthlyText = document.getElementById('txt-note-monthly');
  
  const dailyTitle = document.getElementById('lbl-note-daily-title');
  const weeklyTitle = document.getElementById('lbl-note-weekly-title');
  const monthlyTitle = document.getElementById('lbl-note-monthly-title');
  
  const dailyKey = db.getLocalDateString(activeDate);
  const weeklyKey = db.getLocalWeekString(activeDate);
  const monthlyKey = db.getLocalMonthString(activeDate);
  
  dailyTitle.textContent = `Daily Note (${activeDate.toLocaleDateString()})`;
  weeklyTitle.textContent = `Weekly Reflection (Week ${weeklyKey.split('-W')[1]})`;
  monthlyTitle.textContent = `Monthly Review (${activeDate.toLocaleDateString(undefined, {month: 'long', year: 'numeric'})})`;
  
  const notes = db.getNotes();
  
  dailyText.value = notes[dailyKey] || '';
  weeklyText.value = notes[weeklyKey] || '';
  monthlyText.value = notes[monthlyKey] || '';
}

// Save profile form submission
function initSettingsForm() {
  const saveBtn = document.getElementById('btn-save-profile');
  if (!saveBtn) return;
  
  saveBtn.addEventListener('click', () => {
    const name = document.getElementById('txt-profile-name').value.trim();
    const email = document.getElementById('txt-profile-email').value.trim();
    
    db.saveProfile({ name, email });
    renderProfile();
    
    alert('Profile settings saved successfully!');
  });
  
  // Set up export/import handlers
  document.getElementById('btn-data-export').addEventListener('click', () => {
    const data = db.exportDataAsJson();
    
    // Copy to clipboard
    navigator.clipboard.writeText(data).then(() => {
      alert('Data exported and copied to clipboard! Save it as a backup text file.');
    }).catch(() => {
      // Fallback
      alert('Exported Data:\n\n' + data);
    });
  });
  
  document.getElementById('btn-data-import').addEventListener('click', () => {
    const modal = document.getElementById('import-modal');
    modal.classList.add('active');
  });
  
  document.getElementById('btn-close-import-modal').addEventListener('click', () => {
    document.getElementById('import-modal').classList.remove('active');
  });
  
  document.getElementById('btn-submit-import').addEventListener('click', () => {
    const jsonStr = document.getElementById('txt-import-json').value.trim();
    if (!jsonStr) return;
    
    const success = db.importDataFromJson(jsonStr);
    if (success) {
      alert('Data restored successfully!');
      document.getElementById('import-modal').classList.remove('active');
      // Refresh current view
      refreshTrackerTab();
      renderProfile();
      applyTheme(db.getTheme());
    } else {
      alert('Invalid backup data format. Please verify the JSON code.');
    }
  });
}

// Modal management for adding/editing goals
function showGoalModal(goal = null) {
  const modal = document.getElementById('goal-modal');
  const modalTitle = document.getElementById('lbl-goal-modal-title');
  const hdnId = document.getElementById('hdn-goal-id');
  const txtZikir = document.getElementById('txt-goal-zikir');
  const selPeriod = document.getElementById('sel-goal-period');
  const numTarget = document.getElementById('num-goal-target');
  const deleteBtn = document.getElementById('btn-delete-goal');
  
  modal.classList.add('active');
  
  if (goal) {
    modalTitle.textContent = 'Edit Goal Details';
    hdnId.value = goal.id;
    txtZikir.value = goal.zikir;
    selPeriod.value = goal.period;
    numTarget.value = goal.target;
    deleteBtn.style.display = 'block';
  } else {
    modalTitle.textContent = 'Add Custom Goal';
    hdnId.value = '';
    txtZikir.value = '';
    selPeriod.value = 'daily';
    numTarget.value = 1000;
    deleteBtn.style.display = 'none';
  }
}

function initGoalModal() {
  const modal = document.getElementById('goal-modal');
  const closeBtn = document.getElementById('btn-close-goal-modal');
  const form = document.getElementById('frm-goal-config');
  const addBtn = document.getElementById('btn-add-goal');
  const deleteBtn = document.getElementById('btn-delete-goal');
  
  if (!modal || !form) return;
  
  addBtn.addEventListener('click', () => {
    const goals = db.getGoals();
    if (goals.length >= 5) {
      alert('Maximum limits reached. You can set at most 5 active goals.');
      return;
    }
    showGoalModal();
  });
  
  closeBtn.addEventListener('click', () => {
    modal.classList.remove('active');
  });
  
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('hdn-goal-id').value;
    const zikir = document.getElementById('txt-goal-zikir').value.trim();
    const period = document.getElementById('sel-goal-period').value;
    const target = parseInt(document.getElementById('num-goal-target').value, 10);
    
    if (!zikir || isNaN(target) || target <= 0) return;
    
    const goals = db.getGoals();
    
    if (id) {
      // Edit mode
      const index = goals.findIndex(g => g.id === id);
      if (index !== -1) {
        goals[index] = { id, zikir, period, target };
      }
    } else {
      // Add mode
      if (goals.length >= 5) {
        alert('Maximum limits reached. You can set at most 5 active goals.');
        modal.classList.remove('active');
        return;
      }
      const newGoal = {
        id: String(Date.now()),
        zikir,
        period,
        target
      };
      goals.push(newGoal);
    }
    
    db.saveGoals(goals);
    modal.classList.remove('active');
    refreshGoalsTab();
    refreshTrackerTab();
  });
  
  deleteBtn.addEventListener('click', () => {
    const id = document.getElementById('hdn-goal-id').value;
    if (!id) return;
    
    let goals = db.getGoals();
    goals = goals.filter(g => g.id !== id);
    
    db.saveGoals(goals);
    modal.classList.remove('active');
    refreshGoalsTab();
    refreshTrackerTab();
  });
}

// Bind active tracker buttons click
function initTrackerActions() {
  const clickBtn = document.getElementById('btn-zikir-click');
  const zikirSelect = document.getElementById('select-active-zikir');
  
  if (!clickBtn || !zikirSelect) return;
  
  // Big Zikir Tap button
  clickBtn.addEventListener('click', () => {
    playTapSound();
    triggerHaptic();
    db.incrementZikir(activeZikir, 1);
    updateClickerDisplay();
  });
  
  // Zikir active selector change
  zikirSelect.addEventListener('change', () => {
    activeZikir = zikirSelect.value;
    updateClickerDisplay();
  });
  
  // Quick increments
  document.querySelectorAll('.inc-btn[data-val]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.getAttribute('data-val'), 10);
      playTapSound();
      triggerHaptic();
      db.incrementZikir(activeZikir, val);
      updateClickerDisplay();
    });
  });
  
  // Subtract one / Reset
  document.getElementById('btn-sub-one').addEventListener('click', () => {
    db.incrementZikir(activeZikir, -1);
    updateClickerDisplay();
  });
  
  document.getElementById('btn-reset-counter').addEventListener('click', () => {
    if (confirm(`Reset today's count for ${activeZikir}?`)) {
      const logs = db.getZikirLogs();
      const dateStr = db.getLocalDateString(activeDate);
      if (logs[dateStr]) {
        logs[dateStr][activeZikir] = 0;
        db.saveZikirLogs(logs);
      }
      updateClickerDisplay();
    }
  });
}

// Bind Notes saving on text changes
function initNotesActions() {
  const dailyText = document.getElementById('txt-note-daily');
  const weeklyText = document.getElementById('txt-note-weekly');
  const monthlyText = document.getElementById('txt-note-monthly');
  
  const saveNote = (key, value) => {
    const notes = db.getNotes();
    if (value.trim()) {
      notes[key] = value;
    } else {
      delete notes[key];
    }
    db.saveNotes(notes);
  };
  
  dailyText.addEventListener('input', () => {
    const dailyKey = db.getLocalDateString(activeDate);
    saveNote(dailyKey, dailyText.value);
  });
  
  weeklyText.addEventListener('input', () => {
    const weeklyKey = db.getLocalWeekString(activeDate);
    saveNote(weeklyKey, weeklyText.value);
  });
  
  monthlyText.addEventListener('input', () => {
    const monthlyKey = db.getLocalMonthString(activeDate);
    saveNote(monthlyKey, monthlyText.value);
  });
}

// Calendar Month Navigation
function initCalendarActions() {
  document.getElementById('btn-cal-prev').addEventListener('click', () => {
    calendarPivotDate.setMonth(calendarPivotDate.getMonth() - 1);
    refreshCalendarTab();
  });
  
  document.getElementById('btn-cal-next').addEventListener('click', () => {
    calendarPivotDate.setMonth(calendarPivotDate.getMonth() + 1);
    refreshCalendarTab();
  });
}

// Setup theme clicks
function initThemeSelectors() {
  document.querySelectorAll('.theme-card').forEach(card => {
    card.addEventListener('click', () => {
      const theme = card.getAttribute('data-theme');
      applyTheme(theme);
    });
  });
}

// Window load init hooks
window.addEventListener('DOMContentLoaded', () => {
  // 1. Theme and Profile init
  applyTheme(db.getTheme());
  renderProfile();
  
  // 2. Event Listeners init
  initTabSwitcher();
  initTrackerActions();
  initGoalModal();
  initCalendarActions();
  initNotesActions();
  initThemeSelectors();
  initSettingsForm();
  
  // 3. Render Dashboard Tracker
  refreshTrackerTab();
});
