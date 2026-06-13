import * as db from './tracker.js';

// Helper to escape HTML characters
function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
}

// Global variables
let activeDate = new Date();
let activeZikir = 'Astagfirullah';
let audioCtx = null;

// Query parameter customizations & direction state
let customZikir = null;
let isReverse = false;
let customCta = null;
let customColor = null;

// Accent Color Dynamic Helper
function applyCustomColor(color) {
  if (!color) return;
  document.documentElement.style.setProperty('--primary-accent', color);
  
  // Extract RGB components for glows and transparency
  const rgb = getRgbOfColor(color);
  if (rgb) {
    document.documentElement.style.setProperty('--primary-accent-rgb', rgb);
  }
}

function getRgbOfColor(colorStr) {
  try {
    const tempDiv = document.createElement('div');
    tempDiv.style.color = colorStr;
    document.body.appendChild(tempDiv);
    const computed = window.getComputedStyle(tempDiv).color;
    document.body.removeChild(tempDiv);
    const match = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    return match ? `${match[1]}, ${match[2]}, ${match[3]}` : null;
  } catch (e) {
    console.warn("Color parsing failed:", e);
    return null;
  }
}

// Direction UI Helper
function updateDirectionUi() {
  const btn = document.getElementById('btn-toggle-direction');
  if (btn) {
    btn.innerHTML = isReverse ? '⬇️ <span class="hide-mobile">Down</span>' : '⬆️ <span class="hide-mobile">Up</span>';
    btn.title = isReverse ? 'Count Direction: Down (Reverse)' : 'Count Direction: Up (Normal)';
  }
}

// Parse Query Parameters
function parseQueryParameters() {
  const params = new URLSearchParams(window.location.search);
  
  // 1. Zikir text (?zikir= or ?z=)
  const zikirParam = params.get('zikir') || params.get('z');
  if (zikirParam) {
    customZikir = zikirParam.trim();
    // Add custom zikir to the dropdown if it does not exist
    const select = document.getElementById('select-active-zikir');
    if (select) {
      let optionExists = false;
      for (let i = 0; i < select.options.length; i++) {
        if (select.options[i].value === customZikir) {
          optionExists = true;
          break;
        }
      }
      if (!optionExists) {
        const opt = document.createElement('option');
        opt.value = customZikir;
        opt.textContent = customZikir;
        select.appendChild(opt);
      }
      select.value = customZikir;
      activeZikir = customZikir;
    }
  }
  
  // 2. Goal (?goal= or ?g=)
  const goalParam = params.get('goal') || params.get('g');
  if (goalParam) {
    const goalVal = parseInt(goalParam, 10);
    if (!isNaN(goalVal) && goalVal >= 1) {
      const dateStr = db.getLocalDateString(activeDate);
      db.saveZikirTarget(activeZikir, goalVal, dateStr);
    }
  }
  
  // 3. CTA Link/Text (?cta=)
  const ctaParam = params.get('cta');
  if (ctaParam) {
    customCta = ctaParam.trim();
  }
  
  // 4. Accent Theme Color (?color= or ?c=)
  const colorParam = params.get('color') || params.get('c');
  if (colorParam) {
    customColor = colorParam.trim();
    applyCustomColor(customColor);
  }
  
  // 5. Direction (?direction= or ?dir=)
  const dirParam = params.get('direction') || params.get('dir');
  if (dirParam === 'reverse' || dirParam === 'down') {
    isReverse = true;
  }
  updateDirectionUi();

  // 6. Auto Clicker parameter (?auto=true)
  const autoParam = params.get('auto') || params.get('autoclick') || params.get('run');
  const autoDelayParam = params.get('delay') || params.get('speed');
  const autoClicksParam = params.get('clicks') || params.get('target');
  
  if (autoParam === 'true' || autoParam === '1') {
    const delay = autoDelayParam ? parseInt(autoDelayParam, 10) : 500;
    const clicksVal = autoClicksParam ? parseInt(autoClicksParam, 10) : 100;
    setTimeout(() => {
      startAutomationFromParams(delay, clicksVal);
    }, 1000);
  }
}

