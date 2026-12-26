import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD7JBOIJ__t84-OsScMbxO1m1NSbIaM1Co",
  authDomain: "santuario-cabc5.firebaseapp.com",
  projectId: "santuario-cabc5",
  storageBucket: "santuario-cabc5.firebasestorage.app",
  messagingSenderId: "890311570365",
  appId: "1:890311570365:web:b383a7df8691e3c197d8d4",
  measurementId: "G-VP4REGPVW5"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const ROOM_ID = "SANT01";
const roomRef = doc(db, "rooms", ROOM_ID);

let applyingRemoteUpdate = false;
let connectedOnce = false;

function setSyncStatus(label, isError = false) {
  window.__santuarioSyncStatus = { label, isError };
  const el = document.querySelector("[data-sync-status]");
  if (el) {
    el.textContent = label;
    el.className = isError
      ? "text-[10px] text-amber-300 font-semibold mt-0.5"
      : "text-[10px] text-emerald-400 font-semibold mt-0.5";
  }
}

window.persistCloud = async function persistCloud(stateObj) {
  if (applyingRemoteUpdate) return;
  try {
    await setDoc(
      roomRef,
      {
        scene: stateObj.scene,
        unlockSpecials: Boolean(stateObj.unlockSpecials),
        characters: stateObj.characters || [],
        messages: (stateObj.messages || []).slice(-120),
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    connectedOnce = true;
    setSyncStatus("● Online (Firestore)");
  } catch (err) {
    console.error("Erro ao salvar no Firestore:", err);
    setSyncStatus(`● Local (${err?.code || "erro"})`, true);
  }
};

export function startRoomSync(getState, setState, renderFn, scrollFn) {
  setSyncStatus("● Conectando...");

  const timeoutId = setTimeout(() => {
    if (!connectedOnce) {
      setSyncStatus("● Local (Firestore não respondeu)", true);
    }
  }, 6000);

  getDoc(roomRef)
    .then((snap) => {
      clearTimeout(timeoutId);
      if (!snap.exists()) {
        window.persistCloud(getState());
      } else {
        connectedOnce = true;
        setSyncStatus("● Online (Firestore)");
      }
    })
    .catch((err) => {
      clearTimeout(timeoutId);
      console.error("Erro ao ler sala no Firestore:", err);
      setSyncStatus(`● Local (${err?.code || "sem acesso"})`, true);
    });

  return onSnapshot(
    roomRef,
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.metadata.fromCache && !snap.exists()) return;
      clearTimeout(timeoutId);
      connectedOnce = true;

      if (!snap.exists()) return;
      const remote = snap.data();
      const current = getState();

      applyingRemoteUpdate = true;
      setState({
        ...current,
        scene: remote.scene || current.scene,
        unlockSpecials: Boolean(remote.unlockSpecials),
        characters: Array.isArray(remote.characters) ? remote.characters : current.characters,
        messages: Array.isArray(remote.messages) ? remote.messages : current.messages
      });
      renderFn();
      if (scrollFn) scrollFn();
      setSyncStatus(snap.metadata.fromCache ? "● Cache local" : "● Online (Firestore)");
      setTimeout(() => {
        applyingRemoteUpdate = false;
      }, 80);
    },
    (err) => {
      clearTimeout(timeoutId);
      console.error("Erro no onSnapshot:", err);
      setSyncStatus(`● Local (${err?.code || "bloqueado"})`, true);
    }
  );
}
