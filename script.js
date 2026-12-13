/* =====================================
   HOTBeatz — MUSIC PLAYER
   Persistent library using IndexedDB
   Includes Queue Management
===================================== */

// =====================================
// 1. CUSTOM MODAL SYSTEM
// =====================================

const appModal = document.getElementById("appModal");
const modalTitle = document.getElementById("modalTitle");
const modalMessage = document.getElementById("modalMessage");
const modalIcon = document.getElementById("modalIcon");
const modalInput = document.getElementById("modalInput");
const modalOptions = document.getElementById("modalOptions");

const modalClose = document.getElementById("modalClose");
const modalCancel = document.getElementById("modalCancel");
const modalConfirm = document.getElementById("modalConfirm");

const toastContainer = document.getElementById("toastContainer");

let modalResolver = null;
let selectedModalOption = null;

function showAppModal({
  title,
  message,
  icon = "♫",
  input = false,
  placeholder = "",
  options = [],
  confirmText = "Continue"
}) {
  return new Promise((resolve) => {
    modalResolver = resolve;
    selectedModalOption = null;

    modalTitle.textContent = title;
    modalMessage.textContent = message;
    modalIcon.textContent = icon;
    modalConfirm.textContent = confirmText;

    modalInput.style.display = input ? "block" : "none";
    modalInput.value = "";
    modalInput.placeholder = placeholder;

    modalOptions.innerHTML = "";
    modalOptions.style.display = options.length ? "flex" : "none";

    options.forEach((option) => {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "modal-option";
      button.textContent = option.label;

      button.addEventListener("click", () => {
        selectedModalOption = option.value;

        modalOptions.querySelectorAll(".modal-option")
          .forEach((item) => item.classList.remove("selected"));

        button.classList.add("selected");
      });

      modalOptions.appendChild(button);
    });

    appModal.classList.add("active");

    if (input) {
      setTimeout(() => modalInput.focus(), 100);
    }
  });
}

function closeAppModal(result = null) {
  appModal.classList.remove("active");

  if (modalResolver) {
    modalResolver(result);
    modalResolver = null;
  }
}

modalClose.addEventListener("click", () => closeAppModal());
modalCancel.addEventListener("click", () => closeAppModal());

modalConfirm.addEventListener("click", () => {
  if (modalInput.style.display !== "none") {
    const value = modalInput.value.trim();

    if (!value) {
      modalInput.focus();
      return;
    }

    closeAppModal(value);

  } else if (modalOptions.style.display !== "none") {
    if (selectedModalOption === null) return;

    closeAppModal(selectedModalOption);

  } else {
    closeAppModal(true);
  }
});

appModal.addEventListener("click", (event) => {
  if (event.target === appModal) {
    closeAppModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && appModal.classList.contains("active")) {
    closeAppModal();
  }
});


// =====================================
// 2. TOAST NOTIFICATIONS
// =====================================

function showToast(message) {
  const toast = document.createElement("div");

  toast.className = "toast";
  toast.textContent = message;

  toastContainer.appendChild(toast);

  setTimeout(() => toast.remove(), 3000);
}


// =====================================
// 3. HTML ELEMENTS
// =====================================

const audio = document.getElementById("audioPlayer");
const fileInput = document.getElementById("fileInput");
const importButton = document.getElementById("importButton");
const emptyImport = document.getElementById("emptyImport");
const songList = document.getElementById("songList");
const emptyState = document.getElementById("emptyState");
const musicPlayer = document.getElementById("musicPlayer");
const closePlayerButton = document.getElementById("closePlayer");

const playButton = document.getElementById("playButton");
const previousButton = document.getElementById("previousButton");
const nextButton = document.getElementById("nextButton");
const shuffleButton = document.getElementById("shuffleButton");
const repeatButton = document.getElementById("repeatButton");
const likeButton = document.getElementById("likeButton");

const playerTitle = document.getElementById("playerTitle");
const playerArtist = document.getElementById("playerArtist");
const playerArt = document.getElementById("playerArt");

const progressBar = document.getElementById("progressBar");
const currentTime = document.getElementById("currentTime");
const duration = document.getElementById("duration");
const volumeBar = document.getElementById("volumeBar");
const searchInput = document.getElementById("searchInput");
const themeToggle = document.getElementById("themeToggle");
const featuredButton = document.getElementById("featuredButton");

const recentlyPlayedList = document.getElementById("recentlyPlayedList");

// Queue elements
const queuePanel = document.getElementById("queuePanel");
const queueToggleButton = document.getElementById("queueToggleButton");
const closeQueueButton = document.getElementById("closeQueueButton");
const clearQueueButton = document.getElementById("clearQueueButton");
const queueSongList = document.getElementById("queueSongList");
const queueCurrentSong = document.getElementById("queueCurrentSong");


// =====================================
// 4. APP VARIABLES
// =====================================

let songs = [];
let playlists = [];
let recentlyPlayed = [];

let currentPlaylistId = null;
let currentIndex = -1;

