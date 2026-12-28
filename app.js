
"use strict";

/*
  OUR LITTLE UNIVERSE — SHARED FRIENDS TREE
  1. Add your Firebase config below.
  2. Create an owner email/password account in Firebase Authentication.
  3. Put the owner's Firebase UID in OWNER_UID.
*/

const FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Replace this with the UID of your owner account.
const OWNER_UID = "YOUR_OWNER_UID";

const defaultFriends = [
  { name: "The day-one", note: "Since the beginning" },
  { name: "My sunshine", note: "Always brings the light" },
  { name: "Partner in chaos", note: "Never a dull moment" },
  { name: "The listener", note: "Gets me, always" },
  { name: "My safe place", note: "A home in a person" }
];

const $ = id => document.getElementById(id);

let friends = [];
let memories = [];
let currentUser = null;
let isOwner = false;
let editingFriendId = null;
let databaseReady = false;
let toastTimer = null;

let auth;
let database;
let storage;

const messages = [
  "Send a message to someone you miss today. ✦",
  "Your people are your greatest plot twist.",
  "Make a memory. Take the blurry photo.",
  "A small check-in can mean the whole world.",
  "Some friendships feel like coming home.",
  "The best stories are better when shared.",
  "A true friend makes ordinary days golden."
];

const starMessages = [
  "Some people are stars. Even from far away, they still bring light.",
  "Friendship is a thousand little moments.",
  "You don't need a reason to check in on someone.",
  "The right people make the hard days softer.",
  "A memory becomes magic when you share it.",
  "Keep the people who feel like sunshine close."
];

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}

function setSyncStatus(message, error = false) {
  const status = $("syncStatus");
  if (!status) return;
  status.textContent = message;
  status.classList.toggle("error", error);
}

function safeText(value, max = 300) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function validImage(file) {
  if (!file) return true;
  if (!file.type.startsWith("image/")) {
    showToast("Please choose an image file.");
    return false;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast("Please use an image smaller than 5 MB.");
    return false;
  }
  return true;
}

