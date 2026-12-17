// Every list and its gifts are saved as JSON in the browser's localStorage under this key
const STORAGE_KEY = "giftRegistry.lists";

const ListCollection = {
  giftLists: [],

  // Reloads before writing, so a change made in another tab isn't overwritten
  AddList(giftList) {
    this.Load();
    this.giftLists.push(giftList);
    this.Save();
  },

  FindList(id) {
    return this.giftLists.find((giftList) => giftList.id === id);
  },

  RemoveList(id) {
    this.Load();
    this.giftLists = this.giftLists.filter((giftList) => giftList.id !== id);
    this.Save();
  },

  Load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      this.giftLists = Array.isArray(saved) ? saved : [];
    } catch {
      this.giftLists = [];
    }
  },

  Save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.giftLists));
    } catch {
      // Storage can be blocked or full (e.g. private browsing); changes then last only for this visit
    }
  }
}

const GiftListObj = {
  id: "",
  name: "",
  emoji: "",
  gifts: [],

  AssignID(id) {
    this.id = id;
  },

  AssignName(name) {
    this.name = name;
  },

  AssignEmoji(emoji) {
    this.emoji = emoji;
  },

  AddGift(giftObject) {
    this.gifts.push(giftObject);
  }
}


const giftObj = {
  id: "",
  name: "",
  link: "",

  AssignID(id) {
    this.id = id;
  },

  AssignName(name) {
    this.name = name;
  },

  async AssignLink(link) {
    this.link = link;
  }
}

ListCollection.Load();

// Unique enough for a personal app: time plus a random suffix
function NewID() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function GiftCountText(count) {
  return `${count} gift${count === 1 ? "" : "s"}`;
}

const listSelect = document.getElementById("list-select");
const listGifts = document.getElementById("list-gifts");
const listCount = document.getElementById("list-count");

// Homepage: fills the dropdown from the saved lists, keeping the current choice if it still exists
function RenderListOptions() {
  const selectedId = listSelect.value;
  listSelect.replaceChildren();

  if (ListCollection.giftLists.length === 0) {
    listSelect.add(new Option("No lists yet", ""));
  }

  ListCollection.giftLists.forEach((list) => {
    listSelect.add(new Option(`${list.emoji || "🎁"}  ${list.name}`, list.id));
  });

  if (ListCollection.FindList(selectedId)) {
    listSelect.value = selectedId;
  }
  listSelect.disabled = ListCollection.giftLists.length === 0;

  RenderGiftList(listSelect.value);
}

function RenderGiftList(listId) {
  const list = ListCollection.FindList(listId);
  listGifts.replaceChildren();

  if (!list || list.gifts.length === 0) {
    listCount.textContent = list ? GiftCountText(0) : "";
    const empty = document.createElement("li");
    empty.className = "list-panel__empty";
    empty.textContent = list ? "No gifts in this list yet." : "No gift lists yet. Create one with New Registry.";
    listGifts.append(empty);
    return;
  }

  listCount.textContent = GiftCountText(list.gifts.length);

  list.gifts.forEach((gift) => {
    const item = document.createElement("li");
    item.className = "list-panel__gift";

    const name = document.createElement("span");
    name.textContent = gift.name;
    item.append(name);

    if (gift.link) {
      const link = document.createElement("a");
      link.href = gift.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "View";
      item.append(link);
    }

    listGifts.append(item);
  });
}

// The list viewer only exists on the homepage
if (listSelect) {
  listSelect.addEventListener("change", () => RenderGiftList(listSelect.value));
  RenderListOptions();
}

// Create Registry stays disabled until the name box has text
const registryNameInput = document.getElementById("registry-name");
const createRegistryButton = document.getElementById("create-registry");

if (registryNameInput && createRegistryButton) {
  registryNameInput.addEventListener("input", () => {
    createRegistryButton.disabled = registryNameInput.value.trim() === "";
  });
}

// Emoji picker beside the registry name
const registryEmojis = ["🎁", "🎂", "🎄", "🎉", "💍", "👶", "🏠", "🎓", "💝", "🎈", "🌸", "⭐", "🧸", "📚", "🎮", "✈️"];

const emojiButton = document.getElementById("emoji-button");
const emojiMenu = document.getElementById("emoji-menu");

function SetEmojiMenuOpen(isOpen) {
  emojiMenu.classList.toggle("is-open", isOpen);
  emojiButton.setAttribute("aria-expanded", String(isOpen));
}

function SelectEmoji(emoji) {
  emojiButton.textContent = emoji;
  emojiButton.setAttribute("aria-label", `Choose an emoji (current: ${emoji})`);
  emojiMenu.querySelectorAll(".emoji-picker__option").forEach((option) => {
    option.classList.toggle("is-selected", option.textContent === emoji);
  });
}

