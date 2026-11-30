import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// ==========================================
// 1. FIREBASE CONFIG
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyCHUylo-P1tZI8hNELwzEOMY48UINNKXjM",
  authDomain: "schnitzeljagd-9e517.firebaseapp.com",
  projectId: "schnitzeljagd-9e517",
  storageBucket: "schnitzeljagd-9e517.firebasestorage.app",
  messagingSenderId: "842734950462",
  appId: "1:842734950462:web:6f9660bcf5fdefbc40996f"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ==========================================
// 2. EIGENE BILDER EINBINDEN
// ==========================================
const CUSTOM_IMAGES = {
  "gate-img": "",
  "auth-img": "",
  "menu-img": "",
  "game-img": "",
  "rules-img": "",
  "leaderboard-img": "",
  "settings-img": ""
};

function applyCustomImages() {
  Object.entries(CUSTOM_IMAGES).forEach(([id, src]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (src && src.trim()) {
      el.src = src.trim();
      el.classList.remove("hidden");
    } else {
      el.removeAttribute("src");
      el.classList.add("hidden");
    }
  });
}
applyCustomImages();

// ==========================================
// 3. EINSTELLUNGEN (WHITEMODE & LAUTSTÄRKE)
// ==========================================
let whitemode = localStorage.getItem("sj_whitemode") === "1";
let mediaVolume = Number(localStorage.getItem("sj_volume") ?? 80);

function applySettingsUI() {
  document.body.classList.toggle("whitemode", whitemode);
  const wmBtn = document.getElementById("btn-toggle-whitemode");
  if (wmBtn) wmBtn.textContent = `Whitemode: ${whitemode ? "AN" : "AUS"}`;

  const slider = document.getElementById("volume-slider");
  const valLabel = document.getElementById("volume-value");
  if (slider) slider.value = String(mediaVolume);
  if (valLabel) valLabel.textContent = `${mediaVolume}%`;

  document.querySelectorAll("audio, video").forEach((media) => {
    media.volume = mediaVolume / 100;
  });
}
applySettingsUI();

document.getElementById("btn-toggle-whitemode").addEventListener("click", () => {
  whitemode = !whitemode;
  localStorage.setItem("sj_whitemode", whitemode ? "1" : "0");
  applySettingsUI();
});

document.getElementById("volume-slider").addEventListener("input", (e) => {
  mediaVolume = Number(e.target.value);
  localStorage.setItem("sj_volume", String(mediaVolume));
  applySettingsUI();
});

// ==========================================
// 4. ZUGANGSSPERRE (PASSWORT: 7)
// ==========================================
const GATE_HASH = "7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451";

async function sha256(text) {
  if (window.crypto && window.crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return text;
}

const gateScreen = document.getElementById("gate-screen");
const authScreen = document.getElementById("auth-screen");
const menuScreen = document.getElementById("menu-screen");
let gateUnlocked = sessionStorage.getItem("hunt_gate_ok") === "1";

function showScreen(target) {
  [gateScreen, authScreen, menuScreen].forEach((s) => s.classList.remove("active"));
  target.classList.add("active");
}

document.getElementById("gate-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = document.getElementById("gate-password").value.trim();
  const errEl = document.getElementById("gate-error");

  if ((await sha256(pw)) === GATE_HASH || pw === "7") {
    gateUnlocked = true;
    sessionStorage.setItem("hunt_gate_ok", "1");
    errEl.textContent = "";
    routeUser(auth.currentUser);
  } else {
    errEl.textContent = "Falsches Passwort.";
  }
});

// ==========================================
// 5. REGISTRIERUNG & LOGIN
// ==========================================
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const authError = document.getElementById("auth-error");

tabLogin.addEventListener("click", () => {
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  loginForm.classList.add("active");
  registerForm.classList.remove("active");
  authError.textContent = "";
});

tabRegister.addEventListener("click", () => {
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  registerForm.classList.add("active");
  loginForm.classList.remove("active");
  authError.textContent = "";
});

