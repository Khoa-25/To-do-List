const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const MAX_FUTURE_YEARS = 10;
const HOUR_MS = 60 * 60 * 1000;
const URGENT_HOURS_THRESHOLD_MS = 36 * HOUR_MS;

// Tầng lưu trữ dữ liệu
const Storage = {
  getDailyTasks() {
    return JSON.parse(localStorage.getItem('ff_daily_tasks') || '[]');
  },
  saveDailyTasks(data) {
    localStorage.setItem('ff_daily_tasks', JSON.stringify(data));
  },
  getTasks() {
    return JSON.parse(localStorage.getItem('ff_tasks') || '[]');
  },
  saveTasks(data) {
    localStorage.setItem('ff_tasks', JSON.stringify(data));
  },
  getCompletedTasks() {
    return JSON.parse(localStorage.getItem('ff_completed_tasks') || '[]');
  },
  saveCompletedTasks(data) {
    localStorage.setItem('ff_completed_tasks', JSON.stringify(data));
  },
  getPastEvents() {
    return JSON.parse(localStorage.getItem('ff_past_events') || '[]');
  },
  savePastEvents(data) {
    localStorage.setItem('ff_past_events', JSON.stringify(data));
  },
  getDailySnapshot() {
    return JSON.parse(localStorage.getItem('ff_daily_snapshot') || 'null');
  },
  saveDailySnapshot(data) {
    localStorage.setItem('ff_daily_snapshot', JSON.stringify(data));
  },
  getYesterdayReminder() {
    return JSON.parse(localStorage.getItem('ff_yesterday_reminder') || 'null');
  },
  saveYesterdayReminder(data) {
    localStorage.setItem('ff_yesterday_reminder', JSON.stringify(data));
  }
};

const PRIORITY_LABELS = {
  P1: 'Cao',
  P2: 'Trung bình',
  P3: 'Thấp'
};

const PRIORITY_WEIGHT = {
  P1: 1,
  P2: 2,
  P3: 3
};

// Chuẩn hóa chuỗi ngày giờ để sắp xếp (không có giờ mặc định cuối ngày 23:59)
function normalizeDueKey(dueDateStr) {
  return dueDateStr.includes('T') ? dueDateStr : `${dueDateStr}T23:59`;
}

// Sắp xếp: Sự kiện ghim lên trên cùng (xếp gần nhất trước) -> Việc cần làm (Cao -> Trung bình -> Thấp, rồi hạn gần nhất)
function sortTasks(list) {
  return [...list].sort((a, b) => {
    const aIsEvent = a.type === 'event';
    const bIsEvent = b.type === 'event';

    if (aIsEvent !== bIsEvent) {
      return aIsEvent ? -1 : 1;
    }

    if (aIsEvent && bIsEvent) {
      if (a.dueDate && b.dueDate) {
        return normalizeDueKey(a.dueDate).localeCompare(normalizeDueKey(b.dueDate));
      }
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return 0;
    }

    const pDiff = (PRIORITY_WEIGHT[a.priority] || 2) - (PRIORITY_WEIGHT[b.priority] || 2);
    if (pDiff !== 0) return pDiff;

    if (a.dueDate && b.dueDate) {
      return normalizeDueKey(a.dueDate).localeCompare(normalizeDueKey(b.dueDate));
    }
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return 0;
  });
}

// Tính khoảng cách theo lịch thực tế: # năm # tháng # ngày
function diffCalendarYMD(startDate, endDate) {
  const y1 = startDate.getFullYear();
  const m1 = startDate.getMonth();
  const d1 = startDate.getDate();

  const y2 = endDate.getFullYear();
  const m2 = endDate.getMonth();
  const d2 = endDate.getDate();

  let years = y2 - y1;
  let months = m2 - m1;

  if (d2 < d1) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const anchorYear = y1 + years + Math.floor((m1 + months) / 12);
  const anchorMonth = (m1 + months) % 12;
  const maxAnchorDay = new Date(anchorYear, anchorMonth + 1, 0).getDate();
  const anchorDate = new Date(anchorYear, anchorMonth, Math.min(d1, maxAnchorDay));

  const days = Math.max(0, Math.round((endDate - anchorDate) / (24 * HOUR_MS)));
  return { years: Math.max(0, years), months: Math.max(0, months), days };
}

function formatYMDCountdown(years, months, days) {
  const parts = [];
  if (years > 0) parts.push(`${years} năm`);
  if (months > 0) parts.push(`${months} tháng`);
  if (days > 0 || parts.length === 0) parts.push(`${days} ngày`);
  return `Còn ${parts.join(' ')}`;
}

// Lấy mốc thời gian chính xác của mục có ngày/giờ
function getDueTimestampMs(dueDateStr) {
  const hasTime = dueDateStr.includes('T');
  const [datePart, timePart] = dueDateStr.split('T');
  const [y, m, d] = datePart.split('-').map(Number);

  if (hasTime && timePart) {
    const [hh, mm] = timePart.split(':').map(Number);
    const second = hh === 23 && mm === 59 ? 59 : 0;
    return new Date(y, m - 1, d, hh, mm, second).getTime();
  }
  return new Date(y, m - 1, d, 23, 59, 59).getTime();
}

function formatExactDueText(dueDateStr) {
  const hasTime = dueDateStr.includes('T');
  const [datePart, timePart] = dueDateStr.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const formattedDate = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  if (hasTime && timePart) {
    return `${formattedDate} ${timePart}`;
  }
  return formattedDate;
}

// Tính đếm ngược 5 nấc + chuỗi ngày giờ chính xác
function getCountdownInfo(dueDateStr, isEvent = false) {
  const hasTime = dueDateStr.includes('T');
  const [datePart, timePart] = dueDateStr.split('T');
  const [y, m, d] = datePart.split('-').map(Number);

  let hour = 23;
  let minute = 59;
  let second = 59;
  if (hasTime && timePart) {
    const [hh, mm] = timePart.split(':').map(Number);
    hour = hh;
    minute = mm;
    second = hh === 23 && mm === 59 ? 59 : 0;
  }

  const target = new Date(y, m - 1, d, hour, minute, second);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();

  const formattedDate = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const formattedTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const exactText = hasTime ? `${formattedDate} ${formattedTime}` : formattedDate;
  const tooltip = hasTime
    ? `Thời gian: ${formattedDate} lúc ${formattedTime}`
    : `Ngày: ${formattedDate}`;

  // Nấc 5: Quá hạn / Đã diễn ra
  if (diffMs <= 0) {
    if (isEvent) {
      return { text: 'Đã diễn ra', className: 'countdown-overdue', tooltip, exactText };
    }
    const overdueHours = Math.floor(Math.abs(diffMs) / HOUR_MS);
    const text =
      overdueHours < 24
        ? `Quá hạn ${Math.max(1, overdueHours)} giờ`
        : `Quá hạn ${Math.floor(overdueHours / 24)} ngày`;
    return { text, className: 'countdown-overdue', tooltip, exactText };
  }

  // Nấc 4: <= 36 giờ -> Đếm theo giờ / phút, màu đỏ san hô phát sáng
  if (diffMs <= URGENT_HOURS_THRESHOLD_MS) {
    const totalMinutes = Math.ceil(diffMs / (60 * 1000));
    if (totalMinutes < 60) {
      return {
        text: `Còn ${Math.max(1, totalMinutes)} phút`,
        className: 'countdown-urgent',
        tooltip,
        exactText
      };
    }
    const hoursLeft = Math.ceil(diffMs / HOUR_MS);
    return {
      text: `Còn ${hoursLeft} giờ`,
      className: 'countdown-urgent',
      tooltip,
      exactText
    };
  }

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetMidnight = new Date(y, m - 1, d);
  const diffDays = Math.round((targetMidnight - todayMidnight) / (24 * HOUR_MS));

  // Nấc 3: <= 3 ngày (và > 36 giờ) -> Còn # ngày, màu vàng hổ phách Sắc độ 1
  if (diffDays <= 3) {
    return {
      text: `Còn ${diffDays} ngày`,
      className: 'countdown-warning',
      tooltip,
      exactText
    };
  }

  // Nấc 2: 4 - 7 ngày -> Còn # ngày, màu xanh ngọc Teal (#2DD4BF)
  if (diffDays <= 7) {
    return {
      text: `Còn ${diffDays} ngày`,
      className: 'countdown-upcoming',
      tooltip,
      exactText
    };
  }

  // Nấc 1: > 7 ngày -> Còn # năm # tháng # ngày (ẩn số 0)
  const { years, months, days } = diffCalendarYMD(todayMidnight, targetMidnight);
  return {
    text: formatYMDCountdown(years, months, days),
    className: 'countdown-normal',
    tooltip,
    exactText
  };
}

function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayKey() {
  return formatDateKey(new Date());
}

function getYesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatDateKey(d);
}

// Xóa vĩnh viễn các việc đã hoàn thành đủ 30 ngày
function purgeExpiredCompletedTasks(list) {
  const now = Date.now();
  const filtered = list.filter((item) => {
    if (!item.completedAt) return true;
    const completedTime = new Date(item.completedAt).getTime();
    return now - completedTime < THIRTY_DAYS_MS;
  });

  if (filtered.length !== list.length) {
    Storage.saveCompletedTasks(filtered);
  }
  return filtered;
}

// Xóa vĩnh viễn các sự kiện đã qua đủ 30 ngày kể từ lúc chuyển xuống ngăn Sự kiện đã qua
function purgeExpiredPastEvents(list) {
  const now = Date.now();
  const filtered = list.filter((item) => {
    if (!item.archivedAt) return true;
    const archivedTime = new Date(item.archivedAt).getTime();
    return now - archivedTime < THIRTY_DAYS_MS;
  });

  if (filtered.length !== list.length) {
    Storage.savePastEvents(filtered);
  }
  return filtered;
}

// Trạng thái ứng dụng
let dailyTasks = Storage.getDailyTasks();
let tasks = sortTasks(Storage.getTasks().filter((t) => !t.completed));
let completedTasks = purgeExpiredCompletedTasks(Storage.getCompletedTasks());
let pastEvents = purgeExpiredPastEvents(Storage.getPastEvents());
let currentDayKey = getTodayKey();
let undoStack = [];
let toastTimer = null;
let activeArchiveTab = null; // null | 'completed' | 'pastEvents'
let draggedDailyId = null;
let composerMode = 'task'; // 'task' | 'event'
let editingItemId = null;
const expandedItemIds = new Set();

// Chuyển sự kiện đã diễn ra quá 24 giờ xuống ngăn Sự kiện đã qua
function archiveExpiredEvents() {
  const now = Date.now();
  const remaining = [];
  const newlyPast = [];

  tasks.forEach((item) => {
    if (item.type === 'event' && item.dueDate && item.id !== editingItemId) {
      const eventTime = getDueTimestampMs(item.dueDate);
      if (now - eventTime >= TWENTY_FOUR_HOURS_MS) {
        expandedItemIds.delete(item.id);
        newlyPast.push({
          ...item,
          archivedAt: new Date().toISOString()
        });
        return;
      }
    }
    remaining.push(item);
  });

  if (newlyPast.length > 0) {
    tasks = sortTasks(remaining);
    pastEvents = [...newlyPast, ...pastEvents];
    Storage.saveTasks(tasks);
    Storage.savePastEvents(pastEvents);
    return true;
  }
  return false;
}

