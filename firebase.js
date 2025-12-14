// firebase.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBh3GAQQjPcrQlawByV28ixvMvvBSqO-m8",
  authDomain: "habit-tracker-493bb.firebaseapp.com",
  projectId: "habit-tracker-493bb",
  storageBucket: "habit-tracker-493bb.firebasestorage.app",
  messagingSenderId: "352907807782",
  appId: "1:352907807782:web:bfb592f47d9623c478aae7"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