// CTA Helper
function applyCustomCta() {
  const wrapper = document.getElementById('wrapper-zikir-cta');
  const link = document.getElementById('lnk-zikir-cta');
  if (wrapper && link) {
    if (customCta) {
      link.textContent = customCta;
      if (customCta.startsWith('http://') || customCta.startsWith('https://')) {
        link.href = customCta;
      } else {
        link.removeAttribute('href'); // Treat as text
        link.style.cursor = 'default';
      }
      wrapper.style.display = 'block';
    } else {
      wrapper.style.display = 'none';
    }
  }
}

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

// Trigger mobile haptics vibration
function triggerHaptic() {
  if (navigator.vibrate) {
    navigator.vibrate(10);
  }
}

// 60fps Canvas Particle Animation Engine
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
      p.vy -= 0.06; // float upwards (convection)
      p.alpha -= 0.025; // fade rate
      p.size *= 0.97; // shrink rate
      
      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }
      
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      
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
      colors = ['#ffd700', '#ff1744', '#ff8a80']; // Crimson
    }
    
    const count = 10 + Math.floor(Math.random() * 8);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 3.0;
      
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

// Update Active day counter and dial views
function updateCounterView() {
  const select = document.getElementById('select-active-zikir');
  if (select) {
    activeZikir = select.value;
  }
  
  const dateStr = db.getLocalDateString(activeDate);
  const count = db.getZikirCount(activeZikir, dateStr);
  const target = db.getZikirTarget(activeZikir, dateStr);
  
  // Update texts
  const displayCount = isReverse ? Math.max(0, target - count) : count;
  document.getElementById('lbl-zikir-count').textContent = displayCount;
  document.getElementById('lbl-zikir-target').textContent = `Goal: ${target}`;
  document.getElementById('lbl-target-val').textContent = target;
  
  const labelEl = document.querySelector('.click-btn-label');
  if (labelEl) {
    labelEl.textContent = activeZikir;
  }

  // Update header main title
  const headerTitle = document.getElementById('lbl-header-title');
  if (headerTitle) {
    headerTitle.textContent = activeZikir;
  }
  
  // Set date title labels
  const isToday = db.getLocalDateString(new Date()) === dateStr;
  document.getElementById('lbl-active-date').textContent = isToday ? 'Today' : activeDate.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  document.getElementById('lbl-note-title').textContent = `Note (${activeDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })})`;
  
  // Refresh Note input value
  document.getElementById('txt-daily-note').value = db.getDayNote(dateStr);
  
  // Update progress ring SVG
  const circle = document.getElementById('ring-progress-bar');
  if (circle) {
    const radius = 110;
    const circumference = 2 * Math.PI * radius; // ~691.15
    const progress = Math.min(count / target, 1);
    const offset = circumference - (progress * circumference);
    circle.style.strokeDashoffset = offset;
  }
}

// Increment zikir event wrapper
function triggerCountIncrement(amount = 1) {
  playTapSound();
  triggerHaptic();
  
  if (window.spawnParticles) {
    window.spawnParticles();
  }
  
  // Dynamic scale pop animation
  const button = document.getElementById('btn-zikir-click');
  if (button) {
    button.style.transform = 'scale(0.92)';
    setTimeout(() => {
      button.style.transform = '';
    }, 85);
  }
  
  const dateStr = db.getLocalDateString(activeDate);
  db.incrementCount(activeZikir, amount, dateStr);
  
  updateCounterView();
  refreshCalendarGrid();
}

// Render Heatmap Calendar Grid
let calendarPivotDate = new Date();