let isShuffle = false;
let isRepeat = false;

// Queue stores song IDs rather than array indexes.
let songQueue = [];


// =====================================
// 5. DATABASE SETTINGS
// =====================================

const DB_NAME = "HOTBeatzDatabase";
const DB_VERSION = 3;
const STORE_NAME = "musicLibrary";

let db;


// =====================================
// 6. OPEN DATABASE
// =====================================

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, {
          keyPath: "id"
        });
      }

      if (!database.objectStoreNames.contains("playlists")) {
        database.createObjectStore("playlists", {
          keyPath: "id"
        });
      }

      if (!database.objectStoreNames.contains("recentlyPlayed")) {
        database.createObjectStore("recentlyPlayed", {
          keyPath: "songId"
        });
      }
    };

    request.onsuccess = () => {
      db = request.result;

      db.onversionchange = () => {
        db.close();
      };

      resolve(db);
    };

    request.onerror = () => {
      reject(request.error);
    };

    request.onblocked = () => {
      showToast("Please close other HOTBeatz tabs to update storage.");
    };
  });
}


// =====================================
// 7. MUSIC DATABASE FUNCTIONS
// =====================================

function saveSongToDatabase(song) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    
    store.put({
      id: song.id,
      title: song.title,
      artist: song.artist,
      file: song.file,
      favorite: song.favorite,
      lyrics: song.lyrics || ""
    });
    
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function getAllSavedSongs() {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function deleteSongFromDatabase(id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}


// =====================================
// 8. RECENTLY PLAYED DATABASE
// =====================================

function saveRecentlyPlayed(songId) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("recentlyPlayed", "readwrite");

    transaction.objectStore("recentlyPlayed").put({
      songId: songId,
      playedAt: Date.now()
    });

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function getRecentlyPlayed() {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("recentlyPlayed", "readonly");
    const request = transaction.objectStore("recentlyPlayed").getAll();

    request.onsuccess = () => {
      const history = request.result.sort(
        (a, b) => b.playedAt - a.playedAt
      );

      resolve(history);
    };

    request.onerror = () => reject(request.error);
  });
}

function deleteRecentlyPlayed(songId) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("recentlyPlayed", "readwrite");

    transaction.objectStore("recentlyPlayed").delete(songId);

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}


// =====================================
// 9. PLAYLIST DATABASE FUNCTIONS
// =====================================

function savePlaylistToDatabase(playlist) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("playlists", "readwrite");

    transaction.objectStore("playlists").put(playlist);

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function getAllPlaylists() {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("playlists", "readonly");
    const request = transaction.objectStore("playlists").getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function deletePlaylistFromDatabase(id) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("playlists", "readwrite");

    transaction.objectStore("playlists").delete(id);

    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
}


// =====================================
// 10. RESTORE SAVED MUSIC
// =====================================

async function loadSavedMusic() {
  try {
    await openDatabase();

    const savedSongs = await getAllSavedSongs();

    playlists = await getAllPlaylists();

    songs = savedSongs.map((song) => ({
      ...song,
      url: URL.createObjectURL(song.file)
    }));

    recentlyPlayed = await getRecentlyPlayed();

    const validSongIds = new Set(songs.map((song) => song.id));

    const invalidHistory = recentlyPlayed.filter(
      (entry) => !validSongIds.has(entry.songId)
    );

    for (const entry of invalidHistory) {
      await deleteRecentlyPlayed(entry.songId);
    }

    recentlyPlayed = recentlyPlayed.filter(
      (entry) => validSongIds.has(entry.songId)
    );

    renderSongs();
    renderCollectionViews();
    renderPlaylists();
    renderRecentlyPlayed();
    renderDiscover();
    renderQueue();

    console.log("HOTBeatz library restored:", songs.length);

  } catch (error) {
    console.error("Could not restore music library:", error);

    showToast(
      "Could not open your music library. Please check browser storage permissions."
    );
  }
}


// =====================================
// 11. SECURE TEXT DISPLAY
// =====================================

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}


// =====================================
// 12. RENDER LIBRARY AND FAVOURITES
// =====================================

function renderCollectionViews() {
  const libraryContainer = document.getElementById("librarySongList");
  const favoriteContainer = document.getElementById("favoriteSongList");

  if (!libraryContainer || !favoriteContainer) return;

  libraryContainer.innerHTML = "";
  favoriteContainer.innerHTML = "";

  songs.forEach((song, index) => {
    libraryContainer.appendChild(
      createCollectionSong(song, index)
    );

    if (song.favorite) {
      favoriteContainer.appendChild(
        createCollectionSong(song, index)
      );
    }
  });

  if (!songs.length) {
    libraryContainer.innerHTML =
      '<p class="subtext">Your library is empty. Add some music!</p>';
  }

  if (!songs.some((song) => song.favorite)) {
    favoriteContainer.innerHTML =
      '<p class="subtext">You have no favourite songs yet.</p>';
  }
}


// =====================================
// 13. REUSABLE COLLECTION SONG ROW
// =====================================