function normalizeUsername(name) {
  return name.trim().toLowerCase();
}

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";

  const username = document.getElementById("reg-username").value.trim();
  const usernameLower = normalizeUsername(username);
  const email = document.getElementById("reg-email").value.trim().toLowerCase();
  const password = document.getElementById("reg-password").value;

  if (username.length < 2) {
    authError.textContent = "Benutzername zu kurz.";
    return;
  }

  try {
    const nameQuery = query(
      collection(db, "users"),
      where("usernameLower", "==", usernameLower),
      limit(1)
    );
    const existing = await getDocs(nameQuery);
    if (!existing.empty) {
      authError.textContent = "Benutzername bereits vergeben.";
      return;
    }

    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await setDoc(doc(db, "users", cred.user.uid), {
      username,
      usernameLower,
      email,
      chapter: 1,
      totalTimeMs: 0,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp()
    });
  } catch (err) {
    authError.textContent =
      err.code === "auth/email-already-in-use"
        ? "E-Mail wird bereits verwendet."
        : "Registrierung fehlgeschlagen.";
  }
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";

  const identifier = document.getElementById("login-identifier").value.trim();
  const password = document.getElementById("login-password").value;

  try {
    let loginEmail = identifier;
    if (!identifier.includes("@")) {
      const q = query(
        collection(db, "users"),
        where("usernameLower", "==", normalizeUsername(identifier)),
        limit(1)
      );
      const snap = await getDocs(q);
      if (snap.empty || !snap.docs[0].data().email) {
        authError.textContent = "Benutzer oder Passwort falsch.";
        return;
      }
      loginEmail = snap.docs[0].data().email;
    }
    await signInWithEmailAndPassword(auth, loginEmail, password);
  } catch {
    authError.textContent = "Login fehlgeschlagen.";
  }
});

document.getElementById("logout-btn").addEventListener("click", () => signOut(auth));

// ==========================================
// 6. KAPITEL-DEFINITIONEN & ZEITMESSUNG
// ==========================================
const CHAPTERS = {
  1: {
    page: "kapitel1.html",
    question: "Was ist Connors Lieblingszahl?",
    prompt: "42**9",
    solution: "06"
  }
};

let activeUser = null;
let activeProfile = { username: "Spieler", chapter: 1, totalTimeMs: 0 };
let currentChapterNum = 1;
let keypadValue = "";

function formatDuration(ms) {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return "-";
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

async function ensureChapterStartTime(uid, chapterNum) {
  const chRef = doc(db, "users", uid, "chapters", String(chapterNum));
  const snap = await getDoc(chRef);
  if (!snap.exists() || !snap.data().firstOpenedAt) {
    const now = new Date();
    await setDoc(
      chRef,
      {
        chapter: chapterNum,
        firstOpenedAt: Timestamp.fromDate(now),
        solvedAt: null,
        durationMs: null
      },
      { merge: true }
    );
    return now;
  }
  return snap.data().firstOpenedAt?.toDate ? snap.data().firstOpenedAt.toDate() : null;
}

async function logInputAttempt(uid, chapterNum, inputValue, isCorrect) {
  try {
    await addDoc(collection(db, "users", uid, "inputs"), {
      chapter: chapterNum,
      inputValue,
      isCorrect,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    console.error("Input-Log Fehler:", err);
  }
}

async function openChapter(chapterNum) {
  if (!activeUser) return;
  currentChapterNum = chapterNum;
  keypadValue = "";

  document.getElementById("game-start-view").classList.add("hidden");
  document.getElementById("game-chapter-view").classList.remove("hidden");
  document.getElementById("btn-next-chapter").classList.add("hidden");
  document.getElementById("chapter-feedback").textContent = "";
  document.getElementById("chapter-feedback").className = "msg";

  const chDef = CHAPTERS[chapterNum];
  const slot = document.getElementById("chapter-slot");

  await ensureChapterStartTime(activeUser.uid, chapterNum);

  if (chapterNum === 1 && chDef) {
    slot.innerHTML = `
      <p class="muted">${chDef.question}</p>
      <div class="code-display">${chDef.prompt}</div>
      <div id="keypad-display" class="keypad-screen"></div>
      <div class="keypad-grid">
        <button type="button" class="btn pad-btn" data-digit="1">1</button>
        <button type="button" class="btn pad-btn" data-digit="2">2</button>
        <button type="button" class="btn pad-btn" data-digit="3">3</button>
        <button type="button" class="btn pad-btn" data-digit="4">4</button>
        <button type="button" class="btn pad-btn" data-digit="5">5</button>
        <button type="button" class="btn pad-btn" data-digit="6">6</button>
        <button type="button" class="btn pad-btn" data-digit="7">7</button>
        <button type="button" class="btn pad-btn" data-digit="8">8</button>
        <button type="button" class="btn pad-btn" data-digit="9">9</button>
        <button type="button" class="btn pad-btn" data-action="clear">Löschen</button>
        <button type="button" class="btn pad-btn" data-digit="0">0</button>
        <button type="button" class="btn pad-btn" data-action="confirm">Bestätigen</button>
      </div>
    `;
    bindKeypadEvents();
  } else {
    slot.innerHTML = `
      <p class="muted">KAPITEL ${chapterNum}</p>
      <p class="muted">Für dieses Kapitel wurde noch kein Rätsel hinterlegt.</p>
    `;
  }
}

function bindKeypadEvents() {
  const disp = document.getElementById("keypad-display");
  const fb = document.getElementById("chapter-feedback");

  document.querySelectorAll(".pad-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const digit = btn.dataset.digit;
      const action = btn.dataset.action;

      if (digit !== undefined && keypadValue.length < 6) {
        keypadValue += digit;
        disp.textContent = keypadValue;
      } else if (action === "clear") {
        keypadValue = "";
        disp.textContent = "";
        fb.textContent = "";
      } else if (action === "confirm") {
        if (!keypadValue || !activeUser) return;
        const chDef = CHAPTERS[currentChapterNum];
        const isCorrect = chDef && keypadValue === chDef.solution;

        await logInputAttempt(activeUser.uid, currentChapterNum, keypadValue, isCorrect);

        if (isCorrect) {
          await completeCurrentChapter();
          fb.textContent = `Kapitel ${currentChapterNum} geschafft!`;
          fb.className = "msg ok";
          document.getElementById("btn-next-chapter").classList.remove("hidden");
        } else {
          fb.textContent = "Falscher Code.";
          fb.className = "msg err";
        }
      }
    });
  });
}

