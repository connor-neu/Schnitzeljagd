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
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// ==========================================
// 1. FIREBASE CONFIG EINTRAGEN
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
// 2. ZUGANGSSPERRE (Passwort: 7)
// ==========================================
const GATE_HASH = "7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451"; // SHA-256 von "7"

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const gateScreen = document.getElementById("gate-screen");
const authScreen = document.getElementById("auth-screen");
const menuScreen = document.getElementById("menu-screen");

let unlocked = sessionStorage.getItem("hunt_gate_ok") === "1";

function showScreen(target) {
  [gateScreen, authScreen, menuScreen].forEach((s) => s.classList.remove("active"));
  target.classList.add("active");
}

document.getElementById("gate-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = document.getElementById("gate-password").value.trim();
  const errEl = document.getElementById("gate-error");

  if ((await sha256(pw)) === GATE_HASH) {
    unlocked = true;
    sessionStorage.setItem("hunt_gate_ok", "1");
    errEl.textContent = "";
    route(auth.currentUser);
  } else {
    errEl.textContent = "Falscher Zugangscode.";
  }
});

// ==========================================
// 3. FIREBASE LOGIN & REGISTRIERUNG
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

function toAuthEmail(username) {
  const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "_");
  return `${clean}@endgame.local`;
}

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";
  const username = document.getElementById("reg-user").value.trim();
  const password = document.getElementById("reg-pass").value;

  if (username.length < 2) {
    authError.textContent = "Mindestens 2 Zeichen für den Benutzernamen.";
    return;
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, toAuthEmail(username), password);
    await setDoc(doc(db, "users", cred.user.uid), {
      username,
      level: 1,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    authError.textContent =
      err.code === "auth/email-already-in-use"
        ? "Name bereits vergeben."
        : "Registrierung fehlgeschlagen.";
  }
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.textContent = "";
  const username = document.getElementById("login-user").value.trim();
  const password = document.getElementById("login-pass").value;

  try {
    await signInWithEmailAndPassword(auth, toAuthEmail(username), password);
  } catch {
    authError.textContent = "Name oder Passwort stimmt nicht.";
  }
});

document.getElementById("logout-btn").addEventListener("click", () => signOut(auth));

// ==========================================
// 4. HAUPTMENÜ & NAVIGATION
// ==========================================
document.querySelectorAll(".menu-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".menu-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".subpanel").forEach((p) => p.classList.remove("active"));

    btn.classList.add("active");
    document.getElementById(btn.dataset.section).classList.add("active");
  });
});

async function route(user) {
  if (!unlocked) {
    showScreen(gateScreen);
    return;
  }
  if (!user) {
    showScreen(authScreen);
    return;
  }

  const snap = await getDoc(doc(db, "users", user.uid));
  const data = snap.exists() ? snap.data() : { username: "Spieler", level: 1 };

  document.getElementById("player-name").textContent = data.username;
  document.getElementById("player-level").textContent = data.level ?? 1;
  showScreen(menuScreen);
}

onAuthStateChanged(auth, (user) => route(user));