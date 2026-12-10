const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const MAX_FUTURE_YEARS = 10;
const HOUR_MS = 60 * 60 * 1000;
const URGENT_HOURS_THRESHOLD_MS = 36 * HOUR_MS;

const WD_ORDER = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const JS_DAY_TO_WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const JS_DAY_TO_LABEL = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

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
  },
  getEventSortMode() {
    return localStorage.getItem('ff_event_sort_mode') || 'deadline';
  },
  saveEventSortMode(mode) {
    localStorage.setItem('ff_event_sort_mode', mode);
  },
  getTaskSortMode() {
    return localStorage.getItem('ff_task_sort_mode') || 'priority';
  },
  saveTaskSortMode(mode) {
    localStorage.setItem('ff_task_sort_mode', mode);
  },
  getEventGroupOrder() {
    return JSON.parse(localStorage.getItem('ff_event_group_order') || '[]');
  },
  saveEventGroupOrder(order) {
    localStorage.setItem('ff_event_group_order', JSON.stringify(order));
  },
  getTaskGroupOrder() {
    return JSON.parse(localStorage.getItem('ff_task_group_order') || '[]');
  },
  saveTaskGroupOrder(order) {
    localStorage.setItem('ff_task_group_order', JSON.stringify(order));
  },
  getReadNotifications() {
    return JSON.parse(localStorage.getItem('ff_read_notifications') || '[]');
  },
  saveReadNotifications(keys) {
    localStorage.setItem('ff_read_notifications', JSON.stringify(keys));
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

const NEXT_PRIORITY = {
  P1: 'P2',
  P2: 'P3',
  P3: 'P1'
};

// Bảng màu nhận diện cho Nhóm việc làm & Nhóm sự kiện
const ITEM_GROUP_PALETTE = [
  { color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.14)', border: 'rgba(56, 189, 248, 0.38)' },
  { color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.14)', border: 'rgba(245, 158, 11, 0.38)' },
  { color: '#34D399', bg: 'rgba(52, 211, 153, 0.14)', border: 'rgba(52, 211, 153, 0.38)' },
  { color: '#FB7185', bg: 'rgba(251, 113, 133, 0.14)', border: 'rgba(251, 113, 133, 0.38)' },
  { color: '#818CF8', bg: 'rgba(129, 140, 248, 0.15)', border: 'rgba(129, 140, 248, 0.40)' },
  { color: '#FB923C', bg: 'rgba(251, 146, 60, 0.14)', border: 'rgba(251, 146, 60, 0.38)' },
  { color: '#2DD4BF', bg: 'rgba(45, 212, 191, 0.14)', border: 'rgba(45, 212, 191, 0.38)' }
];

function getItemGroupColor(groupName) {
  if (!groupName) return ITEM_GROUP_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < groupName.length; i++) {
    hash = (hash * 31 + groupName.charCodeAt(i)) >>> 0;
  }
  return ITEM_GROUP_PALETTE[hash % ITEM_GROUP_PALETTE.length];
}

// Chuẩn hóa chuỗi ngày giờ để sắp xếp (không có giờ mặc định cuối ngày 23:59)
function normalizeDueKey(dueDateStr) {
  return dueDateStr.includes('T') ? dueDateStr : `${dueDateStr}T23:59`;
}

// Trạng thái chế độ sắp xếp & bộ lọc nhóm
let eventSortMode = Storage.getEventSortMode(); // 'deadline' | 'custom'
let taskSortMode = Storage.getTaskSortMode(); // 'priority' | 'deadline' | 'custom'
let selectedEventGroup = 'ALL'; // 'ALL' | <tên nhóm sự kiện>
let selectedTaskGroup = 'ALL'; // 'ALL' | <tên nhóm việc cần làm>
let eventGroupOrder = Storage.getEventGroupOrder();
let taskGroupOrder = Storage.getTaskGroupOrder();
let draggedGroupName = null;
let draggedGroupKind = null; // 'event' | 'task'

function getOrderedGroupNames(groupNames, groupKind) {
  const savedOrder = groupKind === 'event' ? eventGroupOrder : taskGroupOrder;
  const activeSet = new Set(groupNames);
  const ordered = savedOrder.filter((name) => activeSet.has(name));
  groupNames.forEach((name) => {
    if (!ordered.includes(name)) {
      ordered.push(name);
    }
  });
  return ordered;
}

function saveGroupOrderByKind(groupKind, orderedNames) {
  if (groupKind === 'event') {
    eventGroupOrder = [...orderedNames];
    Storage.saveEventGroupOrder(eventGroupOrder);
  } else {
    taskGroupOrder = [...orderedNames];
    Storage.saveTaskGroupOrder(taskGroupOrder);
  }
}

// Sắp xếp toàn danh sách theo chế độ hiện tại
function sortTasks(list) {
  return [...list].sort((a, b) => {
    const aIsEvent = a.type === 'event';
    const bIsEvent = b.type === 'event';

    if (aIsEvent !== bIsEvent) {
      return aIsEvent ? -1 : 1;
    }

    // 1. Nhóm Sự kiện
    if (aIsEvent && bIsEvent) {
      if (eventSortMode === 'custom') {
        const orderDiff = (a.eventOrder ?? 0) - (b.eventOrder ?? 0);
        if (orderDiff !== 0) return orderDiff;
      }
      if (a.dueDate && b.dueDate) {
        return normalizeDueKey(a.dueDate).localeCompare(normalizeDueKey(b.dueDate));
      }
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return 0;
    }

    // 2. Nhóm Việc cần làm
    if (taskSortMode === 'custom') {
      const orderDiff = (a.manualOrder ?? 0) - (b.manualOrder ?? 0);
      if (orderDiff !== 0) return orderDiff;
    }

    const aHasDue = Boolean(a.dueDate);
    const bHasDue = Boolean(b.dueDate);

    if (taskSortMode === 'deadline') {
      if (aHasDue !== bHasDue) return aHasDue ? -1 : 1;
      if (aHasDue && bHasDue) {
        const dueDiff = normalizeDueKey(a.dueDate).localeCompare(normalizeDueKey(b.dueDate));
        if (dueDiff !== 0) return dueDiff;
        return (PRIORITY_WEIGHT[a.priority] || 2) - (PRIORITY_WEIGHT[b.priority] || 2);
      }
      const pDiff = (PRIORITY_WEIGHT[a.priority] || 2) - (PRIORITY_WEIGHT[b.priority] || 2);
      if (pDiff !== 0) return pDiff;
      return (a.manualOrder ?? 0) - (b.manualOrder ?? 0);
    }

    // Mặc định: Theo ưu tiên (Cao -> Trung bình -> Thấp; trong từng tầng: việc có hạn trước, việc không hạn sau)
    const pDiff = (PRIORITY_WEIGHT[a.priority] || 2) - (PRIORITY_WEIGHT[b.priority] || 2);
    if (pDiff !== 0) return pDiff;

    if (aHasDue !== bHasDue) return aHasDue ? -1 : 1;

    if (aHasDue && bHasDue) {
      return normalizeDueKey(a.dueDate).localeCompare(normalizeDueKey(b.dueDate));
    }
    return (a.manualOrder ?? 0) - (b.manualOrder ?? 0);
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

// Tính đếm ngược 5 cấp độ + trạng thái hết hạn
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

  // Hết hạn: Quá hạn / Đã diễn ra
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

  // Cấp 4: <= 36 giờ -> Đếm theo giờ / phút, màu đỏ san hô phát sáng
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

  // Cấp 3: <= 3 ngày (và > 36 giờ) -> Còn # ngày, màu vàng hổ phách
  if (diffDays <= 3) {
    return {
      text: `Còn ${diffDays} ngày`,
      className: 'countdown-warning',
      tooltip,
      exactText
    };
  }

  // Cấp 2: 4 - 7 ngày -> Còn # ngày, màu xanh ngọc Teal (#2DD4BF)
  if (diffDays <= 7) {
    return {
      text: `Còn ${diffDays} ngày`,
      className: 'countdown-upcoming',
      tooltip,
      exactText
    };
  }

  // Cấp 1: > 7 ngày -> Còn # năm # tháng # ngày (ẩn số 0)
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

function formatTodayPillLabel(dateObj = new Date()) {
  const d = String(dateObj.getDate()).padStart(2, '0');
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  return `${JS_DAY_TO_LABEL[dateObj.getDay()]} • ${d}/${m}`;
}

// Kiểm tra một mục định kỳ có rơi vào ngày dateObj hay không
function isRecurringScheduledForDate(item, dateObj = new Date()) {
  const freq = item.freq || 'daily';
  if (freq === 'daily') return true;
  if (freq === 'weekly') {
    const wd = JS_DAY_TO_WD[dateObj.getDay()];
    return Array.isArray(item.weekdays) && item.weekdays.includes(wd);
  }
  if (freq === 'monthly') {
    const md = dateObj.getDate();
    return Array.isArray(item.monthDays) && item.monthDays.includes(md);
  }
  return true;
}

function formatRecurringScheduleMeta(item) {
  const freq = item.freq || 'daily';
  if (freq === 'daily') {
    return { text: 'Hằng ngày', cls: 'sched-daily' };
  }
  if (freq === 'weekly') {
    const sorted = [...(item.weekdays || [])].sort(
      (a, b) => WD_ORDER.indexOf(a) - WD_ORDER.indexOf(b)
    );
    return { text: sorted.join(', ') || 'Hằng tuần', cls: 'sched-weekly' };
  }
  const days = [...(item.monthDays || [])]
    .sort((a, b) => a - b)
    .map((d) => String(d).padStart(2, '0'))
    .join(', ');
  return { text: days ? `Ngày ${days} hằng tháng` : 'Hằng tháng', cls: 'sched-monthly' };
}

// Âm báo nhẹ bằng Web Audio API khi có thông báo mới quan trọng
function playGentleNotificationChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [587.33, 880]; // D5 -> A5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.48);
    });
  } catch (e) {}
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

// Khởi tạo thứ tự mặc định cho dữ liệu cũ chưa có manualOrder / eventOrder
function hydrateOrders(list) {
  return list.map((item, idx) => ({
    ...item,
    eventOrder: typeof item.eventOrder === 'number' ? item.eventOrder : idx,
    manualOrder: typeof item.manualOrder === 'number' ? item.manualOrder : idx
  }));
}

// Trạng thái ứng dụng
let dailyTasks = Storage.getDailyTasks();
let tasks = sortTasks(hydrateOrders(Storage.getTasks().filter((t) => !t.completed)));
let completedTasks = purgeExpiredCompletedTasks(Storage.getCompletedTasks());
let pastEvents = purgeExpiredPastEvents(Storage.getPastEvents());
let readNotificationKeys = new Set(Storage.getReadNotifications());
let currentDayKey = getTodayKey();
let undoStack = [];
let toastTimer = null;
let activeArchiveTab = null; // null | 'completed' | 'pastEvents'
let draggedDailyId = null;
let draggedMainItemId = null;
let draggedMainItemKind = null; // 'event' | 'task'
let composerMode = 'task'; // 'task' | 'event'
let editingItemId = null;
let pendingEditNotice = null; // { id, message }
const expandedItemIds = new Set();
const expandedDailyIds = new Set();

// Trạng thái lịch định kỳ (4 tab: Hằng ngày / Hằng tuần / Hằng tháng / Tất cả)
let activeRecurringView = 'daily'; // 'daily' | 'weekly' | 'monthly' | 'all'
let recurringFreqMode = 'daily'; // 'daily' | 'weekly' | 'monthly'
const selectedMonthDays = new Set();
let initialNotifChimePlayedForDate = null;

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

// DOM Elements - Cột trái (Lịch định kỳ)
const sidebarDayPillEl = document.getElementById('sidebar-day-pill');
const yesterdayReminderEl = document.getElementById('yesterday-reminder');
const viewTabBtns = document.querySelectorAll('.view-tab-btn');
const countTodayEl = document.getElementById('count-today');
const countDailyEl = document.getElementById('count-daily');
const countWeeklyEl = document.getElementById('count-weekly');
const countMonthlyEl = document.getElementById('count-monthly');
const countAllEl = document.getElementById('count-all');

const dailyForm = document.getElementById('daily-form');
const dailyFormParent = dailyForm ? dailyForm.parentNode : null;
const dailyTitleInput =
  document.getElementById('daily-title') ||
  (dailyForm ? dailyForm.querySelector('input[type="text"]') : null);
let weeklyPickerEl =
  document.getElementById('weekly-picker') ||
  document.querySelector('.weekday-picker') ||
  document.querySelector('.weekly-picker');
let weekdayBtns = document.querySelectorAll('.wd-btn');
let monthlyPickerEl =
  document.getElementById('monthly-picker') ||
  document.querySelector('.monthday-picker') ||
  document.querySelector('.monthly-picker');