if (emojiButton && emojiMenu) {
  registryEmojis.forEach((emoji) => {
    const option = document.createElement("button");
    option.className = "emoji-picker__option";
    option.type = "button";
    option.setAttribute("role", "menuitem");
    option.textContent = emoji;
    option.addEventListener("click", () => {
      SelectEmoji(emoji);
      SetEmojiMenuOpen(false);
      emojiButton.focus();
    });
    emojiMenu.append(option);
  });

  SelectEmoji(registryEmojis[0]);

  emojiButton.addEventListener("click", () => {
    SetEmojiMenuOpen(!emojiMenu.classList.contains("is-open"));
  });

  // Close when clicking anywhere outside the picker or its button
  document.addEventListener("click", (event) => {
    if (!emojiMenu.contains(event.target) && !emojiButton.contains(event.target)) {
      SetEmojiMenuOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && emojiMenu.classList.contains("is-open")) {
      SetEmojiMenuOpen(false);
      emojiButton.focus();
    }
  });
}

// Create Registry saves the new list, then opens its page
if (registryNameInput && createRegistryButton && emojiButton) {
  function CreateRegistry() {
    const name = registryNameInput.value.trim();
    if (name === "") {
      return;
    }

    const list = Object.create(GiftListObj);
    list.AssignID(NewID());
    list.AssignName(name);
    list.AssignEmoji(emojiButton.textContent);
    // Own array; the one on GiftListObj would be shared by every list
    list.gifts = [];
    ListCollection.AddList(list);

    window.location.href = `list.html?${new URLSearchParams({ id: list.id })}`;
  }

  createRegistryButton.addEventListener("click", CreateRegistry);

  registryNameInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      CreateRegistry();
    }
  });
}

// Registry page: shows the saved list named by ?id= in the URL
const listName = document.getElementById("list-name");
const listEmoji = document.getElementById("list-emoji");
const openedListId = new URLSearchParams(window.location.search).get("id");
let openedList = ListCollection.FindList(openedListId);

function RenderListHeader() {
  const name = openedList ? openedList.name : "List not found";
  listName.textContent = name;
  listEmoji.textContent = openedList?.emoji || "🎁";
  document.title = `${name} · Gift Registry`;
}

if (listName && listEmoji) {
  RenderListHeader();
}

// Add Gift popup on the registry page
const addGiftButton = document.getElementById("add-gift-button");
const addGiftPopup = document.getElementById("add-gift-popup");
const giftNameInput = document.getElementById("gift-name");
const giftLinkInput = document.getElementById("gift-link");
const addGiftSubmit = document.getElementById("add-gift-submit");
const giftList = document.getElementById("gift-list");
const deleteGiftsButton = document.getElementById("delete-gifts-button");

const selectedGiftIds = new Set();

function UpdateDeleteButton() {
  deleteGiftsButton.disabled = selectedGiftIds.size === 0;
}

// Reloads the saved data, applies a change to the opened list and saves it,
// so edits made in another tab aren't lost
function UpdateOpenedList(change) {
  ListCollection.Load();
  openedList = ListCollection.FindList(openedListId);
  if (openedList) {
    change(openedList);
    ListCollection.Save();
  }
  RenderListHeader();
  RenderGifts();
}

function SetAddGiftOpen(isOpen) {
  addGiftPopup.classList.toggle("is-open", isOpen);
  addGiftButton.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) {
    giftNameInput.focus();
  }
}

// Adds https:// when missing and only allows http(s) links
function NormalizeLink(link) {
  const trimmed = link.trim();
  if (trimmed === "") {
    return "";
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withScheme).href;
  } catch {
    return "";
  }
}

function RenderGifts() {
  const gifts = openedList?.gifts ?? [];
  giftList.replaceChildren();
  addGiftButton.disabled = !openedList;

  // Forget ticks on gifts that no longer exist (e.g. deleted in another tab)
  selectedGiftIds.forEach((id) => {
    if (!gifts.some((gift) => gift.id === id)) {
      selectedGiftIds.delete(id);
    }
  });
  UpdateDeleteButton();

  if (gifts.length === 0) {
    const empty = document.createElement("li");
    empty.className = "gift-list__empty";
    empty.textContent = openedList
      ? "No gifts yet. Add your first one!"
      : "This list doesn't exist. Find your lists with the Gift Lists button in the top right.";
    giftList.append(empty);
    return;
  }

  gifts.forEach((gift) => {
    const item = document.createElement("li");
    item.className = "gift-list__item";

    const select = document.createElement("label");
    select.className = "gift-list__select";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedGiftIds.has(gift.id);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) {
        selectedGiftIds.add(gift.id);
      } else {
        selectedGiftIds.delete(gift.id);
      }
      UpdateDeleteButton();
    });

    const name = document.createElement("span");
    name.textContent = gift.name;
    select.append(checkbox, name);
    item.append(select);

    if (gift.link) {
      const link = document.createElement("a");
      link.href = gift.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "View";
      item.append(link);
    }

    giftList.append(item);
  });
}

