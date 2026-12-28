```javascript
"use strict";

const STORAGE_KEY = "our-little-universe-friends-v1";

const defaultFriends = [
  { name: "The day-one", note: "Since the beginning" },
  { name: "My sunshine", note: "Always brings the light" },
  { name: "Partner in chaos", note: "Never a dull moment" },
  { name: "The listener", note: "Gets me, always" },
  { name: "My safe place", note: "A home in a person" }
];

const $ = id => document.getElementById(id);

let friends = loadFriends();

function loadFriends() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    return Array.isArray(saved)
      ? saved.filter(x => x && typeof x.name === "string")
      : defaultFriends;

  } catch {
    return defaultFriends;
  }
}

function saveFriends() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(friends));
  } catch {
    showToast("Could not save this change.");
  }
}

function renderTree() {

  const cloud = $("friendCloud");

  cloud.replaceChildren();

  const positions = [
    [28, 27],
    [43, 16],
    [58, 26],
    [70, 42],
    [20, 48],
    [37, 40],
    [54, 48],
    [76, 27],
    [31, 61],
    [62, 63],
    [46, 68],
    [16, 35]
  ];

  friends.forEach((friend, index) => {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "friend-leaf";
    button.textContent = friend.name;
    button.title = friend.note || friend.name;

    const [x, y] = positions[index % positions.length];

    const cycle = Math.floor(index / positions.length);

    button.style.left = `calc(${x}% + ${cycle * 2}px)`;
    button.style.top = `calc(${y}% + ${cycle * 13}px)`;

    button.style.animationDelay =
      `${(index % 6) * -0.55}s`;

    button.addEventListener("click", () => {

      showToast(
        friend.note || `${friend.name} is part of your universe ✦`
      );

    });

    cloud.appendChild(button);

  });

  $("friendCount").textContent = friends.length;

}

function openModal() {

  $("modal").classList.add("open");

  setTimeout(() => {
    $("friendName").focus();
  }, 150);

}

function closeModal() {

  $("modal").classList.remove("open");

}

function showToast(message) {

  const toast = $("toast");

  toast.textContent = message;

  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);

}


// ADD FRIEND BUTTONS

$("navAdd").addEventListener("click", openModal);

$("addFriend").addEventListener("click", openModal);

$("closeModal").addEventListener("click", closeModal);


// CLOSE POPUP

$("modal").addEventListener("click", event => {

  if (event.target === $("modal")) {
    closeModal();
  }

});

document.addEventListener("keydown", event => {

  if (event.key === "Escape") {
    closeModal();
  }

});


// ADD NEW FRIEND

$("friendForm").addEventListener("submit", event => {

  event.preventDefault();

  const name = $("friendName").value.trim();

  const note = $("friendNote").value.trim();

  if (!name) return;

  const alreadyExists = friends.some(friend =>
    friend.name.toLowerCase() === name.toLowerCase()
  );

  if (alreadyExists) {

    showToast("That friend already has a leaf here ✦");

    return;

  }

  friends.push({
    name: name,
    note: note
  });

  saveFriends();

  renderTree();

  event.target.reset();

  closeModal();

  showToast(`${name} has a place in your tree ✦`);

});


// RANDOM HAPPINESS MESSAGE

$("surpriseBtn").addEventListener("click", () => {

  const messages = [

    "Send a message to someone you miss today. ✦",

    "Your people are your greatest plot twist.",

    "Make a memory. Take the blurry photo.",

    "A small check-in can mean the whole world.",

    "Some friendships feel like coming home."

  ];

  const randomMessage =
    messages[Math.floor(Math.random() * messages.length)];

  showToast(randomMessage);

});


// ANIMATED TREE LIGHTS

function addLeafSparkles() {

  const group = $("leafDots");

  const ns = "http://www.w3.org/2000/svg";

  for (let i = 0; i < 55; i++) {

    const dot = document.createElementNS(ns, "circle");

    const angle = Math.random() * Math.PI * 2;

    const radius = 75 + Math.random() * 150;

    dot.setAttribute(
      "cx",
      450 + Math.cos(angle) * radius
    );

    dot.setAttribute(
      "cy",
      245 + Math.sin(angle) * radius * .75
    );

    dot.setAttribute(
      "r",
      1.5 + Math.random() * 3
    );

    dot.setAttribute("class", "leaf-dot");

    dot.style.animation =
      `pulse ${2 + Math.random() * 4}s ease-in-out infinite`;

    dot.style.animationDelay =
      `${Math.random() * -5}s`;

    group.appendChild(dot);

  }

}


// FOOTER YEAR

$("year").textContent = new Date().getFullYear();


// INITIALIZE

renderTree();

addLeafSparkles();
```