let monthdaySummaryEl =
  document.getElementById('monthday-summary') ||
  (monthlyPickerEl ? monthlyPickerEl.querySelector('.monthday-summary') : null);
let monthdayGridEl =
  document.getElementById('monthday-grid') ||
  (monthlyPickerEl ? monthlyPickerEl.querySelector('.monthday-grid') : null);
let monthdayQuickBtns = monthlyPickerEl
  ? monthlyPickerEl.querySelectorAll('.md-quick-btn')
  : [];
const monthDaysInput =
  document.getElementById('month-days-input') ||
  document.getElementById('daily-month-days') ||
  document.getElementById('month-days') ||
  (monthlyPickerEl ? monthlyPickerEl.querySelector('input') : null);
let recurringErrorEl =
  document.getElementById('recurring-error') ||
  document.getElementById('daily-error') ||
  document.querySelector('.recurring-error');
const dailyList = document.getElementById('daily-list');

// DOM Elements - Quả chuông thông báo kiểu Facebook
const notifTriggerBtn =
  document.getElementById('notif-panel-btn') ||
  document.getElementById('notif-trigger-btn') ||
  document.querySelector('.notif-trigger-btn');
const notifBadgeEl =
  document.getElementById('notif-badge') ||
  document.querySelector('.notif-badge');
const notifPopover =
  document.getElementById('notif-popover') ||
  document.querySelector('.notif-popover');
const notifMarkReadBtn =
  document.getElementById('notif-mark-read-btn') ||
  document.getElementById('notif-mark-all-read') ||
  document.querySelector('.notif-mark-read-btn');
const notifListEl =
  document.getElementById('notif-list') ||
  document.querySelector('.notif-list');

// DOM Elements - Cột phải
const shortcutPanelBtn = document.getElementById('shortcut-panel-btn');
const shortcutPopover = document.getElementById('shortcut-popover');

const taskCount = document.getElementById('task-count');
const taskForm = document.getElementById('task-form');
const modeTaskBtn = document.getElementById('mode-task-btn');
const modeEventBtn = document.getElementById('mode-event-btn');
const taskTitleInput = document.getElementById('task-title');
const itemGroupInput = document.getElementById('item-group-input');
const groupSuggestions = document.getElementById('group-suggestions');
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

// ================= ĐIỀU KHIỂN LỊCH ĐỊNH KỲ (HẰNG NGÀY / HẰNG TUẦN / HẰNG THÁNG) =================
const RECURRING_PLACEHOLDERS = {
  daily: 'Thêm việc hằng ngày...',
  weekly: 'Thêm việc hằng tuần...',
  monthly: 'Thêm việc hằng tháng...'
};

function normalizeWeekdayToken(btn) {
  const raw = (
    btn.dataset.wd ||
    btn.dataset.day ||
    btn.dataset.weekday ||
    btn.dataset.value ||
    btn.textContent ||
    ''
  )
    .trim()
    .toUpperCase();

  if (WD_ORDER.includes(raw)) return raw;
  if (raw === 'THỨ 2' || raw === 'THU 2' || raw === '2') return 'T2';
  if (raw === 'THỨ 3' || raw === 'THU 3' || raw === '3') return 'T3';
  if (raw === 'THỨ 4' || raw === 'THU 4' || raw === '4') return 'T4';
  if (raw === 'THỨ 5' || raw === 'THU 5' || raw === '5') return 'T5';
  if (raw === 'THỨ 6' || raw === 'THU 6' || raw === '6') return 'T6';
  if (raw === 'THỨ 7' || raw === 'THU 7' || raw === '7') return 'T7';
  if (raw === 'CHỦ NHẬT' || raw === 'CHU NHAT' || raw === '8') return 'CN';
  return '';
}

function resolveRecurringViewFromBtn(btn) {
  const explicit = (btn.dataset.view || btn.dataset.freq || btn.dataset.filter || '')
    .trim()
    .toLowerCase();
  if (['today', 'daily', 'weekly', 'monthly', 'all'].includes(explicit)) {
    return explicit;
  }
  const label = (btn.textContent || '').trim().toLowerCase();
  if (label.includes('hôm nay') || label.includes('hom nay')) return 'today';
  if (label.includes('hằng ngày') || label.includes('hang ngay')) return 'daily';
  if (label.includes('hằng tuần') || label.includes('hang tuan')) return 'weekly';
  if (label.includes('hằng tháng') || label.includes('hang thang')) return 'monthly';
  if (label.includes('tất cả') || label.includes('tat ca')) return 'all';
  return 'daily';
}

// Gỡ bỏ vĩnh viễn thanh chọn tần suất thừa và dựng bộ chọn thứ / ngày trong tháng
function initRecurringControls() {
  if (!dailyForm) return;
  dailyForm.style.flexWrap = 'wrap';

  // Xóa hẳn cụm nút tần suất lặp lại thừa bên trong form nhập liệu
  const legacyFreqSwitcher = dailyForm.querySelector('.freq-switcher');
  if (legacyFreqSwitcher) {
    legacyFreqSwitcher.remove();
  }

  if (!weeklyPickerEl) {
    const wPicker = document.createElement('div');
    wPicker.id = 'weekly-picker';
    wPicker.className = 'weekday-picker hidden';
    wPicker.setAttribute('role', 'group');
    wPicker.setAttribute('aria-label', 'Chọn thứ trong tuần');

    WD_ORDER.forEach((wd) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wd-btn';
      btn.dataset.wd = wd;
      btn.textContent = wd;
      wPicker.appendChild(btn);
    });

    weeklyPickerEl = wPicker;
    weekdayBtns = wPicker.querySelectorAll('.wd-btn');
  }
  weeklyPickerEl.style.width = '100%';
  dailyForm.appendChild(weeklyPickerEl);

  if (!monthlyPickerEl) {
    const mPicker = document.createElement('div');
    mPicker.id = 'monthly-picker';
    mPicker.className = 'monthday-picker hidden';

    const header = document.createElement('div');
    header.className = 'monthday-header';

    const summary = document.createElement('span');
    summary.id = 'monthday-summary';
    summary.className = 'monthday-summary';
    summary.textContent = 'Chưa chọn ngày nào';

    const quickWrap = document.createElement('div');
    quickWrap.className = 'monthday-quick';

    const clearAllBtn = document.createElement('button');
    clearAllBtn.type = 'button';
    clearAllBtn.className = 'md-quick-btn';
    clearAllBtn.dataset.action = 'clear';
    clearAllBtn.textContent = 'Bỏ chọn tất cả';
    quickWrap.appendChild(clearAllBtn);

    header.append(summary, quickWrap);

    const grid = document.createElement('div');
    grid.id = 'monthday-grid';
    grid.className = 'monthday-grid';

    mPicker.append(header, grid);

    monthlyPickerEl = mPicker;
    monthdaySummaryEl = summary;
    monthdayGridEl = grid;
    monthdayQuickBtns = mPicker.querySelectorAll('.md-quick-btn');
  }
  monthlyPickerEl.style.width = '100%';
  dailyForm.appendChild(monthlyPickerEl);
}

initRecurringControls();

function initRecurringLegendAndStyles() {
  if (!document.getElementById('ff-recurring-highlight-styles')) {
    const style = document.createElement('style');
    style.id = 'ff-recurring-highlight-styles';
    style.textContent = `
      .sidebar-day-meta-wrap {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 5px;
        flex-shrink: 0;
      }
      .recurring-header-legend {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        font-size: 11px;
        color: #8B949E;
        line-height: 1;
        user-select: none;
      }
      .recurring-legend-item {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .recurring-legend-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        display: inline-block;
      }
      .recurring-legend-dot.today {
        background: #34D399;
        box-shadow: 0 0 0 2px rgba(52, 211, 153, 0.22);
      }
      .recurring-legend-dot.tomorrow {
        background: #F59E0B;
        box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.22);
      }
      .sched-badge {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 3px;
      }
      .schedule-meta .sched-badge.sched-weekly,
      .schedule-meta .sched-badge.sched-monthly {
        background: transparent;
        border: none;
        padding: 0;
        border-radius: 0;
        color: #8B949E;
        font-weight: 500;
        font-size: 12px;
      }
      .sched-token {
        display: inline-flex;
        align-items: center;
        padding: 1px 6px;
        border-radius: 5px;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.4;
      }
      .sched-token.is-today {
        background: rgba(52, 211, 153, 0.16);
        color: #6EE7B7;
        border: 1px solid rgba(52, 211, 153, 0.45);
      }
      .sched-token.is-tomorrow {
        background: rgba(245, 158, 11, 0.16);
        color: #FCD34D;
        border: 1px solid rgba(245, 158, 11, 0.45);
      }
    `;
    document.head.appendChild(style);
  }

  if (
    sidebarDayPillEl &&
    sidebarDayPillEl.parentNode &&
    !sidebarDayPillEl.closest('.sidebar-day-meta-wrap')
  ) {
    const wrap = document.createElement('div');
    wrap.className = 'sidebar-day-meta-wrap';
    sidebarDayPillEl.parentNode.insertBefore(wrap, sidebarDayPillEl);
    wrap.appendChild(sidebarDayPillEl);

    const legend = document.createElement('div');
    legend.className = 'recurring-header-legend';
    legend.setAttribute('aria-label', 'Chú thích màu lịch định kỳ');
    legend.innerHTML = `
      <span class="recurring-legend-item">
        <span class="recurring-legend-dot today"></span>Hôm nay
      </span>
      <span class="recurring-legend-item">
        <span class="recurring-legend-dot tomorrow"></span>Ngày mai
      </span>
    `;
    wrap.appendChild(legend);
  }
}

initRecurringLegendAndStyles();

function renderRecurringScheduleBadge(schedBadge, item, now = new Date()) {
  const freq = item.freq || 'daily';
  schedBadge.innerHTML = '';

  if (freq === 'daily') {
    schedBadge.textContent = 'Hằng ngày';
    return;
  }

  const todayWd = JS_DAY_TO_WD[now.getDay()];
  const todayMd = now.getDate();

  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowWd = JS_DAY_TO_WD[tomorrowDate.getDay()];
  const tomorrowMd = tomorrowDate.getDate();

  const appendToken = (label, status) => {
    if (!status) {
      schedBadge.appendChild(document.createTextNode(label));
      return;
    }
    const span = document.createElement('span');
    span.className = `sched-token ${status === 'today' ? 'is-today' : 'is-tomorrow'}`;
    span.textContent = label;
    span.title = status === 'today' ? 'Hôm nay' : 'Ngày mai';
    schedBadge.appendChild(span);
  };

  if (freq === 'weekly') {
    const sorted = [...(item.weekdays || [])].sort(
      (a, b) => WD_ORDER.indexOf(a) - WD_ORDER.indexOf(b)
    );
    if (sorted.length === 0) {
      schedBadge.textContent = 'Hằng tuần';
      return;
    }
    sorted.forEach((wd, idx) => {
      if (idx > 0) schedBadge.appendChild(document.createTextNode(', '));
      const status = wd === todayWd ? 'today' : wd === tomorrowWd ? 'tomorrow' : null;
      appendToken(wd, status);
    });
    return;
  }

  const days = [...(item.monthDays || [])].sort((a, b) => a - b);
  if (days.length === 0) {
    schedBadge.textContent = 'Hằng tháng';
    return;
  }

  days.forEach((d, idx) => {
    if (idx > 0) schedBadge.appendChild(document.createTextNode(', '));
    const label = String(d).padStart(2, '0');
    const status = d === todayMd ? 'today' : d === tomorrowMd ? 'tomorrow' : null;
    appendToken(label, status);
  });
}

function setActiveRecurringView(nextView) {
  activeRecurringView = nextView;
  viewTabBtns.forEach((b) => {
    const isActive = resolveRecurringViewFromBtn(b) === activeRecurringView;
    b.classList.toggle('active', isActive);
    b.setAttribute('aria-selected', String(isActive));
  });

  clearRecurringError();

  // Tab "Tất cả" chỉ dùng để xem tổng hợp: xóa hẳn form nhập liệu khỏi DOM
  if (activeRecurringView === 'all') {
    if (dailyForm && dailyForm.parentNode) {
      dailyForm.remove();
    }
    return;
  }

  // Các tab Hằng ngày / Hằng tuần / Hằng tháng: gắn lại form nhập liệu vào DOM
  if (dailyForm && !dailyForm.parentNode && dailyFormParent) {
    const insertAnchor =
      recurringErrorEl && recurringErrorEl.parentNode === dailyFormParent
        ? recurringErrorEl
        : dailyList;
    if (insertAnchor && insertAnchor.parentNode === dailyFormParent) {
      dailyFormParent.insertBefore(dailyForm, insertAnchor);
    } else {
      dailyFormParent.appendChild(dailyForm);
    }
  }

  if (
    activeRecurringView === 'daily' ||
    activeRecurringView === 'weekly' ||
    activeRecurringView === 'monthly'
  ) {
    setRecurringFreqMode(activeRecurringView);
  } else {
    setRecurringFreqMode(recurringFreqMode);
  }
}