function refreshCalendarGrid() {
  const grid = document.getElementById('cal-days-grid');
  const monthLabel = document.getElementById('lbl-cal-month');
  if (!grid || !monthLabel) return;
  
  const year = calendarPivotDate.getFullYear();
  const month = calendarPivotDate.getMonth();
  
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  monthLabel.textContent = `${months[month]} ${year}`;
  
  const firstDayIndex = (new Date(year, month, 1).getDay() + 6) % 7; // monday is first
  const totalDays = new Date(year, month + 1, 0).getDate();
  const prevMonthTotalDays = new Date(year, month, 0).getDate();
  
  let gridHtml = '';
  
  // Trail prev month trailing cells
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    gridHtml += `<div class="calendar-day-cell other-month">${prevMonthTotalDays - i}</div>`;
  }
  
  const todayStr = db.getLocalDateString(new Date());
  const activeStr = db.getLocalDateString(activeDate);
  
  // Add active month cells
  for (let d = 1; d <= totalDays; d++) {
    const cellDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isTodayClass = cellDateStr === todayStr ? 'today' : '';
    const isActiveClass = cellDateStr === activeStr ? 'active' : '';
    
    // Get count and target for active zikir on this cell date
    const count = db.getZikirCount(activeZikir, cellDateStr);
    const rate = db.getDayCompletionRate(cellDateStr);
    
    let completeClass = 'day-complete-0';
    if (rate >= 1.0) completeClass = 'day-complete-100';
    else if (rate >= 0.75) completeClass = 'day-complete-75';
    else if (rate >= 0.5) completeClass = 'day-complete-50';
    else if (rate >= 0.25) completeClass = 'day-complete-25';
    
    gridHtml += `
      <div class="calendar-day-cell ${isTodayClass} ${isActiveClass} ${completeClass}" data-date="${cellDateStr}" title="${escapeHtml(activeZikir)}: ${count}">
        ${d}
      </div>
    `;
  }
  
  grid.innerHTML = gridHtml;
  
  // Bind click cell triggers
  grid.querySelectorAll('.calendar-day-cell[data-date]').forEach(cell => {
    cell.addEventListener('click', () => {
      const selectedStr = cell.getAttribute('data-date');
      activeDate = new Date(selectedStr);
      updateCounterView();
      
      // Update cell active selection styles immediately
      grid.querySelectorAll('.calendar-day-cell').forEach(c => c.classList.remove('active'));
      cell.classList.add('active');
    });
  });
}

// Bind active theme click configurations
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  db.saveTheme(theme);
  
  // Highlight active theme button dot
  document.querySelectorAll('.theme-dot').forEach(btn => {
    if (btn.getAttribute('data-theme') === theme) {
      btn.style.boxShadow = '0 0 8px 1.5px var(--primary-accent)';
    } else {
      btn.style.boxShadow = 'none';
    }
  });
  
  // Re-apply custom accent color if customColor parameter is present
  if (customColor) {
    applyCustomColor(customColor);
  }
}

function initThemeSwitcher() {
  document.querySelectorAll('.theme-dot').forEach(btn => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme');
      applyTheme(theme);
    });
  });
}

// Bind Keyboard shortcuts spacing increases
function initKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    // If typing in input or textarea, skip trigger
    if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
    
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault(); // Block scroll behavior
      triggerCountIncrement(1);
    }
  });
}

// Bind click components
function initTrackerActions() {
  // Direction toggle trigger
  const dirBtn = document.getElementById('btn-toggle-direction');
  if (dirBtn) {
    dirBtn.addEventListener('click', () => {
      isReverse = !isReverse;
      updateDirectionUi();
      updateCounterView();
    });
  }

  // Main counter click trigger
  document.getElementById('btn-zikir-click').addEventListener('click', () => {
    triggerCountIncrement(1);
  });
  
  // Reset counts triggers
  document.getElementById('btn-reset-counter').addEventListener('click', () => {
    const dateStr = db.getLocalDateString(activeDate);
    const count = db.getZikirCount(activeZikir, dateStr);
    if (count === 0) return;
    
    if (confirm(`Reset counts of ${activeZikir} for ${activeDate.toDateString()}?`)) {
      const counts = db.getCounts();
      if (!counts[dateStr]) counts[dateStr] = {};
      counts[dateStr][activeZikir] = 0;
      db.saveCounts(counts);
      
      updateCounterView();
      refreshCalendarGrid();
    }
  });

  // Dropdown selector change
  document.getElementById('select-active-zikir').addEventListener('change', (e) => {
    if (e.target.value === '__custom__') {
      const modal = document.getElementById('custom-zikir-modal');
      const input = document.getElementById('txt-custom-zikir-input');
      if (modal && input) {
        input.value = '';
        modal.classList.add('active');
        input.focus();
      }
    } else {
      activeZikir = e.target.value;
      updateCounterView();
      refreshCalendarGrid();
    }
  });
  
  // Increments panel triggers
  document.querySelectorAll('.inc-btn[data-val]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = parseInt(btn.getAttribute('data-val'), 10);
      if (val === -1) {
        triggerCountIncrement(-1);
      } else {
        triggerCountIncrement(val);
      }
    });
  });
  
  // Note textarea auto-saving
  document.getElementById('txt-daily-note').addEventListener('input', (e) => {
    const dateStr = db.getLocalDateString(activeDate);
    db.saveDayNote(e.target.value, dateStr);
  });
}