// DOM Elements
const yesterdayReminderEl = document.getElementById('yesterday-reminder');
const dailyProgress = document.getElementById('daily-progress');
const dailyForm = document.getElementById('daily-form');
const dailyTitleInput = document.getElementById('daily-title');
const dailyList = document.getElementById('daily-list');

const shortcutPanelBtn = document.getElementById('shortcut-panel-btn');
const shortcutPopover = document.getElementById('shortcut-popover');

const taskCount = document.getElementById('task-count');
const taskForm = document.getElementById('task-form');
const modeTaskBtn = document.getElementById('mode-task-btn');
const modeEventBtn = document.getElementById('mode-event-btn');
const taskTitleInput = document.getElementById('task-title');
const dateInputGroup = document.getElementById('date-input-group');
const timeOptionalBox = document.getElementById('time-optional-box');
const dateDayInput = document.getElementById('date-day');
const dateMonthInput = document.getElementById('date-month');
const dateYearInput = document.getElementById('date-year');
const dateHourInput = document.getElementById('date-hour');
const dateMinuteInput = document.getElementById('date-minute');
const datePickerBtn = document.getElementById('date-picker-btn');
const taskPrioritySelect = document.getElementById('task-priority');
const taskSubmitBtn = document.getElementById('task-submit-btn');
const composerErrorEl = document.getElementById('composer-error');
const taskList = document.getElementById('task-list');

// Custom Calendar Popover DOM
const calendarPopover = document.getElementById('custom-calendar-popover');
const calMonthYearEl = document.getElementById('cal-month-year');
const calPrevBtn = document.getElementById('cal-prev-btn');
const calNextBtn = document.getElementById('cal-next-btn');
const calDaysGrid = document.getElementById('cal-days-grid');
const calClearBtn = document.getElementById('cal-clear-btn');
const calTodayBtn = document.getElementById('cal-today-btn');

// Bottom Archive DOM
const completedToggleBtn = document.getElementById('completed-toggle');
const completedChevron = document.getElementById('completed-chevron');
const completedCountEl = document.getElementById('completed-count');
const completedPanel = document.getElementById('completed-panel');
const completedList = document.getElementById('completed-list');

const pastEventsToggleBtn = document.getElementById('past-events-toggle');
const pastEventsChevron = document.getElementById('past-events-chevron');
const pastEventsCountEl = document.getElementById('past-events-count');
const pastEventsPanel = document.getElementById('past-events-panel');
const pastEventsList = document.getElementById('past-events-list');

const undoToast = document.getElementById('undo-toast');
const toastMessage = document.getElementById('toast-message');
const toastUndoBtn = document.getElementById('toast-undo-btn');

const ALL_DATE_SEGMENTS = [
  dateDayInput,
  dateMonthInput,
  dateYearInput,
  dateHourInput,
  dateMinuteInput
];

// ================= PANEL PHÍM TẮT =================
function closeShortcutPopover() {
  if (!shortcutPopover || shortcutPopover.classList.contains('hidden')) return;
  shortcutPopover.classList.add('hidden');
  shortcutPanelBtn.classList.remove('active');
  shortcutPanelBtn.setAttribute('aria-expanded', 'false');
}

function toggleShortcutPopover() {
  if (!shortcutPopover) return;
  const isHidden = shortcutPopover.classList.contains('hidden');
  if (isHidden) {
    closeCalendarPopover();
    shortcutPopover.classList.remove('hidden');
    shortcutPanelBtn.classList.add('active');
    shortcutPanelBtn.setAttribute('aria-expanded', 'true');
  } else {
    closeShortcutPopover();
  }
}

if (shortcutPanelBtn) {
  shortcutPanelBtn.onclick = (e) => {
    e.stopPropagation();
    toggleShortcutPopover();
  };
}

function updateTimeOptionalState() {
  const hasTime = Boolean(dateHourInput.value || dateMinuteInput.value);
  timeOptionalBox.classList.toggle('has-value', hasTime);
}

function switchComposerMode(newMode) {
  composerMode = newMode;
  clearComposerError();

  if (composerMode === 'event') {
    taskForm.classList.add('mode-event');
    modeTaskBtn.classList.remove('active');
    modeEventBtn.classList.add('active');
    taskTitleInput.placeholder = 'Nhập tên sự kiện (bắt buộc nhập ngày)...';
    taskPrioritySelect.classList.add('hidden');
    taskSubmitBtn.textContent = '+ Thêm sự kiện';
    taskSubmitBtn.classList.add('event-btn');
  } else {
    taskForm.classList.remove('mode-event');
    modeEventBtn.classList.remove('active');
    modeTaskBtn.classList.add('active');
    taskTitleInput.placeholder = 'Thêm việc mới...';
    taskPrioritySelect.classList.remove('hidden');
    taskSubmitBtn.textContent = '+ Thêm việc';
    taskSubmitBtn.classList.remove('event-btn');
  }
}

modeTaskBtn.onclick = () => switchComposerMode('task');
modeEventBtn.onclick = () => switchComposerMode('event');

function showComposerError(msg, invalidSegmentEl = null) {
  composerErrorEl.textContent = msg;
  composerErrorEl.classList.remove('hidden');
  dateInputGroup.classList.add('input-error');
  ALL_DATE_SEGMENTS.forEach((el) => el.classList.remove('segment-error'));
  if (invalidSegmentEl) {
    invalidSegmentEl.classList.add('segment-error');
  }
}

function clearComposerError() {
  composerErrorEl.textContent = '';
  composerErrorEl.classList.add('hidden');
  dateInputGroup.classList.remove('input-error');
  ALL_DATE_SEGMENTS.forEach((el) => el.classList.remove('segment-error'));
}

function clearDateSegments() {
  ALL_DATE_SEGMENTS.forEach((el) => {
    el.value = '';
  });
  updateTimeOptionalState();
  clearComposerError();
  if (!calendarPopover.classList.contains('hidden')) {
    renderCustomCalendar();
  }
}

function getMaxDaysInMonth(month, year = null) {
  if (month === 2) {
    if (year !== null) {
      const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
      return isLeap ? 29 : 28;
    }
    return 29;
  }
  if ([4, 6, 9, 11].includes(month)) return 30;
  return 31;
}

// Kiểm tra toàn bộ ngày & giờ khi đã nhập đủ dd / mm / yyyy (và hh : mm nếu có)
function checkFullDateTimeIfComplete(focusEl) {
  if (
    dateDayInput.value.length !== 2 ||
    dateMonthInput.value.length !== 2 ||
    dateYearInput.value.length !== 4
  ) {
    return true;
  }

  const dStr = dateDayInput.value;
  const mStr = dateMonthInput.value;
  const yStr = dateYearInput.value;
  const day = Number(dStr);
  const month = Number(mStr);
  const year = Number(yStr);

  if (day < 1 || day > 31) {
    showComposerError('Ngày không hợp lệ.', dateDayInput);
    dateDayInput.focus();
    dateDayInput.select();
    return false;
  }

  if (month < 1 || month > 12) {
    showComposerError('Ngày không hợp lệ.', dateMonthInput);
    dateMonthInput.focus();
    dateMonthInput.select();
    return false;
  }

  const now = new Date();
  const currentYear = now.getFullYear();
  const maxYear = currentYear + MAX_FUTURE_YEARS;
  if (year < currentYear || year > maxYear) {
    showComposerError('Ngày không hợp lệ.', dateYearInput);
    dateYearInput.focus();
    dateYearInput.select();
    return false;
  }

  const maxDays = getMaxDaysInMonth(month, year);
  if (day > maxDays) {
    showComposerError('Ngày không hợp lệ.', focusEl);
    focusEl.focus();
    focusEl.select();
    return false;
  }

  const hRaw = dateHourInput.value;
  const minRaw = dateMinuteInput.value;
  const hasAnyTime = hRaw.length > 0 || minRaw.length > 0;

  let hour = 23;
  let minute = 59;
  let second = 59;

  if (hasAnyTime) {
    if (hRaw.length === 2) {
      hour = Number(hRaw);
      if (hour > 23) {
        showComposerError('Giờ không hợp lệ.', dateHourInput);
        dateHourInput.focus();
        dateHourInput.select();
        return false;
      }
    }
    if (minRaw.length === 2) {
      minute = Number(minRaw);
      if (minute > 59) {
        showComposerError('Giờ không hợp lệ.', dateMinuteInput);
        dateMinuteInput.focus();
        dateMinuteInput.select();
        return false;
      }
    } else if (hRaw.length === 2 && minRaw.length === 0) {
      minute = 0;
    }
    second = hour === 23 && minute === 59 ? 59 : 0;
  }

  const target = new Date(year, month - 1, day, hour, minute, second);
  if (target <= now) {
    showComposerError('Ngày đã quá hạn.', focusEl);
    focusEl.focus();
    focusEl.select();
    return false;
  }

  clearComposerError();
  return true;
}

// Kiểm tra tức thì ngăn Ngày (dd)
function validateDayNow() {
  if (dateDayInput.value.length !== 2) return true;
  const day = Number(dateDayInput.value);

  if (day < 1 || day > 31) {
    showComposerError('Ngày không hợp lệ.', dateDayInput);
    dateDayInput.focus();
    dateDayInput.select();
    return false;
  }

  if (dateMonthInput.value.length === 2) {
    const month = Number(dateMonthInput.value);
    if (month >= 1 && month <= 12) {
      const year = dateYearInput.value.length === 4 ? Number(dateYearInput.value) : null;
      const maxDays = getMaxDaysInMonth(month, year);
      if (day > maxDays) {
        showComposerError('Ngày không hợp lệ.', dateDayInput);
        dateDayInput.focus();
        dateDayInput.select();
        return false;
      }
    }
  }

  clearComposerError();
  return checkFullDateTimeIfComplete(dateDayInput);
}

// Kiểm tra tức thì ngăn Tháng (mm)
function validateMonthNow() {
  if (dateMonthInput.value.length !== 2) return true;
  const month = Number(dateMonthInput.value);

  if (month < 1 || month > 12) {
    showComposerError('Ngày không hợp lệ.', dateMonthInput);
    dateMonthInput.focus();
    dateMonthInput.select();
    return false;
  }

  if (dateDayInput.value.length >= 1) {
    const day = Number(dateDayInput.value);
    const year = dateYearInput.value.length === 4 ? Number(dateYearInput.value) : null;
    const maxDays = getMaxDaysInMonth(month, year);
    if (day > maxDays) {
      showComposerError('Ngày không hợp lệ.', dateMonthInput);
      dateMonthInput.focus();
      dateMonthInput.select();
      return false;
    }
  }

  clearComposerError();
  return checkFullDateTimeIfComplete(dateMonthInput);
}

// Kiểm tra tức thì ngăn Giờ (hh)
function validateHourNow() {
  if (dateHourInput.value.length !== 2) return true;
  const hour = Number(dateHourInput.value);

  if (hour > 23) {
    showComposerError('Giờ không hợp lệ.', dateHourInput);
    dateHourInput.focus();
    dateHourInput.select();
    return false;
  }

  clearComposerError();
  return checkFullDateTimeIfComplete(dateHourInput);
}

// Kiểm tra tức thì ngăn Phút (mm)
function validateMinuteNow() {
  if (dateMinuteInput.value.length !== 2) return true;
  const minute = Number(dateMinuteInput.value);

  if (minute > 59) {
    showComposerError('Giờ không hợp lệ.', dateMinuteInput);
    dateMinuteInput.focus();
    dateMinuteInput.select();
    return false;
  }

  clearComposerError();
  return checkFullDateTimeIfComplete(dateMinuteInput);
}