function hasViewTab(viewKey) {
  return Array.from(viewTabBtns).some((b) => resolveRecurringViewFromBtn(b) === viewKey);
}

function ensureRecurringErrorElement() {
  if (recurringErrorEl) return recurringErrorEl;
  const parent = dailyFormParent || (dailyList ? dailyList.parentNode : null);
  if (!parent) return null;

  const div = document.createElement('div');
  div.id = 'recurring-error';
  div.className = 'recurring-error hidden';
  div.style.width = '100%';

  if (dailyList && dailyList.parentNode === parent) {
    parent.insertBefore(div, dailyList);
  } else {
    parent.appendChild(div);
  }
  recurringErrorEl = div;
  return recurringErrorEl;
}

function showRecurringError(msg) {
  const el = ensureRecurringErrorElement();
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
}

function clearRecurringError() {
  if (!recurringErrorEl) return;
  recurringErrorEl.textContent = '';
  recurringErrorEl.classList.add('hidden');
}

// Đồng bộ giao diện lưới chọn ngày trong tháng (1 - 31)
function syncMonthdayPickerUI() {
  if (monthdayGridEl) {
    monthdayGridEl.querySelectorAll('.md-day-btn').forEach((btn) => {
      const dayNum = Number(btn.dataset.day || btn.textContent.trim());
      btn.classList.toggle('selected', selectedMonthDays.has(dayNum));
    });
  }

  if (monthdaySummaryEl) {
    const sorted = Array.from(selectedMonthDays).sort((a, b) => a - b);
    if (sorted.length === 0) {
      monthdaySummaryEl.textContent = 'Chưa chọn ngày nào';
    } else {
      const formatted = sorted.map((d) => String(d).padStart(2, '0')).join(', ');
      monthdaySummaryEl.innerHTML = `Ngày: <strong>${formatted}</strong>`;
    }
  }
}

function initMonthdayGrid() {
  if (!monthdayGridEl) return;

  let dayButtons = monthdayGridEl.querySelectorAll('.md-day-btn');
  if (dayButtons.length === 0) {
    for (let d = 1; d <= 31; d++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'md-day-btn';
      btn.dataset.day = String(d);
      btn.textContent = String(d);
      monthdayGridEl.appendChild(btn);
    }
    dayButtons = monthdayGridEl.querySelectorAll('.md-day-btn');
  }

  dayButtons.forEach((btn) => {
    btn.type = 'button';
    const dayNum = Number(btn.dataset.day || btn.textContent.trim());
    btn.dataset.day = String(dayNum);
    if (btn.classList.contains('selected')) {
      selectedMonthDays.add(dayNum);
    }
    btn.onclick = (e) => {
      e.preventDefault();
      if (selectedMonthDays.has(dayNum)) {
        selectedMonthDays.delete(dayNum);
      } else {
        selectedMonthDays.add(dayNum);
      }
      clearRecurringError();
      syncMonthdayPickerUI();
    };
  });

  // Bỏ nút "Ngày 1", "Ngày 15" và chỉ giữ nút "Bỏ chọn tất cả"
  if (monthlyPickerEl) {
    const quickWrap = monthlyPickerEl.querySelector('.monthday-quick');
    const existingQuickBtns = Array.from(monthlyPickerEl.querySelectorAll('.md-quick-btn'));
    let clearBtn = null;

    existingQuickBtns.forEach((btn) => {
      const action = (btn.dataset.action || '').trim().toLowerCase();
      const label = (btn.textContent || '').trim().toLowerCase();

      if (
        action === 'clear' ||
        label === 'xóa' ||
        label === 'xoa' ||
        label.includes('bỏ chọn') ||
        label.includes('bo chon')
      ) {
        clearBtn = btn;
      } else {
        btn.remove();
      }
    });

    if (!clearBtn && quickWrap) {
      clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'md-quick-btn';
      quickWrap.appendChild(clearBtn);
    }

    if (clearBtn) {
      clearBtn.type = 'button';
      clearBtn.dataset.action = 'clear';
      delete clearBtn.dataset.day;
      clearBtn.textContent = 'Bỏ chọn tất cả';
    }

    monthdayQuickBtns = monthlyPickerEl.querySelectorAll('.md-quick-btn');
  }

  monthdayQuickBtns.forEach((btn) => {
    btn.type = 'button';
    btn.onclick = (e) => {
      e.preventDefault();
      clearRecurringError();
      selectedMonthDays.clear();
      if (monthDaysInput) monthDaysInput.value = '';
      syncMonthdayPickerUI();
    };
  });

  syncMonthdayPickerUI();
}

initMonthdayGrid();

function setRecurringFreqMode(mode) {
  recurringFreqMode = mode;
  if (dailyTitleInput) {
    dailyTitleInput.placeholder =
      RECURRING_PLACEHOLDERS[recurringFreqMode] || RECURRING_PLACEHOLDERS.daily;
  }
  if (weeklyPickerEl) {
    weeklyPickerEl.classList.toggle('hidden', recurringFreqMode !== 'weekly');
  }
  if (monthlyPickerEl) {
    monthlyPickerEl.classList.toggle('hidden', recurringFreqMode !== 'monthly');
  }
  clearRecurringError();
}

viewTabBtns.forEach((btn) => {
  btn.type = 'button';
  if (btn.classList.contains('active')) {
    activeRecurringView = resolveRecurringViewFromBtn(btn);
  }
  btn.onclick = () => {
    setActiveRecurringView(resolveRecurringViewFromBtn(btn));
    renderDaily();
  };
});

weekdayBtns.forEach((btn) => {
  btn.type = 'button';
  btn.onclick = (e) => {
    e.preventDefault();
    btn.classList.toggle('selected');
    clearRecurringError();
  };
});

if (dailyTitleInput) {
  dailyTitleInput.addEventListener('input', clearRecurringError);
}

if (monthDaysInput) {
  monthDaysInput.addEventListener('input', clearRecurringError);
  monthDaysInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitRecurringForm();
    }
  });
}

