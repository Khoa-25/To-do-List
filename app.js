const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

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

// Sắp xếp: Cao -> Trung bình -> Thấp; cùng mức ưu tiên thì việc có ngày gần hơn xếp trước
function sortTasks(list) {
  return [...list].sort((a, b) => {
    const pDiff = (PRIORITY_WEIGHT[a.priority] || 2) - (PRIORITY_WEIGHT[b.priority] || 2);
    if (pDiff !== 0) return pDiff;

    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return 0;
  });
}

// Tính số ngày còn lại đến ngày thi / hạn chót
function getCountdownInfo(dueDateStr) {
  const [y, m, d] = dueDateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));

  const formattedDate = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  const tooltip = `Ngày: ${formattedDate}`;

  if (diffDays < 0) {
    return {
      text: `Quá hạn ${Math.abs(diffDays)} ngày`,
      className: 'countdown-overdue',
      tooltip
    };
  }
  if (diffDays === 0) {
    return { text: 'Hôm nay', className: 'countdown-urgent', tooltip };
  }
  if (diffDays === 1) {
    return { text: 'Ngày mai', className: 'countdown-urgent', tooltip };
  }
  if (diffDays <= 3) {
    return { text: `Còn ${diffDays} ngày`, className: 'countdown-urgent', tooltip };
  }
  if (diffDays <= 7) {
    return { text: `Còn ${diffDays} ngày`, className: 'countdown-soon', tooltip };
  }
  return { text: `Còn ${diffDays} ngày`, className: 'countdown-normal', tooltip };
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
const taskDueDateInput = document.getElementById('task-due-date');
const taskPrioritySelect = document.getElementById('task-priority');
const taskList = document.getElementById('task-list');

const completedToggleBtn = document.getElementById('completed-toggle');
const completedChevron = document.getElementById('completed-chevron');
const completedCountEl = document.getElementById('completed-count');
const completedPanel = document.getElementById('completed-panel');
const completedList = document.getElementById('completed-list');

const undoToast = document.getElementById('undo-toast');
const toastMessage = document.getElementById('toast-message');
const toastUndoBtn = document.getElementById('toast-undo-btn');

// Đồng bộ trạng thái việc hằng ngày hôm qua & hôm nay
function syncDailySnapshotAndReminder() {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  const snapshot = Storage.getDailySnapshot();

  // Nếu snapshot lưu lại đúng là của ngày hôm qua -> kiểm tra các việc chưa hoàn thành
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

  // Cập nhật snapshot của ngày hôm nay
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

    // Sự kiện kéo thả chuột sắp xếp thứ tự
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
  if (!title) return;

  tasks.unshift({
    id: crypto.randomUUID(),
    title,
    dueDate: taskDueDateInput.value || null,
    priority: taskPrioritySelect.value,
    createdAt: new Date().toISOString()
  });

  tasks = sortTasks(tasks);
  Storage.saveTasks(tasks);
  taskTitleInput.value = '';
  taskDueDateInput.value = '';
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

// Phím tắt D (Hằng ngày), N (Việc mới) và Ctrl + Z (Hoàn tác)
document.addEventListener('keydown', (e) => {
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

// Tự động cập nhật qua ngày mới & dọn mục quá 30 ngày
setInterval(() => {
  const latestDay = getTodayKey();
  if (latestDay !== currentDayKey) {
    currentDayKey = latestDay;
    syncDailySnapshotAndReminder();
    renderYesterdayReminder();
    renderDaily();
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