// Kiểm tra toàn bộ khi bấm "+ Thêm việc" / "+ Thêm sự kiện"
function validateSegmentedDateTimeOnSubmit(requireDate = false) {
  const dRaw = dateDayInput.value.trim();
  const mRaw = dateMonthInput.value.trim();
  const yRaw = dateYearInput.value.trim();
  const hRaw = dateHourInput.value.trim();
  const minRaw = dateMinuteInput.value.trim();

  if (!dRaw && !mRaw && !yRaw && !hRaw && !minRaw) {
    if (requireDate) {
      return {
        error: 'Sự kiện bắt buộc nhập đủ ngày dd/mm/yyyy (giờ có thể bỏ trống).',
        focusEl: dateDayInput
      };
    }
    return { dueValue: null };
  }

  if (dRaw.length === 1) dateDayInput.value = dRaw.padStart(2, '0');
  if (mRaw.length === 1) dateMonthInput.value = mRaw.padStart(2, '0');

  if (!dateDayInput.value) {
    return { error: 'Ngày không hợp lệ.', focusEl: dateDayInput };
  }
  if (!validateDayNow()) {
    return { handled: true };
  }

  if (!dateMonthInput.value) {
    return { error: 'Ngày không hợp lệ.', focusEl: dateMonthInput };
  }
  if (!validateMonthNow()) {
    return { handled: true };
  }

  if (yRaw.length !== 4) {
    return { error: 'Ngày không hợp lệ.', focusEl: dateYearInput };
  }

  const hasAnyTime = hRaw.length > 0 || minRaw.length > 0;
  if (hasAnyTime) {
    if (!hRaw && minRaw) {
      return { error: 'Giờ không hợp lệ.', focusEl: dateHourInput };
    }
    if (hRaw.length === 1) dateHourInput.value = hRaw.padStart(2, '0');
    if (!validateHourNow()) {
      return { handled: true };
    }

    if (!minRaw) {
      dateMinuteInput.value = '00';
    } else if (minRaw.length === 1) {
      dateMinuteInput.value = minRaw.padStart(2, '0');
    }
    if (!validateMinuteNow()) {
      return { handled: true };
    }
    updateTimeOptionalState();
  }

  if (!checkFullDateTimeIfComplete(hasAnyTime ? dateHourInput : dateYearInput)) {
    return { handled: true };
  }

  const dateIso = `${yRaw}-${dateMonthInput.value}-${dateDayInput.value}`;
  if (hasAnyTime) {
    return { dueValue: `${dateIso}T${dateHourInput.value}:${dateMinuteInput.value}` };
  }
  return { dueValue: dateIso };
}

// Xử lý dán chuỗi ngày hoặc ngày giờ (vd: 5/12/2026, 05/12/2026 14:30)
function handleDatePaste(e) {
  const pasted = (e.clipboardData || window.clipboardData).getData('text').trim();
  const fullMatch = /^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})(?:[\s,T]+(\d{1,2}):(\d{1,2}))?$/.exec(pasted);
  const digitMatch = /^(\d{2})(\d{2})(\d{4})$/.exec(pasted);

  if (fullMatch) {
    e.preventDefault();
    clearComposerError();
    dateDayInput.value = fullMatch[1].padStart(2, '0');
    dateMonthInput.value = fullMatch[2].padStart(2, '0');
    dateYearInput.value = fullMatch[3];
    if (fullMatch[4] && fullMatch[5]) {
      dateHourInput.value = fullMatch[4].padStart(2, '0');
      dateMinuteInput.value = fullMatch[5].padStart(2, '0');
    }
    updateTimeOptionalState();
    if (validateDayNow() && validateMonthNow() && validateHourNow() && validateMinuteNow()) {
      checkFullDateTimeIfComplete(fullMatch[4] ? dateMinuteInput : dateYearInput);
    }
  } else if (digitMatch) {
    e.preventDefault();
    clearComposerError();
    dateDayInput.value = digitMatch[1];
    dateMonthInput.value = digitMatch[2];
    dateYearInput.value = digitMatch[3];
    if (validateDayNow() && validateMonthNow()) {
      checkFullDateTimeIfComplete(dateYearInput);
    }
  }
}

ALL_DATE_SEGMENTS.forEach((el) => {
  el.addEventListener('paste', handleDatePaste);
});

// Ngăn Ngày (dd)
dateDayInput.addEventListener('input', () => {
  clearComposerError();
  dateDayInput.value = dateDayInput.value.replace(/\D/g, '').slice(0, 2);
  if (dateDayInput.value.length === 2 && validateDayNow()) {
    dateMonthInput.focus();
    dateMonthInput.select();
  }
});

dateDayInput.addEventListener('keydown', (e) => {
  if (e.key === '/') {
    e.preventDefault();
    if (dateDayInput.value.length === 1) {
      dateDayInput.value = dateDayInput.value.padStart(2, '0');
    }
    if (dateDayInput.value.length === 2 && !validateDayNow()) return;
    dateMonthInput.focus();
    dateMonthInput.select();
  } else if (e.key === 'ArrowRight' && dateDayInput.selectionStart === dateDayInput.value.length) {
    e.preventDefault();
    dateMonthInput.focus();
  }
});

dateDayInput.addEventListener('blur', () => {
  if (dateDayInput.value.length === 1) {
    dateDayInput.value = dateDayInput.value.padStart(2, '0');
    validateDayNow();
  }
});

// Ngăn Tháng (mm)
dateMonthInput.addEventListener('input', () => {
  clearComposerError();
  dateMonthInput.value = dateMonthInput.value.replace(/\D/g, '').slice(0, 2);
  if (dateMonthInput.value.length === 2 && validateMonthNow()) {
    dateYearInput.focus();
    dateYearInput.select();
  }
});

dateMonthInput.addEventListener('keydown', (e) => {
  if (e.key === '/') {
    e.preventDefault();
    if (dateMonthInput.value.length === 1) {
      dateMonthInput.value = dateMonthInput.value.padStart(2, '0');
    }
    if (dateMonthInput.value.length === 2 && !validateMonthNow()) return;
    dateYearInput.focus();
    dateYearInput.select();
  } else if (e.key === 'Backspace' && dateMonthInput.value === '') {
    e.preventDefault();
    dateDayInput.focus();
  } else if (e.key === 'ArrowLeft' && dateMonthInput.selectionStart === 0) {
    e.preventDefault();
    dateDayInput.focus();
  } else if (e.key === 'ArrowRight' && dateMonthInput.selectionStart === dateMonthInput.value.length) {
    e.preventDefault();
    dateYearInput.focus();
  }
});

dateMonthInput.addEventListener('blur', () => {
  if (dateMonthInput.value.length === 1) {
    dateMonthInput.value = dateMonthInput.value.padStart(2, '0');
    validateMonthNow();
  }
});

// Ngăn Năm (yyyy) — giới hạn 10 năm tính từ năm hiện tại
dateYearInput.addEventListener('input', () => {
  clearComposerError();
  dateYearInput.value = dateYearInput.value.replace(/\D/g, '').slice(0, 4);
  if (dateYearInput.value.length === 4) {
    const year = Number(dateYearInput.value);
    const currentYear = new Date().getFullYear();
    const maxYear = currentYear + MAX_FUTURE_YEARS;
    if (year < currentYear || year > maxYear) {
      showComposerError('Ngày không hợp lệ.', dateYearInput);
      dateYearInput.focus();
      dateYearInput.select();
      return;
    }
    checkFullDateTimeIfComplete(dateYearInput);
  }
});

dateYearInput.addEventListener('keydown', (e) => {
  if (e.key === ':' || (e.key === ' ' && dateYearInput.value.length === 4)) {
    e.preventDefault();
    dateHourInput.focus();
    dateHourInput.select();
  } else if (e.key === 'Backspace' && dateYearInput.value === '') {
    e.preventDefault();
    dateMonthInput.focus();
  } else if (e.key === 'ArrowLeft' && dateYearInput.selectionStart === 0) {
    e.preventDefault();
    dateMonthInput.focus();
  } else if (e.key === 'ArrowRight' && dateYearInput.selectionStart === dateYearInput.value.length) {
    e.preventDefault();
    dateHourInput.focus();
  }
});

// Ngăn Giờ (hh)
dateHourInput.addEventListener('input', () => {
  clearComposerError();
  dateHourInput.value = dateHourInput.value.replace(/\D/g, '').slice(0, 2);
  updateTimeOptionalState();
  if (dateHourInput.value.length === 2 && validateHourNow()) {
    dateMinuteInput.focus();
    dateMinuteInput.select();
  }
});

dateHourInput.addEventListener('keydown', (e) => {
  if (e.key === ':') {
    e.preventDefault();
    if (dateHourInput.value.length === 1) {
      dateHourInput.value = dateHourInput.value.padStart(2, '0');
      updateTimeOptionalState();
    }
    if (dateHourInput.value.length === 2 && !validateHourNow()) return;
    dateMinuteInput.focus();
    dateMinuteInput.select();
  } else if (e.key === 'Backspace' && dateHourInput.value === '') {
    e.preventDefault();
    dateYearInput.focus();
  } else if (e.key === 'ArrowLeft' && dateHourInput.selectionStart === 0) {
    e.preventDefault();
    dateYearInput.focus();
  } else if (e.key === 'ArrowRight' && dateHourInput.selectionStart === dateHourInput.value.length) {
    e.preventDefault();
    dateMinuteInput.focus();
  }
});

dateHourInput.addEventListener('blur', () => {
  if (dateHourInput.value.length === 1) {
    dateHourInput.value = dateHourInput.value.padStart(2, '0');
    updateTimeOptionalState();
    validateHourNow();
  }
});

// Ngăn Phút (mm)
dateMinuteInput.addEventListener('input', () => {
  clearComposerError();
  dateMinuteInput.value = dateMinuteInput.value.replace(/\D/g, '').slice(0, 2);
  updateTimeOptionalState();
  if (dateMinuteInput.value.length === 2) {
    validateMinuteNow();
  }
});

dateMinuteInput.addEventListener('keydown', (e) => {
  if (e.key === 'Backspace' && dateMinuteInput.value === '') {
    e.preventDefault();
    dateHourInput.focus();
  } else if (e.key === 'ArrowLeft' && dateMinuteInput.selectionStart === 0) {
    e.preventDefault();
    dateHourInput.focus();
  }
});

dateMinuteInput.addEventListener('blur', () => {
  if (dateMinuteInput.value.length === 1) {
    dateMinuteInput.value = dateMinuteInput.value.padStart(2, '0');
    updateTimeOptionalState();
    validateMinuteNow();
  }
});

// Bấm vào vùng trống trên khung ngày giờ sẽ tự focus vào ô đang thiếu
dateInputGroup.addEventListener('click', (e) => {
  if (e.target.closest('#custom-calendar-popover') || e.target.closest('#date-picker-btn')) {
    return;
  }
  if (
    e.target === dateInputGroup ||
    e.target.classList.contains('date-box') ||
    e.target.classList.contains('time-optional-box') ||
    e.target.classList.contains('date-sep')
  ) {
    if (e.target.closest('.time-optional-box')) {
      if (!dateHourInput.value) dateHourInput.focus();
      else dateMinuteInput.focus();
      return;
    }
    if (!dateDayInput.value) dateDayInput.focus();
    else if (!dateMonthInput.value) dateMonthInput.focus();
    else if (!dateYearInput.value) dateYearInput.focus();
    else if (!dateHourInput.value) dateHourInput.focus();
    else dateMinuteInput.focus();
  }
});

