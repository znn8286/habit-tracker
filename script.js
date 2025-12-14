// ===== Firebase Imports =====
import { auth, db } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  doc, getDoc, setDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// ===== Cloud Storage Helpers =====
async function loadHabitsFromCloud(uid) {
  const ref = doc(db, "users", uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return [];
  return snap.data().habits || [];
}

async function saveHabitsToCloud(uid, habits) {
  const ref = doc(db, "users", uid);
  await setDoc(ref, { habits }, { merge: true });
}

// ===== Global State =====
let currentUser = null;
let habitsCache = [];

let activeHabitIndex = 0;
let currentYear = new Date().getFullYear();
let currentMonth = new Date().getMonth(); // 0-11

// ===== Date Helpers (Local Time) =====
function formatDateLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function getToday() {
  return formatDateLocal(new Date());
}

// ===== Streak =====
function calculateStreak(dates) {
  let streak = 0;
  let day = new Date();
  while (true) {
    const dateStr = formatDateLocal(day);
    if (dates.includes(dateStr)) {
      streak++;
      day.setDate(day.getDate() - 1);
    } else break;
  }
  return streak;
}

// ===== Monthly Rate =====
function getMonthInfo() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const prefix = `${y}-${String(m + 1).padStart(2, "0")}`;
  return { daysInMonth, prefix };
}
function calculateMonthlyRate(dates) {
  const { daysInMonth, prefix } = getMonthInfo();
  const doneThisMonth = dates.filter(d => d.startsWith(prefix)).length;
  const percent = Math.round((doneThisMonth / daysInMonth) * 100);
  return { doneThisMonth, daysInMonth, percent };
}

// ===== Habit CRUD (Cloud) =====
async function addHabit() {
  if (!currentUser) return alert("請先登入");
  const input = document.getElementById("habitInput");
  const name = input.value.trim();
  if (!name) return;

  habitsCache.push({ name, dates: [] });
  await saveHabitsToCloud(currentUser.uid, habitsCache);

  input.value = "";
  renderHabits();
  renderCalendar();
}
window.addHabit = addHabit; // 讓 HTML onclick 找得到

async function deleteHabit(index) {
  if (!currentUser) return alert("請先登入");
  if (!habitsCache[index]) return;

  const ok = confirm(`確定要刪除「${habitsCache[index].name}」嗎？`);
  if (!ok) return;

  habitsCache.splice(index, 1);
  if (activeHabitIndex >= habitsCache.length) activeHabitIndex = 0;

  await saveHabitsToCloud(currentUser.uid, habitsCache);

  renderHabits();
  renderCalendar();
}
window.deleteHabit = deleteHabit;

// ===== Check-in =====
async function toggleToday(index) {
  if (!currentUser) return alert("請先登入");
  if (!habitsCache[index]) return;

  const today = getToday();
  const dates = habitsCache[index].dates;

  const i = dates.indexOf(today);
  if (i === -1) dates.push(today);
  else dates.splice(i, 1);

  await saveHabitsToCloud(currentUser.uid, habitsCache);

  renderHabits();
  renderCalendar();
}
window.toggleToday = toggleToday;

// ===== Habit List UI =====
function setActiveHabit(index) {
  activeHabitIndex = index;
  renderHabits();
  renderCalendar();
}
window.setActiveHabit = setActiveHabit;

function renderHabits() {
  const list = document.getElementById("habitList");
  list.innerHTML = "";

  const today = getToday();

  habitsCache.forEach((habit, index) => {
    const li = document.createElement("li");

    const doneToday = habit.dates.includes(today);
    const streak = calculateStreak(habit.dates);
    const rate = calculateMonthlyRate(habit.dates);

    li.innerHTML = `
      <div>
        <span style="margin-right:10px;">
          ${doneToday ? "✅" : "⬜"} ${habit.name}
        </span>

        <button onclick="toggleToday(${index})">
          ${doneToday ? "取消" : "完成"}
        </button>

        <button onclick="deleteHabit(${index})" style="margin-left:5px;">🗑</button>
        <button onclick="setActiveHabit(${index})" style="margin-left:5px;">月曆</button>
      </div>

      <div style="font-size: 14px; color: #ff6b00;">
        🔥 Streak：${streak} 天
      </div>

      <div style="font-size: 14px;">
        📊 本月完成率：${rate.percent}%（${rate.doneThisMonth}/${rate.daysInMonth}）
      </div>
    `;

    list.appendChild(li);
  });

  if (habitsCache.length === 0) activeHabitIndex = 0;
}