async function completeCurrentChapter() {
  const uid = activeUser.uid;
  const chRef = doc(db, "users", uid, "chapters", String(currentChapterNum));
  const chSnap = await getDoc(chRef);
  const now = new Date();

  let durationMs = 0;
  if (chSnap.exists() && chSnap.data().firstOpenedAt?.toDate) {
    durationMs = Math.max(0, now.getTime() - chSnap.data().firstOpenedAt.toDate().getTime());
  }

  await setDoc(
    chRef,
    {
      chapter: currentChapterNum,
      solvedAt: Timestamp.fromDate(now),
      durationMs
    },
    { merge: true }
  );

  const allChaptersSnap = await getDocs(collection(db, "users", uid, "chapters"));
  let summedTimeMs = 0;
  allChaptersSnap.forEach((d) => {
    if (typeof d.data().durationMs === "number") {
      summedTimeMs += d.data().durationMs;
    }
  });

  const nextChapter = Math.min(20, currentChapterNum + 1);
  await updateDoc(doc(db, "users", uid), {
    chapter: nextChapter,
    totalTimeMs: summedTimeMs,
    lastSolvedAt: Timestamp.fromDate(now)
  });

  activeProfile.chapter = nextChapter;
  activeProfile.totalTimeMs = summedTimeMs;
  document.getElementById("current-chapter-display").textContent = nextChapter;
}

document.getElementById("btn-start-game").addEventListener("click", async () => {
  if (!activeUser) return;
  const startChap = activeProfile.chapter || 1;
  await openChapter(startChap);
});

document.getElementById("btn-next-chapter").addEventListener("click", async () => {
  await openChapter(currentChapterNum + 1);
});

// ==========================================
// 7. LEADERBOARD (GESAMT & KAPITEL 1-20)
// ==========================================
const chapterSelect = document.getElementById("lb-chapter-select");
for (let i = 1; i <= 20; i++) {
  const opt = document.createElement("option");
  opt.value = String(i);
  opt.textContent = `Kapitel ${i}`;
  chapterSelect.appendChild(opt);
}

document.getElementById("btn-lb-overall").addEventListener("click", () => {
  document.getElementById("btn-lb-overall").classList.add("active");
  document.getElementById("btn-lb-chapter").classList.remove("active");
  document.getElementById("lb-overall-view").classList.remove("hidden");
  document.getElementById("lb-chapter-view").classList.add("hidden");
  renderOverallLeaderboard();
});

document.getElementById("btn-lb-chapter").addEventListener("click", () => {
  document.getElementById("btn-lb-chapter").classList.add("active");
  document.getElementById("btn-lb-overall").classList.remove("active");
  document.getElementById("lb-chapter-view").classList.remove("hidden");
  document.getElementById("lb-overall-view").classList.add("hidden");
  renderChapterLeaderboard(Number(chapterSelect.value));
});

chapterSelect.addEventListener("change", () => {
  renderChapterLeaderboard(Number(chapterSelect.value));
});

