// Tầng lưu trữ dữ liệu trên trình duyệt
const Storage = {
  getMilestones() {
    return JSON.parse(localStorage.getItem('ff_milestones') || '[]');
  },
  saveMilestones(data) {
    localStorage.setItem('ff_milestones', JSON.stringify(data));
  },
  getTasks() {
    return JSON.parse(localStorage.getItem('ff_tasks') || '[]');
  },
  saveTasks(data) {
    localStorage.setItem('ff_tasks', JSON.stringify(data));
  }
};

// Trạng thái ứng dụng
let milestones = Storage.getMilestones();
let tasks = Storage.getTasks();
let currentFilter = 'all';        // 'all' | 'active' | 'completed'
let selectedMilestoneId = null;   // Lọc task theo cột mốc đang chọn

// DOM Elements
const milestoneForm = document.getElementById('milestone-form');
const milestoneTitleInput = document.getElementById('milestone-title');
const milestoneDateInput = document.getElementById('milestone-date');
const milestonesGrid = document.getElementById('milestones-grid');
const clearFilterBtn = document.getElementById('clear-filter-btn');

const taskForm = document.getElementById('task-form');
const taskTitleInput = document.getElementById('task-title');
const taskMilestoneSelect = document.getElementById('task-milestone');
const taskPrioritySelect = document.getElementById('task-priority');
const taskList = document.getElementById('task-list');
const filterTabs = document.getElementById('filter-tabs');

// Tính toán thời gian đếm ngược & mức độ khẩn cấp
function getCountdownInfo(targetDateStr) {
  const now = new Date();
  const target = new Date(targetDateStr);
  const diffMs = target - now;

  if (diffMs <= 0) {
    return { text: 'Đã diễn ra', urgency: 'expired' };
  }

  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const totalHours = Math.floor(totalMinutes / 60);
  const days = Math.floor(totalHours / 24);

  let text = '';
  if (totalHours >= 48) {
    text = `Còn ${days} ngày`;
  } else {
    const minutes = totalMinutes % 60;
    text = `Còn ${totalHours}g ${minutes}p`;
  }

  let urgency = 'safe';
  if (totalHours < 48) {
    urgency = 'urgent';
  } else if (days <= 7) {
    urgency = 'warning';
  }

  return { text, urgency };
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Render danh sách cột mốc đếm ngược & cập nhật dropdown
function renderMilestones() {
  milestonesGrid.innerHTML = '';

  const sorted = [...milestones].sort(
    (a, b) => new Date(a.targetDate) - new Date(b.targetDate)
  );

  const prevSelectVal = taskMilestoneSelect.value;
  taskMilestoneSelect.innerHTML = '<option value="">-- Không gắn cột mốc --</option>';
  sorted.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.title;
    taskMilestoneSelect.appendChild(opt);
  });
  taskMilestoneSelect.value = prevSelectVal;

  clearFilterBtn.classList.toggle('hidden', selectedMilestoneId === null);

  if (sorted.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'Chưa có cột mốc nào. Hãy thêm ngày thi hoặc deadline quan trọng ở trên.';
    milestonesGrid.appendChild(empty);
    return;
  }

  sorted.forEach((m) => {
    const { text, urgency } = getCountdownInfo(m.targetDate);
    const linkedTasks = tasks.filter((t) => t.milestoneId === m.id);
    const completedCount = linkedTasks.filter((t) => t.completed).length;
    const percent = linkedTasks.length === 0
      ? 0
      : Math.round((completedCount / linkedTasks.length) * 100);

    const card = document.createElement('div');
    card.className = `milestone-card ${urgency} ${selectedMilestoneId === m.id ? 'selected' : ''}`;
    card.onclick = () => {
      selectedMilestoneId = selectedMilestoneId === m.id ? null : m.id;
      renderAll();
    };

    const top = document.createElement('div');
    top.className = 'milestone-top';

    const title = document.createElement('div');
    title.className = 'milestone-title';
    title.textContent = m.title;

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '×';
    delBtn.title = 'Xóa cột mốc';
    delBtn.onclick = (e) => {
      e.stopPropagation();
      deleteMilestone(m.id);
    };

    top.append(title, delBtn);

    const badge = document.createElement('div');
    badge.className = 'countdown-badge';
    badge.textContent = text;

    const meta = document.createElement('div');
    meta.className = 'milestone-meta';
    meta.textContent = `${formatDate(m.targetDate)} • Hoàn thành ${completedCount}/${linkedTasks.length} việc (${percent}%)`;

    const progressBar = document.createElement('div');
    progressBar.className = 'progress-bar';
    const progressFill = document.createElement('div');
    progressFill.className = 'progress-fill';
    progressFill.style.width = `${percent}%`;
    progressBar.appendChild(progressFill);

    card.append(top, badge, meta, progressBar);
    milestonesGrid.appendChild(card);
  });
}