// Config targets goal modal
function initConfigModal() {
  const modal = document.getElementById('config-modal');
  const trigger = document.getElementById('btn-config-target');
  const close = document.getElementById('btn-close-config-modal');
  const form = document.getElementById('frm-config-target');
  const input = document.getElementById('num-daily-target');
  const modalTitle = document.getElementById('lbl-modal-target-title');
  
  if (!modal || !form) return;
  
  trigger.addEventListener('click', () => {
    const currentTarget = db.getZikirTarget(activeZikir, db.getLocalDateString(activeDate));
    input.value = currentTarget;
    if (modalTitle) {
      modalTitle.textContent = `Daily ${activeZikir} Goal`;
    }
    modal.classList.add('active');
  });
  
  close.addEventListener('click', () => {
    modal.classList.remove('active');
  });
  
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = parseInt(input.value, 10);
    if (isNaN(val) || val < 100 || val > 12000) {
      alert('Goal target must be between 100 and 12,000 counts.');
      return;
    }
    
    db.saveZikirTarget(activeZikir, val, db.getLocalDateString(activeDate));
    modal.classList.remove('active');
    updateCounterView();
    refreshCalendarGrid();
  });
}

// Calendar Navigation actions
function initCalendarNavigation() {
  document.getElementById('btn-cal-prev').addEventListener('click', () => {
    calendarPivotDate.setMonth(calendarPivotDate.getMonth() - 1);
    refreshCalendarGrid();
  });
  
  document.getElementById('btn-cal-next').addEventListener('click', () => {
    calendarPivotDate.setMonth(calendarPivotDate.getMonth() + 1);
    refreshCalendarGrid();
  });
}

// Toast Notification Engine
function showToast(message, duration = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  
  const toast = document.createElement('div');
  toast.style.background = 'rgba(0, 0, 0, 0.85)';
  toast.style.color = '#fff';
  toast.style.padding = '0.75rem 1.5rem';
  toast.style.borderRadius = '30px';
  toast.style.fontSize = '0.9rem';
  toast.style.fontWeight = '600';
  toast.style.boxShadow = '0 10px 25px rgba(0, 0, 0, 0.3)';
  toast.style.border = '1px solid var(--border-color)';
  toast.style.backdropFilter = 'blur(10px)';
  toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
  toast.style.opacity = '0';
  toast.style.transform = 'translateY(10px)';
  toast.textContent = message;
  
  container.appendChild(toast);
  
  // Fade in
  setTimeout(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  }, 10);
  
  // Fade out and remove
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-10px)';
    setTimeout(() => {
      if (toast.parentNode === container) {
        container.removeChild(toast);
      }
    }, 300);
  }, duration);
}

// Automation Logic
let automationInterval = null;
let automationClicksCount = 0;
let isAutomationRunning = false;