function DeleteSelectedGifts() {
  const toDelete = new Set(selectedGiftIds);
  selectedGiftIds.clear();

  UpdateOpenedList((list) => {
    list.gifts = list.gifts.filter((gift) => !toDelete.has(gift.id));
  });
}

if (addGiftButton && addGiftPopup && giftList) {
  addGiftButton.addEventListener("click", () => {
    SetAddGiftOpen(!addGiftPopup.classList.contains("is-open"));
  });

  giftNameInput.addEventListener("input", () => {
    addGiftSubmit.disabled = giftNameInput.value.trim() === "";
  });

  addGiftPopup.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = giftNameInput.value.trim();
    if (name === "") {
      return;
    }

    const gift = Object.create(giftObj);
    gift.AssignID(NewID());
    gift.AssignName(name);
    gift.AssignLink(NormalizeLink(giftLinkInput.value));
    UpdateOpenedList((list) => list.gifts.push(gift));

    addGiftPopup.reset();
    addGiftSubmit.disabled = true;
    SetAddGiftOpen(false);
    addGiftButton.focus();
  });

  // Close when clicking anywhere outside the popup or its button
  document.addEventListener("click", (event) => {
    if (!addGiftPopup.contains(event.target) && !addGiftButton.contains(event.target)) {
      SetAddGiftOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && addGiftPopup.classList.contains("is-open")) {
      SetAddGiftOpen(false);
      addGiftButton.focus();
    }
  });

  deleteGiftsButton.addEventListener("click", DeleteSelectedGifts);

  RenderGifts();
}

// Gift Lists page: one card per list, each opening that list on list.html
const listsGrid = document.getElementById("lists-grid");

const TRASH_ICON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;

// Deleting a whole list can't be undone, so it asks first
function DeleteList(list) {
  const giftCount = GiftCountText(list.gifts.length);
  if (!window.confirm(`Delete "${list.name}" and its ${giftCount}? This can't be undone.`)) {
    return;
  }

  ListCollection.RemoveList(list.id);
  RenderListsGrid();
}

function RenderListsGrid() {
  listsGrid.replaceChildren();

  // Drop selections for lists that no longer exist, and leave export mode if there's nothing to export
  selectedExportIds.forEach((id) => {
    if (!ListCollection.FindList(id)) {
      selectedExportIds.delete(id);
    }
  });
  if (ListCollection.giftLists.length === 0) {
    isExporting = false;
  }
  UpdateExportControls();

  if (ListCollection.giftLists.length === 0) {
    const empty = document.createElement("li");
    empty.className = "lists-empty";
    empty.textContent = "No gift lists yet. Create one with New Registry.";
    listsGrid.append(empty);
  }

  ListCollection.giftLists.forEach((list) => {
    const item = document.createElement("li");

    const card = document.createElement("a");
    card.className = "list-card";
    card.href = `list.html?${new URLSearchParams({ id: list.id })}`;

    // In export mode a click selects the list instead of opening it
    if (isExporting) {
      const isSelected = selectedExportIds.has(list.id);
      card.classList.toggle("is-selected", isSelected);
      card.setAttribute("role", "button");
      card.setAttribute("aria-pressed", String(isSelected));
    }
    card.addEventListener("click", (event) => {
      if (isExporting) {
        event.preventDefault();
        ToggleExportSelection(list.id, card);
      }
    });

    const emoji = document.createElement("span");
    emoji.className = "list-header__emoji";
    emoji.setAttribute("aria-hidden", "true");
    emoji.textContent = list.emoji || "🎁";

    const text = document.createElement("span");
    text.className = "list-card__text";

    const name = document.createElement("span");
    name.className = "list-card__name";
    name.textContent = list.name;

    const count = document.createElement("span");
    count.className = "list-card__count";
    count.textContent = GiftCountText(list.gifts.length);

    text.append(name, count);
    card.append(emoji, text);

    // A sibling of the card link, since a button can't sit inside a link
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-list";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Delete ${list.name}`);
    deleteButton.title = "Delete this list";
    deleteButton.innerHTML = TRASH_ICON;
    deleteButton.addEventListener("click", () => DeleteList(list));

    item.append(card, deleteButton);
    listsGrid.append(item);
  });
}

// Export mode on the Gift Lists page: pick registries, then save each one as its own PDF
const exportToggle = document.getElementById("export-toggle");
const exportToggleLabel = document.getElementById("export-toggle-label");
const exportGoButton = document.getElementById("export-go");
const exportHint = document.getElementById("export-hint");