// ================= CUSTOM CALENDAR POPOVER =================
let calViewYear = new Date().getFullYear();
let calViewMonth = new Date().getMonth(); // 0..11

function getSelectedDateObj() {
  if (
    dateDayInput.value.length === 2 &&
    dateMonthInput.value.length === 2 &&
    dateYearInput.value.length === 4
  ) {
    const d = Number(dateDayInput.value);
    const m = Number(dateMonthInput.value);
    const y = Number(dateYearInput.value);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
      return dt;
    }
  }
  return null;
}

function applyPickedDate(dateObj) {
  dateDayInput.value = String(dateObj.getDate()).padStart(2, '0');
  dateMonthInput.value = String(dateObj.getMonth() + 1).padStart(2, '0');
  dateYearInput.value = String(dateObj.getFullYear());
  closeCalendarPopover();
  checkFullDateTimeIfComplete(dateYearInput);
}

function renderCustomCalendar() {
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const maxYear = now.getFullYear() + MAX_FUTURE_YEARS;
  const maxMidnight = new Date(maxYear, 11, 31);
  const selectedObj = getSelectedDateObj();

  calMonthYearEl.textContent = `Tháng ${calViewMonth + 1}, ${calViewYear}`;

  calPrevBtn.disabled =
    calViewYear < now.getFullYear() ||
    (calViewYear === now.getFullYear() && calViewMonth <= now.getMonth());

  calNextBtn.disabled =
    calViewYear > maxYear ||
    (calViewYear === maxYear && calViewMonth >= 11);

  calDaysGrid.innerHTML = '';

  const firstDayOfMonth = new Date(calViewYear, calViewMonth, 1).getDay();
  const startOffset = (firstDayOfMonth + 6) % 7; // Thứ 2 đầu tuần
  const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(calViewYear, calViewMonth, 1 - startOffset + i);
    const cellMidnight = new Date(
      cellDate.getFullYear(),
      cellDate.getMonth(),
      cellDate.getDate()
    );

    const isOtherMonth = cellMidnight.getMonth() !== calViewMonth;
    const isDisabled = cellMidnight < todayMidnight || cellMidnight > maxMidnight;
    const isToday = cellMidnight.getTime() === todayMidnight.getTime();
    const isSelected =
      selectedObj !== null && cellMidnight.getTime() === selectedObj.getTime();

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = [
      'cal-day-btn',
      isOtherMonth ? 'other-month' : '',
      isToday ? 'is-today' : '',
      isSelected ? 'is-selected' : ''
    ]
      .filter(Boolean)
      .join(' ');
    btn.textContent = String(cellMidnight.getDate());
    btn.disabled = isDisabled;

    if (!isDisabled) {
      btn.onclick = (e) => {
        e.stopPropagation();
        applyPickedDate(cellMidnight);
      };
    }

    calDaysGrid.appendChild(btn);
  }
}

function openCalendarPopover() {
  closeShortcutPopover();
  const now = new Date();
  const maxYear = now.getFullYear() + MAX_FUTURE_YEARS;
  const selected = getSelectedDateObj();

  if (
    selected &&
    selected.getFullYear() >= now.getFullYear() &&
    selected.getFullYear() <= maxYear
  ) {
    calViewYear = selected.getFullYear();
    calViewMonth = selected.getMonth();
  } else {
    calViewYear = now.getFullYear();
    calViewMonth = now.getMonth();
  }

  renderCustomCalendar();
  calendarPopover.classList.remove('hidden');
  datePickerBtn.classList.add('active');
  datePickerBtn.setAttribute('aria-expanded', 'true');
}

function closeCalendarPopover() {
  calendarPopover.classList.add('hidden');
  datePickerBtn.classList.remove('active');
  datePickerBtn.setAttribute('aria-expanded', 'false');
}

datePickerBtn.onclick = (e) => {
  e.stopPropagation();
  if (calendarPopover.classList.contains('hidden')) {
    openCalendarPopover();
  } else {
    closeCalendarPopover();
  }
};

calPrevBtn.onclick = (e) => {
  e.stopPropagation();
  if (calPrevBtn.disabled) return;
  calViewMonth -= 1;
  if (calViewMonth < 0) {
    calViewMonth = 11;
    calViewYear -= 1;
  }
  renderCustomCalendar();
};

calNextBtn.onclick = (e) => {
  e.stopPropagation();
  if (calNextBtn.disabled) return;
  calViewMonth += 1;
  if (calViewMonth > 11) {
    calViewMonth = 0;
    calViewYear += 1;
  }
  renderCustomCalendar();
};

calClearBtn.onclick = (e) => {
  e.stopPropagation();
  clearDateSegments();
  closeCalendarPopover();
};

calTodayBtn.onclick = (e) => {
  e.stopPropagation();
  const now = new Date();
  applyPickedDate(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
};

// Bấm ra ngoài bảng lịch hoặc bảng phím tắt -> đóng lại
document.addEventListener('click', (e) => {
  if (!calendarPopover.classList.contains('hidden')) {
    if (!calendarPopover.contains(e.target) && !datePickerBtn.contains(e.target)) {
      closeCalendarPopover();
    }
  }
  if (shortcutPopover && !shortcutPopover.classList.contains('hidden')) {
    if (!shortcutPopover.contains(e.target) && !shortcutPanelBtn.contains(e.target)) {
      closeShortcutPopover();
    }
  }
});

// Đồng bộ trạng thái việc hằng ngày hôm qua & hôm nay
function syncDailySnapshotAndReminder() {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const snapshot = Storage.getDailySnapshot();

  if (snapshot && snapshot.date === yesterday) {
    const unfinishedTitles = (snapshot.tasks || [])
      .filter((t) => !t.done)
      .map((t) => t.title);

    const existingReminder = Storage.getYesterdayReminder();
    if (!existingReminder || existingReminder.forDate !== today) {
      Storage.saveYesterdayReminder({
        forDate: today,
        titles: unfinishedTitles,
        dismissed: unfinishedTitles.length === 0
      });
    }
  }

  Storage.saveDailySnapshot({
    date: today,
    tasks: dailyTasks.map((item) => ({
      id: item.id,
      title: item.title,
      done: item.lastCompletedDate === today
    }))
  });
}

function renderYesterdayReminder() {
  const today = getTodayKey();
  const reminder = Storage.getYesterdayReminder();

  if (
    !reminder ||
    reminder.forDate !== today ||
    reminder.dismissed ||
    !reminder.titles ||
    reminder.titles.length === 0
  ) {
    yesterdayReminderEl.classList.add('hidden');
    yesterdayReminderEl.innerHTML = '';
    return;
  }

  yesterdayReminderEl.innerHTML = '';

  const textWrap = document.createElement('div');
  const prefix = document.createTextNode(
    `Hôm qua bạn chưa hoàn thành ${reminder.titles.length} việc: `
  );
  const strongList = document.createElement('strong');
  strongList.textContent = reminder.titles.join(', ');
  textWrap.append(prefix, strongList);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'banner-close-btn';
  closeBtn.textContent = '×';
  closeBtn.title = 'Đóng nhắc nhở';
  closeBtn.onclick = () => {
    Storage.saveYesterdayReminder({ ...reminder, dismissed: true });
    renderYesterdayReminder();
  };

  yesterdayReminderEl.append(textWrap, closeBtn);
  yesterdayReminderEl.classList.remove('hidden');
}

// Kích hoạt chế độ sửa nhanh tên khi double-click
function startInlineEdit(spanEl, currentText, onSave, onCancel) {
  const parentLi = spanEl.closest('li');
  if (parentLi && parentLi.draggable) {
    parentLi.draggable = false;
  }

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'inline-edit-input';
  input.value = currentText;

  let isFinished = false;

  const commit = () => {
    if (isFinished) return;
    isFinished = true;
    const trimmed = input.value.trim();
    if (trimmed && trimmed !== currentText) {
      onSave(trimmed);
    } else {
      onCancel();
    }
  };

  const cancel = () => {
    if (isFinished) return;
    isFinished = true;
    onCancel();
  };

  input.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  };

  input.onblur = commit;

  spanEl.replaceWith(input);
  input.focus();
  input.select();
}

// Hiển thị thông báo Hoàn tác trong 4 giây
function showUndoToast(label) {
  toastMessage.textContent = label;
  undoToast.classList.remove('hidden');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    undoToast.classList.add('hidden');
  }, 4000);
}

function undoLastAction() {
  if (undoStack.length === 0) return;
  const last = undoStack.pop();

  if (last.type === 'convertToTask' || last.type === 'convertToEvent') {
    tasks = tasks.map((t) => (t.id === last.id ? { ...last.prevTask } : t));
    tasks = sortTasks(tasks);
    Storage.saveTasks(tasks);
    renderTasks();
    if (toastTimer) clearTimeout(toastTimer);
    undoToast.classList.add('hidden');
    return;
  }

  if (last.type === 'complete') {
    completedTasks = completedTasks.filter((t) => t.id !== last.task.id);
    Storage.saveCompletedTasks(completedTasks);
  } else if (last.type === 'completeEvent') {
    pastEvents = pastEvents.filter((ev) => ev.id !== last.task.id);
    Storage.savePastEvents(pastEvents);
  }

  const restoredTask = { ...last.task };
  delete restoredTask.completedAt;
  delete restoredTask.archivedAt;

  tasks.splice(Math.min(last.index, tasks.length), 0, restoredTask);
  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);

  renderTasks();
  renderArchivePanels();

  if (toastTimer) clearTimeout(toastTimer);
  undoToast.classList.add('hidden');
}

toastUndoBtn.onclick = undoLastAction;