function submitRecurringForm() {
  if (activeRecurringView === 'all' || !dailyTitleInput) return;
  clearRecurringError();

  const title = dailyTitleInput.value.trim();
  if (!title) {
    showRecurringError('Vui lòng nhập tên việc định kỳ.');
    dailyTitleInput.focus();
    return;
  }

  const effectiveFreq = recurringFreqMode;

  let weekdays = [];
  let monthDays = [];

  if (effectiveFreq === 'weekly') {
    weekdays = Array.from(weekdayBtns)
      .filter((btn) => btn.classList.contains('selected'))
      .map((btn) => normalizeWeekdayToken(btn))
      .filter(Boolean);

    weekdays = Array.from(new Set(weekdays)).sort(
      (a, b) => WD_ORDER.indexOf(a) - WD_ORDER.indexOf(b)
    );

    if (weekdays.length === 0) {
      showRecurringError('Hãy chọn ít nhất 1 thứ trong tuần (VD: T3, T5).');
      return;
    }
  } else if (effectiveFreq === 'monthly') {
    const parsedDays = Array.from(selectedMonthDays);

    if (monthDaysInput && monthDaysInput.value.trim()) {
      const tokens = monthDaysInput.value
        .split(/[\s,;\/\-]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      for (const tok of tokens) {
        if (!/^\d{1,2}$/.test(tok)) {
          showRecurringError('Nhập ngày hợp lệ từ 1 đến 31 (VD: 1, 15).');
          monthDaysInput.focus();
          return;
        }
        const num = Number(tok);
        if (num < 1 || num > 31) {
          showRecurringError('Nhập ngày hợp lệ từ 1 đến 31 (VD: 1, 15).');
          monthDaysInput.focus();
          return;
        }
        if (!parsedDays.includes(num)) {
          parsedDays.push(num);
        }
      }
    }

    if (parsedDays.length === 0) {
      showRecurringError('Hãy chọn ít nhất 1 ngày trong tháng (1 – 31).');
      return;
    }

    monthDays = parsedDays.sort((a, b) => a - b);
  }

  const newItem = {
    id: crypto.randomUUID(),
    title,
    freq: effectiveFreq,
    weekdays,
    monthDays,
    lastCompletedDate: null
  };

  dailyTasks.push(newItem);
  Storage.saveDailyTasks(dailyTasks);
  syncDailySnapshotAndReminder();

  dailyTitleInput.value = '';
  if (effectiveFreq === 'weekly') {
    weekdayBtns.forEach((btn) => btn.classList.remove('selected'));
  } else if (effectiveFreq === 'monthly') {
    selectedMonthDays.clear();
    if (monthDaysInput) monthDaysInput.value = '';
    syncMonthdayPickerUI();
  }

  renderDaily();

  const addedEl = dailyList ? dailyList.querySelector(`[data-id="${newItem.id}"]`) : null;
  if (addedEl) {
    addedEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

if (dailyForm) {
  dailyForm.onsubmit = (e) => {
    e.preventDefault();
    submitRecurringForm();
  };
}

// ================= HỆ THỐNG THÔNG BÁO KIỂU FACEBOOK =================
function closeNotifPopover() {
  if (!notifPopover || notifPopover.classList.contains('hidden')) return;
  notifPopover.classList.add('hidden');
  if (notifTriggerBtn) {
    notifTriggerBtn.classList.remove('active');
    notifTriggerBtn.setAttribute('aria-expanded', 'false');
  }
}

function toggleNotifPopover() {
  if (!notifPopover) return;
  const isHidden = notifPopover.classList.contains('hidden');
  if (isHidden) {
    closeCalendarPopover();
    closeShortcutPopover();
    notifPopover.classList.remove('hidden');
    if (notifTriggerBtn) {
      notifTriggerBtn.classList.add('active');
      notifTriggerBtn.setAttribute('aria-expanded', 'true');
    }
  } else {
    closeNotifPopover();
  }
}

if (notifTriggerBtn) {
  notifTriggerBtn.onclick = (e) => {
    e.stopPropagation();
    toggleNotifPopover();
  };
}

function buildNotificationItems(now = new Date()) {
  const items = [];
  const todayKey = formatDateKey(now);
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowKey = formatDateKey(tomorrowDate);
  const tomorrowLabel = formatTodayPillLabel(tomorrowDate);

  // 1. Kiểm tra Việc cần làm & Sự kiện có ngày
  tasks.forEach((item) => {
    if (!item.dueDate) return;

    const isEvent = item.type === 'event';
    const targetMs = getDueTimestampMs(item.dueDate);
    const diffMs = targetMs - now.getTime();
    const countdown = getCountdownInfo(item.dueDate, isEvent);

    const [datePart] = item.dueDate.split('T');
    const [y, m, d] = datePart.split('-').map(Number);
    const targetMidnight = new Date(y, m - 1, d);
    const diffDays = Math.round((targetMidnight - todayMidnight) / (24 * HOUR_MS));

    if (diffMs <= 0) {
      if (!isEvent) {
        items.push({
          key: `main:${item.id}:overdue:${item.dueDate}`,
          priorityOrder: 1,
          sortTime: targetMs,
          level: 'urgent',
          tagClass: 'urgent',
          tagText: 'Quá hạn',
          title: item.title,
          metaText: `${countdown.text} • ${countdown.exactText}`,
          source: 'main',
          itemId: item.id,
          itemType: item.type
        });
      }
      return;
    }

    if (diffMs <= URGENT_HOURS_THRESHOLD_MS) {
      items.push({
        key: `main:${item.id}:urgent:${item.dueDate}`,
        priorityOrder: 1,
        sortTime: targetMs,
        level: 'urgent',
        tagClass: 'urgent',
        tagText: isEvent ? 'Sự kiện • ≤ 36h' : '≤ 36 giờ',
        title: item.title,
        metaText: `${countdown.text} • ${countdown.exactText}`,
        source: 'main',
        itemId: item.id,
        itemType: item.type
      });
      return;
    }

    if (diffDays <= 3) {
      items.push({
        key: `main:${item.id}:warning:${item.dueDate}`,
        priorityOrder: 2,
        sortTime: targetMs,
        level: 'warning',
        tagClass: 'warning',
        tagText: isEvent ? 'Sự kiện • ≤ 3 ngày' : '≤ 3 ngày',
        title: item.title,
        metaText: `${countdown.text} • ${countdown.exactText}`,
        source: 'main',
        itemId: item.id,
        itemType: item.type
      });
      return;
    }

    if (isEvent && diffDays <= 7) {
      items.push({
        key: `main:${item.id}:event:${item.dueDate}`,
        priorityOrder: 4,
        sortTime: targetMs,
        level: 'event',
        tagClass: 'event',
        tagText: 'Sự kiện',
        title: item.title,
        metaText: `${countdown.text} • ${countdown.exactText}`,
        source: 'main',
        itemId: item.id,
        itemType: 'event'
      });
    }
  });

  // 2. Kiểm tra Lịch định kỳ Hằng tuần / Hằng tháng (Hôm nay chưa xong & Ngày mai)
  dailyTasks.forEach((item) => {
    const freq = item.freq || 'daily';
    if (freq === 'daily') return;

    const schedMeta = formatRecurringScheduleMeta(item);
    const freqLabel = freq === 'weekly' ? 'Hằng tuần' : 'Hằng tháng';

    if (isRecurringScheduledForDate(item, now) && item.lastCompletedDate !== todayKey) {
      items.push({
        key: `rec:${item.id}:today:${todayKey}`,
        priorityOrder: 3,
        sortTime: todayMidnight.getTime(),
        level: 'recurring',
        tagClass: 'recurring',
        tagText: freqLabel,
        title: item.title,
        metaText: `Hôm nay (${schedMeta.text})`,
        source: 'daily',
        itemId: item.id,
        isTomorrow: false
      });
    }

    if (isRecurringScheduledForDate(item, tomorrowDate)) {
      items.push({
        key: `rec:${item.id}:tomorrow:${tomorrowKey}`,
        priorityOrder: 3.5,
        sortTime: tomorrowDate.getTime(),
        level: 'recurring',
        tagClass: 'recurring',
        tagText: 'Ngày mai',
        title: item.title,
        metaText: `${tomorrowLabel} • ${schedMeta.text}`,
        source: 'daily',
        itemId: item.id,
        isTomorrow: true
      });
    }
  });

  items.sort((a, b) => {
    if (a.priorityOrder !== b.priorityOrder) {
      return a.priorityOrder - b.priorityOrder;
    }
    return a.sortTime - b.sortTime;
  });

  return items;
}

function jumpToNotificationTarget(notif) {
  closeNotifPopover();

  if (notif.source === 'daily') {
    let targetEl = dailyList.querySelector(`[data-id="${notif.itemId}"]`);
    if (!targetEl) {
      const targetItem = dailyTasks.find((t) => t.id === notif.itemId);
      const targetFreq = targetItem ? targetItem.freq || 'daily' : 'all';
      if (hasViewTab(targetFreq)) {
        setActiveRecurringView(targetFreq);
      } else if (hasViewTab('all')) {
        setActiveRecurringView('all');
      }
      renderDaily();
      targetEl = dailyList.querySelector(`[data-id="${notif.itemId}"]`);
    }
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    return;
  }

  if (notif.source === 'main') {
    let needRerender = false;
    if (notif.itemType === 'event' && selectedEventGroup !== 'ALL') {
      selectedEventGroup = 'ALL';
      needRerender = true;
    } else if (notif.itemType !== 'event' && selectedTaskGroup !== 'ALL') {
      selectedTaskGroup = 'ALL';
      needRerender = true;
    }
    if (needRerender) {
      renderTasks();
    }
    const targetEl = taskList.querySelector(`[data-id="${notif.itemId}"]`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function renderNotifications(now = new Date()) {
  if (!notifTriggerBtn || !notifListEl) return;

  const notifications = buildNotificationItems(now);
  const activeKeySet = new Set(notifications.map((n) => n.key));

  let cleanedReadSet = false;
  readNotificationKeys.forEach((k) => {
    if (!activeKeySet.has(k)) {
      readNotificationKeys.delete(k);
      cleanedReadSet = true;
    }
  });
  if (cleanedReadSet) {
    Storage.saveReadNotifications([...readNotificationKeys]);
  }

  const unreadItems = notifications.filter((n) => !readNotificationKeys.has(n.key));
  const unreadCount = unreadItems.length;

  if (notifBadgeEl) {
    if (unreadCount > 0) {
      notifBadgeEl.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      notifBadgeEl.classList.remove('hidden');
    } else {
      notifBadgeEl.classList.add('hidden');
    }
  }

  notifTriggerBtn.classList.toggle('has-unread', unreadCount > 0);
  if (notifMarkReadBtn) {
    notifMarkReadBtn.disabled = unreadCount === 0;
  }

  const todayKey = formatDateKey(now);
  if (
    initialNotifChimePlayedForDate !== todayKey &&
    unreadItems.some((n) => n.level === 'urgent' || (n.level === 'recurring' && !n.isTomorrow))
  ) {
    initialNotifChimePlayedForDate = todayKey;
    playGentleNotificationChime();
  }

  notifListEl.innerHTML = '';

  if (notifications.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'notif-empty';
    empty.textContent = 'Không có thông báo mới.';
    notifListEl.appendChild(empty);
    return;
  }

  notifications.forEach((notif) => {
    const isUnread = !readNotificationKeys.has(notif.key);

    const li = document.createElement('li');
    li.className = `notif-item ${isUnread ? 'unread' : ''} level-${notif.level}`;

    const indicator = document.createElement('span');
    indicator.className = 'notif-indicator';

    const body = document.createElement('div');
    body.className = 'notif-body';

    const titleEl = document.createElement('div');
    titleEl.className = 'notif-title';
    titleEl.textContent = notif.title;

    const metaEl = document.createElement('div');
    metaEl.className = 'notif-meta';

    const tagEl = document.createElement('span');
    tagEl.className = `notif-tag ${notif.tagClass}`;
    tagEl.textContent = notif.tagText;

    const detailEl = document.createElement('span');
    detailEl.textContent = notif.metaText;

    metaEl.append(tagEl, detailEl);
    body.append(titleEl, metaEl);
    li.append(indicator, body);

    li.onclick = (e) => {
      e.stopPropagation();
      if (!readNotificationKeys.has(notif.key)) {
        readNotificationKeys.add(notif.key);
        Storage.saveReadNotifications([...readNotificationKeys]);
        renderNotifications(new Date());
      }
      jumpToNotificationTarget(notif);
    };

    notifListEl.appendChild(li);
  });
}

if (notifMarkReadBtn) {
  notifMarkReadBtn.onclick = (e) => {
    e.stopPropagation();
    const notifications = buildNotificationItems(new Date());
    if (notifications.length === 0) return;

    notifications.forEach((n) => readNotificationKeys.add(n.key));
    Storage.saveReadNotifications([...readNotificationKeys]);
    renderNotifications(new Date());
  };
}

// Cập nhật danh sách gợi ý Nhóm độc lập theo loại mục ('task' | 'event')
function syncGroupSuggestions(targetType = composerMode) {
  if (!groupSuggestions) return;
  const wantEvent = targetType === 'event';
  const groups = Array.from(
    new Set(
      tasks
        .filter((t) => (wantEvent ? t.type === 'event' : t.type !== 'event'))
        .filter((t) => t.group && t.group.trim())
        .map((t) => t.group.trim())
    )
  );
  groupSuggestions.innerHTML = '';
  groups.forEach((g) => {
    const opt = document.createElement('option');
    opt.value = g;
    groupSuggestions.appendChild(opt);
  });
}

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
    closeNotifPopover();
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
  syncGroupSuggestions(composerMode);

  if (composerMode === 'event') {
    taskForm.classList.add('mode-event');
    modeTaskBtn.classList.remove('active');
    modeEventBtn.classList.add('active');
    taskTitleInput.placeholder = 'Nhập tên sự kiện (bắt buộc nhập ngày)...';
    if (itemGroupInput) itemGroupInput.placeholder = 'Nhóm sự kiện (tùy chọn)...';
    taskPrioritySelect.classList.add('hidden');
    taskSubmitBtn.textContent = '+ Thêm sự kiện';
    taskSubmitBtn.classList.add('event-btn');
  } else {
    taskForm.classList.remove('mode-event');
    modeEventBtn.classList.remove('active');
    modeTaskBtn.classList.add('active');
    taskTitleInput.placeholder = 'Thêm việc mới...';
    if (itemGroupInput) itemGroupInput.placeholder = 'Nhóm việc làm (tùy chọn)...';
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

function parsePastedDateTimeText(pastedRaw) {
  const pasted = pastedRaw.trim();
  const fullMatch = /^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})(?:[\s,T]+(\d{1,2}):(\d{1,2}))?$/.exec(pasted);
  if (fullMatch) {
    return {
      day: fullMatch[1].padStart(2, '0'),
      month: fullMatch[2].padStart(2, '0'),
      year: fullMatch[3],
      hour: fullMatch[4] ? fullMatch[4].padStart(2, '0') : null,
      minute: fullMatch[5] ? fullMatch[5].padStart(2, '0') : null
    };
  }
  const digitMatch = /^(\d{2})(\d{2})(\d{4})$/.exec(pasted);
  if (digitMatch) {
    return {
      day: digitMatch[1],
      month: digitMatch[2],
      year: digitMatch[3],
      hour: null,
      minute: null
    };
  }
  return null;
}

function handleDatePaste(e) {
  const parsed = parsePastedDateTimeText(
    (e.clipboardData || window.clipboardData).getData('text')
  );
  if (!parsed) return;

  e.preventDefault();
  clearComposerError();
  dateDayInput.value = parsed.day;
  dateMonthInput.value = parsed.month;
  dateYearInput.value = parsed.year;
  if (parsed.hour && parsed.minute) {
    dateHourInput.value = parsed.hour;
    dateMinuteInput.value = parsed.minute;
  }
  updateTimeOptionalState();
  if (validateDayNow() && validateMonthNow() && validateHourNow() && validateMinuteNow()) {
    checkFullDateTimeIfComplete(parsed.hour ? dateMinuteInput : dateYearInput);
  }
}

ALL_DATE_SEGMENTS.forEach((el) => {
  el.addEventListener('paste', handleDatePaste);
});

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
  const startOffset = (firstDayOfMonth + 6) % 7;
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
  closeNotifPopover();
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
  if (notifPopover && !notifPopover.classList.contains('hidden')) {
    if (!notifPopover.contains(e.target) && (!notifTriggerBtn || !notifTriggerBtn.contains(e.target))) {
      closeNotifPopover();
    }
  }
});

// Đồng bộ trạng thái việc định kỳ hôm qua & hôm nay
function syncDailySnapshotAndReminder() {
  const now = new Date();
  const today = formatDateKey(now);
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
    tasks: dailyTasks
      .filter((item) => isRecurringScheduledForDate(item, now))
      .map((item) => ({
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

  if (last.type === 'deleteDaily') {
    dailyTasks.splice(Math.min(last.index, dailyTasks.length), 0, { ...last.item });
    Storage.saveDailyTasks(dailyTasks);
    syncDailySnapshotAndReminder();
    renderDaily();
    if (toastTimer) clearTimeout(toastTimer);
    undoToast.classList.add('hidden');
    return;
  }

  if (
    last.type === 'convertToTask' ||
    last.type === 'convertToEvent' ||
    last.type === 'changePriority'
  ) {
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

function isLongRecurringTitle(titleStr) {
  if (!titleStr) return false;
  if (titleStr.length > 68) return true;
  return titleStr.split(/\s+/).some((word) => word.length > 34);
}

function canDropRecurringInCurrentView(draggedId, targetItem, now) {
  if (!draggedId || draggedId === targetItem.id) return false;
  if (activeRecurringView !== 'all') return true;

  const draggedItem = dailyTasks.find((t) => t.id === draggedId);
  if (!draggedItem) return false;

  const draggedIsToday = isRecurringScheduledForDate(draggedItem, now);
  const targetIsToday = isRecurringScheduledForDate(targetItem, now);
  if (draggedIsToday !== targetIsToday) return false;

  if (!draggedIsToday) {
    return (draggedItem.freq || 'daily') === (targetItem.freq || 'daily');
  }
  return true;
}

function buildRecurringListItem(item, now, today, todayLabel) {
  const isScheduledToday = isRecurringScheduledForDate(item, now);
  const isDoneToday = item.lastCompletedDate === today;
  const isNotToday = !isScheduledToday && !isDoneToday;
  const freq = item.freq || 'daily';

  const li = document.createElement('li');
  li.className = [
    'daily-item',
    isDoneToday ? 'done-today' : '',
    isNotToday ? 'is-not-today' : ''
  ]
    .filter(Boolean)
    .join(' ');
  li.draggable = true;
  li.dataset.id = item.id;

  li.ondragstart = (e) => {
    draggedDailyId = item.id;
    li.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', item.id);
  };

  li.ondragover = (e) => {
    if (!canDropRecurringInCurrentView(draggedDailyId, item, now)) return;
    e.preventDefault();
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

    if (!canDropRecurringInCurrentView(draggedDailyId, item, now)) return;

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
  checkbox.disabled = isNotToday;
  checkbox.title = isScheduledToday
    ? `Đánh dấu xong cho ${todayLabel}`
    : 'Lịch này không rơi vào hôm nay';
  checkbox.onchange = () => toggleDailyTask(item.id);

  left.append(dragHandle, checkbox);

  if (isNotToday) {
    const dot = document.createElement('span');
    dot.className = 'not-today-dot';
    dot.title = 'Không rơi vào hôm nay';
    left.appendChild(dot);
  }

  const content = document.createElement('div');
  content.className = 'item-content';

  const canExpand = isLongRecurringTitle(item.title);
  const isExpanded = expandedDailyIds.has(item.id);

  const title = document.createElement('span');
  title.className = [
    'item-title',
    canExpand ? 'is-expandable' : '',
    canExpand && !isExpanded ? 'is-clamped' : ''
  ]
    .filter(Boolean)
    .join(' ');
  title.textContent = item.title;
  title.title = canExpand
    ? 'Bấm để xem đầy đủ · Nhấp đúp để sửa'
    : 'Nhấp đúp để sửa';

  if (canExpand) {
    title.onclick = (e) => {
      e.stopPropagation();
      if (expandedDailyIds.has(item.id)) {
        expandedDailyIds.delete(item.id);
        title.classList.add('is-clamped');
      } else {
        expandedDailyIds.add(item.id);
        title.classList.remove('is-clamped');
      }
    };
  }

  title.ondblclick = (e) => {
    e.stopPropagation();
    startInlineEdit(
      title,
      item.title,
      (newTitle) => updateDailyTaskTitle(item.id, newTitle),
      () => renderDaily()
    );
  };

  const meta = document.createElement('div');
  meta.className = 'schedule-meta';

  const badgeInfo = formatRecurringScheduleMeta(item);
  const schedBadge = document.createElement('span');
  schedBadge.className = `sched-badge ${badgeInfo.cls}`;
  renderRecurringScheduleBadge(schedBadge, item, now);
  meta.appendChild(schedBadge);

  content.append(title, meta);
  left.appendChild(content);

  const delBtn = document.createElement('button');
  delBtn.className = 'delete-btn';
  delBtn.textContent = '×';
  delBtn.title = 'Xóa khỏi danh sách định kỳ';
  delBtn.onclick = () => deleteDailyTask(item.id);

  li.append(left, delBtn);
  return li;
}

// Render danh sách việc định kỳ (Hằng ngày / Hằng tuần / Hằng tháng / Tất cả)
function renderDaily() {
  const now = new Date();
  const today = formatDateKey(now);
  const todayLabel = formatTodayPillLabel(now);

  if (sidebarDayPillEl) {
    sidebarDayPillEl.textContent = todayLabel;
  }

  const todayItems = dailyTasks.filter((item) => isRecurringScheduledForDate(item, now));
  const dailyOnlyItems = dailyTasks.filter((item) => (item.freq || 'daily') === 'daily');
  const weeklyItems = dailyTasks.filter((item) => item.freq === 'weekly');
  const monthlyItems = dailyTasks.filter((item) => item.freq === 'monthly');
  const doneTodayCount = todayItems.filter((item) => item.lastCompletedDate === today).length;

  if (countTodayEl) {
    countTodayEl.textContent = `${doneTodayCount}/${todayItems.length}`;
  }
  if (countDailyEl) {
    countDailyEl.textContent = `${dailyOnlyItems.length}`;
  }
  if (countWeeklyEl) {
    countWeeklyEl.textContent = `${weeklyItems.length}`;
  }
  if (countMonthlyEl) {
    countMonthlyEl.textContent = `${monthlyItems.length}`;
  }
  if (countAllEl) {
    countAllEl.textContent = `${dailyTasks.length}`;
  }

  renderNotifications(now);

  dailyList.innerHTML = '';

  if (activeRecurringView === 'all') {
    if (dailyTasks.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.textContent = 'Chưa có lịch định kỳ nào.';
      dailyList.appendChild(empty);
      return;
    }

    const otherWeeklyItems = weeklyItems.filter(
      (item) => !isRecurringScheduledForDate(item, now)
    );
    const otherMonthlyItems = monthlyItems.filter(
      (item) => !isRecurringScheduledForDate(item, now)
    );

    const groups = [
      {
        label: 'Hôm nay',
        badge: `${doneTodayCount}/${todayItems.length}`,
        items: todayItems
      },
      {
        label: 'Hằng tuần',
        badge: String(otherWeeklyItems.length),
        items: otherWeeklyItems
      },
      {
        label: 'Hằng tháng',
        badge: String(otherMonthlyItems.length),
        items: otherMonthlyItems
      }
    ];

    groups.forEach((grp) => {
      if (grp.items.length === 0) return;
      const header = document.createElement('li');
      header.className = 'recurring-group-header';

      const titleSpan = document.createElement('span');
      titleSpan.textContent = grp.label;

      const badgeSpan = document.createElement('span');
      badgeSpan.className = 'grp-badge';
      badgeSpan.textContent = grp.badge;

      header.append(titleSpan, badgeSpan);
      dailyList.appendChild(header);

      grp.items.forEach((item) => {
        dailyList.appendChild(buildRecurringListItem(item, now, today, todayLabel));
      });
    });
    return;
  }

  let displayList = dailyOnlyItems;
  if (activeRecurringView === 'today') {
    displayList = todayItems;
  } else if (activeRecurringView === 'weekly') {
    displayList = weeklyItems;
  } else if (activeRecurringView === 'monthly') {
    displayList = monthlyItems;
  }

  if (displayList.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    const emptyMessages = {
      today: `Không có việc định kỳ nào vào ${todayLabel}.`,
      daily: 'Chưa có việc hằng ngày nào.',
      weekly: 'Chưa có việc hằng tuần nào.',
      monthly: 'Chưa có việc hằng tháng nào.'
    };
    empty.textContent = emptyMessages[activeRecurringView] || 'Chưa có lịch định kỳ nào.';
    dailyList.appendChild(empty);
    return;
  }

  displayList.forEach((item) => {
    dailyList.appendChild(buildRecurringListItem(item, now, today, todayLabel));
  });
}

function convertTaskToEvent(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const target = tasks[index];
  if (!target.dueDate) {
    editingItemId = id;
    pendingEditNotice = {
      id,
      message: 'Vui lòng bổ sung ngày dd/mm/yyyy trước khi chuyển sang Sự kiện.'
    };
    renderTasks();
    return;
  }

  clearComposerError();
  const prevSnapshot = { ...target };
  const minEventOrder = tasks
    .filter((t) => t.type === 'event')
    .reduce((min, ev) => Math.min(min, ev.eventOrder ?? 0), 0);

  tasks[index] = {
    ...target,
    type: 'event',
    group: null,
    eventOrder: typeof target.eventOrder === 'number' ? target.eventOrder : minEventOrder - 1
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

function convertEventToTask(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const target = tasks[index];
  if (target.type !== 'event') return;

  clearComposerError();
  const prevSnapshot = { ...target };
  const nextPriority = target.priority || 'P2';
  const minManualOrder = tasks
    .filter((t) => t.type !== 'event' && t.priority === nextPriority)
    .reduce((min, t) => Math.min(min, t.manualOrder ?? 0), 0);

  tasks[index] = {
    ...target,
    type: 'task',
    group: null,
    priority: nextPriority,
    manualOrder: minManualOrder - 1
  };
  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);
  undoStack.push({ type: 'convertToTask', prevTask: prevSnapshot, id });
  renderTasks();
  showUndoToast('Đã chuyển sự kiện thành Việc cần làm');
}

function cycleTaskPriority(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const target = tasks[index];
  if (target.type === 'event') return;

  const prevSnapshot = { ...target };
  const nextPriority = NEXT_PRIORITY[target.priority] || 'P2';

  tasks[index] = {
    ...target,
    priority: nextPriority
  };
  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);
  undoStack.push({ type: 'changePriority', prevTask: prevSnapshot, id });
  renderTasks();
  showUndoToast(`Đã đổi ưu tiên sang ${PRIORITY_LABELS[nextPriority]}`);
}

function buildInlineRowEditor(task) {
  const isEvent = task.type === 'event';
  syncGroupSuggestions(isEvent ? 'event' : 'task');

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

  const groupInput = document.createElement('input');
  groupInput.type = 'text';
  groupInput.className = 'row-edit-group';
  groupInput.setAttribute('list', 'group-suggestions');
  groupInput.maxLength = 32;
  groupInput.value = task.group || '';
  groupInput.placeholder = isEvent
    ? 'Nhóm sự kiện (tùy chọn)...'
    : 'Nhóm việc làm (tùy chọn)...';
  topRow.appendChild(groupInput);

  const bottomRow = document.createElement('div');
  bottomRow.className = 'row-edit-bottom';

  const fieldsGroup = document.createElement('div');
  fieldsGroup.className = 'row-edit-fields';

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

  const rowSegments = [dIn, mIn, yIn, hIn, minIn];
  rowSegments.forEach((seg) => {
    seg.addEventListener('paste', (e) => {
      const parsed = parsePastedDateTimeText(
        (e.clipboardData || window.clipboardData).getData('text')
      );
      if (!parsed) return;
      e.preventDefault();
      errEl.classList.add('hidden');
      dIn.value = parsed.day;
      mIn.value = parsed.month;
      yIn.value = parsed.year;
      if (parsed.hour && parsed.minute) {
        hIn.value = parsed.hour;
        minIn.value = parsed.minute;
      }
      timeBox.classList.toggle('has-value', Boolean(hIn.value || minIn.value));
    });
  });

  dIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    dIn.value = dIn.value.replace(/\D/g, '').slice(0, 2);
    if (dIn.value.length === 2) { mIn.focus(); mIn.select(); }
  });
  dIn.addEventListener('keydown', (e) => {
    if (e.key === '/') {
      e.preventDefault();
      if (dIn.value.length === 1) dIn.value = dIn.value.padStart(2, '0');
      mIn.focus();
      mIn.select();
    } else if (e.key === 'ArrowRight' && dIn.selectionStart === dIn.value.length) {
      e.preventDefault();
      mIn.focus();
    }
  });
  dIn.addEventListener('blur', () => {
    if (dIn.value.length === 1) dIn.value = dIn.value.padStart(2, '0');
  });

  mIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    mIn.value = mIn.value.replace(/\D/g, '').slice(0, 2);
    if (mIn.value.length === 2) { yIn.focus(); yIn.select(); }
  });
  mIn.addEventListener('keydown', (e) => {
    if (e.key === '/') {
      e.preventDefault();
      if (mIn.value.length === 1) mIn.value = mIn.value.padStart(2, '0');
      yIn.focus();
      yIn.select();
    } else if (e.key === 'Backspace' && mIn.value === '') {
      e.preventDefault();
      dIn.focus();
    } else if (e.key === 'ArrowLeft' && mIn.selectionStart === 0) {
      e.preventDefault();
      dIn.focus();
    } else if (e.key === 'ArrowRight' && mIn.selectionStart === mIn.value.length) {
      e.preventDefault();
      yIn.focus();
    }
  });
  mIn.addEventListener('blur', () => {
    if (mIn.value.length === 1) mIn.value = mIn.value.padStart(2, '0');
  });

  yIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    yIn.value = yIn.value.replace(/\D/g, '').slice(0, 4);
  });
  yIn.addEventListener('keydown', (e) => {
    if (e.key === ':' || (e.key === ' ' && yIn.value.length === 4)) {
      e.preventDefault();
      hIn.focus();
      hIn.select();
    } else if (e.key === 'Backspace' && yIn.value === '') {
      e.preventDefault();
      mIn.focus();
    } else if (e.key === 'ArrowLeft' && yIn.selectionStart === 0) {
      e.preventDefault();
      mIn.focus();
    } else if (e.key === 'ArrowRight' && yIn.selectionStart === yIn.value.length) {
      e.preventDefault();
      hIn.focus();
    }
  });

  hIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    hIn.value = hIn.value.replace(/\D/g, '').slice(0, 2);
    timeBox.classList.toggle('has-value', Boolean(hIn.value || minIn.value));
    if (hIn.value.length === 2) { minIn.focus(); minIn.select(); }
  });
  hIn.addEventListener('keydown', (e) => {
    if (e.key === ':') {
      e.preventDefault();
      if (hIn.value.length === 1) hIn.value = hIn.value.padStart(2, '0');
      minIn.focus();
      minIn.select();
    } else if (e.key === 'Backspace' && hIn.value === '') {
      e.preventDefault();
      yIn.focus();
    } else if (e.key === 'ArrowLeft' && hIn.selectionStart === 0) {
      e.preventDefault();
      yIn.focus();
    } else if (e.key === 'ArrowRight' && hIn.selectionStart === hIn.value.length) {
      e.preventDefault();
      minIn.focus();
    }
  });
  hIn.addEventListener('blur', () => {
    if (hIn.value.length === 1) {
      hIn.value = hIn.value.padStart(2, '0');
      timeBox.classList.toggle('has-value', true);
    }
  });

  minIn.addEventListener('input', () => {
    errEl.classList.add('hidden');
    minIn.value = minIn.value.replace(/\D/g, '').slice(0, 2);
    timeBox.classList.toggle('has-value', Boolean(hIn.value || minIn.value));
  });
  minIn.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && minIn.value === '') {
      e.preventDefault();
      hIn.focus();
    } else if (e.key === 'ArrowLeft' && minIn.selectionStart === 0) {
      e.preventDefault();
      hIn.focus();
    }
  });
  minIn.addEventListener('blur', () => {
    if (minIn.value.length === 1) {
      minIn.value = minIn.value.padStart(2, '0');
      timeBox.classList.toggle('has-value', true);
    }
  });

  const cancelEdit = () => {
    editingItemId = null;
    pendingEditNotice = null;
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

    const nextGroup = groupInput ? (groupInput.value.trim() || null) : task.group || null;
    const wasConvertingToEvent =
      pendingEditNotice && pendingEditNotice.id === task.id && Boolean(nextDueDate);

    tasks = tasks.map((item) => {
      if (item.id !== task.id) return item;
      if (wasConvertingToEvent) {
        return {
          ...item,
          type: 'event',
          title: newTitle,
          dueDate: nextDueDate,
          group: nextGroup,
          priority: null
        };
      }
      return {
        ...item,
        title: newTitle,
        dueDate: nextDueDate,
        group: nextGroup,
        priority: isEvent ? null : (prioritySel ? prioritySel.value : item.priority)
      };
    });

    editingItemId = null;
    pendingEditNotice = null;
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
    if (pendingEditNotice && pendingEditNotice.id === task.id) {
      showRowError(pendingEditNotice.message, dIn);
    } else {
      titleInput.focus();
      titleInput.select();
    }
  }, 0);

  return li;
}

