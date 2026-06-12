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
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.05);
    
    gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  } catch (err) {
    console.warn('Audio synth failed:', err);
  }
}

// Trigger mobile vibration haptics
function triggerHaptic() {
  if (navigator.vibrate) {
    navigator.vibrate(10);
  }
}

// Particle Tap Click Animation Engine
let particles = [];
let animationId = null;

function initParticleEngine() {
  const canvas = document.getElementById('click-particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  
  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy -= 0.06; // float upwards (convection draft)
      p.alpha -= 0.024; // fade out rate
      p.size *= 0.97; // shrink rate
      
      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }
      
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      
      // Draw glowing particle star
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.shadowBlur = 8;
      ctx.shadowColor = p.color;
      ctx.fill();
      ctx.restore();
    }
    
    if (particles.length > 0) {
      animationId = requestAnimationFrame(animate);
    } else {
      animationId = null;
    }
  }
  
  window.spawnParticles = function() {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    
    const activeTheme = db.getTheme();
    let colors = ['#ffd700', '#ffecb3', '#ffc107']; // Gold default
    if (activeTheme === 'dark') {
      colors = ['#00e676', '#b9f6ca', '#69f0ae']; // Emerald
    } else if (activeTheme === 'night') {
      colors = ['#ffd700', '#ff1744', '#ff8a80']; // Gold + Crimson
    }
    
    const count = 10 + Math.floor(Math.random() * 8);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 3.2;
      
      particles.push({
        x: centerX,
        y: centerY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1.0
      });
    }
    
    if (!animationId) {
      animate();
    }
  };
}

// Quote Carousel Rotator
const QUOTES = [
  { text: '"Verily, in the remembrance of Allah do hearts find rest."', source: "Surah Ar-Ra'd 13:28" },
  { text: '"Remember Me; I will remember you."', source: "Surah Al-Baqarah 2:152" },
  { text: '"Successful indeed are the believers... who are constant in their praise."', source: "Surah Al-Mu'minun 23:1" },
  { text: '"The best remembrance is Lailaha Illallah."', source: "Hadith Sharif" },
  { text: '"Send blessings upon me, for it purifies your souls."', source: "Hadith Sharif" }
];

function initQuotesRotator() {
  const textEl = document.getElementById('quote-text');
  const srcEl = document.getElementById('quote-source');
  const banner = document.getElementById('quotes-banner');
  if (!textEl || !srcEl || !banner) return;
  
  let index = 0;
  setInterval(() => {
    banner.style.opacity = 0;
    banner.style.transform = 'translateY(-4px)';
    
    setTimeout(() => {
      index = (index + 1) % QUOTES.length;
      textEl.textContent = QUOTES[index].text;
      srcEl.textContent = QUOTES[index].source;
      
      banner.style.opacity = 1;
      banner.style.transform = 'translateY(0)';
    }, 400);
  }, 9000);
}

// Set active theme style
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  db.saveTheme(theme);
  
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

// Tab navigation handler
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

// Populate dropdown based on goals
function populateZikirDropdown() {
  const select = document.getElementById('select-active-zikir');
  if (!select) return;
  
  const goals = db.getGoals();
  const uniqueZikirs = [...new Set(goals.map(g => g.zikir))];
  
  if (uniqueZikirs.length === 0) {
    uniqueZikirs.push('Darood');
  }
  
  const prevVal = select.value || uniqueZikirs[0];
  
  select.innerHTML = uniqueZikirs.map(z => `<option value="${escapeHtml(z)}">${escapeHtml(z)}</option>`).join('');
  
  if (uniqueZikirs.includes(prevVal)) {
    select.value = prevVal;
  }
  
  activeZikir = select.value;
  updateClickerDisplay();
}

// Escape HTML utility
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
  
  const goals = db.getGoals();
  const dailyGoal = goals.find(g => g.zikir === activeZikir && g.period === 'daily');
  const target = dailyGoal ? dailyGoal.target : 1000;
  
  document.getElementById('lbl-zikir-count').textContent = currentCount;
  document.getElementById('lbl-active-zikir-name').textContent = activeZikir;
  document.getElementById('lbl-active-zikir-target').textContent = `Goal: ${target}`;
  
  const circle = document.getElementById('ring-progress-bar');
  if (circle) {
    const radius = 110;
    const circumference = 2 * Math.PI * radius;
    const progress = Math.min(currentCount / target, 1);
    const offset = circumference - (progress * circumference);
    circle.style.strokeDashoffset = offset;
  }
}