async function uploadImage(file, folder) {
  if (!file) return "";

  if (!validImage(file)) {
    throw new Error("Invalid image file.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${folder}/${currentUser.uid}/${Date.now()}-${safeName}`;
  const reference = storage.ref().child(path);

  await reference.put(file, {
    contentType: file.type,
    cacheControl: "public,max-age=31536000"
  });

  return reference.getDownloadURL();
}

function requireDatabase() {
  if (!databaseReady || !database) {
    showToast("The shared tree is not connected yet. Check Firebase setup.");
    return false;
  }
  if (!currentUser) {
    showToast("Connecting visitor account. Please try again.");
    return false;
  }
  return true;
}

function openModal(friend = null, id = null) {
  editingFriendId = id;
  $("friendForm").reset();

  if (friend) {
    $("friendModalTitle").innerHTML = "Edit a <em>friend.</em>";
    $("friendName").value = friend.name || "";
    $("friendNote").value = friend.note || "";
    $("friendBirthday").value = friend.birthday || "";
    $("friendSince").value = friend.since || "";
  } else {
    $("friendModalTitle").innerHTML = "Plant a <em>new leaf.</em>";
  }

  $("modal").classList.add("open");
  setTimeout(() => $("friendName").focus(), 120);
}

function closeModal() {
  $("modal").classList.remove("open");
  editingFriendId = null;
}

function openOwnerModal() {
  $("ownerModal").classList.add("open");
  setTimeout(() => $("ownerEmail").focus(), 120);
}

function closeOwnerModal() {
  $("ownerModal").classList.remove("open");
}

function updateOwnerUI() {
  $("ownerStatus").textContent = isOwner ? "Tree keeper mode" : "Visitor mode";
  $("ownerLoginButton").hidden = isOwner;
  $("ownerLogoutButton").hidden = !isOwner;
  $("importLabel").hidden = !isOwner;

  document.body.classList.toggle("owner-mode", isOwner);
}

function createFriendLeaf(friend, id, index) {
  const positions = [
    [28, 27], [43, 16], [58, 26], [70, 42],
    [20, 48], [37, 40], [54, 48], [76, 27],
    [31, 61], [62, 63], [46, 68], [16, 35]
  ];

  const button = document.createElement("button");
  button.type = "button";
  button.className = "friend-leaf";
  button.textContent = friend.name || "Friend";
  button.title = friend.note || friend.name || "Friend";

  const [x, y] = positions[index % positions.length];
  const cycle = Math.floor(index / positions.length);

  button.style.left = `calc(${x}% + ${cycle * 2}px)`;
  button.style.top = `calc(${y}% + ${cycle * 13}px)`;
  button.style.animationDelay = `${(index % 6) * -0.55}s`;

  button.addEventListener("click", () => {
    const details = [
      friend.note || "A special part of this universe.",
      friend.birthday ? `Birthday: ${friend.birthday}` : "",
      friend.since ? `Friends since: ${friend.since}` : ""
    ].filter(Boolean).join(" · ");

    showToast(`${friend.name} ✦ ${details}`);
  });

  if (friend.photoURL) {
    button.classList.add("has-photo");
    button.style.setProperty("--friend-photo", `url("${friend.photoURL}")`);
  }

  if (isOwner) {
    const controls = document.createElement("span");
    controls.className = "friend-owner-controls";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", event => {
      event.stopPropagation();
      openModal(friend, id);
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.title = "Delete friend";
    remove.addEventListener("click", async event => {
      event.stopPropagation();
      if (!confirm(`Delete ${friend.name} from the tree?`)) return;

      try {
        await database.ref(`friends/${id}`).remove();
        showToast("Friend removed from the tree.");
      } catch (error) {
        console.error(error);
        showToast("Could not delete this friend.");
      }
    });

    controls.append(edit, remove);
    button.appendChild(controls);
  }

  return button;
}

function renderTree() {
  const cloud = $("friendCloud");
  cloud.replaceChildren();

  friends.forEach((item, index) => {
    cloud.appendChild(createFriendLeaf(item.data, item.id, index));
  });

  $("friendCount").textContent = friends.length;
}

function renderTimeline() {
  const list = $("timelineList");
  list.replaceChildren();

  const entries = friends
    .filter(item => item.data.since)
    .map(item => ({
      date: item.data.since,
      title: `${item.data.name} became part of the tree`,
      note: item.data.note || "A new friendship began."
    }))
    .concat(
      memories
        .filter(item => item.data.date)
        .map(item => ({
          date: item.data.date,
          title: item.data.title,
          note: item.data.text || "A memory worth keeping."
        }))
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Add a friendship start date or a dated memory to begin your timeline.";
    list.appendChild(empty);
    return;
  }

  entries.forEach(entry => {
    const article = document.createElement("article");
    article.className = "timeline-item";

    const date = document.createElement("time");
    date.textContent = entry.date;

    const heading = document.createElement("h3");
    heading.textContent = entry.title;

    const note = document.createElement("p");
    note.textContent = entry.note;

    article.append(date, heading, note);
    list.appendChild(article);
  });
}

function renderMemories() {
  const grid = $("memoriesGrid");

  grid.querySelectorAll(".shared-memory").forEach(node => node.remove());

  memories.forEach(item => {
    const memory = item.data;
    const card = document.createElement("article");
    card.className = "moment-card shared-memory";

    const art = document.createElement("div");
    art.className = "moment-art shared-memory-art";

    if (memory.photoURL) {
      const image = document.createElement("img");
      image.src = memory.photoURL;
      image.alt = memory.title || "Shared memory";
      image.loading = "lazy";
      art.appendChild(image);
    } else {
      const symbol = document.createElement("span");
      symbol.className = "memory-symbol";
      symbol.textContent = "✦";
      art.appendChild(symbol);
    }

    const meta = document.createElement("div");
    meta.className = "moment-meta";

    const date = document.createElement("span");
    date.textContent = memory.date || "A SHARED MEMORY";

    const title = document.createElement("h3");
    title.textContent = memory.title || "A little moment";

    const description = document.createElement("p");
    description.textContent = memory.text || "";

    meta.append(date, title, description);

    if (isOwner) {
      const controls = document.createElement("div");
      controls.className = "memory-owner-controls";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Edit";
      edit.addEventListener("click", () => editMemory(item.id, memory));

      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => deleteMemory(item.id, memory.title));

      controls.append(edit, remove);
      meta.appendChild(controls);
    }

    card.append(art, meta);
    grid.appendChild(card);
  });
}

async function addFriend(event) {
  event.preventDefault();

  if (!requireDatabase()) return;

  const name = safeText($("friendName").value, 24);
  const note = safeText($("friendNote").value, 120);
  const birthday = $("friendBirthday").value;
  const since = $("friendSince").value;
  const photoFile = $("friendPhoto").files[0];

  if (!name) return;

  if (editingFriendId && !isOwner) {
    showToast("Only the tree owner can edit friends.");
    return;
  }

  if (!editingFriendId) {
    const duplicate = friends.some(item =>
      item.data.name.toLowerCase() === name.toLowerCase()
    );

    if (duplicate) {
      showToast("That friend already has a leaf here ✦");
      return;
    }
  }

  const submit = $("friendForm").querySelector('[type="submit"]');
  submit.disabled = true;

  try {
    let photoURL = "";

    if (photoFile) {
      photoURL = await uploadImage(photoFile, "friend-photos");
    } else if (editingFriendId) {
      const old = friends.find(item => item.id === editingFriendId);
      photoURL = old?.data.photoURL || "";
    }

    const friendData = {
      name,
      note,
      birthday,
      since,
      photoURL,
      updatedAt: Date.now()
    };

    if (editingFriendId) {
      await database.ref(`friends/${editingFriendId}`).update(friendData);
      showToast("Friend profile updated ✦");
    } else {
      friendData.createdAt = Date.now();
      await database.ref("friends").push(friendData);
      showToast(`${name} has a place in your tree ✦`);
    }

    closeModal();
    $("friendForm").reset();
  } catch (error) {
    console.error(error);
    showToast(error.message || "Could not save friend. Check Firebase rules.");
  } finally {
    submit.disabled = false;
  }
}

async function addMemory(event) {
  event.preventDefault();
  if (!requireDatabase()) return;

  const title = safeText($("memoryTitle").value, 60);
  const text = safeText($("memoryText").value, 300);
  const date = $("memoryDate").value;
  const photoFile = $("memoryPhoto").files[0];

  if (!title || !text) return;

  const submit = $("memoryForm").querySelector('[type="submit"]');
  submit.disabled = true;

  try {
    let photoURL = "";
    if (photoFile) {
      photoURL = await uploadImage(photoFile, "memory-photos");
    }

    await database.ref("memories").push({
      title,
      text,
      date,
      photoURL,
      createdAt: Date.now(),
      submittedBy: currentUser.uid
    });

    $("memoryForm").reset();
    showToast("Your memory has joined the universe ✦");
  } catch (error) {
    console.error(error);
    showToast(error.message || "Could not share memory. Check Firebase setup.");
  } finally {
    submit.disabled = false;
  }
}

async function editMemory(id, memory) {
  if (!isOwner) return;

  const title = prompt("Edit memory title:", memory.title || "");
  if (title === null) return;

  const text = prompt("Edit memory description:", memory.text || "");
  if (text === null) return;

  try {
    await database.ref(`memories/${id}`).update({
      title: safeText(title, 60),
      text: safeText(text, 300),
      updatedAt: Date.now()
    });
    showToast("Memory updated.");
  } catch (error) {
    console.error(error);
    showToast("Could not update memory.");
  }
}

async function deleteMemory(id, title) {
  if (!isOwner || !confirm(`Delete memory "${title}"?`)) return;

  try {
    await database.ref(`memories/${id}`).remove();
    showToast("Memory deleted.");
  } catch (error) {
    console.error(error);
    showToast("Could not delete memory.");
  }
}

function listenForSharedData() {
  database.ref("friends").on("value", snapshot => {
    const data = snapshot.val() || {};
    friends = Object.entries(data).map(([id, value]) => ({
      id,
      data: value
    })).filter(item => item.data && typeof item.data.name === "string");

    renderTree();
    renderTimeline();
  }, error => {
    console.error(error);
    setSyncStatus("Could not read friends. Check Realtime Database rules.", true);
  });

  database.ref("memories").on("value", snapshot => {
    const data = snapshot.val() || {};
    memories = Object.entries(data).map(([id, value]) => ({
      id,
      data: value
    })).filter(item => item.data && typeof item.data.title === "string");

    renderMemories();
    renderTimeline();
  }, error => {
    console.error(error);
    setSyncStatus("Could not read memories. Check database rules.", true);
  });

  databaseReady = true;
  setSyncStatus("✦ Connected — everyone is seeing the same shared tree.");
}

function addLeafSparkles() {
  const group = $("leafDots");
  if (!group) return;

  const ns = "http://www.w3.org/2000/svg";

  for (let i = 0; i < 55; i++) {
    const dot = document.createElementNS(ns, "circle");
    const angle = Math.random() * Math.PI * 2;
    const radius = 75 + Math.random() * 150;

    dot.setAttribute("cx", 450 + Math.cos(angle) * radius);
    dot.setAttribute("cy", 245 + Math.sin(angle) * radius * .75);
    dot.setAttribute("r", 1.5 + Math.random() * 3);
    dot.setAttribute("class", "leaf-dot");
    dot.style.animation = `pulse ${2 + Math.random() * 4}s ease-in-out infinite`;
    dot.style.animationDelay = `${Math.random() * -5}s`;

    group.appendChild(dot);
  }
}

function createStarField() {
  const field = $("starField");
  if (!field) return;

  const count = 28;

  for (let i = 0; i < count; i++) {
    const star = document.createElement("button");
    star.type = "button";
    star.className = "sky-star";
    star.textContent = i % 4 === 0 ? "✧" : "✦";
    star.style.left = `${4 + Math.random() * 92}%`;
    star.style.top = `${5 + Math.random() * 82}%`;
    star.style.animationDelay = `${Math.random() * -4}s`;
    star.setAttribute("aria-label", "Reveal a friendship message");

    star.addEventListener("click", () => {
      const message = starMessages[Math.floor(Math.random() * starMessages.length)];
      showToast(message);
    });

    field.appendChild(star);
  }
}

function initializeMusic() {
  const audio = $("backgroundMusic");
  const volume = $("musicVolume");
  const toggle = $("musicToggle");

  audio.volume = Number(volume.value);

  volume.addEventListener("input", () => {
    audio.volume = Number(volume.value);
  });

  $("saveMusicUrl").addEventListener("click", () => {
    const url = $("musicUrl").value.trim();

    if (!url) {
      showToast("Paste an audio URL first.");
      return;
    }

    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      audio.src = parsed.href;
      audio.load();
      showToast("Music source set. Press play when ready.");
    } catch {
      showToast("Please enter a valid http or https audio URL.");
    }
  });

  toggle.addEventListener("click", async () => {
    if (!audio.src) {
      showToast("Set an audio URL first. Use music you have permission to play.");
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
        toggle.textContent = "Ⅱ Pause Music";
      } catch (error) {
        console.error(error);
        showToast("Playback was blocked or the audio URL is unavailable.");
      }
    } else {
      audio.pause();
      toggle.textContent = "▶ Play Music";
    }
  });

  audio.addEventListener("ended", () => {
    toggle.textContent = "▶ Play Music";
  });
  audio.addEventListener("pause", () => {
    toggle.textContent = "▶ Play Music";
  });
  audio.addEventListener("play", () => {
    toggle.textContent = "Ⅱ Pause Music";
  });
}

