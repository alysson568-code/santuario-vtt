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
  apiKey: "AIzaSyD7JBOIJ__t84-OsScMbx01m1NS...",
  authDomain: "santuario-cabc5.firebaseapp.com",
  projectId: "santuario-cabc5",
  storageBucket: "santuario-cabc5.firebasestorage.app",
  messagingSenderId: "890311570365",
  appId: "1:890311570365:web:b383a7df8691e3...",
  measurementId: "G-VP4REGPVW5"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const ROOM_ID = "SANT01";
const roomRef = doc(db, "rooms", ROOM_ID);

let applyingRemoteUpdate = false;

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
  } catch (err) {
    console.error("Erro ao salvar no Firestore:", err);
  }
};

export function startRoomSync(getState, setState, renderFn, scrollFn) {
  getDoc(roomRef).then((snap) => {
    if (!snap.exists()) {
      window.persistCloud(getState());
    }
  });

  return onSnapshot(roomRef, (snap) => {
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
    setTimeout(() => {
      applyingRemoteUpdate = false;
    }, 50);
  });
}