function reorderEventsByDrop(fromId, targetId, insertAfter) {
  const sortedSnapshot = sortTasks(tasks);
  const allEvents = sortedSnapshot.filter((t) => t.type === 'event');
  const otherTasks = sortedSnapshot.filter((t) => t.type !== 'event');

  const fromIdx = allEvents.findIndex((e) => e.id === fromId);
  if (fromIdx === -1) return;

  const [moved] = allEvents.splice(fromIdx, 1);
  let targetIdx = allEvents.findIndex((e) => e.id === targetId);
  if (targetIdx === -1) return;
  if (insertAfter) targetIdx += 1;

  allEvents.splice(targetIdx, 0, moved);

  const updatedEvents = allEvents.map((ev, idx) => ({
    ...ev,
    eventOrder: idx
  }));

  eventSortMode = 'custom';
  Storage.saveEventSortMode(eventSortMode);

  tasks = sortTasks([...updatedEvents, ...otherTasks]);
  Storage.saveTasks(tasks);
  renderTasks();
}

function reorderTasksByDrop(fromId, targetId, insertAfter) {
  const sortedSnapshot = sortTasks(tasks);
  const allEvents = sortedSnapshot.filter((t) => t.type === 'event');
  const allRegularTasks = sortedSnapshot.filter((t) => t.type !== 'event');

  const fromIdx = allRegularTasks.findIndex((t) => t.id === fromId);
  if (fromIdx === -1) return;

  const [moved] = allRegularTasks.splice(fromIdx, 1);
  let targetIdx = allRegularTasks.findIndex((t) => t.id === targetId);
  if (targetIdx === -1) return;
  if (insertAfter) targetIdx += 1;

  allRegularTasks.splice(targetIdx, 0, moved);

  const updatedRegularTasks = allRegularTasks.map((t, idx) => ({
    ...t,
    manualOrder: idx
  }));

  taskSortMode = 'custom';
  Storage.saveTaskSortMode(taskSortMode);

  tasks = sortTasks([...allEvents, ...updatedRegularTasks]);
  Storage.saveTasks(tasks);
  renderTasks();
}