function createCollectionSong(song, index) {
  const row = document.createElement("div");

  row.className = "song-row";

  row.innerHTML = `
    <div class="song-art">♫</div>

    <div class="song-info">
      <h4>${escapeHTML(song.title)}</h4>
      <p>${escapeHTML(song.artist || "Unknown Artist")}</p>
    </div>

    <button class="song-play" aria-label="Play song">▶</button>

    <button class="add-to-queue" aria-label="Add to queue">+</button>

    <button class="add-to-playlist" aria-label="Add to playlist">+</button>
  `;

  row.addEventListener("click", () => {
    playSong(index);
  });

  row.querySelector(".song-play").addEventListener("click", (event) => {
    event.stopPropagation();
    playSong(index);
  });

  row.querySelector(".add-to-queue").addEventListener("click", (event) => {
    event.stopPropagation();
    addToQueue(song.id);
  });

  row.querySelector(".add-to-playlist").addEventListener("click", (event) => {
    event.stopPropagation();
    showPlaylistChoices(song.id);
  });

  return row;
}


// =====================================
// 14. RENDER RECENTLY PLAYED
// =====================================

function renderRecentlyPlayed() {
  if (!recentlyPlayedList) return;

  recentlyPlayedList.innerHTML = "";

  const recentSongs = recentlyPlayed
    .map((entry) => songs.find((song) => song.id === entry.songId))
    .filter(Boolean);

  if (!recentSongs.length) {
    recentlyPlayedList.innerHTML = `
      <p class="empty-message">
        Your recently played songs will appear here.
      </p>
    `;

    return;
  }

  recentSongs.forEach((song) => {
    const index = songs.indexOf(song);

    recentlyPlayedList.appendChild(
      createCollectionSong(song, index)
    );
  });
}


// =====================================
// 15. ADD SONG TO PLAYLIST
// =====================================

async function showPlaylistChoices(songId) {
  if (!playlists.length) {
    showToast("Create a playlist first!");
    return;
  }

  const options = playlists.map((playlist) => ({
    label: `♫  ${playlist.name} (${playlist.songIds.length} songs)`,
    value: playlist.id
  }));

  const selectedId = await showAppModal({
    title: "Add to playlist",
    message: "Choose where you want to add this song.",
    icon: "♫",
    options: options,
    confirmText: "Add song"
  });

  if (selectedId === null) return;

  const playlist = playlists.find(
    (item) => item.id === selectedId
  );

  if (!playlist) return;

  if (playlist.songIds.includes(songId)) {
    showToast("This song is already in that playlist!");
    return;
  }

  playlist.songIds.push(songId);

  try {
    await savePlaylistToDatabase(playlist);

    renderPlaylists();

    if (currentPlaylistId === playlist.id) {
      openPlaylist(playlist.id);
    }

    showToast(`Added to ${playlist.name}!`);

  } catch (error) {
    playlist.songIds.pop();

    console.error("Could not add song to playlist:", error);

    showToast("Could not add this song.");
  }
}
// =====================================
// 16. IMPORT MULTIPLE SONGS
// =====================================

importButton.addEventListener("click", () => fileInput.click());
emptyImport.addEventListener("click", () => fileInput.click());

async function extractAlbumArtwork(file) {
  try {
    if (!window.jsmediatags) return null;

    return await new Promise((resolve) => {
      window.jsmediatags.read(file, {
        onSuccess: (result) => {
          const picture = result.tags.picture;
          if (!picture) return resolve(null);

          const bytes = new Uint8Array(picture.data);
          const blob = new Blob([bytes], { type: picture.format });
          resolve(URL.createObjectURL(blob));
        },
        onError: () => resolve(null)
      });
    });
  } catch (error) {
    console.error("Artwork extraction failed:", error);
    return null;
  }
}

fileInput.addEventListener("change", async (event) => {
  const files = Array.from(event.target.files);
  if (!files.length) return;

  let importedCount = 0;

  try {
    for (const file of files) {
      if (!file.type.startsWith("audio/")) continue;

      const songName = file.name.replace(/\.[^/.]+$/, "");
      const artwork = await extractAlbumArtwork(file);

      const song = {
        id: Date.now() + Math.random(),
        title: songName,
        artist: "Unknown Artist",
        file,
        url: URL.createObjectURL(file),
        artwork,
        favorite: false
      };

      await saveSongToDatabase(song);
      songs.push(song);
      importedCount++;
    }

    renderSongs();
    renderCollectionViews();
    renderDiscover();

    if (importedCount > 0) {
      showToast(`${importedCount} song(s) imported successfully!`);
    }
  } catch (error) {
    console.error("Import failed:", error);
    showToast("Some songs could not be saved. Check your available browser storage.");
  }

  fileInput.value = "";
});


// =====================================
// 17. DISPLAY MUSIC
// =====================================