// ===== Calendar =====
function prevMonth() {
  currentMonth--;
  if (currentMonth < 0) {
    currentMonth = 11;
    currentYear--;
  }
  renderCalendar();
}
function nextMonth() {
  currentMonth++;
  if (currentMonth > 11) {
    currentMonth = 0;
    currentYear++;
  }
  renderCalendar();
}
window.prevMonth = prevMonth;
window.nextMonth = nextMonth;

async function toggleDateForActiveHabit(dateStr) {
  if (!currentUser) return alert("請先登入");
  if (!habitsCache[activeHabitIndex]) return;

  const dates = habitsCache[activeHabitIndex].dates;
  const i = dates.indexOf(dateStr);
  if (i === -1) dates.push(dateStr);
  else dates.splice(i, 1);

  await saveHabitsToCloud(currentUser.uid, habitsCache);

  renderHabits();
  renderCalendar();
}

function renderCalendar() {
  const grid = document.getElementById("calendarGrid");
  const label = document.getElementById("monthLabel");
  const title = document.getElementById("calendarTitle");
  if (!grid || !label || !title) return;

  grid.innerHTML = "";

  if (!habitsCache.length) {
    title.textContent = "月曆（尚無習慣）";
    label.textContent = "";
    return;
  }
  if (!habitsCache[activeHabitIndex]) activeHabitIndex = 0;

  const habit = habitsCache[activeHabitIndex];
  title.textContent = `月曆（${habit.name}）`;
  label.textContent = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;

  const firstDay = new Date(currentYear, currentMonth, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  for (let i = 0; i < startWeekday; i++) {
    const empty = document.createElement("div");
    empty.className = "dayCell empty";
    grid.appendChild(empty);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(currentYear, currentMonth, day);
    const dateStr = formatDateLocal(d);

    const cell = document.createElement("div");
    cell.className = "dayCell";
    cell.textContent = day;

    if (habit.dates.includes(dateStr)) cell.classList.add("done");

    cell.onclick = () => toggleDateForActiveHabit(dateStr);
    grid.appendChild(cell);
  }
}

// ===== Auth UI =====
function wireAuthButtons() {
  document.getElementById("btnSignUp").onclick = async () => {
    const email = document.getElementById("email").value.trim();
    const pw = document.getElementById("password").value.trim();
    if (!email || !pw) return alert("請輸入 email 與密碼");
    await createUserWithEmailAndPassword(auth, email, pw);
  };

  document.getElementById("btnSignIn").onclick = async () => {
    const email = document.getElementById("email").value.trim();
    const pw = document.getElementById("password").value.trim();
    if (!email || !pw) return alert("請輸入 email 與密碼");
    await signInWithEmailAndPassword(auth, email, pw);
  };

  document.getElementById("btnSignOut").onclick = async () => {
    await signOut(auth);
  };
}

// ===== Boot =====
window.onload = () => {
  wireAuthButtons();

  onAuthStateChanged(auth, async (user) => {
    currentUser = user;

    const btnSignOut = document.getElementById("btnSignOut");
    const userInfo = document.getElementById("userInfo");

    if (user) {
      btnSignOut.style.display = "inline-block";
      userInfo.textContent = `已登入：${user.email}`;

      habitsCache = await loadHabitsFromCloud(user.uid);
    } else {
      btnSignOut.style.display = "none";
      userInfo.textContent = "尚未登入";
      habitsCache = [];
    }

    renderHabits();
    renderCalendar();
  });
};