function buildEventGroupHeader() {
  const headerLi = document.createElement('li');
  headerLi.className = 'list-group-header event-group';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'list-group-title-wrap';
  const titleSpan = document.createElement('span');
  titleSpan.textContent = 'Sự kiện sắp tới';
  titleWrap.appendChild(titleSpan);

  const sortGroup = document.createElement('div');
  sortGroup.className = 'sort-toggle-group';
  sortGroup.setAttribute('role', 'group');
  sortGroup.setAttribute('aria-label', 'Chế độ sắp xếp sự kiện');

  const byDeadlineBtn = document.createElement('button');
  byDeadlineBtn.type = 'button';
  byDeadlineBtn.className = `sort-pill-btn ${eventSortMode === 'deadline' ? 'active' : ''}`;
  byDeadlineBtn.textContent = 'Theo hạn';
  byDeadlineBtn.title = 'Xếp sự kiện theo thời gian gần nhất';
  byDeadlineBtn.onclick = () => {
    if (eventSortMode === 'deadline') return;
    eventSortMode = 'deadline';
    Storage.saveEventSortMode(eventSortMode);
    tasks = sortTasks(tasks);
    Storage.saveTasks(tasks);
    renderTasks();
  };

  const customBtn = document.createElement('button');
  customBtn.type = 'button';
  customBtn.className = `sort-pill-btn ${eventSortMode === 'custom' ? 'active' : ''}`;
  customBtn.textContent = 'Tự sắp xếp';
  customBtn.title = 'Giữ thứ tự kéo thả thủ công';
  customBtn.onclick = () => {
    if (eventSortMode === 'custom') return;
    eventSortMode = 'custom';
    Storage.saveEventSortMode(eventSortMode);
    tasks = sortTasks(tasks);
    Storage.saveTasks(tasks);
    renderTasks();
  };

  sortGroup.append(byDeadlineBtn, customBtn);
  headerLi.append(titleWrap, sortGroup);
  return headerLi;
}

function buildGroupFilterBar(
  items,
  currentSelectedGroup,
  onSelectGroup,
  allChipAccent,
  groupKind = 'task'
) {
  const groupCounts = new Map();
  items.forEach((item) => {
    const g = item.group && item.group.trim();
    if (g) {
      groupCounts.set(g, (groupCounts.get(g) || 0) + 1);
    }
  });

  if (groupCounts.size === 0) return null;

  const orderedGroups = getOrderedGroupNames(Array.from(groupCounts.keys()), groupKind);

  const barLi = document.createElement('li');
  barLi.className = 'group-filter-bar';

  const clearChipDropIndicators = () => {
    barLi.querySelectorAll('.group-filter-chip').forEach((el) => {
      el.classList.remove('drag-over-left', 'drag-over-right');
    });
  };

  barLi.ondragover = (e) => {
    if (!draggedGroupName || draggedGroupKind !== groupKind) return;
    if (e.target !== barLi) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    clearChipDropIndicators();
    const lastChip = barLi.querySelector('.group-filter-chip[draggable="true"]:last-child');
    if (lastChip && lastChip.dataset.group !== draggedGroupName) {
      lastChip.classList.add('drag-over-right');
    }
  };

  barLi.ondrop = (e) => {
    if (!draggedGroupName || draggedGroupKind !== groupKind) return;
    if (e.target !== barLi) return;
    e.preventDefault();
    e.stopPropagation();
    clearChipDropIndicators();

    const nextOrder = orderedGroups.filter((name) => name !== draggedGroupName);
    nextOrder.push(draggedGroupName);
    saveGroupOrderByKind(groupKind, nextOrder);
    renderTasks();
  };

  const allChip = document.createElement('button');
  allChip.type = 'button';
  allChip.className = `group-filter-chip ${currentSelectedGroup === 'ALL' ? 'active' : ''}`;
  if (allChipAccent) {
    allChip.style.setProperty('--chip-color', allChipAccent.color);
    allChip.style.setProperty('--chip-bg', allChipAccent.bg);
    allChip.style.setProperty('--chip-border', allChipAccent.border);
  }
  allChip.textContent = `Tất cả (${items.length})`;
  allChip.onclick = () => onSelectGroup('ALL');
  barLi.appendChild(allChip);

  orderedGroups.forEach((groupName) => {
    const count = groupCounts.get(groupName) || 0;
    const palette = getItemGroupColor(groupName);
    const isActive = currentSelectedGroup === groupName;

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.draggable = true;
    chip.dataset.group = groupName;
    chip.className = `group-filter-chip ${isActive ? 'active' : ''}`;
    chip.title = 'Bấm để lọc · Kéo ngang để đổi vị trí tab nhóm';
    chip.style.setProperty('--chip-color', palette.color);
    chip.style.setProperty('--chip-bg', palette.bg);
    chip.style.setProperty('--chip-border', palette.border);

    const dot = document.createElement('span');
    dot.className = 'group-color-dot';

    const label = document.createElement('span');
    label.textContent = `${groupName} (${count})`;

    chip.append(dot, label);
    chip.onclick = () => onSelectGroup(isActive ? 'ALL' : groupName);

    chip.ondragstart = (e) => {
      e.stopPropagation();
      draggedGroupName = groupName;
      draggedGroupKind = groupKind;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', groupName);
      requestAnimationFrame(() => chip.classList.add('dragging'));
    };

    chip.ondragover = (e) => {
      if (!draggedGroupName || draggedGroupKind !== groupKind || draggedGroupName === groupName) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      const rect = chip.getBoundingClientRect();
      const insertAfter = e.clientX - rect.left > rect.width / 2;
      clearChipDropIndicators();
      chip.classList.toggle('drag-over-right', insertAfter);
      chip.classList.toggle('drag-over-left', !insertAfter);
    };

    chip.ondragleave = (e) => {
      if (!chip.contains(e.relatedTarget)) {
        chip.classList.remove('drag-over-left', 'drag-over-right');
      }
    };

    chip.ondrop = (e) => {
      if (!draggedGroupName || draggedGroupKind !== groupKind || draggedGroupName === groupName) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const insertAfter = chip.classList.contains('drag-over-right');
      clearChipDropIndicators();

      const nextOrder = orderedGroups.filter((name) => name !== draggedGroupName);
      let targetIdx = nextOrder.indexOf(groupName);
      if (targetIdx === -1) return;
      if (insertAfter) targetIdx += 1;

      nextOrder.splice(targetIdx, 0, draggedGroupName);
      saveGroupOrderByKind(groupKind, nextOrder);
      renderTasks();
    };

    chip.ondragend = () => {
      draggedGroupName = null;
      draggedGroupKind = null;
      document.querySelectorAll('.group-filter-chip').forEach((el) => {
        el.classList.remove('dragging', 'drag-over-left', 'drag-over-right');
      });
    };

    barLi.appendChild(chip);
  });

  return barLi;
}

function buildTaskGroupHeader(hasEventsAbove) {
  const headerLi = document.createElement('li');
  headerLi.className = `list-group-header ${hasEventsAbove ? 'with-divider' : ''}`;

  const titleWrap = document.createElement('div');
  titleWrap.className = 'list-group-title-wrap';
  const titleSpan = document.createElement('span');
  titleSpan.textContent = 'Danh sách việc cần làm';
  titleWrap.appendChild(titleSpan);

  const sortGroup = document.createElement('div');
  sortGroup.className = 'sort-toggle-group';
  sortGroup.setAttribute('role', 'group');
  sortGroup.setAttribute('aria-label', 'Chế độ sắp xếp việc cần làm');

  const byPriorityBtn = document.createElement('button');
  byPriorityBtn.type = 'button';
  byPriorityBtn.className = `sort-pill-btn ${taskSortMode === 'priority' ? 'active' : ''}`;
  byPriorityBtn.textContent = 'Theo ưu tiên';
  byPriorityBtn.title = 'Xếp theo Cao → Trung bình → Thấp';
  byPriorityBtn.onclick = () => {
    if (taskSortMode === 'priority') return;
    taskSortMode = 'priority';
    Storage.saveTaskSortMode(taskSortMode);
    tasks = sortTasks(tasks);
    Storage.saveTasks(tasks);
    renderTasks();
  };

  const byDeadlineBtn = document.createElement('button');
  byDeadlineBtn.type = 'button';
  byDeadlineBtn.className = `sort-pill-btn ${taskSortMode === 'deadline' ? 'active' : ''}`;
  byDeadlineBtn.textContent = 'Theo hạn gần nhất';
  byDeadlineBtn.title = 'Đưa toàn bộ việc có hạn gần nhất lên đầu danh sách';
  byDeadlineBtn.onclick = () => {
    if (taskSortMode === 'deadline') return;
    taskSortMode = 'deadline';
    Storage.saveTaskSortMode(taskSortMode);
    tasks = sortTasks(tasks);
    Storage.saveTasks(tasks);
    renderTasks();
  };

  const customBtn = document.createElement('button');
  customBtn.type = 'button';
  customBtn.className = `sort-pill-btn ${taskSortMode === 'custom' ? 'active' : ''}`;
  customBtn.textContent = 'Tự sắp xếp';
  customBtn.title = 'Giữ thứ tự kéo thả thủ công';
  customBtn.onclick = () => {
    if (taskSortMode === 'custom') return;
    taskSortMode = 'custom';
    Storage.saveTaskSortMode(taskSortMode);
    tasks = sortTasks(tasks);
    Storage.saveTasks(tasks);
    renderTasks();
  };

  sortGroup.append(byPriorityBtn, byDeadlineBtn, customBtn);
  headerLi.append(titleWrap, sortGroup);
  return headerLi;
}