function renderSongs(list = songs) {
  songList.innerHTML = "";
  emptyState.style.display = songs.length ? "none" : "flex";

  if (!list.length) {
    songList.innerHTML = '<p class="subtext">No songs found.</p>';
    return;
  }

  list.forEach((song) => {
    const index = songs.indexOf(song);
    const songElement = document.createElement("div");
    songElement.className = "song-row";

    songElement.innerHTML = `
      <div class="song-number">${index + 1}</div>
      <div class="song-art">♫</div>
      <div class="song-info">
        <h4>${escapeHTML(song.title)}</h4>
        <p>${escapeHTML(song.artist || "Unknown Artist")}</p>
      </div>
      <button class="song-favorite" aria-label="Toggle favourite">
        ${song.favorite ? "♥" : "♡"}
      </button>
      <button class="add-to-queue" aria-label="Add to queue">+</button>
      <button class="song-play" aria-label="Play song">▶</button>
    `;

    songElement.addEventListener("click", () => playSong(index));

    songElement.querySelector(".song-favorite").addEventListener("click", (event) => {
      event.stopPropagation();
      toggleFavorite(index);
    });

    songElement.querySelector(".add-to-queue").addEventListener("click", (event) => {
      event.stopPropagation();
      addToQueue(song.id);
    });

    songElement.querySelector(".song-play").addEventListener("click", (event) => {
      event.stopPropagation();
      playSong(index);
    });

    songList.appendChild(songElement);
  });
}


// =====================================
// 18. PLAY MUSIC
// =====================================

function updatePlayerArtwork(song) {
  if (!playerArt) return;

  if (song.artwork) {
    playerArt.innerHTML = "";

    const image = document.createElement("img");
    image.src = song.artwork;
    image.alt = song.title + " artwork";
    image.style.width = "100%";
    image.style.height = "100%";
    image.style.objectFit = "cover";
    image.style.borderRadius = "inherit";

    playerArt.appendChild(image);
  } else {
    playerArt.textContent = "♫";
  }
}

async function playSong(index) {
  if (index < 0 || index >= songs.length) return;

  musicPlayer.classList.add("visible");
  currentIndex = index;

  const song = songs[currentIndex];
  audio.src = song.url;

  playerTitle.textContent = song.title;
  playerArtist.textContent = song.artist || "Unknown Artist";
  updatePlayerArtwork(song);
  likeButton.textContent = song.favorite ? "♥" : "♡";

  renderQueue();

  try {
    await audio.play();
    playButton.textContent = "Ⅱ";

    await saveRecentlyPlayed(song.id);
    recentlyPlayed = await getRecentlyPlayed();

    renderRecentlyPlayed();
    renderSongs();
    renderQueue();
  } catch (error) {
    console.error("Playback error:", error);
    if (error.name !== "NotAllowedError") {
      showToast("Could not play this song.");
    }
  }
}


// =====================================
// 19. PLAY / PAUSE
// =====================================

playButton.addEventListener("click", () => {
  if (currentIndex === -1) {
    if (songs.length) playSong(0);
    return;
  }

  if (audio.paused) {
    audio.play().catch((error) => console.error("Playback error:", error));
  } else {
    audio.pause();
  }
});

audio.addEventListener("play", () => {
  playButton.textContent = "Ⅱ";
});

audio.addEventListener("pause", () => {
  playButton.textContent = "▶";
});


// =====================================
// 20. QUEUE MANAGEMENT
// =====================================

function addToQueue(songId) {
  const song = songs.find((item) => item.id === songId);
  if (!song) return;

  if (songQueue.includes(songId)) {
    showToast("This song is already in your queue.");
    return;
  }

  songQueue.push(songId);
  renderQueue();
  showToast(`${song.title} added to queue.`);
}

function removeFromQueue(songId) {
  songQueue = songQueue.filter((id) => id !== songId);
  renderQueue();
}

function moveQueueSong(index, direction) {
  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= songQueue.length) return;

  [songQueue[index], songQueue[newIndex]] =
    [songQueue[newIndex], songQueue[index]];

  renderQueue();
}

function renderQueue() {
  if (!queueSongList || !queueCurrentSong) return;

  queueSongList.innerHTML = "";

  const currentSong = songs[currentIndex];
  queueCurrentSong.textContent = currentSong
    ? `${currentSong.title} — ${currentSong.artist || "Unknown Artist"}`
    : "No song playing";

  songQueue = songQueue.filter((id) =>
    songs.some((song) => song.id === id)
  );

  if (!songQueue.length) {
    queueSongList.innerHTML =
      '<p class="queue-empty">Your queue is empty. Add songs using the + button.</p>';
    return;
  }

  songQueue.forEach((songId, index) => {
    const song = songs.find((item) => item.id === songId);
    if (!song) return;

    const row = document.createElement("div");
    row.className = "queue-song";

    row.innerHTML = `
      <div class="queue-song-info">
        <h4>${escapeHTML(song.title)}</h4>
        <p>${escapeHTML(song.artist || "Unknown Artist")}</p>
      </div>
      <button class="queue-up" aria-label="Move up" ${index === 0 ? "disabled" : ""}>↑</button>
      <button class="queue-down" aria-label="Move down" ${index === songQueue.length - 1 ? "disabled" : ""}>↓</button>
      <button class="queue-play" aria-label="Play now">▶</button>
      <button class="queue-remove" aria-label="Remove">×</button>
    `;

    row.querySelector(".queue-up").addEventListener("click", () => {
      moveQueueSong(index, -1);
    });

    row.querySelector(".queue-down").addEventListener("click", () => {
      moveQueueSong(index, 1);
    });

    row.querySelector(".queue-play").addEventListener("click", () => {
      playQueuedSong(songId);
    });

    row.querySelector(".queue-remove").addEventListener("click", () => {
      removeFromQueue(songId);
    });

    queueSongList.appendChild(row);
  });
}

