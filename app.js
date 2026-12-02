const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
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

// Sắp xếp: Cao -> Trung bình -> Thấp; cùng mức ưu tiên thì việc có hạn gần hơn xếp trước
function sortTasks(list) {
  return [...list].sort((a, b) => {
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

// Tính đếm ngược 4 nấc: > 3 ngày (# năm # tháng # ngày) -> <= 3 ngày (Vàng hổ phách) -> <= 36 giờ (Đỏ) -> Quá hạn
function getCountdownInfo(dueDateStr) {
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
    second = (hh === 23 && mm === 59) ? 59 : 0;
  }

  const target = new Date(y, m - 1, d, hour, minute, second);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();

  const formattedDate = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const formattedTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  const tooltip = hasTime
    ? `Hạn: ${formattedDate} lúc ${formattedTime}`
    : `Ngày: ${formattedDate} (23:59)`;

  // Nấc 4: Quá hạn
  if (diffMs <= 0) {
    const overdueHours = Math.floor(Math.abs(diffMs) / HOUR_MS);
    const text =
      overdueHours < 24
        ? `Quá hạn ${Math.max(1, overdueHours)} giờ`
        : `Quá hạn ${Math.floor(overdueHours / 24)} ngày`;
    return { text, className: 'countdown-overdue', tooltip };
  }

  // Nấc 3: <= 36 giờ -> Đếm theo giờ / phút, màu đỏ phát sáng
  if (diffMs <= URGENT_HOURS_THRESHOLD_MS) {
    const totalMinutes = Math.ceil(diffMs / (60 * 1000));
    if (totalMinutes < 60) {
      return {
        text: `Còn ${Math.max(1, totalMinutes)} phút`,
        className: 'countdown-urgent',
        tooltip
      };
    }
    const hoursLeft = Math.ceil(diffMs / HOUR_MS);
    return {
      text: `Còn ${hoursLeft} giờ`,
      className: 'countdown-urgent',
      tooltip
    };
  }

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const targetMidnight = new Date(y, m - 1, d);
  const diffDays = Math.round((targetMidnight - todayMidnight) / (24 * HOUR_MS));

  // Nấc 2: <= 3 ngày (và > 36 giờ) -> Còn # ngày, màu vàng hổ phách Sắc độ 1
  if (diffDays <= 3) {
    return {
      text: `Còn ${diffDays} ngày`,
      className: 'countdown-warning',
      tooltip
    };
  }

  // Nấc 1: > 3 ngày -> Còn # năm # tháng # ngày (ẩn số 0)
  const { years, months, days } = diffCalendarYMD(todayMidnight, targetMidnight);
  return {
    text: formatYMDCountdown(years, months, days),
    className: 'countdown-normal',
    tooltip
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

// Trạng thái ứng dụng
let dailyTasks = Storage.getDailyTasks();
let tasks = sortTasks(Storage.getTasks().filter((t) => !t.completed));
let completedTasks = purgeExpiredCompletedTasks(Storage.getCompletedTasks());
let currentDayKey = getTodayKey();
let undoStack = [];
let toastTimer = null;
let isCompletedExpanded = false;
let draggedDailyId = null;

// DOM Elements
const yesterdayReminderEl = document.getElementById('yesterday-reminder');
const dailyProgress = document.getElementById('daily-progress');
const dailyForm = document.getElementById('daily-form');
const dailyTitleInput = document.getElementById('daily-title');
const dailyList = document.getElementById('daily-list');

const taskCount = document.getElementById('task-count');
const taskForm = document.getElementById('task-form');
const taskTitleInput = document.getElementById('task-title');
const dateInputGroup = document.getElementById('date-input-group');
const dateDayInput = document.getElementById('date-day');
const dateMonthInput = document.getElementById('date-month');
const dateYearInput = document.getElementById('date-year');
const dateHourInput = document.getElementById('date-hour');
const dateMinuteInput = document.getElementById('date-minute');
const datePickerBtn = document.getElementById('date-picker-btn');
const taskDueDateNative = document.getElementById('task-due-date-native');
const taskPrioritySelect = document.getElementById('task-priority');
const composerErrorEl = document.getElementById('composer-error');
const taskList = document.getElementById('task-list');

const completedToggleBtn = document.getElementById('completed-toggle');
const completedChevron = document.getElementById('completed-chevron');
const completedCountEl = document.getElementById('completed-count');
const completedPanel = document.getElementById('completed-panel');
const completedList = document.getElementById('completed-list');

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
  taskDueDateNative.value = '';
  clearComposerError();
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

function syncNativePickerFromSegments() {
  const d = dateDayInput.value.padStart(2, '0');
  const m = dateMonthInput.value.padStart(2, '0');
  const y = dateYearInput.value;
  if (dateDayInput.value && dateMonthInput.value && y.length === 4) {
    taskDueDateNative.value = `${y}-${m}-${d}`;
  } else {
    taskDueDateNative.value = '';
  }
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
  syncNativePickerFromSegments();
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

// Kiểm tra toàn bộ khi bấm "+ Thêm việc"
function validateSegmentedDateTimeOnSubmit() {
  const dRaw = dateDayInput.value.trim();
  const mRaw = dateMonthInput.value.trim();
  const yRaw = dateYearInput.value.trim();
  const hRaw = dateHourInput.value.trim();
  const minRaw = dateMinuteInput.value.trim();

  if (!dRaw && !mRaw && !yRaw && !hRaw && !minRaw) {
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

  // Xử lý giờ phút nếu có nhập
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
  syncNativePickerFromSegments();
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
    syncNativePickerFromSegments();
    validateDayNow();
  }
});

// Ngăn Tháng (mm)
dateMonthInput.addEventListener('input', () => {
  clearComposerError();
  dateMonthInput.value = dateMonthInput.value.replace(/\D/g, '').slice(0, 2);
  syncNativePickerFromSegments();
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
    syncNativePickerFromSegments();
    validateMonthNow();
  }
});

// Ngăn Năm (yyyy) — giới hạn 10 năm tính từ năm hiện tại
dateYearInput.addEventListener('input', () => {
  clearComposerError();
  dateYearInput.value = dateYearInput.value.replace(/\D/g, '').slice(0, 4);
  syncNativePickerFromSegments();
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
    validateHourNow();
  }
});

// Ngăn Phút (mm)
dateMinuteInput.addEventListener('input', () => {
  clearComposerError();
  dateMinuteInput.value = dateMinuteInput.value.replace(/\D/g, '').slice(0, 2);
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
    validateMinuteNow();
  }
});

// Bấm vào vùng trống trên khung ngày giờ sẽ tự focus vào ô đang thiếu
dateInputGroup.addEventListener('click', (e) => {
  if (
    e.target === dateInputGroup ||
    e.target.classList.contains('date-sep') ||
    e.target.classList.contains('time-dot')
  ) {
    if (!dateDayInput.value) dateDayInput.focus();
    else if (!dateMonthInput.value) dateMonthInput.focus();
    else if (!dateYearInput.value) dateYearInput.focus();
    else if (!dateHourInput.value) dateHourInput.focus();
    else dateMinuteInput.focus();
  }
});

// Mở lịch chọn ngày khi bấm biểu tượng lịch (đồng bộ giới hạn 10 năm)
datePickerBtn.onclick = () => {
  const maxYear = new Date().getFullYear() + MAX_FUTURE_YEARS;
  taskDueDateNative.min = getTodayKey();
  taskDueDateNative.max = `${maxYear}-12-31`;
  if (typeof taskDueDateNative.showPicker === 'function') {
    taskDueDateNative.showPicker();
  } else {
    taskDueDateNative.click();
  }
};

// Đồng bộ ngày chọn từ lịch vào 3 ngăn dd / mm / yyyy
taskDueDateNative.addEventListener('change', () => {
  clearComposerError();
  if (taskDueDateNative.value) {
    const [y, m, d] = taskDueDateNative.value.split('-');
    dateDayInput.value = d;
    dateMonthInput.value = m;
    dateYearInput.value = y;
    checkFullDateTimeIfComplete(dateYearInput);
  } else {
    clearDateSegments();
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

// Kích hoạt chế độ sửa trực tiếp khi double-click vào tên việc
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

  if (last.type === 'complete') {
    completedTasks = completedTasks.filter((t) => t.id !== last.task.id);
    Storage.saveCompletedTasks(completedTasks);
  }

  const restoredTask = { ...last.task };
  delete restoredTask.completedAt;

  tasks.splice(Math.min(last.index, tasks.length), 0, restoredTask);
  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);

  renderTasks();
  renderCompletedTasks();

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

// Render danh sách việc cần làm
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

  tasks.forEach((task) => {
    const li = document.createElement('li');
    li.className = 'task-item';

    const left = document.createElement('div');
    left.className = 'item-left';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = false;
    checkbox.onchange = () => completeAndArchiveTask(task.id, li);

    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = task.title;
    title.title = 'Nhấp đúp để sửa';
    title.ondblclick = () => {
      startInlineEdit(
        title,
        task.title,
        (newTitle) => updateTaskTitle(task.id, newTitle),
        () => renderTasks()
      );
    };

    left.append(checkbox, title);

    const tags = document.createElement('div');
    tags.className = 'task-tags';

    if (task.dueDate) {
      const countdown = getCountdownInfo(task.dueDate);
      const dBadge = document.createElement('span');
      dBadge.className = `badge badge-countdown ${countdown.className}`;
      dBadge.textContent = countdown.text;
      dBadge.title = countdown.tooltip;
      tags.appendChild(dBadge);
    }

    const pBadge = document.createElement('span');
    pBadge.className = `badge badge-${task.priority}`;
    pBadge.textContent = PRIORITY_LABELS[task.priority] || 'Trung bình';
    tags.appendChild(pBadge);

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '×';
    delBtn.title = 'Xóa việc';
    delBtn.onclick = () => deleteActiveTask(task.id);

    li.append(left, tags, delBtn);
    taskList.appendChild(li);
  });
}

// Render ngăn Đã hoàn thành
function renderCompletedTasks() {
  completedCountEl.textContent = completedTasks.length;
  completedChevron.textContent = isCompletedExpanded ? '▾' : '▸';
  completedToggleBtn.setAttribute('aria-expanded', String(isCompletedExpanded));
  completedPanel.classList.toggle('hidden', !isCompletedExpanded);

  completedList.innerHTML = '';

  if (completedTasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'completed-empty';
    empty.textContent = 'Chưa có việc nào hoàn thành.';
    completedList.appendChild(empty);
    return;
  }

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

completedToggleBtn.onclick = () => {
  isCompletedExpanded = !isCompletedExpanded;
  renderCompletedTasks();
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

// Thao tác Việc cần làm
taskForm.onsubmit = (e) => {
  e.preventDefault();
  const title = taskTitleInput.value.trim();
  if (!title) {
    taskTitleInput.focus();
    return;
  }

  const parsedDateTime = validateSegmentedDateTimeOnSubmit();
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

  tasks.unshift({
    id: crypto.randomUUID(),
    title,
    dueDate: parsedDateTime.dueValue,
    priority: taskPrioritySelect.value,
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

// Tích hoàn thành -> trượt vào ngăn Đã hoàn thành
function completeAndArchiveTask(id, listItemEl) {
  listItemEl.classList.add('completing');
  setTimeout(() => {
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return;

    const [completed] = tasks.splice(index, 1);
    const archivedItem = {
      ...completed,
      completedAt: new Date().toISOString()
    };

    completedTasks.unshift(archivedItem);
    undoStack.push({ type: 'complete', task: archivedItem, index });

    Storage.saveTasks(tasks);
    Storage.saveCompletedTasks(completedTasks);
    renderTasks();
    renderCompletedTasks();
    showUndoToast('Đã hoàn thành');
  }, 280);
}

// Xóa bỏ việc đang làm (không đưa vào Đã hoàn thành)
function deleteActiveTask(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const [removed] = tasks.splice(index, 1);
  undoStack.push({ type: 'delete', task: removed, index });

  Storage.saveTasks(tasks);
  renderTasks();
  showUndoToast('Đã xóa việc');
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
  renderCompletedTasks();
  renderTasks();
}

function permanentlyDeleteCompletedTask(id) {
  completedTasks = completedTasks.filter((t) => t.id !== id);
  Storage.saveCompletedTasks(completedTasks);
  renderCompletedTasks();
}

// ================= POP-UP TIMER HỌC & GIẢI LAO =================
(function initFocusTimer() {
  const PREFS_KEY = 'ff_focus_timer_prefs_v1';

  const openBtn = document.getElementById('open-timer-btn');
  const backdrop = document.getElementById('timer-backdrop');
  if (!openBtn || !backdrop) return;

  const popup = document.getElementById('timer-popup');
  const setupView = document.getElementById('timer-setup-view');
  const countdownView = document.getElementById('timer-countdown-view');
  const closeSetupBtn = document.getElementById('timer-close-setup');
  const closeRunBtn = document.getElementById('timer-close-run');
  const backBtn = document.getElementById('timer-back-btn');
  const pauseBtn = document.getElementById('timer-pause-btn');
  const startBtn = document.getElementById('timer-start-btn');

  const studyInput = document.getElementById('timer-study-mins');
  const breakInput = document.getElementById('timer-break-mins');
  const showTipCheckbox = document.getElementById('timer-show-break-tip');
  const autoLoopCheckbox = document.getElementById('timer-auto-loop');

  const phasePill = document.getElementById('timer-phase-pill');
  const bigClock = document.getElementById('timer-big-clock');
  const breakSuggestionEl = document.getElementById('timer-break-suggestion');
  const progressFill = document.getElementById('timer-progress-fill');
  const presetBtns = document.querySelectorAll('.timer-preset-btn');

  let studyDurationSec = 25 * 60;
  let breakDurationSec = 5 * 60;
  let configuredBreakMins = 5;
  let phase = 'study'; // 'study' | 'break'
  let totalPhaseSec = studyDurationSec;
  let remainingSec = totalPhaseSec;
  let intervalId = null;
  let isPaused = false;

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

  function syncPresetHighlight() {
    const s = Number(studyInput.value);
    const b = Number(breakInput.value);
    const presets = [
      { id: '25', s: 25, b: 5 },
      { id: '52', s: 52, b: 17 },
      { id: '90', s: 90, b: 20 }
    ];
    presets.forEach((item) => {
      const matched = (s === item.s && b === item.b);
      const btn = document.getElementById(`timer-preset-${item.id}`);
      const note = document.getElementById(`timer-note-${item.id}`);
      if (btn) btn.classList.toggle('active', matched);
      if (note) note.classList.toggle('active', matched);
    });
  }

  function stopInterval() {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function backToSetup() {
    stopInterval();
    isPaused = false;
    countdownView.classList.add('hidden');
    setupView.classList.remove('hidden');
    popup.classList.remove('state-study', 'state-break');
    breakSuggestionEl.classList.add('hidden');
  }

  function openPopup() {
    syncPresetHighlight();
    backdrop.classList.remove('hidden');
  }

  function closePopup() {
    stopInterval();
    backdrop.classList.add('hidden');
    backToSetup();
  }

  function renderCountdown() {
    bigClock.textContent = formatMMSS(remainingSec);
    const pct = totalPhaseSec > 0 ? (remainingSec / totalPhaseSec) * 100 : 0;
    progressFill.style.width = `${pct}%`;
  }

  function enterCountdownPhase(targetPhase) {
    phase = targetPhase;
    totalPhaseSec = phase === 'study' ? studyDurationSec : breakDurationSec;
    remainingSec = totalPhaseSec;
    isPaused = false;
    pauseBtn.textContent = '⏸';

    setupView.classList.add('hidden');
    countdownView.classList.remove('hidden');
    popup.classList.remove('state-study', 'state-break');
    popup.classList.add(phase === 'study' ? 'state-study' : 'state-break');

    phasePill.textContent = phase === 'study' ? 'Đang học' : 'Giải lao';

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
    const sMins = Math.min(180, Math.max(1, Number(studyInput.value) || 25));
    const bMins = Math.min(60, Math.max(1, Number(breakInput.value) || 5));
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
    pauseBtn.textContent = isPaused ? '▶' : '⏸';
  }

  openBtn.addEventListener('click', openPopup);
  closeSetupBtn.addEventListener('click', closePopup);
  closeRunBtn.addEventListener('click', closePopup);
  backBtn.addEventListener('click', backToSetup);
  pauseBtn.addEventListener('click', togglePause);
  startBtn.addEventListener('click', startFromSetup);

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      studyInput.value = btn.dataset.study;
      breakInput.value = btn.dataset.break;
      syncPresetHighlight();
      savePrefs();
    });
  });

  studyInput.addEventListener('input', () => { syncPresetHighlight(); savePrefs(); });
  breakInput.addEventListener('input', () => { syncPresetHighlight(); savePrefs(); });
  showTipCheckbox.addEventListener('change', savePrefs);
  autoLoopCheckbox.addEventListener('change', savePrefs);

  document.addEventListener('keydown', (e) => {
    if (backdrop.classList.contains('hidden')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closePopup();
    } else if (e.code === 'Space' && !countdownView.classList.contains('hidden')) {
      e.preventDefault();
      togglePause();
    }
  });

  syncPresetHighlight();
})();

// Phím tắt D (Hằng ngày), N (Việc mới) và Ctrl + Z (Hoàn tác)
document.addEventListener('keydown', (e) => {
  const timerBackdrop = document.getElementById('timer-backdrop');
  if (timerBackdrop && !timerBackdrop.classList.contains('hidden')) return;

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
    taskTitleInput.focus();
  } else if (key === 'd') {
    e.preventDefault();
    dailyTitleInput.focus();
  }
});

// Tự động cập nhật đếm ngược giờ/ngày khi qua phút/ngày mới & dọn mục quá 30 ngày
setInterval(() => {
  const latestDay = getTodayKey();
  if (latestDay !== currentDayKey) {
    currentDayKey = latestDay;
    syncDailySnapshotAndReminder();
    renderYesterdayReminder();
    renderDaily();
  }

  if (!taskList.querySelector('.inline-edit-input')) {
    renderTasks();
  }

  const prevCount = completedTasks.length;
  completedTasks = purgeExpiredCompletedTasks(completedTasks);
  if (completedTasks.length !== prevCount) {
    renderCompletedTasks();
  }
}, 30000);

// Khởi chạy lần đầu
syncDailySnapshotAndReminder();
renderYesterdayReminder();
renderDaily();
renderTasks();
renderCompletedTasks();