function initAutomationModal() {
  const modal = document.getElementById('automation-modal');
  const trigger = document.getElementById('btn-config-automation');
  const close = document.getElementById('btn-close-automation-modal');
  const form = document.getElementById('frm-automation');
  const startBtn = document.getElementById('btn-start-automation');
  const stopBtn = document.getElementById('btn-stop-automation');
  const delayInput = document.getElementById('num-auto-delay');
  const clicksInput = document.getElementById('num-auto-clicks');
  const statusLabel = document.getElementById('lbl-automation-status');

  if (!modal || !form) return;

  trigger.addEventListener('click', () => {
    modal.classList.add('active');
  });

  close.addEventListener('click', () => {
    modal.classList.remove('active');
  });

  function stopAutomation(completed = false) {
    if (automationInterval) {
      clearInterval(automationInterval);
      automationInterval = null;
    }
    isAutomationRunning = false;
    startBtn.disabled = false;
    stopBtn.disabled = true;
    delayInput.disabled = false;
    clicksInput.disabled = false;
    statusLabel.textContent = 'Stopped';
    statusLabel.style.color = 'var(--secondary-accent)';

    // Hide Header Stop Button
    const headerStopBtn = document.getElementById('btn-header-stop-automation');
    if (headerStopBtn) {
      headerStopBtn.style.display = 'none';
    }

    if (completed) {
      showToast('Auto count completed!');
    } else {
      showToast('Auto count stopped!');
    }
  }

  // Bind Header Stop button click event
  const headerStopBtn = document.getElementById('btn-header-stop-automation');
  if (headerStopBtn) {
    headerStopBtn.addEventListener('click', () => {
      stopAutomation();
    });
  }

  stopBtn.addEventListener('click', () => {
    stopAutomation();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isAutomationRunning) return;

    const delay = parseInt(delayInput.value, 10);
    const targetClicks = parseInt(clicksInput.value, 10);

    if (isNaN(delay) || delay < 2) {
      alert('Click interval must be at least 2ms.');
      return;
    }
    if (isNaN(targetClicks) || targetClicks < 1) {
      alert('Target clicks must be at least 1.');
      return;
    }

    isAutomationRunning = true;
    startBtn.disabled = true;
    stopBtn.disabled = false;
    delayInput.disabled = true;
    clicksInput.disabled = true;
    statusLabel.style.color = 'var(--primary-accent)';

    automationClicksCount = 0;
    statusLabel.textContent = `Running: 0 / ${targetClicks}`;

    // Close the settings modal immediately
    modal.classList.remove('active');

    // Show dynamic toast message
    showToast(`Auto count started (${targetClicks} clicks)...`);

    // Show Header Stop Button
    if (headerStopBtn) {
      headerStopBtn.style.display = 'flex';
    }

    automationInterval = setInterval(() => {
      const clickBtn = document.getElementById('btn-zikir-click');
      if (clickBtn) {
        clickBtn.click();
        automationClicksCount++;
        statusLabel.textContent = `Running: ${automationClicksCount} / ${targetClicks}`;
      }

      if (automationClicksCount >= targetClicks) {
        stopAutomation(true);
        statusLabel.textContent = 'Completed!';
        statusLabel.style.color = 'var(--primary-accent)';
      }
    }, delay);
  });
}

function startAutomationFromParams(delay, targetClicks) {
  const delayInput = document.getElementById('num-auto-delay');
  const clicksInput = document.getElementById('num-auto-clicks');
  const form = document.getElementById('frm-automation');
  
  if (delayInput && clicksInput && form) {
    delayInput.value = delay;
    clicksInput.value = targetClicks;
    
    // Trigger submit event on the form to start it!
    const submitEvent = new Event('submit', { cancelable: true, bubbles: true });
    form.dispatchEvent(submitEvent);
  }
}

function initCustomZikirModal() {
  const modal = document.getElementById('custom-zikir-modal');
  const closeBtn = document.getElementById('btn-close-custom-zikir-modal');
  const form = document.getElementById('frm-custom-zikir');
  const input = document.getElementById('txt-custom-zikir-input');
  const select = document.getElementById('select-active-zikir');

  if (!modal || !form || !select) return;

  closeBtn.addEventListener('click', () => {
    modal.classList.remove('active');
    // Revert select option value to current activeZikir
    select.value = activeZikir;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const cleanVal = input.value.trim();
    if (cleanVal) {
      let optionExists = false;
      for (let i = 0; i < select.options.length; i++) {
        if (select.options[i].value === cleanVal) {
          optionExists = true;
          break;
        }
      }
      if (!optionExists) {
        const opt = document.createElement('option');
        opt.value = cleanVal;
        opt.textContent = cleanVal;
        // Insert before the last option which is "+ Add Custom Dhikr..."
        select.insertBefore(opt, select.options[select.options.length - 1]);
      }
      select.value = cleanVal;
      activeZikir = cleanVal;
      
      modal.classList.remove('active');
      updateCounterView();
      refreshCalendarGrid();
    }
  });
}

// Initial launch hooks
window.addEventListener('DOMContentLoaded', () => {
  // Theme init
  applyTheme(db.getTheme());
  
  // Engines & Rotators init
  initParticleEngine();
  initKeyboardShortcuts();
  
  // Action events init
  initTrackerActions();
  initCalendarNavigation();
  initThemeSwitcher();
  initConfigModal();
  initAutomationModal();
  initCustomZikirModal();
  
  // Parse parameters and custom styles
  parseQueryParameters();
  applyCustomCta();
  
  // Main view refresh
  updateCounterView();
  refreshCalendarGrid();
});