function playQueuedSong(songId) {
  const index = songs.findIndex((song) => song.id === songId);

  if (index === -1) {
    removeFromQueue(songId);
    return;
  }

  songQueue = songQueue.filter((id) => id !== songId);
  renderQueue();
  playSong(index);
}

function playNextFromQueue() {
  while (songQueue.length) {
    let nextId;

    if (isShuffle && songQueue.length > 1) {
      const randomIndex = Math.floor(Math.random() * songQueue.length);
      nextId = songQueue.splice(randomIndex, 1)[0];
    } else {
      nextId = songQueue.shift();
    }

    const nextIndex = songs.findIndex((song) => song.id === nextId);

    if (nextIndex !== -1) {
      renderQueue();
      playSong(nextIndex);
      return true;
    }
  }

  renderQueue();
  return false;
}

if (queueToggleButton && queuePanel) {
  queueToggleButton.addEventListener("click", () => {
    queuePanel.classList.toggle("active");
    queueToggleButton.classList.toggle(
      "active",
      queuePanel.classList.contains("active")
    );
    renderQueue();
  });
}

if (closeQueueButton && queuePanel) {
  closeQueueButton.addEventListener("click", () => {
    queuePanel.classList.remove("active");
    queueToggleButton?.classList.remove("active");
  });
}

if (clearQueueButton) {
  clearQueueButton.addEventListener("click", () => {
    songQueue = [];
    renderQueue();
    showToast("Queue cleared.");
  });
}


// =====================================
// 21. NEXT SONG
// =====================================

function nextSong() {
  if (!songs.length) return;

  if (playNextFromQueue()) return;

  let nextIndex;

  if (isShuffle && songs.length > 1) {
    do {
      nextIndex = Math.floor(Math.random() * songs.length);
    } while (nextIndex === currentIndex);
  } else {
    nextIndex = (currentIndex + 1) % songs.length;
  }

  playSong(nextIndex);
}

nextButton.addEventListener("click", nextSong);


// =====================================
// 22. PREVIOUS SONG
// =====================================

previousButton.addEventListener("click", () => {
  if (!songs.length) return;

  if (audio.currentTime > 3) {
    audio.currentTime = 0;
    return;
  }

  const previousIndex =
    currentIndex <= 0 ? songs.length - 1 : currentIndex - 1;

  playSong(previousIndex);
});


// =====================================
// 23. REPEAT AND AUTOMATIC NEXT
// =====================================

repeatButton.addEventListener("click", () => {
  isRepeat = !isRepeat;
  audio.loop = isRepeat;
  repeatButton.classList.toggle("active", isRepeat);
  showToast(isRepeat ? "Repeat is on." : "Repeat is off.");
});

audio.addEventListener("ended", () => {
  if (!isRepeat) nextSong();
});
// =====================================
// 24. SHUFFLE
// =====================================

shuffleButton.addEventListener("click", () => {
  isShuffle = !isShuffle;

  shuffleButton.classList.toggle("active", isShuffle);

  showToast(isShuffle ? "Shuffle is on." : "Shuffle is off.");
});


// =====================================
// 25. FAVOURITES
// =====================================

async function toggleFavorite(index) {
  const song = songs[index];
  if (!song) return;

  song.favorite = !song.favorite;

  try {
    await saveSongToDatabase(song);

    renderSongs();
    renderCollectionViews();

    likeButton.textContent =
      currentIndex === index && song.favorite ? "♥" : "♡";

    showToast(
      song.favorite
        ? "Added to favourites."
        : "Removed from favourites."
    );
  } catch (error) {
    song.favorite = !song.favorite;
    console.error("Favourite update failed:", error);
    showToast("Could not update favourite.");
  }
}

likeButton.addEventListener("click", () => {
  if (currentIndex !== -1) {
    toggleFavorite(currentIndex);
  }
});


// =====================================
// 26. CLOSE PLAYER
// =====================================

closePlayerButton.addEventListener("click", () => {
  audio.pause();
  audio.currentTime = 0;
  audio.removeAttribute("src");
  audio.load();

  currentIndex = -1;

  musicPlayer.classList.remove("visible");

  playerTitle.textContent = "No song selected";
  playerArtist.textContent = "Choose music to get started";
  playerArt.textContent = "♫";

  playButton.textContent = "▶";
  likeButton.textContent = "♡";

  currentTime.textContent = "0:00";
  duration.textContent = "0:00";
  progressBar.value = 0;

  renderQueue();
});