function renderTasks() {
  taskList.innerHTML = '';
  taskCount.textContent = tasks.length;
  syncGroupSuggestions(composerMode);
  renderNotifications(new Date());

  if (tasks.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Không còn việc nào cần làm.';
    taskList.appendChild(empty);
    return;
  }

  const allEvents = tasks.filter((t) => t.type === 'event');
  const allRegularTasks = tasks.filter((t) => t.type !== 'event');
  const hasEvents = allEvents.length > 0;
  const hasRegularTasks = allRegularTasks.length > 0;

  if (
    selectedEventGroup !== 'ALL' &&
    !allEvents.some((ev) => (ev.group || '').trim() === selectedEventGroup)
  ) {
    selectedEventGroup = 'ALL';
  }
  if (
    selectedTaskGroup !== 'ALL' &&
    !allRegularTasks.some((t) => (t.group || '').trim() === selectedTaskGroup)
  ) {
    selectedTaskGroup = 'ALL';
  }

  if (hasEvents) {
    taskList.appendChild(buildEventGroupHeader());

    const eventFilterBar = buildGroupFilterBar(
      allEvents,
      selectedEventGroup,
      (nextGroup) => {
        selectedEventGroup = nextGroup;
        renderTasks();
      },
      {
        color: '#D2A8FF',
        bg: 'rgba(163, 113, 247, 0.16)',
        border: 'rgba(163, 113, 247, 0.45)'
      },
      'event'
    );
    if (eventFilterBar) {
      taskList.appendChild(eventFilterBar);
    }

    const visibleEvents =
      selectedEventGroup === 'ALL'
        ? allEvents
        : allEvents.filter((ev) => (ev.group || '').trim() === selectedEventGroup);

    visibleEvents.forEach((ev) => {
      taskList.appendChild(buildTaskOrEventRow(ev));
    });
  }

  if (hasRegularTasks) {
    taskList.appendChild(buildTaskGroupHeader(hasEvents));

    const taskFilterBar = buildGroupFilterBar(
      allRegularTasks,
      selectedTaskGroup,
      (nextGroup) => {
        selectedTaskGroup = nextGroup;
        renderTasks();
      },
      {
        color: '#58A6FF',
        bg: 'rgba(88, 166, 255, 0.16)',
        border: 'rgba(88, 166, 255, 0.45)'
      },
      'task'
    );
    if (taskFilterBar) {
      taskList.appendChild(taskFilterBar);
    }

    const visibleRegularTasks =
      selectedTaskGroup === 'ALL'
        ? allRegularTasks
        : allRegularTasks.filter((t) => (t.group || '').trim() === selectedTaskGroup);

    visibleRegularTasks.forEach((task) => {
      taskList.appendChild(buildTaskOrEventRow(task));
    });
  }
}

function buildTaskOrEventRow(task) {
  if (editingItemId === task.id) {
    return buildInlineRowEditor(task);
  }

  const isEvent = task.type === 'event';
  const hasDetail = Boolean(task.dueDate);
  const isExpanded = hasDetail && expandedItemIds.has(task.id);
  const countdown = hasDetail ? getCountdownInfo(task.dueDate, isEvent) : null;
  const groupName = task.group ? task.group.trim() : '';
  const groupPalette = groupName ? getItemGroupColor(groupName) : null;

  const li = document.createElement('li');
  li.className = [
    'task-item',
    isEvent ? 'is-event' : '',
    groupName ? 'has-group' : '',
    hasDetail ? 'has-detail' : '',
    isExpanded ? 'expanded' : ''
  ]
    .filter(Boolean)
    .join(' ');

  if (groupPalette) {
    li.style.setProperty('--group-color', groupPalette.color);
    li.style.setProperty('--group-bg', groupPalette.bg);
    li.style.setProperty('--group-border', groupPalette.border);
  }

  li.draggable = true;
  li.dataset.id = task.id;

  li.ondragstart = (e) => {
    draggedMainItemId = task.id;
    draggedMainItemKind = isEvent ? 'event' : 'task';
    li.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', task.id);
  };

  li.ondragover = (e) => {
    if (!draggedMainItemId || draggedMainItemId === task.id) return;
    const sameCategory =
      (draggedMainItemKind === 'event' && isEvent) ||
      (draggedMainItemKind === 'task' && !isEvent);

    if (!sameCategory) return;

    e.preventDefault();
    const rect = li.getBoundingClientRect();
    const isBelow = e.clientY - rect.top > rect.height / 2;
    li.classList.toggle('drag-over-bottom', isBelow);
    li.classList.toggle('drag-over-top', !isBelow);
  };

  li.ondragleave = () => {
    li.classList.remove('drag-over-top', 'drag-over-bottom');
  };

  li.ondrop = (e) => {
    const insertAfter = li.classList.contains('drag-over-bottom');
    li.classList.remove('drag-over-top', 'drag-over-bottom');

    if (!draggedMainItemId || draggedMainItemId === task.id) return;

    if (draggedMainItemKind === 'event' && isEvent) {
      e.preventDefault();
      reorderEventsByDrop(draggedMainItemId, task.id, insertAfter);
    } else if (draggedMainItemKind === 'task' && !isEvent) {
      e.preventDefault();
      reorderTasksByDrop(draggedMainItemId, task.id, insertAfter);
    }
  };

  li.ondragend = () => {
    draggedMainItemId = null;
    draggedMainItemKind = null;
    document.querySelectorAll('.task-item').forEach((el) => {
      el.classList.remove('dragging', 'drag-over-top', 'drag-over-bottom');
    });
  };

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

  const dragHandle = document.createElement('span');
  dragHandle.className = 'drag-handle';
  dragHandle.textContent = '⋮⋮';
  dragHandle.title = isEvent
    ? 'Kéo thả để tự sắp xếp sự kiện'
    : 'Kéo thả để tự sắp xếp việc cần làm';
  left.appendChild(dragHandle);

  if (isEvent) {
    const eventIcon = document.createElement('span');
    eventIcon.className = 'event-icon';
    eventIcon.textContent = '📅';
    left.appendChild(eventIcon);
  } else {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = false;
    checkbox.onchange = () => completeAndArchiveTask(task.id, li, checkbox);
    left.appendChild(checkbox);
  }

  const titleStack = document.createElement('div');
  titleStack.className = 'title-stack';

  const titleRow = document.createElement('div');
  titleRow.className = 'title-row';

  const title = document.createElement('span');
  title.className = 'item-title';
  title.textContent = task.title;
  title.title = hasDetail
    ? 'Bấm để xem ngày giờ · Nhấp đúp để sửa nhanh tên'
    : 'Nhấp đúp để sửa nhanh tên';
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

  const countdownCol = document.createElement('div');
  countdownCol.className = 'tag-col col-countdown';
  if (countdown) {
    const dBadge = document.createElement('span');
    dBadge.className = `badge badge-countdown ${countdown.className}`;
    dBadge.textContent = countdown.text;
    dBadge.title = countdown.tooltip;
    countdownCol.appendChild(dBadge);
  }
  tags.appendChild(countdownCol);

  const groupCol = document.createElement('div');
  groupCol.className = 'tag-col col-group';
  if (groupName) {
    const currentFilter = isEvent ? selectedEventGroup : selectedTaskGroup;
    const groupPill = document.createElement('button');
    groupPill.type = 'button';
    groupPill.className = 'item-group-pill';
    groupPill.textContent = groupName;
    groupPill.title =
      currentFilter === groupName
        ? `${groupName} (Bấm để bỏ lọc nhóm này)`
        : `Lọc theo nhóm "${groupName}"`;
    groupPill.onclick = (e) => {
      e.stopPropagation();
      if (isEvent) {
        selectedEventGroup = selectedEventGroup === groupName ? 'ALL' : groupName;
      } else {
        selectedTaskGroup = selectedTaskGroup === groupName ? 'ALL' : groupName;
      }
      renderTasks();
    };
    groupCol.appendChild(groupPill);
  }
  tags.appendChild(groupCol);

  if (!isEvent) {
    const priorityCol = document.createElement('div');
    priorityCol.className = 'tag-col col-priority';
    const pBadge = document.createElement('button');
    pBadge.type = 'button';
    pBadge.className = `badge badge-${task.priority} badge-priority-btn`;
    pBadge.textContent = PRIORITY_LABELS[task.priority] || 'Trung bình';
    pBadge.title = 'Bấm để đổi nhanh mức độ ưu tiên';
    pBadge.onclick = (e) => {
      e.stopPropagation();
      cycleTaskPriority(task.id);
    };
    priorityCol.appendChild(pBadge);
    tags.appendChild(priorityCol);
  }

  const rowEndActions = document.createElement('div');
  rowEndActions.className = 'row-end-actions';

  const convertTypeBtn = document.createElement('button');
  convertTypeBtn.type = 'button';
  convertTypeBtn.className = `convert-type-btn ${isEvent ? 'to-task' : 'to-event'}`;
  convertTypeBtn.textContent = '⇄';
  convertTypeBtn.title = isEvent
    ? 'Chuyển sự kiện này thành Việc cần làm'
    : 'Chuyển việc này thành Sự kiện';
  convertTypeBtn.setAttribute(
    'aria-label',
    isEvent ? 'Chuyển thành Việc cần làm' : 'Chuyển thành Sự kiện'
  );
  convertTypeBtn.onclick = (e) => {
    e.stopPropagation();
    if (isEvent) {
      convertEventToTask(task.id);
    } else {
      convertTaskToEvent(task.id);
    }
  };
  rowEndActions.appendChild(convertTypeBtn);

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'edit-item-btn';
  editBtn.textContent = '✎';
  editBtn.title = isEvent
    ? 'Sửa tên, nhóm hoặc ngày giờ sự kiện'
    : 'Sửa tên, nhóm, hạn chót hoặc mức ưu tiên';
  editBtn.onclick = (e) => {
    e.stopPropagation();
    editingItemId = task.id;
    pendingEditNotice = null;
    renderTasks();
  };

  rowEndActions.appendChild(editBtn);

  if (isEvent) {
    const doneEventBtn = document.createElement('button');
    doneEventBtn.type = 'button';
    doneEventBtn.className = 'complete-event-btn';
    doneEventBtn.textContent = '✓';
    doneEventBtn.title = 'Đánh dấu sự kiện đã xong và chuyển xuống ngăn Sự kiện đã qua';
    doneEventBtn.setAttribute('aria-label', 'Đánh dấu sự kiện đã xong');
    doneEventBtn.onclick = (e) => {
      e.stopPropagation();
      completeEventNow(task.id, li, doneEventBtn);
    };
    rowEndActions.appendChild(doneEventBtn);
  }

  const delBtn = document.createElement('button');
  delBtn.className = 'delete-btn';
  delBtn.textContent = '×';
  delBtn.title = isEvent ? 'Xóa sự kiện' : 'Xóa việc';
  delBtn.onclick = (e) => {
    e.stopPropagation();
    deleteActiveTask(task.id);
  };

  rowEndActions.appendChild(delBtn);
  li.append(left, tags, rowEndActions);
  return li;
}