// Render danh sách công việc
function renderTasks() {
  taskList.innerHTML = '';

  const milestoneMap = Object.fromEntries(milestones.map((m) => [m.id, m.title]));

  const filtered = tasks.filter((t) => {
    if (selectedMilestoneId && t.milestoneId !== selectedMilestoneId) return false;
    if (currentFilter === 'active' && t.completed) return false;
    if (currentFilter === 'completed' && !t.completed) return false;
    return true;
  });

  if (filtered.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'Không có công việc nào trong mục này.';
    taskList.appendChild(empty);
    return;
  }

  filtered.forEach((task) => {
    const li = document.createElement('li');
    li.className = `task-item ${task.completed ? 'completed' : ''}`;

    const left = document.createElement('div');
    left.className = 'task-left';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.onchange = () => toggleTask(task.id);

    const title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = task.title;

    left.append(checkbox, title);

    const tags = document.createElement('div');
    tags.className = 'task-tags';

    if (task.milestoneId && milestoneMap[task.milestoneId]) {
      const mBadge = document.createElement('span');
      mBadge.className = 'badge badge-milestone';
      mBadge.textContent = milestoneMap[task.milestoneId];
      tags.appendChild(mBadge);
    }

    const pBadge = document.createElement('span');
    pBadge.className = `badge badge-${task.priority}`;
    pBadge.textContent = task.priority;
    tags.appendChild(pBadge);

    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '×';
    delBtn.title = 'Xóa công việc';
    delBtn.onclick = () => deleteTask(task.id);

    li.append(left, tags, delBtn);
    taskList.appendChild(li);
  });
}

function renderAll() {
  renderMilestones();
  renderTasks();
}

// Các thao tác CRUD
milestoneForm.onsubmit = (e) => {
  e.preventDefault();
  const title = milestoneTitleInput.value.trim();
  const targetDate = milestoneDateInput.value;
  if (!title || !targetDate) return;

  milestones.push({
    id: crypto.randomUUID(),
    title,
    targetDate
  });
  Storage.saveMilestones(milestones);
  milestoneForm.reset();
  renderAll();
};

function deleteMilestone(id) {
  milestones = milestones.filter((m) => m.id !== id);
  tasks = tasks.map((t) => (t.milestoneId === id ? { ...t, milestoneId: null } : t));
  if (selectedMilestoneId === id) selectedMilestoneId = null;

  Storage.saveMilestones(milestones);
  Storage.saveTasks(tasks);
  renderAll();
}

taskForm.onsubmit = (e) => {
  e.preventDefault();
  const title = taskTitleInput.value.trim();
  if (!title) return;

  tasks.unshift({
    id: crypto.randomUUID(),
    title,
    completed: false,
    priority: taskPrioritySelect.value,
    milestoneId: taskMilestoneSelect.value || null,
    createdAt: new Date().toISOString()
  });

  Storage.saveTasks(tasks);
  taskTitleInput.value = '';
  renderAll();
};

function toggleTask(id) {
  tasks = tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t));
  Storage.saveTasks(tasks);
  renderAll();
}

function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  Storage.saveTasks(tasks);
  renderAll();
}

// Bộ lọc & phím tắt
filterTabs.onclick = (e) => {
  if (!e.target.classList.contains('tab')) return;
  document.querySelectorAll('.tab').forEach((btn) => btn.classList.remove('active'));
  e.target.classList.add('active');
  currentFilter = e.target.dataset.filter;
  renderTasks();
};

clearFilterBtn.onclick = () => {
  selectedMilestoneId = null;
  renderAll();
};

document.addEventListener('keydown', (e) => {
  const tag = document.activeElement.tagName;
  if (e.key.toLowerCase() === 'n' && tag !== 'INPUT' && tag !== 'SELECT') {
    e.preventDefault();
    taskTitleInput.focus();
  }
});

// Tự động cập nhật đồng hồ đếm ngược mỗi 1 phút
setInterval(renderMilestones, 60000);

// Khởi chạy lần đầu
renderAll();