// =====================================
// 27. AUDIO PROGRESS
// =====================================

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

audio.addEventListener("loadedmetadata", () => {
  duration.textContent = formatTime(audio.duration);
});

audio.addEventListener("timeupdate", () => {
  if (!audio.duration) return;

  progressBar.value =
    (audio.currentTime / audio.duration) * 100;

  currentTime.textContent = formatTime(audio.currentTime);
});

progressBar.addEventListener("input", () => {
  if (!audio.duration) return;

  audio.currentTime =
    (Number(progressBar.value) / 100) * audio.duration;
});


// =====================================
// 28. VOLUME CONTROL
// =====================================

audio.volume = Number(volumeBar.value);

volumeBar.addEventListener("input", () => {
  audio.volume = Number(volumeBar.value);
});



/* =====================================
   29. GLOBAL SEARCH
===================================== */

const pageContent = document.querySelector(".page-content");

const globalSearchResults = document.createElement("section");
globalSearchResults.id = "globalSearchResults";
globalSearchResults.className = "global-search-results";
globalSearchResults.hidden = true;

globalSearchResults.innerHTML = `
  <div class="global-search-heading">
    <p class="eyebrow">YOUR MUSIC COLLECTION</p>
    <h2>Search Results</h2>
    <p id="searchResultCount"></p>
  </div>
  <div id="globalSearchList" class="song-list"></div>
`;

if (pageContent) {
  pageContent.appendChild(globalSearchResults);
}

const globalSearchList = document.getElementById("globalSearchList");
const searchResultCount = document.getElementById("searchResultCount");

function performGlobalSearch() {
  const query = searchInput.value.trim().toLowerCase();

  const appViews = document.querySelectorAll(".app-view");

  if (!query) {
    globalSearchResults.hidden = true;

    appViews.forEach((view) => {
      view.hidden = false;
    });

    return;
  }

  // Temporarily hide the current page
  appViews.forEach((view) => {
    view.hidden = true;
  });

  globalSearchResults.hidden = false;
  globalSearchList.innerHTML = "";

  const filteredSongs = songs.filter((song) => {
    const title = (song.title || "").toLowerCase();
    const artist = (song.artist || "").toLowerCase();

    return title.includes(query) || artist.includes(query);
  });

  searchResultCount.textContent =
    `${filteredSongs.length} song(s) found`;

  if (!filteredSongs.length) {
    globalSearchList.innerHTML = `
      <p class="subtext">
        No songs found. Try another title or artist.
      </p>
    `;
    return;
  }

  filteredSongs.forEach((song) => {
    const index = songs.indexOf(song);

    const row = document.createElement("div");
    row.className = "song-row global-search-song";

    row.innerHTML = `
      <div class="song-art">♫</div>

      <div class="song-info">
        <h4>${escapeHTML(song.title || "Unknown Track")}</h4>
        <p>${escapeHTML(song.artist || "Unknown Artist")}</p>
      </div>

      <span class="search-play-icon">▶</span>
    `;

    row.addEventListener("click", () => {
      playSong(index);
    });

    globalSearchList.appendChild(row);
  });
}

if (searchInput) {
  searchInput.addEventListener("input", performGlobalSearch);
}




// =====================================
// 30. DISCOVER PAGE
// =====================================

function renderDiscover() {
  const recentContainer = document.getElementById("discoverRecent");
  const allSongsContainer = document.getElementById("discoverAllSongs");
  const artistsContainer = document.getElementById("discoverArtists");
  const highlightsContainer = document.getElementById("discoverArtistHighlights");

  if (!recentContainer || !allSongsContainer) return;

  recentContainer.innerHTML = "";
  allSongsContainer.innerHTML = "";

  const recentSongs = [...songs].slice(-6).reverse();

  if (!recentSongs.length) {
    recentContainer.innerHTML =
      '<p class="discover-empty">Your recently imported songs will appear here.</p>';
  }

  // Recently Added - clean clickable cards
  recentSongs.forEach((song) => {
    const index = songs.indexOf(song);

    const card = document.createElement("button");
    card.type = "button";
    card.className = "discover-recent-card";

    card.innerHTML = `
      <span class="discover-recent-icon">♫</span>
      <span class="discover-recent-info">
        <span class="discover-recent-title">
          ${escapeHTML(song.title || "Unknown Track")}
        </span>
        <span class="discover-recent-artist">
          ${escapeHTML(song.artist || "Unknown Artist")}
        </span>
      </span>
      <span class="discover-recent-play">▶</span>
    `;

    card.addEventListener("click", () => {
      playSong(index);
    });

    recentContainer.appendChild(card);
  });

  // All Songs - keep existing functionality
  songs.forEach((song) => {
    const index = songs.indexOf(song);
    allSongsContainer.appendChild(
      createCollectionSong(song, index)
    );
  });

  // Artist groups
  const artistGroups = {};

  songs.forEach((song) => {
    const artist = song.artist || "Unknown Artist";

    if (!artistGroups[artist]) {
      artistGroups[artist] = [];
    }

    artistGroups[artist].push(song);
  });

  if (artistsContainer) {
    artistsContainer.innerHTML = "";

    Object.entries(artistGroups).forEach(([artist, artistSongs]) => {
      const card = document.createElement("div");
      card.className = "discover-artist-card";

      card.innerHTML = `
        <h3>${escapeHTML(artist)}</h3>
        <p>${artistSongs.length} song(s)</p>
      `;

      artistsContainer.appendChild(card);
    });
  }

  if (highlightsContainer) {
    highlightsContainer.innerHTML = "";

    Object.entries(artistGroups).slice(0, 6).forEach(([artist, artistSongs]) => {
      const card = document.createElement("div");
      card.className = "discover-artist-card";

      card.innerHTML = `
        <h3>${escapeHTML(artist)}</h3>
        <p>${artistSongs.length} song(s)</p>
      `;

      highlightsContainer.appendChild(card);
    });
  }
}