async function renderOverallLeaderboard() {
  const listEl = document.getElementById("lb-overall-list");
  listEl.innerHTML = `<p class="muted">Lade Gesamt-Leaderboard...</p>`;

  const usersSnap = await getDocs(collection(db, "users"));
  const rows = [];

  for (const uDoc of usersSnap.docs) {
    const uData = uDoc.data();
    const chSnap = await getDocs(collection(db, "users", uDoc.id, "chapters"));
    let sumMs = 0;
    chSnap.forEach((c) => {
      if (typeof c.data().durationMs === "number") {
        sumMs += c.data().durationMs;
      }
    });

    rows.push({
      username: uData.username || "Spieler",
      chapter: uData.chapter || 1,
      totalTimeMs: sumMs
    });
  }

  rows.sort((a, b) => {
    if (b.chapter !== a.chapter) return b.chapter - a.chapter;
    return a.totalTimeMs - b.totalTimeMs;
  });

  if (!rows.length) {
    listEl.innerHTML = `<p class="muted">Noch keine Einträge.</p>`;
    return;
  }

  listEl.innerHTML = rows
    .map(
      (r, idx) => `
      <div class="lb-item">
        <span>#${idx + 1} ${r.username} (Kapitel ${r.chapter})</span>
        <span>${formatDuration(r.totalTimeMs)}</span>
      </div>
    `
    )
    .join("");
}

async function renderChapterLeaderboard(chapterNum) {
  const listEl = document.getElementById("lb-chapter-list");
  listEl.innerHTML = `<p class="muted">Lade Kapitel ${chapterNum}...</p>`;

  const usersSnap = await getDocs(collection(db, "users"));
  const entries = [];

  for (const uDoc of usersSnap.docs) {
    const uData = uDoc.data();
    const chSnap = await getDoc(doc(db, "users", uDoc.id, "chapters", String(chapterNum)));
    if (chSnap.exists() && typeof chSnap.data().durationMs === "number") {
      entries.push({
        username: uData.username || "Spieler",
        durationMs: chSnap.data().durationMs
      });
    }
  }

  entries.sort((a, b) => a.durationMs - b.durationMs);

  if (!entries.length) {
    listEl.innerHTML = `<p class="muted">Noch niemand hat Kapitel ${chapterNum} gelöst.</p>`;
    return;
  }

  listEl.innerHTML = entries
    .map(
      (e, idx) => `
      <div class="lb-item">
        <span>#${idx + 1} ${e.username}</span>
        <span>${formatDuration(e.durationMs)}</span>
      </div>
    `
    )
    .join("");
}

let unsubscribeLeaderboard = null;

function startAutoLeaderboard() {
  if (unsubscribeLeaderboard) {
    unsubscribeLeaderboard();
    unsubscribeLeaderboard = null;
  }

  unsubscribeLeaderboard = onSnapshot(collection(db, "users"), async () => {
    if (!document.getElementById("lb-chapter-view").classList.contains("hidden")) {
      await renderChapterLeaderboard(Number(chapterSelect.value));
    } else {
      await renderOverallLeaderboard();
    }
  });
}

// ==========================================
// 8. MENÜ & ROUTING
// ==========================================
document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));

    btn.classList.add("active");
    const panelId = btn.dataset.panel;
    document.getElementById(panelId).classList.add("active");

    if (panelId === "panel-leaderboard") {
      if (!document.getElementById("lb-overall-view").classList.contains("hidden")) {
        renderOverallLeaderboard();
      } else {
        renderChapterLeaderboard(Number(chapterSelect.value));
      }
    }
  });
});

async function routeUser(user) {
  if (!gateUnlocked) {
    showScreen(gateScreen);
    return;
  }
  if (!user) {
    activeUser = null;
    if (unsubscribeLeaderboard) {
      unsubscribeLeaderboard();
      unsubscribeLeaderboard = null;
    }
    showScreen(authScreen);
    return;
  }

  activeUser = user;
  const snap = await getDoc(doc(db, "users", user.uid));
  const fallbackName =
    user.email && user.email.includes("@")
      ? user.email.split("@")[0]
      : "Spieler";

  activeProfile = snap.exists()
    ? snap.data()
    : { username: fallbackName, chapter: 1, totalTimeMs: 0 };

  const displayName =
    activeProfile.username && activeProfile.username.trim()
      ? activeProfile.username.trim()
      : fallbackName;

  const chap = activeProfile.chapter || 1;
  document.getElementById("user-meta").textContent = `${displayName} // ${user.email || ""}`;
  document.getElementById("current-chapter-display").textContent = chap;

  try {
    await addDoc(collection(db, "users", user.uid, "logins"), {
      chapter: chap,
      loggedInAt: serverTimestamp()
    });
    await updateDoc(doc(db, "users", user.uid), {
      username: displayName,
      lastLoginAt: serverTimestamp()
    });
  } catch (err) {
    console.error("Login-Log Fehler:", err);
  }

  startAutoLeaderboard();
  await renderOverallLeaderboard();
  showScreen(menuScreen);
}

onAuthStateChanged(auth, (user) => {
  routeUser(user);
});