// Render danh sách việc hằng ngày (Daily) hỗ trợ kéo thả sắp xếp
function renderDaily() {
  const today = getTodayKey();
  dailyList.innerHTML = '';

  const doneCount = dailyTasks.filter((item) => item.lastCompletedDate === today).length;
  dailyProgress.textContent = `${doneCount}/${dailyTasks.length}`;

  if (dailyTasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Chưa có việc hằng ngày nào.';
    dailyList.appendChild(empty);
    return;
  }

  dailyTasks.forEach((item) => {
    const isDoneToday = item.lastCompletedDate === today;

    const li = document.createElement('li');
    li.className = `daily-item ${isDoneToday ? 'done-today' : ''}`;
    li.draggable = true;
    li.dataset.id = item.id;

    li.ondragstart = (e) => {
      draggedDailyId = item.id;
      li.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', item.id);
    };

    li.ondragover = (e) => {
      e.preventDefault();
      if (!draggedDailyId || draggedDailyId === item.id) return;
      const rect = li.getBoundingClientRect();
      const isBelow = e.clientY - rect.top > rect.height / 2;
      li.classList.toggle('drag-over-bottom', isBelow);
      li.classList.toggle('drag-over-top', !isBelow);
    };

    li.ondragleave = () => {
      li.classList.remove('drag-over-top', 'drag-over-bottom');
    };

    li.ondrop = (e) => {
      e.preventDefault();
      const insertAfter = li.classList.contains('drag-over-bottom');
      li.classList.remove('drag-over-top', 'drag-over-bottom');

      if (!draggedDailyId || draggedDailyId === item.id) return;

      const fromIdx = dailyTasks.findIndex((t) => t.id === draggedDailyId);
      if (fromIdx === -1) return;

      const [movedItem] = dailyTasks.splice(fromIdx, 1);
      let targetIdx = dailyTasks.findIndex((t) => t.id === item.id);
      if (insertAfter) targetIdx += 1;

      dailyTasks.splice(targetIdx, 0, movedItem);
      Storage.saveDailyTasks(dailyTasks);
      syncDailySnapshotAndReminder();
      renderDaily();
    };

    li.ondragend = () => {
      draggedDailyId = null;
      document.querySelectorAll('.daily-item').forEach((el) => {
        el.classList.remove('dragging', 'drag-over-top', 'drag-over-bottom');
      });
    };

    const left = document.createElement('div');
    left.className = 'item-left';

    const dragHandle = document.createElement('span');
    dragHandle.className = 'drag-handle';
    dragHandle.textContent = '⋮⋮';
    dragHandle.title = 'Kéo thả để sắp xếp thứ tự';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = isDoneToday;
    checkbox.onchange = () => toggleDailyTask(item.id);

    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = item.title;
    title.title = 'Nhấp đúp để sửa';
    title.ondblclick = () => {
      startInlineEdit(
        title,
        item.title,
        (newTitle) => updateDailyTaskTitle(item.id, newTitle),
        () => renderDaily()
      );
    };

    left.append(dragHandle, checkbox, title);

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '×';
    delBtn.title = 'Xóa khỏi danh sách hằng ngày';
    delBtn.onclick = () => deleteDailyTask(item.id);

    li.append(left, delBtn);
    dailyList.appendChild(li);
  });
}

// Chuyển đổi nhanh một Việc cần làm có ngày thành Sự kiện
function convertTaskToEvent(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const target = tasks[index];
  if (!target.dueDate) {
    showComposerError('Việc này chưa có ngày để chuyển thành Sự kiện.', dateDayInput);
    return;
  }

  clearComposerError();
  const prevSnapshot = { ...target };
  tasks[index] = {
    ...target,
    type: 'event'
  };
  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);
  undoStack.push({ type: 'convertToEvent', prevTask: prevSnapshot, id });
  if (archiveExpiredEvents()) {
    renderArchivePanels();
  }
  renderTasks();
  showUndoToast('Đã chuyển thành Sự kiện');
}

// Chuyển đổi nhanh một Sự kiện sang Việc cần làm (mức ưu tiên mặc định: Trung bình)
function convertEventToTask(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const target = tasks[index];
  if (target.type !== 'event') return;

  clearComposerError();
  const prevSnapshot = { ...target };
  tasks[index] = {
    ...target,
    type: 'task',
    priority: target.priority || 'P2'
  };
  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);
  undoStack.push({ type: 'convertToTask', prevTask: prevSnapshot, id });
  renderTasks();
  showUndoToast('Đã chuyển sự kiện thành Việc cần làm');
}

// Tạo khung chỉnh sửa đầy đủ (Tên + Ngày + Giờ + Mức ưu tiên) ngay tại dòng (✎)
function buildInlineRowEditor(task) {
  const isEvent = task.type === 'event';

  let initD = '';
  let initM = '';
  let initY = '';
  let initH = '';
  let initMin = '';

  if (task.dueDate) {
    const [dPart, tPart] = task.dueDate.split('T');
    const [y, m, d] = dPart.split('-');
    initD = d || '';
    initM = m || '';
    initY = y || '';
    if (tPart) {
      const [hh, mm] = tPart.split(':');
      initH = hh || '';
      initMin = mm || '';
    }
  }

  const li = document.createElement('li');
  li.className = `task-item ${isEvent ? 'is-event' : ''} is-editing`;

  const topRow = document.createElement('div');
  topRow.className = 'row-edit-top';

  const titleInput = document.createElement('input');
  titleInput.type = 'text';
  titleInput.className = 'row-edit-title';
  titleInput.value = task.title;
  titleInput.placeholder = isEvent ? 'Tên sự kiện...' : 'Tên việc cần làm...';
  topRow.appendChild(titleInput);

  const bottomRow = document.createElement('div');
  bottomRow.className = 'row-edit-bottom';

  const fieldsGroup = document.createElement('div');
  fieldsGroup.className = 'row-edit-fields';

  // Khung ngày dd/mm/yyyy
  const dateBox = document.createElement('div');
  dateBox.className = 'date-box';

  const dIn = document.createElement('input');
  dIn.type = 'text';
  dIn.className = 'date-segment date-2';
  dIn.placeholder = 'dd';
  dIn.maxLength = 2;
  dIn.inputMode = 'numeric';
  dIn.value = initD;

  const sep1 = document.createElement('span');
  sep1.className = 'date-sep';
  sep1.textContent = '/';

  const mIn = document.createElement('input');
  mIn.type = 'text';
  mIn.className = 'date-segment date-2';
  mIn.placeholder = 'mm';
  mIn.maxLength = 2;
  mIn.inputMode = 'numeric';
  mIn.value = initM;

  const sep2 = document.createElement('span');
  sep2.className = 'date-sep';
  sep2.textContent = '/';

  const yIn = document.createElement('input');
  yIn.type = 'text';
  yIn.className = 'date-segment date-4';
  yIn.placeholder = 'yyyy';
  yIn.maxLength = 4;
  yIn.inputMode = 'numeric';
  yIn.value = initY;

  dateBox.append(dIn, sep1, mIn, sep2, yIn);

  // Khung giờ hh:mm
  const timeBox = document.createElement('div');
  timeBox.className = `time-optional-box ${initH || initMin ? 'has-value' : ''}`;

  const hIn = document.createElement('input');
  hIn.type = 'text';
  hIn.className = 'date-segment date-2';
  hIn.placeholder = 'hh';
  hIn.maxLength = 2;
  hIn.inputMode = 'numeric';
  hIn.value = initH;

  const sep3 = document.createElement('span');
  sep3.className = 'date-sep';
  sep3.textContent = ':';

  const minIn = document.createElement('input');
  minIn.type = 'text';
  minIn.className = 'date-segment date-2';
  minIn.placeholder = 'mm';
  minIn.maxLength = 2;
  minIn.inputMode = 'numeric';
  minIn.value = initMin;

  const optTag = document.createElement('span');
  optTag.className = 'opt-tag';
  optTag.textContent = 'tùy chọn';

  timeBox.append(hIn, sep3, minIn, optTag);
  fieldsGroup.append(dateBox, timeBox);

  // Nút xóa ngày nhanh (chỉ hiện với Việc cần làm)
  if (!isEvent) {
    const clearDateBtn = document.createElement('button');
    clearDateBtn.type = 'button';
    clearDateBtn.className = 'row-edit-clear-date';
    clearDateBtn.textContent = 'Xóa ngày';
    clearDateBtn.title = 'Xóa hạn chót của việc này';
    clearDateBtn.onclick = () => {
      dIn.value = '';
      mIn.value = '';
      yIn.value = '';
      hIn.value = '';
      minIn.value = '';
      timeBox.classList.remove('has-value');
      errEl.classList.add('hidden');
    };
    fieldsGroup.appendChild(clearDateBtn);
  }

  let prioritySel = null;
  if (!isEvent) {
    prioritySel = document.createElement('select');
    prioritySel.innerHTML = `
      <option value="P1">Ưu tiên: Cao</option>
      <option value="P2">Ưu tiên: Trung bình</option>
      <option value="P3">Ưu tiên: Thấp</option>
    `;
    prioritySel.value = task.priority || 'P2';
    fieldsGroup.appendChild(prioritySel);
  }

  const actionsGroup = document.createElement('div');
  actionsGroup.className = 'row-edit-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'row-edit-btn cancel';
  cancelBtn.textContent = 'Hủy';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'row-edit-btn save';
  saveBtn.textContent = 'Lưu';

  actionsGroup.append(cancelBtn, saveBtn);
  bottomRow.append(fieldsGroup, actionsGroup);

  const errEl = document.createElement('div');
  errEl.className = 'row-edit-error hidden';

  li.append(topRow, bottomRow, errEl);

  const showRowError = (msg, targetEl) => {
    errEl.textContent = msg;
    errEl.classList.remove('hidden');
    if (targetEl) {
      targetEl.focus();
      targetEl.select();
    }
  };

  // Tự động nhảy ô nhập số
  dIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    dIn.value = dIn.value.replace(/\D/g, '').slice(0, 2);
    if (dIn.value.length === 2) { mIn.focus(); mIn.select(); }
  });
  mIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    mIn.value = mIn.value.replace(/\D/g, '').slice(0, 2);
    if (mIn.value.length === 2) { yIn.focus(); yIn.select(); }
  });
  yIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    yIn.value = yIn.value.replace(/\D/g, '').slice(0, 4);
  });
  hIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    hIn.value = hIn.value.replace(/\D/g, '').slice(0, 2);
    timeBox.classList.toggle('has-value', Boolean(hIn.value || minIn.value));
    if (hIn.value.length === 2) { minIn.focus(); minIn.select(); }
  });
  minIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    minIn.value = minIn.value.replace(/\D/g, '').slice(0, 2);
    timeBox.classList.toggle('has-value', Boolean(hIn.value || minIn.value));
  });

  const cancelEdit = () => {
    editingItemId = null;
    renderTasks();
  };

  const commitEdit = () => {
    const newTitle = titleInput.value.trim();
    if (!newTitle) {
      showRowError('Tên mục không được để trống.', titleInput);
      return;
    }

    const dRaw = dIn.value.trim();
    const mRaw = mIn.value.trim();
    const yRaw = yIn.value.trim();
    const hRaw = hIn.value.trim();
    const minRaw = minIn.value.trim();

    let nextDueDate = null;

    if (!dRaw && !mRaw && !yRaw && !hRaw && !minRaw) {
      if (isEvent) {
        showRowError('Sự kiện bắt buộc phải có ngày dd/mm/yyyy.', dIn);
        return;
      }
      nextDueDate = null;
    } else {
      const dPad = dRaw.padStart(2, '0');
      const mPad = mRaw.padStart(2, '0');
      const day = Number(dPad);
      const month = Number(mPad);
      const year = Number(yRaw);

      if (!dRaw || day < 1 || day > 31) {
        showRowError('Ngày không hợp lệ.', dIn);
        return;
      }
      if (!mRaw || month < 1 || month > 12) {
        showRowError('Tháng không hợp lệ.', mIn);
        return;
      }
      const currentYear = new Date().getFullYear();
      if (yRaw.length !== 4 || year < currentYear - 1 || year > currentYear + MAX_FUTURE_YEARS) {
        showRowError('Năm không hợp lệ.', yIn);
        return;
      }
      if (day > getMaxDaysInMonth(month, year)) {
        showRowError('Ngày không tồn tại trong tháng này.', dIn);
        return;
      }

      const hasAnyTime = hRaw.length > 0 || minRaw.length > 0;
      if (hasAnyTime) {
        if (!hRaw) {
          showRowError('Giờ không hợp lệ.', hIn);
          return;
        }
        const hPad = hRaw.padStart(2, '0');
        const minPad = (minRaw || '00').padStart(2, '0');
        const hour = Number(hPad);
        const minute = Number(minPad);

        if (hour > 23) {
          showRowError('Giờ không hợp lệ (00 - 23).', hIn);
          return;
        }
        if (minute > 59) {
          showRowError('Phút không hợp lệ (00 - 59).', minIn);
          return;
        }
        nextDueDate = `${yRaw}-${mPad}-${dPad}T${hPad}:${minPad}`;
      } else {
        nextDueDate = `${yRaw}-${mPad}-${dPad}`;
      }
    }

    tasks = tasks.map((item) => {
      if (item.id !== task.id) return item;
      return {
        ...item,
        title: newTitle,
        dueDate: nextDueDate,
        priority: isEvent ? null : (prioritySel ? prioritySel.value : item.priority)
      };
    });

    editingItemId = null;
    tasks = sortTasks(tasks);
    Storage.saveTasks(tasks);
    if (archiveExpiredEvents()) {
      renderArchivePanels();
    }
    renderTasks();
  };

  cancelBtn.onclick = cancelEdit;
  saveBtn.onclick = commitEdit;

  li.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  });

  setTimeout(() => {
    titleInput.focus();
    titleInput.select();
  }, 0);

  return li;
}