// =====================================
// 31. DISCOVER SEARCH AND TABS
// =====================================

const discoverSearch = document.getElementById("discoverSearch");

if (discoverSearch) {
  discoverSearch.addEventListener("input", () => {
    const query = discoverSearch.value.toLowerCase().trim();

    const filtered = songs.filter((song) =>
      song.title.toLowerCase().includes(query) ||
      (song.artist || "").toLowerCase().includes(query)
    );

    const container = document.getElementById("discoverAllSongs");

    if (!container) return;

    container.innerHTML = "";

    filtered.forEach((song) => {
      container.appendChild(
        createCollectionSong(song, songs.indexOf(song))
      );
    });
  });
}

document.querySelectorAll("[data-discover-tab]").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll("[data-discover-tab]").forEach((item) => {
      item.classList.remove("active");
    });

    tab.classList.add("active");

    const showArtists = tab.dataset.discoverTab === "artists";

    const allSongs = document.getElementById("discoverAllSongs");
    const artists = document.getElementById("discoverArtists");

    if (allSongs) allSongs.hidden = showArtists;
    if (artists) artists.hidden = !showArtists;
  });
});



// =====================================
// 32. PLAYLIST MANAGEMENT
// =====================================

function renderPlaylists() {
  const container = document.getElementById("playlistContainer");

  if (!container) return;

  container.innerHTML = "";

  if (!playlists.length) {
    container.innerHTML =
      '<p class="subtext">You have not created any playlists yet.</p>';
    return;
  }

  playlists.forEach((playlist) => {
    const card = document.createElement("div");
    card.className = "playlist-card";

    card.innerHTML = `
      <div class="playlist-icon">♫</div>
      <h3>${escapeHTML(playlist.name)}</h3>
      <p>${playlist.songIds.length} songs</p>
      <button class="open-playlist">Open playlist</button>
      <button class="delete-playlist">Delete</button>
    `;

    card.querySelector(".open-playlist").addEventListener("click", () => {
      openPlaylist(playlist.id);
    });

    card.querySelector(".delete-playlist").addEventListener("click", () => {
      deletePlaylist(playlist.id);
    });

    container.appendChild(card);
  });
}

async function createPlaylist() {
  const name = await showAppModal({
    title: "Create playlist",
    message: "Give your new playlist a name.",
    input: true,
    placeholder: "My playlist",
    confirmText: "Create"
  });

  if (!name) return;

  const playlist = {
    id: Date.now(),
    name: name,
    songIds: []
  };

  try {
    await savePlaylistToDatabase(playlist);

    playlists.push(playlist);
    renderPlaylists();

    showToast("Playlist created!");
  } catch (error) {
    console.error("Playlist creation failed:", error);
    showToast("Could not create playlist.");
  }
}

async function deletePlaylist(id) {
  const playlist = playlists.find((item) => item.id === id);
  if (!playlist) return;

  const confirmed = await showAppModal({
    title: "Delete playlist?",
    message: `Are you sure you want to delete "${playlist.name}"?`,
    icon: "!",
    confirmText: "Delete"
  });

  if (!confirmed) return;

  try {
    await deletePlaylistFromDatabase(id);

    playlists = playlists.filter((item) => item.id !== id);

    if (currentPlaylistId === id) {
      currentPlaylistId = null;
    }

    renderPlaylists();
    showToast("Playlist deleted.");
  } catch (error) {
    console.error("Playlist deletion failed:", error);
    showToast("Could not delete playlist.");
  }
}