function exportBackup() {
  const backup = {
    format: "our-little-universe-backup-v1",
    exportedAt: new Date().toISOString(),
    friends: friends.map(item => item.data),
    memories: memories.map(item => item.data)
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `friends-tree-backup-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);

  showToast("Backup downloaded.");
}

async function importBackup(file) {
  if (!isOwner) {
    showToast("Only the owner can import a backup.");
    return;
  }

  if (!file) return;

  try {
    const backup = JSON.parse(await file.text());

    if (backup.format !== "our-little-universe-backup-v1") {
      throw new Error("This backup file is not recognized.");
    }

    if (!Array.isArray(backup.friends) || !Array.isArray(backup.memories)) {
      throw new Error("The backup file is missing friends or memories.");
    }

    if (!confirm("Import this backup? Existing entries will remain; imported entries will be added.")) {
      return;
    }

    const friendsRef = database.ref("friends");
    const memoriesRef = database.ref("memories");

    for (const friend of backup.friends.slice(0, 300)) {
      if (!friend || typeof friend.name !== "string") continue;
      await friendsRef.push({
        name: safeText(friend.name, 24),
        note: safeText(friend.note, 120),
        birthday: safeText(friend.birthday, 20),
        since: safeText(friend.since, 20),
        photoURL: safeText(friend.photoURL, 1000),
        createdAt: Date.now()
      });
    }

    for (const memory of backup.memories.slice(0, 300)) {
      if (!memory || typeof memory.title !== "string") continue;
      await memoriesRef.push({
        title: safeText(memory.title, 60),
        text: safeText(memory.text, 300),
        date: safeText(memory.date, 20),
        photoURL: safeText(memory.photoURL, 1000),
        createdAt: Date.now(),
        submittedBy: currentUser.uid
      });
    }

    showToast("Backup imported successfully.");
  } catch (error) {
    console.error(error);
    showToast(error.message || "Could not import backup.");
  } finally {
    $("importData").value = "";
  }
}

function bindEvents() {
  $("navAdd").addEventListener("click", () => openModal());
  $("addFriend").addEventListener("click", () => openModal());
  $("closeModal").addEventListener("click", closeModal);

  $("modal").addEventListener("click", event => {
    if (event.target === $("modal")) closeModal();
  });

  $("friendForm").addEventListener("submit", addFriend);
  $("memoryForm").addEventListener("submit", addMemory);

  $("surpriseBtn").addEventListener("click", () => {
    showToast(messages[Math.floor(Math.random() * messages.length)]);
  });

  $("ownerLoginButton").addEventListener("click", openOwnerModal);
  $("closeOwnerModal").addEventListener("click", closeOwnerModal);

  $("ownerModal").addEventListener("click", event => {
    if (event.target === $("ownerModal")) closeOwnerModal();
  });

  $("ownerForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!auth) return;

    const email = $("ownerEmail").value.trim();
    const password = $("ownerPassword").value;

    try {
      await auth.signInWithEmailAndPassword(email, password);
      closeOwnerModal();
      $("ownerForm").reset();
      showToast("Welcome back, tree keeper ✦");
    } catch (error) {
      console.error(error);
      showToast("Owner login failed. Check your email and password.");
    }
  });

  $("ownerLogoutButton").addEventListener("click", async () => {
    try {
      await auth.signOut();
      showToast("Signed out of owner mode.");
    } catch (error) {
      console.error(error);
      showToast("Could not sign out.");
    }
  });

  $("exportData").addEventListener("click", exportBackup);
  $("importData").addEventListener("change", event => {
    importBackup(event.target.files[0]);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeModal();
      closeOwnerModal();
    }
  });
}

function initializeFirebase() {
  const missingConfig = Object.values(FIREBASE_CONFIG).some(value =>
    typeof value === "string" && value.startsWith("YOUR_")
  );

  if (missingConfig || !FIREBASE_CONFIG.databaseURL) {
    setSyncStatus("Firebase setup required — add your project configuration in app.js.", true);
    friends = defaultFriends.map((data, index) => ({
      id: `demo-${index}`,
      data
    }));
    renderTree();
    renderTimeline();
    return;
  }

  try {
    if (!firebase.apps.length) {
      firebase.initializeApp(FIREBASE_CONFIG);
    }

    auth = firebase.auth();
    database = firebase.database();
    storage = firebase.storage();

    auth.onAuthStateChanged(async user => {
      if (!user) {
        currentUser = null;
        isOwner = false;
        updateOwnerUI();

        try {
          await auth.signInAnonymously();
        } catch (error) {
          console.error(error);
          setSyncStatus("Anonymous sign-in failed. Enable it in Firebase Authentication.", true);
        }
        return;
      }

      currentUser = user;
      isOwner = user.uid === OWNER_UID && OWNER_UID !== "YOUR_OWNER_UID";
      updateOwnerUI();

      if (!databaseReady) {
        listenForSharedData();
      } else {
        renderTree();
        renderMemories();
      }

      if (isOwner) {
        showToast("Owner access enabled ✦");
      }
    });

    setSyncStatus("Signing in and connecting to the shared tree…");
  } catch (error) {
    console.error(error);
    setSyncStatus("Firebase initialization failed. Check your configuration.", true);
  }
}

function initialize() {
  $("year").textContent = new Date().getFullYear();

  bindEvents();
  addLeafSparkles();
  createStarField();
  initializeMusic();
  updateOwnerUI();
  initializeFirebase();
}

document.addEventListener("DOMContentLoaded", initialize);