// Populate daily goals lists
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
  
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  monthLabel.textContent = `${months[month]} ${year}`;
  
  const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7;
  const totalDays = new Date(year, month + 1, 0).getDate();
  const prevMonthTotalDays = new Date(year, month, 0).getDate();
  
  let gridHtml = '';
  
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const dayNum = prevMonthTotalDays - i;
    gridHtml += `<div class="calendar-day-cell other-month">${dayNum}</div>`;
  }
  
  const todayStr = db.getLocalDateString(new Date());
  for (let d = 1; d <= totalDays; d++) {
    const cellDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isToday = cellDateStr === todayStr ? 'today' : '';
    
    const rate = db.getDayCompletionRate(cellDateStr);
    let completeClass = 'day-complete-0';
    if (rate >= 1.0) completeClass = 'day-complete-100';
    else if (rate >= 0.75) completeClass = 'day-complete-75';
    else if (rate >= 0.5) completeClass = 'day-complete-50';
    else if (rate >= 0.25) completeClass = 'day-complete-25';
    
    gridHtml += `<div class="calendar-day-cell ${isToday} ${completeClass}" data-date="${cellDateStr}">${d}</div>`;
  }
  
  grid.innerHTML = gridHtml;
  
  grid.querySelectorAll('.calendar-day-cell[data-date]').forEach(cell => {
    cell.addEventListener('click', () => {
      const selectedStr = cell.getAttribute('data-date');
      activeDate = new Date(selectedStr);
      document.querySelector('.tab-btn[data-target="section-tracker"]').click();
    });
  });
  
  // Stats summary counters
  const logs = db.getZikirLogs();
  
  const todayStrKey = db.getLocalDateString(activeDate);
  const todayVal = Object.values(logs[todayStrKey] || {}).reduce((a, b) => a + b, 0);
  document.getElementById('lbl-stats-today').textContent = todayVal;
  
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
  
  let monthlyVal = 0;
  for (let i = 1; i <= totalDays; i++) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    monthlyVal += Object.values(logs[key] || {}).reduce((a, b) => a + b, 0);
  }
  document.getElementById('lbl-stats-monthly').textContent = monthlyVal;
  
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
  
  document.getElementById('btn-data-export').addEventListener('click', () => {
    const data = db.exportDataAsJson();
    navigator.clipboard.writeText(data).then(() => {
      alert('Data exported and copied to clipboard! Save it as a backup text file.');
    }).catch(() => {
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
      const index = goals.findIndex(g => g.id === id);
      if (index !== -1) {
        goals[index] = { id, zikir, period, target };
      }
    } else {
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
  
  clickBtn.addEventListener('click', () => {
    playTapSound();
    triggerHaptic();
    if (window.spawnParticles) {
      window.spawnParticles();
    }
    db.incrementZikir(activeZikir, 1);
    updateClickerDisplay();
  });
  
  zikirSelect.addEventListener('change', () => {
    activeZikir = zikirSelect.value;
    updateClickerDisplay();
  });
  
  document.querySelectorAll('.inc-btn[data-val]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.getAttribute('data-val'), 10);
      playTapSound();
      triggerHaptic();
      if (window.spawnParticles) {
        window.spawnParticles();
      }
      db.incrementZikir(activeZikir, val);
      updateClickerDisplay();
    });
  });
  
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

// Bind Notes saving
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

// Init hooks on window load
window.addEventListener('DOMContentLoaded', () => {
  applyTheme(db.getTheme());
  renderProfile();
  
  initTabSwitcher();
  initTrackerActions();
  initGoalModal();
  initCalendarActions();
  initNotesActions();
  initThemeSelectors();
  initSettingsForm();
  
  initParticleEngine();
  initQuotesRotator();
  
  refreshTrackerTab();
});