let isExporting = false;
const selectedExportIds = new Set();

function UpdateExportControls() {
  listsGrid.classList.toggle("is-exporting", isExporting);
  exportToggle.disabled = ListCollection.giftLists.length === 0;
  exportToggle.setAttribute("aria-pressed", String(isExporting));
  exportToggleLabel.textContent = isExporting ? "Cancel Export" : "Export Registry";
  exportGoButton.classList.toggle("is-visible", isExporting);
  exportGoButton.disabled = !isExporting || selectedExportIds.size === 0;
  exportHint.hidden = !isExporting;
}

function SetExportMode(isOn) {
  isExporting = isOn;
  selectedExportIds.clear();
  RenderListsGrid();
}

function ToggleExportSelection(listId, card) {
  if (selectedExportIds.has(listId)) {
    selectedExportIds.delete(listId);
  } else {
    selectedExportIds.add(listId);
  }

  const isSelected = selectedExportIds.has(listId);
  card.classList.toggle("is-selected", isSelected);
  card.setAttribute("aria-pressed", String(isSelected));
  UpdateExportControls();
}

// jsPDF's built-in fonts only cover Western European characters (plus curly quotes, dashes, € and a few others),
// so emoji and other symbols are left out
function PdfSafeText(text) {
  return text
    .replace(/[^\x20-\x7E -ÿŒœŠšŸŽžƒ–—‘-„†-•…‰‹›€™]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function PdfFileName(name) {
  const safe = PdfSafeText(name).replace(/[\\/:*?"<>|]/g, "").trim();
  return `${safe || "Gift Registry"}.pdf`;
}

function ExportListToPdf(list) {
  const doc = new window.jspdf.jsPDF({ unit: "pt", format: "letter" });
  const margin = 56;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const textWidth = pageWidth - margin * 2;
  const linkIndent = 18;
  let y = margin;

  // Starts a new page when the next line wouldn't fit
  function WriteLine(text, lineHeight, options = {}) {
    if (y + lineHeight > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    y += lineHeight;
    const x = margin + (options.indent || 0);
    if (options.url) {
      doc.textWithLink(text, x, y, { url: options.url });
    } else {
      doc.text(text, x, y);
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.setTextColor(45, 35, 32);
  doc.splitTextToSize(PdfSafeText(list.name) || "Gift Registry", textWidth)
    .forEach((line) => WriteLine(line, 30));

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(122, 106, 98);
  WriteLine(GiftCountText(list.gifts.length), 20);

  y += 12;
  doc.setDrawColor(230, 216, 203);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  if (list.gifts.length === 0) {
    WriteLine("No gifts in this registry yet.", 22);
  }

  list.gifts.forEach((gift, index) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(45, 35, 32);
    const nameLines = doc.splitTextToSize(`${index + 1}. ${PdfSafeText(gift.name)}`, textWidth);

    // Keep a gift's name and the first line of its link on the same page
    if (y + nameLines.length * 22 + 15 > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    nameLines.forEach((line) => WriteLine(line, 22));

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    if (gift.link) {
      doc.setTextColor(194, 65, 12);
      doc.splitTextToSize(gift.link, textWidth - linkIndent)
        .forEach((line) => WriteLine(line, 15, { indent: linkIndent, url: gift.link }));
    } else {
      doc.setTextColor(150, 140, 134);
      WriteLine("No link", 15, { indent: linkIndent });
    }

    y += 10;
  });

  doc.save(PdfFileName(list.name));
}

function ExportSelectedLists() {
  if (!window.jspdf) {
    window.alert("The PDF tool couldn't load. Check your internet connection, reload the page and try again.");
    return;
  }

  ListCollection.Load();
  const lists = [...selectedExportIds].map((id) => ListCollection.FindList(id)).filter(Boolean);

  // A short gap between files makes the browser less likely to block the extra downloads
  lists.forEach((list, index) => {
    setTimeout(() => ExportListToPdf(list), index * 400);
  });

  SetExportMode(false);
}

if (listsGrid) {
  exportToggle.addEventListener("click", () => SetExportMode(!isExporting));
  exportGoButton.addEventListener("click", ExportSelectedLists);
  RenderListsGrid();
}

// Re-reads the saved data and redraws whatever this page shows
function RefreshFromStorage() {
  ListCollection.Load();

  if (listSelect) {
    RenderListOptions();
  }
  if (listName && giftList) {
    openedList = ListCollection.FindList(openedListId);
    RenderListHeader();
    RenderGifts();
  }
  if (listsGrid) {
    RenderListsGrid();
  }
}

// Another tab or window changed the saved lists
window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY || event.key === null) {
    RefreshFromStorage();
  }
});

// A page restored by the browser's Back button may show data from before the change
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    RefreshFromStorage();
  }
});