function openPlaylist(id) {
  const playlist = playlists.find((item) => item.id === id);
  if (!playlist) return;

  currentPlaylistId = id;

  const container =
    document.getElementById("playlistSongs") ||
    document.getElementById("playlistSongList");

  if (container) {
    container.innerHTML = "";

    const playlistSongs = playlist.songIds
      .map((songId) => songs.find((song) => song.id === songId))
      .filter(Boolean);

    if (!playlistSongs.length) {
      container.innerHTML =
        '<p class="subtext">This playlist is empty.</p>';
    }

    playlistSongs.forEach((song) => {
      container.appendChild(
        createCollectionSong(song, songs.indexOf(song))
      );
    });
  }

  const title = document.getElementById("playlistTitle");

  if (title) {
    title.textContent = playlist.name;
  }

  const playlistDetail = document.getElementById("playlistDetail");

  if (playlistDetail) {
    playlistDetail.hidden = false;
  }
  const playlistList = document.getElementById("playlistContainer");

if (playlistList) {
  playlistList.style.display = "none";
}
}



// =====================================
// 33. PLAYLIST BUTTON
// =====================================

const createPlaylistButton =
  document.getElementById("newPlaylistButton");

if (createPlaylistButton) {
  createPlaylistButton.addEventListener("click", createPlaylist);
}


// =====================================
// 34. NAVIGATION
// =====================================

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => {
    const viewName = button.dataset.view;
    // Clear global search when changing pages
if (searchInput) {
  searchInput.value = "";
  performGlobalSearch();
}

    document.querySelectorAll(".app-view").forEach((view) => {
      view.classList.remove("active");
    });

    const targetView = document.getElementById(`${viewName}View`);

    if (targetView) {
      targetView.classList.add("active");
    }

    document.querySelectorAll("[data-view]").forEach((item) => {
      item.classList.toggle("active", item.dataset.view === viewName);
    });

    if (viewName === "discover") renderDiscover();
    if (viewName === "playlists") renderPlaylists();
    if (viewName === "favorites") renderCollectionViews();
  });
});


// =====================================
// 35. THEME TOGGLE
// =====================================

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("light-theme");

    const lightMode =
      document.body.classList.contains("light-theme");

    themeToggle.textContent = lightMode ? "☾" : "☀";
  });
}


// =====================================
// 36. FEATURED BUTTON
// =====================================

if (featuredButton) {
  featuredButton.addEventListener("click", () => {
    if (songs.length) {
      playSong(0);
    } else {
      showToast("Import some music first!");
    }
  });
}


// =====================================
// 37. LYRICS SUPPORT
// =====================================

const lyricsToggleButton = document.createElement("button");

lyricsToggleButton.type = "button";
lyricsToggleButton.id = "lyricsToggleButton";
lyricsToggleButton.className = "lyrics-toggle-button";
lyricsToggleButton.textContent = "Lyrics";

const controlButtons = document.querySelector(".player-controls .control-buttons");

if (controlButtons) {
  controlButtons.appendChild(lyricsToggleButton);
}

const lyricsPanel = document.createElement("div");

lyricsPanel.id = "lyricsPanel";
lyricsPanel.className = "lyrics-panel";

lyricsPanel.innerHTML = `
  <div class="lyrics-header">
    <h3>Song Lyrics</h3>
    <button type="button" id="closeLyricsButton">×</button>
  </div>

  <p id="lyricsSongTitle">No song selected</p>

  <textarea
    id="lyricsEditor"
    placeholder="Paste or type the lyrics for this song..."
    rows="8"
  ></textarea>

  <button type="button" id="saveLyricsButton">
    Save Lyrics
  </button>

  <p id="lyricsStatus"></p>
`;

musicPlayer.appendChild(lyricsPanel);

const lyricsEditor = document.getElementById("lyricsEditor");
const lyricsSongTitle = document.getElementById("lyricsSongTitle");
const lyricsStatus = document.getElementById("lyricsStatus");

function renderLyrics() {
  const song = songs[currentIndex];

  if (!song) {
    lyricsSongTitle.textContent = "No song selected";
    lyricsEditor.value = "";
    return;
  }

  lyricsSongTitle.textContent = song.title;
  lyricsEditor.value = song.lyrics || "";
  lyricsStatus.textContent = song.lyrics
    ? "Lyrics saved"
    : "No lyrics added yet";
}

lyricsToggleButton.addEventListener("click", () => {
  lyricsPanel.classList.toggle("active");
  renderLyrics();
});

document.getElementById("closeLyricsButton").addEventListener("click", () => {
  lyricsPanel.classList.remove("active");
});

document.getElementById("saveLyricsButton").addEventListener("click", async () => {
  const song = songs[currentIndex];

  if (!song) {
    showToast("Play a song first.");
    return;
  }

  song.lyrics = lyricsEditor.value.trim();

  try {
    await saveSongToDatabase(song);

    lyricsStatus.textContent = "Lyrics saved successfully.";
    showToast("Lyrics saved!");
  } catch (error) {
    console.error("Could not save lyrics:", error);
    showToast("Could not save lyrics.");
  }
});


// =====================================
// 38. UPDATE LYRICS WHEN SONG CHANGES
// =====================================

audio.addEventListener("play", () => {
  renderLyrics();
});


// =====================================
// 39. START HOTBEATZ
// =====================================

loadSavedMusic();