// Render danh sách việc cần làm & sự kiện (kèm vạch phân cách nhóm)
function renderTasks() {
  taskList.innerHTML = '';
  taskCount.textContent = tasks.length;

  if (tasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Không còn việc nào cần làm.';
    taskList.appendChild(empty);
    return;
  }

  const hasEvents = tasks.some((t) => t.type === 'event');
  const hasRegularTasks = tasks.some((t) => t.type !== 'event');
  let renderedEventHeader = false;
  let renderedTaskHeader = false;

  tasks.forEach((task) => {
    const isEvent = task.type === 'event';

    // Chèn vạch phân cách nhóm khi danh sách có cả Sự kiện và Việc cần làm
    if (hasEvents && hasRegularTasks) {
      if (isEvent && !renderedEventHeader) {
        renderedEventHeader = true;
        const evHeader = document.createElement('li');
        evHeader.className = 'list-group-header event-group';
        evHeader.innerHTML = '<span>Sự kiện sắp tới</span>';
        taskList.appendChild(evHeader);
      } else if (!isEvent && !renderedTaskHeader) {
        renderedTaskHeader = true;
        const tkHeader = document.createElement('li');
        tkHeader.className = 'list-group-header with-divider';
        tkHeader.innerHTML = '<span>Danh sách việc cần làm</span>';
        taskList.appendChild(tkHeader);
      }
    }

    // Nếu hàng này đang mở chế độ chỉnh sửa (✎)
    if (editingItemId === task.id) {
      taskList.appendChild(buildInlineRowEditor(task));
      return;
    }

    const hasDetail = Boolean(task.dueDate);
    const isExpanded = hasDetail && expandedItemIds.has(task.id);
    const countdown = hasDetail ? getCountdownInfo(task.dueDate, isEvent) : null;

    const li = document.createElement('li');
    li.className = [
      'task-item',
      isEvent ? 'is-event' : '',
      hasDetail ? 'has-detail' : '',
      isExpanded ? 'expanded' : ''
    ]
      .filter(Boolean)
      .join(' ');

    if (hasDetail) {
      li.onclick = (e) => {
        if (e.target.closest('button') || e.target.closest('input')) {
          return;
        }
        if (expandedItemIds.has(task.id)) {
          expandedItemIds.delete(task.id);
          li.classList.remove('expanded');
        } else {
          expandedItemIds.add(task.id);
          li.classList.add('expanded');
        }
      };
    }

    const left = document.createElement('div');
    left.className = 'item-left';

    if (isEvent) {
      const eventIcon = document.createElement('span');
      eventIcon.className = 'event-icon';
      eventIcon.textContent = '📅';
      left.appendChild(eventIcon);
    } else {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = false;
      checkbox.onchange = () => completeAndArchiveTask(task.id, li);
      left.appendChild(checkbox);
    }

    const titleStack = document.createElement('div');
    titleStack.className = 'title-stack';

    const titleRow = document.createElement('div');
    titleRow.className = 'title-row';

    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = task.title;
    title.title = hasDetail ? 'Bấm để xem ngày giờ · Nhấp đúp để sửa nhanh tên' : 'Nhấp đúp để sửa nhanh tên';
    title.ondblclick = (e) => {
      e.stopPropagation();
      startInlineEdit(
        title,
        task.title,
        (newTitle) => updateTaskTitle(task.id, newTitle),
        () => renderTasks()
      );
    };

    titleRow.appendChild(title);

    if (hasDetail) {
      const chevronHint = document.createElement('span');
      chevronHint.className = 'chevron-hint';
      chevronHint.textContent = '▾';
      titleRow.appendChild(chevronHint);
    }

    titleStack.appendChild(titleRow);

    if (hasDetail && countdown) {
      const drawer = document.createElement('div');
      drawer.className = 'exact-datetime-drawer';
      drawer.textContent = countdown.exactText;
      titleStack.appendChild(drawer);
    }

    left.appendChild(titleStack);

    const tags = document.createElement('div');
    tags.className = 'task-tags';

    if (isEvent) {
      const toTaskBtn = document.createElement('button');
      toTaskBtn.type = 'button';
      toTaskBtn.className = 'convert-task-btn';
      toTaskBtn.textContent = '⇄ Việc làm';
      toTaskBtn.title = 'Chuyển sự kiện này thành Việc cần làm';
      toTaskBtn.onclick = (e) => {
        e.stopPropagation();
        convertEventToTask(task.id);
      };
      tags.appendChild(toTaskBtn);

      const doneEventBtn = document.createElement('button');
      doneEventBtn.type = 'button';
      doneEventBtn.className = 'complete-event-btn';
      doneEventBtn.textContent = '✓ Xong';
      doneEventBtn.title = 'Đánh dấu sự kiện đã xong và chuyển xuống ngăn Sự kiện đã qua';
      doneEventBtn.onclick = (e) => {
        e.stopPropagation();
        completeEventNow(task.id, li);
      };
      tags.appendChild(doneEventBtn);
    } else if (task.dueDate) {
      const convertBtn = document.createElement('button');
      convertBtn.type = 'button';
      convertBtn.className = 'convert-event-btn';
      convertBtn.textContent = '⇄ Sự kiện';
      convertBtn.title = 'Chuyển mục này thành Sự kiện';
      convertBtn.onclick = (e) => {
        e.stopPropagation();
        convertTaskToEvent(task.id);
      };
      tags.appendChild(convertBtn);
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'edit-item-btn';
    editBtn.textContent = '✎';
    editBtn.title = isEvent ? 'Sửa tên hoặc ngày giờ sự kiện' : 'Sửa tên, hạn chót hoặc mức ưu tiên';
    editBtn.onclick = (e) => {
      e.stopPropagation();
      editingItemId = task.id;
      renderTasks();
    };
    tags.appendChild(editBtn);

    if (countdown) {
      const dBadge = document.createElement('span');
      dBadge.className = `badge badge-countdown ${countdown.className}`;
      dBadge.textContent = countdown.text;
      dBadge.title = countdown.tooltip;
      tags.appendChild(dBadge);
    }

    if (!isEvent) {
      const pBadge = document.createElement('span');
      pBadge.className = `badge badge-${task.priority}`;
      pBadge.textContent = PRIORITY_LABELS[task.priority] || 'Trung bình';
      tags.appendChild(pBadge);
    }

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '×';
    delBtn.title = isEvent ? 'Xóa sự kiện' : 'Xóa việc';
    delBtn.onclick = (e) => {
      e.stopPropagation();
      deleteActiveTask(task.id);
    };

    li.append(left, tags, delBtn);
    taskList.appendChild(li);
  });
}

// Render cả hai ngăn: Đã hoàn thành & Sự kiện đã qua
function renderArchivePanels() {
  const showCompleted = activeArchiveTab === 'completed';
  const showPastEvents = activeArchiveTab === 'pastEvents';

  // Tab 1: Đã hoàn thành
  completedCountEl.textContent = completedTasks.length;
  completedChevron.textContent = showCompleted ? '▾' : '▸';
  completedToggleBtn.classList.toggle('active', showCompleted);
  completedToggleBtn.setAttribute('aria-expanded', String(showCompleted));
  completedPanel.classList.toggle('hidden', !showCompleted);

  completedList.innerHTML = '';
  if (completedTasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'completed-empty';
    empty.textContent = 'Chưa có việc nào hoàn thành.';
    completedList.appendChild(empty);
  } else {
    completedTasks.forEach((task) => {
      const li = document.createElement('li');
      li.className = 'completed-item';

      const title = document.createElement('span');
      title.className = 'completed-title';
      title.textContent = task.title;

      const actions = document.createElement('div');
      actions.className = 'completed-actions';

      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'restore-btn';
      restoreBtn.textContent = 'Khôi phục';
      restoreBtn.title = 'Đưa lại vào danh sách Việc cần làm';
      restoreBtn.onclick = () => restoreCompletedTask(task.id);

      const permDelBtn = document.createElement('button');
      permDelBtn.type = 'button';
      permDelBtn.className = 'delete-btn';
      permDelBtn.textContent = '×';
      permDelBtn.title = 'Xóa vĩnh viễn';
      permDelBtn.onclick = () => permanentlyDeleteCompletedTask(task.id);

      actions.append(restoreBtn, permDelBtn);
      li.append(title, actions);
      completedList.appendChild(li);
    });
  }

  // Tab 2: Sự kiện đã qua
  pastEventsCountEl.textContent = pastEvents.length;
  pastEventsChevron.textContent = showPastEvents ? '▾' : '▸';
  pastEventsToggleBtn.classList.toggle('active', showPastEvents);
  pastEventsToggleBtn.setAttribute('aria-expanded', String(showPastEvents));
  pastEventsPanel.classList.toggle('hidden', !showPastEvents);

  pastEventsList.innerHTML = '';
  if (pastEvents.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'completed-empty';
    empty.textContent = 'Chưa có sự kiện nào đã qua.';
    pastEventsList.appendChild(empty);
  } else {
    pastEvents.forEach((ev) => {
      const li = document.createElement('li');
      li.className = 'completed-item';

      const left = document.createElement('div');
      left.className = 'past-event-left';

      const title = document.createElement('span');
      title.className = 'past-event-title';
      title.textContent = ev.title;
      left.appendChild(title);

      const actions = document.createElement('div');
      actions.className = 'completed-actions';

      if (ev.dueDate) {
        const dateTag = document.createElement('span');
        dateTag.className = 'past-event-date';
        dateTag.textContent = formatExactDueText(ev.dueDate);
        actions.appendChild(dateTag);
      }

      const permDelBtn = document.createElement('button');
      permDelBtn.type = 'button';
      permDelBtn.className = 'delete-btn';
      permDelBtn.textContent = '×';
      permDelBtn.title = 'Xóa vĩnh viễn';
      permDelBtn.onclick = () => permanentlyDeletePastEvent(ev.id);

      actions.appendChild(permDelBtn);
      li.append(left, actions);
      pastEventsList.appendChild(li);
    });
  }
}

completedToggleBtn.onclick = () => {
  activeArchiveTab = activeArchiveTab === 'completed' ? null : 'completed';
  renderArchivePanels();
};

pastEventsToggleBtn.onclick = () => {
  activeArchiveTab = activeArchiveTab === 'pastEvents' ? null : 'pastEvents';
  renderArchivePanels();
};

// Thao tác Daily Tasks
dailyForm.onsubmit = (e) => {
  e.preventDefault();
  const title = dailyTitleInput.value.trim();
  if (!title) return;

  dailyTasks.push({
    id: crypto.randomUUID(),
    title,
    lastCompletedDate: null
  });

  Storage.saveDailyTasks(dailyTasks);
  syncDailySnapshotAndReminder();
  dailyTitleInput.value = '';
  renderDaily();
};

function updateDailyTaskTitle(id, newTitle) {
  dailyTasks = dailyTasks.map((item) =>
    item.id === id ? { ...item, title: newTitle } : item
  );
  Storage.saveDailyTasks(dailyTasks);
  syncDailySnapshotAndReminder();
  renderDaily();
}

function toggleDailyTask(id) {
  const today = getTodayKey();
  dailyTasks = dailyTasks.map((item) => {
    if (item.id !== id) return item;
    const isDoneToday = item.lastCompletedDate === today;
    return {
      ...item,
      lastCompletedDate: isDoneToday ? null : today
    };
  });
  Storage.saveDailyTasks(dailyTasks);
  syncDailySnapshotAndReminder();
  renderDaily();
}

function deleteDailyTask(id) {
  dailyTasks = dailyTasks.filter((item) => item.id !== id);
  Storage.saveDailyTasks(dailyTasks);
  syncDailySnapshotAndReminder();
  renderDaily();
}

// Thao tác Việc cần làm & Sự kiện
taskForm.onsubmit = (e) => {
  e.preventDefault();
  closeCalendarPopover();

  const title = taskTitleInput.value.trim();
  if (!title) {
    taskTitleInput.focus();
    return;
  }

  const isEvent = composerMode === 'event';
  const parsedDateTime = validateSegmentedDateTimeOnSubmit(isEvent);
  if (parsedDateTime.handled) return;
  if (parsedDateTime.error) {
    showComposerError(parsedDateTime.error, parsedDateTime.focusEl);
    if (parsedDateTime.focusEl) {
      parsedDateTime.focusEl.focus();
      parsedDateTime.focusEl.select();
    }
    return;
  }

  clearComposerError();
  editingItemId = null;

  tasks.unshift({
    id: crypto.randomUUID(),
    type: isEvent ? 'event' : 'task',
    title,
    dueDate: parsedDateTime.dueValue,
    priority: isEvent ? null : taskPrioritySelect.value,
    createdAt: new Date().toISOString()
  });

  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);
  taskTitleInput.value = '';
  clearDateSegments();
  renderTasks();
};