function renderArchivePanels() {
  const showCompleted = activeArchiveTab === 'completed';
  const showPastEvents = activeArchiveTab === 'pastEvents';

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

      const left = document.createElement('div');
      left.className = 'completed-left';

      const title = document.createElement('span');
      title.className = 'completed-title';
      title.textContent = task.title;
      left.appendChild(title);

      if (task.group) {
        const palette = getItemGroupColor(task.group);
        const groupPill = document.createElement('span');
        groupPill.className = 'item-group-pill';
        groupPill.style.cursor = 'default';
        groupPill.style.setProperty('--group-color', palette.color);
        groupPill.style.setProperty('--group-bg', palette.bg);
        groupPill.style.setProperty('--group-border', palette.border);
        groupPill.textContent = task.group;
        left.appendChild(groupPill);
      }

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
      li.append(left, actions);
      completedList.appendChild(li);
    });
  }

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

      if (ev.group) {
        const palette = getItemGroupColor(ev.group);
        const groupPill = document.createElement('span');
        groupPill.className = 'item-group-pill';
        groupPill.style.cursor = 'default';
        groupPill.style.setProperty('--group-color', palette.color);
        groupPill.style.setProperty('--group-bg', palette.bg);
        groupPill.style.setProperty('--group-border', palette.border);
        groupPill.textContent = ev.group;
        left.appendChild(groupPill);
      }

      const actions = document.createElement('div');
      actions.className = 'completed-actions';

      if (ev.dueDate) {
        const dateTag = document.createElement('span');
        dateTag.className = 'past-event-date';
        dateTag.textContent = formatExactDueText(ev.dueDate);
        actions.appendChild(dateTag);
      }

      const restoreBtn = document.createElement('button');
      restoreBtn.type = 'button';
      restoreBtn.className = 'restore-btn';
      restoreBtn.textContent = 'Khôi phục';
      restoreBtn.title = 'Đưa lại vào danh sách Sự kiện sắp tới';
      restoreBtn.onclick = () => restorePastEvent(ev.id);

      const permDelBtn = document.createElement('button');
      permDelBtn.type = 'button';
      permDelBtn.className = 'delete-btn';
      permDelBtn.textContent = '×';
      permDelBtn.title = 'Xóa vĩnh viễn';
      permDelBtn.onclick = () => permanentlyDeletePastEvent(ev.id);

      actions.append(restoreBtn, permDelBtn);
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
  const index = dailyTasks.findIndex((item) => item.id === id);
  if (index === -1) return;

  const [removed] = dailyTasks.splice(index, 1);
  expandedDailyIds.delete(id);
  undoStack.push({ type: 'deleteDaily', item: removed, index });

  Storage.saveDailyTasks(dailyTasks);
  syncDailySnapshotAndReminder();
  renderDaily();
  showUndoToast('Đã xóa việc định kỳ');
}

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
  pendingEditNotice = null;

  const groupVal = itemGroupInput ? (itemGroupInput.value.trim() || null) : null;
  const maxEventOrder = tasks
    .filter((t) => t.type === 'event')
    .reduce((max, ev) => Math.max(max, ev.eventOrder ?? -1), -1);
  const selectedPrio = taskPrioritySelect.value;
  const minManualOrder = tasks
    .filter((t) => t.type !== 'event')
    .reduce((min, t) => Math.min(min, t.manualOrder ?? 0), 0);

  tasks.unshift({
    id: crypto.randomUUID(),
    type: isEvent ? 'event' : 'task',
    title,
    group: groupVal,
    dueDate: parsedDateTime.dueValue,
    priority: isEvent ? null : selectedPrio,
    eventOrder: isEvent ? maxEventOrder + 1 : 0,
    manualOrder: !isEvent ? minManualOrder - 1 : 0,
    createdAt: new Date().toISOString()
  });

  if (isEvent && groupVal && selectedEventGroup !== 'ALL' && selectedEventGroup !== groupVal) {
    selectedEventGroup = 'ALL';
  }
  if (!isEvent && groupVal && selectedTaskGroup !== 'ALL' && selectedTaskGroup !== groupVal) {
    selectedTaskGroup = 'ALL';
  }

  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);
  taskTitleInput.value = '';
  if (itemGroupInput) itemGroupInput.value = '';
  clearDateSegments();
  renderTasks();
};

function updateTaskTitle(id, newTitle) {
  tasks = tasks.map((t) => (t.id === id ? { ...t, title: newTitle } : t));
  Storage.saveTasks(tasks);
  renderTasks();
}

function completeAndArchiveTask(id, listItemEl, checkboxEl) {
  if (listItemEl.classList.contains('completing')) return;
  if (checkboxEl) checkboxEl.disabled = true;
  listItemEl.classList.add('completing');
  setTimeout(() => {
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return;

    const [completed] = tasks.splice(index, 1);
    expandedItemIds.delete(id);
    if (editingItemId === id) {
      editingItemId = null;
      pendingEditNotice = null;
    }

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

function completeEventNow(id, listItemEl, triggerBtn) {
  if (listItemEl.classList.contains('completing')) return;
  if (triggerBtn) triggerBtn.disabled = true;
  listItemEl.classList.add('completing');
  setTimeout(() => {
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) return;

    const [finishedEvent] = tasks.splice(index, 1);
    expandedItemIds.delete(id);
    if (editingItemId === id) {
      editingItemId = null;
      pendingEditNotice = null;
    }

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

function deleteActiveTask(id) {
  const index = tasks.findIndex((t) => t.id === id);
  if (index === -1) return;

  const [removed] = tasks.splice(index, 1);
  expandedItemIds.delete(id);
  if (editingItemId === id) {
    editingItemId = null;
    pendingEditNotice = null;
  }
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

function restorePastEvent(id) {
  const index = pastEvents.findIndex((ev) => ev.id === id);
  if (index === -1) return;

  const [item] = pastEvents.splice(index, 1);
  const restored = { ...item, type: 'event' };
  delete restored.archivedAt;

  tasks.unshift(restored);
  tasks = sortTasks(tasks);

  Storage.savePastEvents(pastEvents);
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

  const toggleGuideBtn = document.getElementById('timer-toggle-guide-btn');
  const guideDrawer = document.getElementById('timer-guide-drawer');
  const presetsListEl = document.getElementById('timer-presets-list');
  const restoreDefaultsBtn = document.getElementById('timer-restore-defaults-btn');
  const savePresetBar = document.getElementById('timer-save-preset-bar');
  const savePresetBtn = document.getElementById('timer-save-preset-btn');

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
  let phase = 'study';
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

  function applySavedPrefsFromStorage() {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (saved) {
        if (saved.studyMins) studyInput.value = saved.studyMins;
        if (saved.breakMins) breakInput.value = saved.breakMins;
        if (typeof saved.showTip === 'boolean') showTipCheckbox.checked = saved.showTip;
        if (typeof saved.autoLoop === 'boolean') autoLoopCheckbox.checked = saved.autoLoop;
      }
    } catch (e) {}
  }

  applySavedPrefsFromStorage();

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
    closeNotifPopover();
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

  window.addEventListener('ff:data-hydrated', () => {
    presets = loadPresets();
    applySavedPrefsFromStorage();
    renderPresetsAndSync();
  });

  renderPresetsAndSync();
})();

// Phím tắt D (Định kỳ), N (Việc mới), E (Sự kiện mới), Esc (đóng bảng chọn) và Ctrl + Z (Hoàn tác)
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
    if (notifPopover && !notifPopover.classList.contains('hidden')) {
      closeNotifPopover();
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
    closeNotifPopover();
    switchComposerMode('task');
    taskTitleInput.focus();
  } else if (key === 'e') {
    e.preventDefault();
    closeShortcutPopover();
    closeNotifPopover();
    switchComposerMode('event');
    taskTitleInput.focus();
  } else if (key === 'd') {
    e.preventDefault();
    closeShortcutPopover();
    closeNotifPopover();
    if (activeRecurringView === 'all' && hasViewTab('daily')) {
      setActiveRecurringView('daily');
      renderDaily();
    }
    if (dailyTitleInput && dailyForm && dailyForm.isConnected) {
      dailyTitleInput.focus();
    }
  }
});

function refreshPeriodicState() {
  const now = new Date();
  const latestDay = formatDateKey(now);
  if (latestDay !== currentDayKey) {
    currentDayKey = latestDay;
    syncDailySnapshotAndReminder();
    renderYesterdayReminder();
    renderDaily();
  }

  const movedPastEvents = archiveExpiredEvents();

  if (!editingItemId && !taskList.querySelector('.inline-edit-input')) {
    renderTasks();
  } else {
    renderNotifications(now);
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
}

setInterval(() => {
  if (!document.hidden) {
    refreshPeriodicState();
  }
}, 30000);

// Khởi chạy lần đầu
setActiveRecurringView(activeRecurringView);
archiveExpiredEvents();
syncDailySnapshotAndReminder();
renderYesterdayReminder();
renderDaily();
renderTasks();
renderArchivePanels();
renderNotifications();

// ================= ĐỒNG BỘ DỮ LIỆU RA To-do_List_Data\todo_data.json =================
let isDesktopSyncEnabled = false;
let isDesktopHydrated = false;
let desktopSyncTimer = null;

function hasLocalAppData() {
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('ff_')) return true;
  }
  return false;
}

function countStoredItems(sourceObj) {
  if (!sourceObj || typeof sourceObj !== 'object') return 0;
  const listKeys = ['ff_tasks', 'ff_daily_tasks', 'ff_completed_tasks', 'ff_past_events'];
  let total = 0;
  listKeys.forEach((k) => {
    const raw = sourceObj[k];
    if (!raw) return;
    try {
      const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(arr)) total += arr.length;
    } catch (e) {}
  });
  return total;
}

function flushDesktopSyncNow() {
  if (desktopSyncTimer) {
    clearTimeout(desktopSyncTimer);
    desktopSyncTimer = null;
  }
  if (!isDesktopSyncEnabled) return;
  if (
    window.pywebview &&
    window.pywebview.api &&
    typeof window.pywebview.api.save_data === 'function'
  ) {
    const snapshot = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('ff_')) {
        snapshot[k] = localStorage.getItem(k);
      }
    }
    if (Object.keys(snapshot).length > 0) {
      window.pywebview.api.save_data(snapshot);
    }
  }
}

function syncAllToDesktopFile() {
  if (!isDesktopSyncEnabled) return;
  if (desktopSyncTimer) clearTimeout(desktopSyncTimer);
  desktopSyncTimer = setTimeout(flushDesktopSyncNow, 300);
}

function enableDesktopStorageHook() {
  if (isDesktopSyncEnabled) return;
  const origSetItem = localStorage.setItem.bind(localStorage);
  const origRemoveItem = localStorage.removeItem.bind(localStorage);

  localStorage.setItem = function (key, value) {
    origSetItem(key, value);
    if (key && key.startsWith('ff_')) {
      syncAllToDesktopFile();
    }
  };

  localStorage.removeItem = function (key) {
    origRemoveItem(key);
    if (key && key.startsWith('ff_')) {
      syncAllToDesktopFile();
    }
  };

  isDesktopSyncEnabled = true;
}

async function hydrateFromDesktopFile() {
  if (isDesktopHydrated) return;

  if (
    !window.pywebview ||
    !window.pywebview.api ||
    typeof window.pywebview.api.load_data !== 'function'
  ) {
    return;
  }

  isDesktopHydrated = true;

  try {
    const saved = await window.pywebview.api.load_data();
    const localSnapshot = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('ff_')) {
        localSnapshot[k] = localStorage.getItem(k);
      }
    }

    const remoteItemCount = countStoredItems(saved);
    const localItemCount = countStoredItems(localSnapshot);

    if (
      saved &&
      typeof saved === 'object' &&
      Object.keys(saved).length > 0 &&
      !(remoteItemCount === 0 && localItemCount > 0)
    ) {
      let hasDiff = false;
      Object.entries(saved).forEach(([k, v]) => {
        if (v !== null && v !== undefined) {
          const strVal = typeof v === 'string' ? v : JSON.stringify(v);
          if (localStorage.getItem(k) !== strVal) {
            localStorage.setItem(k, strVal);
            hasDiff = true;
          }
        }
      });

      if (hasDiff) {
        eventSortMode = Storage.getEventSortMode();
        taskSortMode = Storage.getTaskSortMode();
        eventGroupOrder = Storage.getEventGroupOrder();
        taskGroupOrder = Storage.getTaskGroupOrder();
        dailyTasks = Storage.getDailyTasks();
        tasks = sortTasks(hydrateOrders(Storage.getTasks().filter((t) => !t.completed)));
        completedTasks = purgeExpiredCompletedTasks(Storage.getCompletedTasks());
        pastEvents = purgeExpiredPastEvents(Storage.getPastEvents());
        readNotificationKeys = new Set(Storage.getReadNotifications());

        const archivedOnBoot = archiveExpiredEvents();
        syncDailySnapshotAndReminder();
        renderYesterdayReminder();
        renderDaily();
        renderTasks();
        renderArchivePanels();
        renderNotifications();
        window.dispatchEvent(new Event('ff:data-hydrated'));

        enableDesktopStorageHook();
        if (archivedOnBoot) {
          flushDesktopSyncNow();
        }
        return;
      }
    }

    enableDesktopStorageHook();
    if ((!saved || Object.keys(saved).length === 0 || (remoteItemCount === 0 && localItemCount > 0)) && hasLocalAppData()) {
      flushDesktopSyncNow();
    }
  } catch (err) {
    enableDesktopStorageHook();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushDesktopSyncNow();
  } else {
    refreshPeriodicState();
  }
});
window.addEventListener('pagehide', flushDesktopSyncNow);
window.addEventListener('beforeunload', flushDesktopSyncNow);

if (
  window.pywebview &&
  window.pywebview.api &&
  typeof window.pywebview.api.load_data === 'function'
) {
  hydrateFromDesktopFile();
} else {
  window.addEventListener('pywebviewready', hydrateFromDesktopFile, { once: true });
}