function updateTaskTitle(id, newTitle) {
  tasks = tasks.map((t) => (t.id === id ? { ...t, title: newTitle } : t));
  Storage.saveTasks(tasks);
  renderTasks();
}

// Tích hoàn thành việc cần làm -> trượt vào ngăn Đã hoàn thành
function completeAndArchiveTask(id, listItemEl) {
  listItemEl.classList.add('completing');
  setTimeout(() => {
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return;

    const [completed] = tasks.splice(index, 1);
    expandedItemIds.delete(id);
    if (editingItemId === id) editingItemId = null;

    const archivedItem = {
      ...completed,
      completedAt: new Date().toISOString()
    };

    completedTasks.unshift(archivedItem);
    undoStack.push({ type: 'complete', task: archivedItem, index });

    Storage.saveTasks(tasks);
    Storage.saveCompletedTasks(completedTasks);
    renderTasks();
    renderArchivePanels();
    showUndoToast('Đã hoàn thành');
  }, 280);
}

// Bấm ✓ Xong trên sự kiện -> chuyển ngay vào ngăn Sự kiện đã qua
function completeEventNow(id, listItemEl) {
  listItemEl.classList.add('completing');
  setTimeout(() => {
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return;

    const [finishedEvent] = tasks.splice(index, 1);
    expandedItemIds.delete(id);
    if (editingItemId === id) editingItemId = null;

    const archivedEvent = {
      ...finishedEvent,
      archivedAt: new Date().toISOString()
    };

    pastEvents.unshift(archivedEvent);
    undoStack.push({ type: 'completeEvent', task: archivedEvent, index });

    Storage.saveTasks(tasks);
    Storage.savePastEvents(pastEvents);
    renderTasks();
    renderArchivePanels();
    showUndoToast('Đã chuyển vào Sự kiện đã qua');
  }, 280);
}

// Xóa bỏ việc đang làm hoặc sự kiện (không đưa vào ngăn lưu trữ)
function deleteActiveTask(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const [removed] = tasks.splice(index, 1);
  expandedItemIds.delete(id);
  if (editingItemId === id) editingItemId = null;
  undoStack.push({ type: 'delete', task: removed, index });

  Storage.saveTasks(tasks);
  renderTasks();
  showUndoToast(removed.type === 'event' ? 'Đã xóa sự kiện' : 'Đã xóa việc');
}

function restoreCompletedTask(id) {
  const index = completedTasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const [item] = completedTasks.splice(index, 1);
  const restored = { ...item };
  delete restored.completedAt;

  tasks.unshift(restored);
  tasks = sortTasks(tasks);

  Storage.saveCompletedTasks(completedTasks);
  Storage.saveTasks(tasks);
  renderArchivePanels();
  renderTasks();
}

function permanentlyDeleteCompletedTask(id) {
  completedTasks = completedTasks.filter((t) => t.id !== id);
  Storage.saveCompletedTasks(completedTasks);
  renderArchivePanels();
}

function permanentlyDeletePastEvent(id) {
  pastEvents = pastEvents.filter((ev) => ev.id !== id);
  Storage.savePastEvents(pastEvents);
  renderArchivePanels();
}

// ================= POP-UP TIMER HỌC & GIẢI LAO (PRESET TÙY CHỈNH + MINI-TIMER) =================
(function initFocusTimer() {
  const PREFS_KEY = 'ff_focus_timer_prefs_v1';
  const PRESETS_KEY = 'ff_focus_timer_presets_v1';

  const DEFAULT_PRESETS = [
    { id: 'default-25-5', study: 25, break: 5, isDefault: true },
    { id: 'default-52-17', study: 52, break: 17, isDefault: true },
    { id: 'default-90-20', study: 90, break: 20, isDefault: true }
  ];

  const openBtn = document.getElementById('open-timer-btn');
  const backdrop = document.getElementById('timer-backdrop');
  if (!openBtn || !backdrop) return;

  const popup = document.getElementById('timer-popup');
  const setupView = document.getElementById('timer-setup-view');
  const countdownView = document.getElementById('timer-countdown-view');
  const closeSetupBtn = document.getElementById('timer-close-setup');
  const closeRunBtn = document.getElementById('timer-close-run');
  const minimizeBtn = document.getElementById('timer-minimize-btn');
  const backBtn = document.getElementById('timer-back-btn');
  const pauseBtn = document.getElementById('timer-pause-btn');
  const startBtn = document.getElementById('timer-start-btn');

  // Setup Presets & Guide DOM
  const toggleGuideBtn = document.getElementById('timer-toggle-guide-btn');
  const guideDrawer = document.getElementById('timer-guide-drawer');
  const presetsListEl = document.getElementById('timer-presets-list');
  const restoreDefaultsBtn = document.getElementById('timer-restore-defaults-btn');
  const savePresetBar = document.getElementById('timer-save-preset-bar');
  const savePresetBtn = document.getElementById('timer-save-preset-btn');

  // Mini-Timer Dock DOM
  const miniDock = document.getElementById('mini-timer-dock');
  const miniExpandArea = document.getElementById('mini-timer-expand-area');
  const miniPhaseEl = document.getElementById('mini-timer-phase');
  const miniClockEl = document.getElementById('mini-timer-clock');
  const miniPauseBtn = document.getElementById('mini-timer-pause-btn');
  const miniExpandBtn = document.getElementById('mini-timer-expand-btn');
  const miniCloseBtn = document.getElementById('mini-timer-close-btn');

  const studyInput = document.getElementById('timer-study-mins');
  const breakInput = document.getElementById('timer-break-mins');
  const showTipCheckbox = document.getElementById('timer-show-break-tip');
  const autoLoopCheckbox = document.getElementById('timer-auto-loop');

  const phasePill = document.getElementById('timer-phase-pill');
  const bigClock = document.getElementById('timer-big-clock');
  const breakSuggestionEl = document.getElementById('timer-break-suggestion');
  const progressFill = document.getElementById('timer-progress-fill');

  let studyDurationSec = 25 * 60;
  let breakDurationSec = 5 * 60;
  let configuredBreakMins = 5;
  let phase = 'study'; // 'study' | 'break'
  let totalPhaseSec = studyDurationSec;
  let remainingSec = totalPhaseSec;
  let intervalId = null;
  let isPaused = false;
  let isMinimized = false;

  function loadPresets() {
    try {
      const raw = localStorage.getItem(PRESETS_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return DEFAULT_PRESETS.map((p) => ({ ...p }));
  }

  let presets = loadPresets();

  function savePresets() {
    try {
      localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
    } catch (e) {}
  }

  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    if (saved) {
      if (saved.studyMins) studyInput.value = saved.studyMins;
      if (saved.breakMins) breakInput.value = saved.breakMins;
      if (typeof saved.showTip === 'boolean') showTipCheckbox.checked = saved.showTip;
      if (typeof saved.autoLoop === 'boolean') autoLoopCheckbox.checked = saved.autoLoop;
    }
  } catch (e) {}

  function savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        studyMins: Number(studyInput.value) || 25,
        breakMins: Number(breakInput.value) || 5,
        showTip: showTipCheckbox.checked,
        autoLoop: autoLoopCheckbox.checked
      }));
    } catch (e) {}
  }

  function getClampedInputs() {
    const s = Math.min(180, Math.max(1, Number(studyInput.value) || 25));
    const b = Math.min(60, Math.max(1, Number(breakInput.value) || 5));
    return { study: s, break: b };
  }

  function renderPresetsAndSync() {
    const rawS = Number(studyInput.value);
    const rawB = Number(breakInput.value);

    presetsListEl.innerHTML = '';

    presets.forEach((p) => {
      const matched = rawS === p.study && rawB === p.break;

      const chip = document.createElement('div');
      chip.className = `timer-preset-chip ${matched ? 'active' : ''}`;

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'timer-preset-select';
      selectBtn.textContent = `${p.study} / ${p.break}p`;
      selectBtn.title = `Chọn ${p.study} phút học, ${p.break} phút giải lao`;
      selectBtn.onclick = () => {
        studyInput.value = p.study;
        breakInput.value = p.break;
        renderPresetsAndSync();
        savePrefs();
      };

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'timer-preset-del';
      delBtn.textContent = '×';
      delBtn.title = `Xóa mẫu ${p.study} / ${p.break}p`;
      delBtn.setAttribute('aria-label', `Xóa mẫu ${p.study} / ${p.break}p`);
      delBtn.onclick = (e) => {
        e.stopPropagation();
        presets = presets.filter((item) => item.id !== p.id);
        savePresets();
        renderPresetsAndSync();
      };

      chip.append(selectBtn, delBtn);
      presetsListEl.appendChild(chip);
    });

    const hasMissingDefault = DEFAULT_PRESETS.some(
      (def) => !presets.some((p) => p.study === def.study && p.break === def.break)
    );
    if (restoreDefaultsBtn) {
      restoreDefaultsBtn.classList.toggle('hidden', !hasMissingDefault);
    }

    const isValidCustom =
      rawS >= 1 &&
      rawS <= 180 &&
      rawB >= 1 &&
      rawB <= 60 &&
      !presets.some((p) => p.study === rawS && p.break === rawB);

    if (savePresetBar && savePresetBtn) {
      if (isValidCustom) {
        savePresetBtn.textContent = `+ Lưu mẫu này (${rawS} / ${rawB}p)`;
        savePresetBar.classList.remove('hidden');
      } else {
        savePresetBar.classList.add('hidden');
      }
    }
  }

  // Chuông 1: Học -> Giải lao (3 nốt trầm ấm đi xuống: G5 -> E5 -> C5)
  function playBreakStartChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = [783.99, 659.25, 523.25];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.18;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.15, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.76);
      });
    } catch (e) {}
  }

  // Chuông 2: Giải lao -> Học (4 nốt sáng đi lên: C5 -> E5 -> G5 -> C6)
  function playStudyStartChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.11;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.48);
      });
    } catch (e) {}
  }

  function getBreakSuggestionText(mins) {
    if (mins <= 7) {
      return 'Nhắm mắt hoặc nhìn ra xa để thư giãn mắt, uống ngụm nước và không cầm điện thoại.';
    }
    if (mins <= 18) {
      return 'Đứng dậy đi lại vài phút, thả lỏng cổ vai gáy và hít thở sâu.';
    }
    return 'Rời khỏi bàn học, đi lại thư giãn rồi nhắm mắt nghỉ ngơi yên tĩnh.';
  }

  function formatMMSS(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function stopInterval() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function hideMiniDock() {
    isMinimized = false;
    if (miniDock) miniDock.classList.add('hidden');
    document.body.classList.remove('has-mini-timer');
  }

  function minimizeToDock() {
    if (intervalId === null) return;
    isMinimized = true;
    backdrop.classList.add('hidden');
    if (miniDock) {
      miniDock.classList.remove('hidden');
      document.body.classList.add('has-mini-timer');
    }
    renderCountdown();
  }

  function expandFromDock() {
    hideMiniDock();
    backdrop.classList.remove('hidden');
  }

  function toggleMinimize() {
    if (intervalId === null) return;
    if (isMinimized) {
      expandFromDock();
    } else if (!backdrop.classList.contains('hidden') && !countdownView.classList.contains('hidden')) {
      minimizeToDock();
    }
  }

  function backToSetup() {
    stopInterval();
    hideMiniDock();
    isPaused = false;
    renderPresetsAndSync();
    backdrop.classList.remove('hidden');
    countdownView.classList.add('hidden');
    setupView.classList.remove('hidden');
    popup.classList.remove('state-study', 'state-break');
    breakSuggestionEl.classList.add('hidden');
  }

  function openPopup() {
    closeCalendarPopover();
    closeShortcutPopover();
    if (intervalId !== null && isMinimized) {
      expandFromDock();
      return;
    }
    renderPresetsAndSync();
    backdrop.classList.remove('hidden');
  }

  function closePopup() {
    stopInterval();
    hideMiniDock();
    backdrop.classList.add('hidden');
    isPaused = false;
    countdownView.classList.add('hidden');
    setupView.classList.remove('hidden');
    popup.classList.remove('state-study', 'state-break');
    breakSuggestionEl.classList.add('hidden');
  }

  function renderCountdown() {
    const formatted = formatMMSS(remainingSec);
    bigClock.textContent = formatted;
    if (miniClockEl) miniClockEl.textContent = formatted;
    const pct = totalPhaseSec > 0 ? (remainingSec / totalPhaseSec) * 100 : 0;
    progressFill.style.width = `${pct}%`;
  }

  function enterCountdownPhase(targetPhase) {
    phase = targetPhase;
    totalPhaseSec = phase === 'study' ? studyDurationSec : breakDurationSec;
    remainingSec = totalPhaseSec;
    isPaused = false;
    pauseBtn.textContent = '⏸';
    if (miniPauseBtn) miniPauseBtn.textContent = '⏸';

    const stateClass = phase === 'study' ? 'state-study' : 'state-break';
    const phaseLabel = phase === 'study' ? 'Đang học' : 'Giải lao';

    setupView.classList.add('hidden');
    countdownView.classList.remove('hidden');
    popup.classList.remove('state-study', 'state-break');
    popup.classList.add(stateClass);
    phasePill.textContent = phaseLabel;

    if (miniDock) {
      miniDock.classList.remove('state-study', 'state-break');
      miniDock.classList.add(stateClass);
    }
    if (miniPhaseEl) miniPhaseEl.textContent = phaseLabel;

    if (phase === 'break' && showTipCheckbox.checked) {
      breakSuggestionEl.textContent = getBreakSuggestionText(configuredBreakMins);
      breakSuggestionEl.classList.remove('hidden');
    } else {
      breakSuggestionEl.classList.add('hidden');
    }

    renderCountdown();
    stopInterval();
    intervalId = setInterval(() => {
      if (isPaused) return;
      if (remainingSec > 0) {
        remainingSec -= 1;
        renderCountdown();
      } else if (phase === 'study') {
        playBreakStartChime();
        enterCountdownPhase('break');
      } else {
        playStudyStartChime();
        if (autoLoopCheckbox.checked) {
          enterCountdownPhase('study');
        } else {
          stopInterval();
          backToSetup();
        }
      }
    }, 1000);
  }

  function startFromSetup() {
    const { study: sMins, break: bMins } = getClampedInputs();
    studyInput.value = sMins;
    breakInput.value = bMins;
    savePrefs();

    studyDurationSec = sMins * 60;
    breakDurationSec = bMins * 60;
    configuredBreakMins = bMins;
    enterCountdownPhase('study');
  }

  function togglePause() {
    isPaused = !isPaused;
    const icon = isPaused ? '▶' : '⏸';
    pauseBtn.textContent = icon;
    if (miniPauseBtn) miniPauseBtn.textContent = icon;
  }

  openBtn.addEventListener('click', openPopup);
  closeSetupBtn.addEventListener('click', closePopup);
  closeRunBtn.addEventListener('click', closePopup);
  if (minimizeBtn) minimizeBtn.addEventListener('click', minimizeToDock);
  backBtn.addEventListener('click', backToSetup);
  pauseBtn.addEventListener('click', togglePause);
  startBtn.addEventListener('click', startFromSetup);

  if (miniExpandArea) miniExpandArea.addEventListener('click', expandFromDock);
  if (miniExpandBtn) miniExpandBtn.addEventListener('click', expandFromDock);
  if (miniPauseBtn) miniPauseBtn.addEventListener('click', togglePause);
  if (miniCloseBtn) miniCloseBtn.addEventListener('click', closePopup);

  if (toggleGuideBtn && guideDrawer) {
    toggleGuideBtn.addEventListener('click', () => {
      const isHidden = guideDrawer.classList.toggle('hidden');
      toggleGuideBtn.classList.toggle('active', !isHidden);
      toggleGuideBtn.setAttribute('aria-expanded', String(!isHidden));
    });
  }

  if (savePresetBtn) {
    savePresetBtn.addEventListener('click', () => {
      const { study, break: brk } = getClampedInputs();
      studyInput.value = study;
      breakInput.value = brk;

      if (!presets.some((p) => p.study === study && p.break === brk)) {
        presets.push({
          id: `custom-${crypto.randomUUID()}`,
          study,
          break: brk,
          isDefault: false
        });
        savePresets();
      }
      savePrefs();
      renderPresetsAndSync();
    });
  }

  if (restoreDefaultsBtn) {
    restoreDefaultsBtn.addEventListener('click', () => {
      const missingDefaults = DEFAULT_PRESETS.filter(
        (def) => !presets.some((p) => p.study === def.study && p.break === def.break)
      );
      if (missingDefaults.length > 0) {
        presets = [...missingDefaults.map((d) => ({ ...d })), ...presets];
        savePresets();
        renderPresetsAndSync();
      }
    });
  }

  studyInput.addEventListener('input', () => { renderPresetsAndSync(); savePrefs(); });
  breakInput.addEventListener('input', () => { renderPresetsAndSync(); savePrefs(); });
  showTipCheckbox.addEventListener('change', savePrefs);
  autoLoopCheckbox.addEventListener('change', savePrefs);

  document.addEventListener('keydown', (e) => {
    const isBackdropOpen = !backdrop.classList.contains('hidden');

    if (isBackdropOpen) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePopup();
      } else if (e.code === 'Space' && !countdownView.classList.contains('hidden')) {
        e.preventDefault();
        togglePause();
      } else if (e.key.toLowerCase() === 'm' && !countdownView.classList.contains('hidden')) {
        e.preventDefault();
        toggleMinimize();
      }
      return;
    }

    if (intervalId !== null && isMinimized && e.key.toLowerCase() === 'm') {
      const tag = document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      e.preventDefault();
      toggleMinimize();
    }
  });

  renderPresetsAndSync();
})();

// Phím tắt D (Hằng ngày), N (Việc mới), E (Sự kiện mới), Esc (đóng bảng chọn) và Ctrl + Z (Hoàn tác)
document.addEventListener('keydown', (e) => {
  const timerBackdrop = document.getElementById('timer-backdrop');
  if (timerBackdrop && !timerBackdrop.classList.contains('hidden')) return;

  if (e.key === 'Escape') {
    let closedAny = false;
    if (!calendarPopover.classList.contains('hidden')) {
      closeCalendarPopover();
      closedAny = true;
    }
    if (shortcutPopover && !shortcutPopover.classList.contains('hidden')) {
      closeShortcutPopover();
      closedAny = true;
    }
    if (closedAny) {
      e.preventDefault();
      return;
    }
  }

  const tag = document.activeElement.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.altKey) return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undoLastAction();
    return;
  }

  if (e.ctrlKey || e.metaKey) return;

  const key = e.key.toLowerCase();
  if (key === 'n') {
    e.preventDefault();
    closeShortcutPopover();
    switchComposerMode('task');
    taskTitleInput.focus();
  } else if (key === 'e') {
    e.preventDefault();
    closeShortcutPopover();
    switchComposerMode('event');
    taskTitleInput.focus();
  } else if (key === 'd') {
    e.preventDefault();
    closeShortcutPopover();
    dailyTitleInput.focus();
  }
});

// Tự động cập nhật đếm ngược, chuyển sự kiện quá 24h & dọn mục quá 30 ngày
setInterval(() => {
  const latestDay = getTodayKey();
  if (latestDay !== currentDayKey) {
    currentDayKey = latestDay;
    syncDailySnapshotAndReminder();
    renderYesterdayReminder();
    renderDaily();
  }

  const movedPastEvents = archiveExpiredEvents();

  if (!editingItemId && !taskList.querySelector('.inline-edit-input')) {
    renderTasks();
  }

  const prevCompletedCount = completedTasks.length;
  const prevPastEventsCount = pastEvents.length;
  completedTasks = purgeExpiredCompletedTasks(completedTasks);
  pastEvents = purgeExpiredPastEvents(pastEvents);

  if (
    movedPastEvents ||
    completedTasks.length !== prevCompletedCount ||
    pastEvents.length !== prevPastEventsCount
  ) {
    renderArchivePanels();
  }
}, 30000);

// Khởi chạy lần đầu
archiveExpiredEvents();
syncDailySnapshotAndReminder();
renderYesterdayReminder();
renderDaily();
renderTasks();
renderArchivePanels();