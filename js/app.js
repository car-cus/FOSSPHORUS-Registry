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
  // Subcategories of the registry ({ id, name }); each gift points to one by categoryId
  categories: [],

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
  // "" means the gift isn't in a category
  categoryId: "",
  // In dollars, rounded to cents; null when no price was given
  price: null,

  AssignID(id) {
    this.id = id;
  },

  AssignName(name) {
    this.name = name;
  },

  async AssignLink(link) {
    this.link = link;
  },

  AssignCategory(categoryId) {
    this.categoryId = categoryId;
  },

  AssignPrice(price) {
    this.price = price;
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

// Reads a typed price such as "25", "$1,299.99" or "4.5". Returns the amount rounded to cents,
// null for an empty box, or NaN for anything that isn't a price.
function ParsePrice(text) {
  const cleaned = text.trim().replace(/^\$\s*/, "").replace(/,/g, "");
  if (cleaned === "") {
    return null;
  }
  if (!/^\d*\.?\d+$|^\d+\.$/.test(cleaned)) {
    return NaN;
  }
  return Math.round(Number(cleaned) * 100) / 100;
}

const priceFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// Lists saved before prices existed have no price on their gifts
function HasPrice(gift) {
  return typeof gift.price === "number" && Number.isFinite(gift.price);
}

function PriceText(price) {
  return priceFormat.format(price);
}

const TRASH_ICON = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;

// Lists saved before categories existed have no categories array
function ListCategories(list) {
  return Array.isArray(list?.categories) ? list.categories : [];
}

// Splits a list's gifts into one group per category, in category order.
// Gifts with no category (or one that was deleted) form a last group with category null,
// which is also the only group when the list has no categories.
function GroupGiftsByCategory(list) {
  const categories = ListCategories(list);
  const knownIds = new Set(categories.map((category) => category.id));

  const groups = categories.map((category) => ({
    category,
    gifts: list.gifts.filter((gift) => gift.categoryId === category.id)
  }));

  const uncategorized = list.gifts.filter((gift) => !knownIds.has(gift.categoryId));
  if (uncategorized.length > 0 || categories.length === 0) {
    groups.push({ category: null, gifts: uncategorized });
  }
  return groups;
}

function CategoryHeadingText(group) {
  return group.category ? group.category.name : "Uncategorized";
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
  const hasCategories = ListCategories(list).length > 0;

  // Empty categories are left out of this read-only view
  GroupGiftsByCategory(list).filter((group) => group.gifts.length > 0).forEach((group) => {
    if (hasCategories) {
      const heading = document.createElement("li");
      heading.className = "list-panel__category";
      heading.textContent = CategoryHeadingText(group);
      listGifts.append(heading);
    }

    group.gifts.forEach((gift) => {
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
    // Own arrays; the ones on GiftListObj would be shared by every list
    list.gifts = [];
    list.categories = [];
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
const listNameButton = document.getElementById("list-name-button");
const listNameInput = document.getElementById("list-name-input");

function RenderListHeader() {
  const name = openedList ? openedList.name : "List not found";
  listName.textContent = name;
  listEmoji.textContent = openedList?.emoji || "🎁";
  document.title = `${name} · Gift Registry`;
  // There's nothing to rename when the list doesn't exist
  listNameButton.disabled = !openedList;
}

if (listName && listEmoji) {
  RenderListHeader();
}

// Click-to-edit, shared by the registry's title and each gift's name and price.
// Clicking the button swaps it for the text box: Enter or clicking away saves, Escape cancels,
// and unchanged text saves nothing.
//   getText() gives the text to start editing from, or undefined when there's nothing to edit
//   save(text) stores the trimmed text (it decides what an empty box means)
//   isValid(text) optionally rejects text: Enter then keeps the box open and marks it red,
//     and clicking away discards it
//   box is what gets shown and hidden in place of the button, when the input sits inside a wrapper
//   refocus() puts focus back after Enter or Escape (the button may have been redrawn by then)
function MakeEditable(button, input, { getText, save, isValid = () => true, box = input, refocus = () => button.focus() }) {
  function MarkValidity() {
    input.setAttribute("aria-invalid", String(!isValid(input.value.trim())));
  }

  function Start() {
    const text = getText();
    if (text === undefined) {
      return;
    }

    button.hidden = true;
    box.hidden = false;
    input.value = text;
    MarkValidity();
    input.focus();
    input.select();
  }

  function Finish(shouldSave, fromKeyboard) {
    if (box.hidden) {
      return;
    }

    const text = input.value.trim();
    box.hidden = true;
    button.hidden = false;

    if (shouldSave && isValid(text) && text !== getText()) {
      save(text);
    }
    // Only after Enter or Escape: when the user clicked away, focus belongs to whatever they clicked
    if (fromKeyboard) {
      refocus();
    }
  }

  button.addEventListener("click", Start);
  input.addEventListener("input", MarkValidity);

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (isValid(input.value.trim())) {
        Finish(true, true);
      }
    } else if (event.key === "Escape") {
      Finish(false, true);
    }
  });

  // Hiding the box on Enter or Escape also blurs it; Finish ignores that second call
  input.addEventListener("blur", () => Finish(true, false));
}

if (listNameButton && listNameInput) {
  MakeEditable(listNameButton, listNameInput, {
    getText: () => openedList?.name,
    // An empty name keeps the old one
    save: (name) => name !== "" && UpdateOpenedList((list) => {
      list.name = name;
    })
  });
}

const PENCIL_ICON = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;

// A button in a gift's row, found again by id because saving redraws the whole list
function GiftRowButton(giftId, selector) {
  return [...document.querySelectorAll(".gift-list__item")]
    .find((item) => item.dataset.giftId === giftId)
    ?.querySelector(selector);
}

// Applies a change to one gift of the opened list and saves it
function UpdateGift(giftId, change) {
  UpdateOpenedList((list) => {
    const gift = list.gifts.find((existing) => existing.id === giftId);
    if (gift) {
      change(gift);
    }
  });
}

function SavedGift(giftId) {
  return openedList?.gifts.find((gift) => gift.id === giftId);
}

// Add Gift popup on the registry page
const addGiftButton = document.getElementById("add-gift-button");
const addGiftPopup = document.getElementById("add-gift-popup");
const giftNameInput = document.getElementById("gift-name");
const giftLinkInput = document.getElementById("gift-link");
const giftPriceInput = document.getElementById("gift-price");
const giftPriceError = document.getElementById("gift-price-error");
const addGiftSubmit = document.getElementById("add-gift-submit");
const giftList = document.getElementById("gift-list");
const deleteGiftsButton = document.getElementById("delete-gifts-button");
const giftCategorySelect = document.getElementById("gift-category");
const categoryForm = document.getElementById("category-form");
const categoryNameInput = document.getElementById("category-name");
const categorySubmit = document.getElementById("category-submit");
const moveGiftsSelect = document.getElementById("move-gifts-select");
const moveRegistryButton = document.getElementById("move-registry-button");
const moveRegistryMenu = document.getElementById("move-registry-menu");
const moveRegistryOptions = document.getElementById("move-registry-options");

const selectedGiftIds = new Set();

function OtherRegistries() {
  return ListCollection.giftLists.filter((list) => list.id !== openedListId);
}

// Delete and both Move controls act on the ticked gifts, so they're off while nothing is ticked
function UpdateDeleteButton() {
  const nothingTicked = selectedGiftIds.size === 0;
  deleteGiftsButton.disabled = nothingTicked;
  moveGiftsSelect.disabled = nothingTicked || ListCategories(openedList).length === 0;
  moveRegistryButton.disabled = nothingTicked || OtherRegistries().length === 0;
  if (moveRegistryButton.disabled) {
    SetMoveRegistryOpen(false);
  }
}

function SetMoveRegistryOpen(isOpen) {
  if (isOpen) {
    RenderMoveRegistryOptions();
  }
  moveRegistryMenu.classList.toggle("is-open", isOpen);
  moveRegistryButton.setAttribute("aria-expanded", String(isOpen));
}

// One menu option per other registry, showing its emoji, name and gift count
function RenderMoveRegistryOptions() {
  moveRegistryOptions.replaceChildren();

  OtherRegistries().forEach((list) => {
    const option = document.createElement("button");
    option.className = "move-registry__option";
    option.type = "button";
    option.setAttribute("role", "menuitem");

    const emoji = document.createElement("span");
    emoji.className = "move-registry__emoji";
    emoji.setAttribute("aria-hidden", "true");
    emoji.textContent = list.emoji || "🎁";

    const name = document.createElement("span");
    name.className = "move-registry__name";
    name.textContent = list.name;

    const count = document.createElement("span");
    count.className = "move-registry__count";
    count.textContent = GiftCountText(list.gifts.length);

    option.append(emoji, name, count);
    option.addEventListener("click", () => MoveSelectedGiftsToRegistry(list.id));
    moveRegistryOptions.append(option);
  });
}

// Takes the ticked gifts out of this registry and adds them to another one.
// A gift keeps its category if the other registry has one with the same name; otherwise it's left uncategorized there.
function MoveSelectedGiftsToRegistry(targetId) {
  const toMove = new Set(selectedGiftIds);
  selectedGiftIds.clear();
  SetMoveRegistryOpen(false);

  // Reload first, so changes made in another tab aren't lost
  ListCollection.Load();
  const source = ListCollection.FindList(openedListId);
  const target = ListCollection.FindList(targetId);

  if (source && target) {
    const sourceCategoryNames = new Map(ListCategories(source).map((category) => [category.id, category.name.toLowerCase()]));
    const targetCategoryIds = new Map(ListCategories(target).map((category) => [category.name.toLowerCase(), category.id]));

    const moving = source.gifts.filter((gift) => toMove.has(gift.id));
    moving.forEach((gift) => {
      gift.categoryId = targetCategoryIds.get(sourceCategoryNames.get(gift.categoryId)) ?? "";
    });

    source.gifts = source.gifts.filter((gift) => !toMove.has(gift.id));
    target.gifts.push(...moving);
    ListCollection.Save();
  }

  openedList = ListCollection.FindList(openedListId);
  RenderListHeader();
  RenderGifts();
  moveRegistryButton.focus();
}

// Fills the Add Gift category menu and the Move menu from the opened list's categories
function RenderCategoryOptions() {
  const categories = ListCategories(openedList);

  const chosenId = giftCategorySelect.value;
  giftCategorySelect.replaceChildren(new Option("No category", ""));
  categories.forEach((category) => giftCategorySelect.add(new Option(category.name, category.id)));
  giftCategorySelect.value = categories.some((category) => category.id === chosenId) ? chosenId : "";
  giftCategorySelect.disabled = categories.length === 0;

  // The first option is only a prompt; picking any other one moves the ticked gifts
  const prompt = new Option("Move selected to…", "");
  prompt.disabled = true;
  prompt.selected = true;
  moveGiftsSelect.replaceChildren(prompt);
  categories.forEach((category) => moveGiftsSelect.add(new Option(category.name, category.id)));
  if (categories.length > 0) {
    // "none" stands for no category, since "" is the prompt
    moveGiftsSelect.add(new Option("No category", "none"));
  }

  UpdateCategorySubmit();
}

function IsCategoryNameTaken(name) {
  const lower = name.toLowerCase();
  return ListCategories(openedList).some((category) => category.name.toLowerCase() === lower);
}

function UpdateCategorySubmit() {
  const name = categoryNameInput.value.trim();
  categorySubmit.disabled = !openedList || name === "" || IsCategoryNameTaken(name);
}

function AddCategory(name) {
  UpdateOpenedList((list) => {
    list.categories = [...ListCategories(list), { id: NewID(), name }];
  });
}

// The category's gifts are kept and become uncategorized
function DeleteCategory(category, giftCount) {
  if (giftCount > 0 && !window.confirm(`Delete the "${category.name}" category? Its ${GiftCountText(giftCount)} will be kept without a category.`)) {
    return;
  }

  UpdateOpenedList((list) => {
    list.categories = ListCategories(list).filter((existing) => existing.id !== category.id);
    list.gifts.forEach((gift) => {
      if (gift.categoryId === category.id) {
        gift.categoryId = "";
      }
    });
  });
}

function MoveSelectedGifts(categoryId) {
  const toMove = new Set(selectedGiftIds);
  selectedGiftIds.clear();

  UpdateOpenedList((list) => {
    list.gifts.forEach((gift) => {
      if (toMove.has(gift.id)) {
        gift.categoryId = categoryId;
      }
    });
  });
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
  RenderCategoryOptions();
  UpdateDeleteButton();
  categoryNameInput.disabled = !openedList;

  const hasCategories = ListCategories(openedList).length > 0;

  if (gifts.length === 0 && !hasCategories) {
    const empty = document.createElement("li");
    empty.className = "gift-list__empty";
    empty.textContent = openedList
      ? "No gifts yet. Add your first one!"
      : "This list doesn't exist. Find your lists with the Gift Lists button in the top right.";
    giftList.append(empty);
    return;
  }

  GroupGiftsByCategory(openedList).forEach((group) => {
    if (hasCategories) {
      giftList.append(CategoryHeading(group));
    }

    if (group.gifts.length === 0) {
      const empty = document.createElement("li");
      empty.className = "gift-list__category-empty";
      empty.textContent = "No gifts in this category yet.";
      giftList.append(empty);
    }

    group.gifts.forEach((gift) => giftList.append(GiftRow(gift)));
  });
}

// Heading row above a category's gifts; real categories get a delete button, "Uncategorized" doesn't
function CategoryHeading(group) {
  const heading = document.createElement("li");
  heading.className = "gift-list__category";

  const name = document.createElement("h2");
  name.className = "gift-list__category-name";
  name.textContent = CategoryHeadingText(group);

  const count = document.createElement("span");
  count.className = "gift-list__category-count";
  count.textContent = GiftCountText(group.gifts.length);

  heading.append(name, count);

  if (group.category) {
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-category";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", `Delete the ${group.category.name} category`);
    deleteButton.title = "Delete this category";
    deleteButton.innerHTML = TRASH_ICON;
    deleteButton.addEventListener("click", () => DeleteCategory(group.category, group.gifts.length));
    heading.append(deleteButton);
  }

  return heading;
}

function GiftRow(gift) {
  const item = document.createElement("li");
  item.className = "gift-list__item";
  item.dataset.giftId = gift.id;

  // The checkbox and the name are separate: clicking the name renames the gift instead of ticking it
  const main = document.createElement("div");
  main.className = "gift-list__main";

  const select = document.createElement("label");
  select.className = "gift-list__select";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.setAttribute("aria-label", `Select ${gift.name}`);
  checkbox.checked = selectedGiftIds.has(gift.id);
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) {
      selectedGiftIds.add(gift.id);
    } else {
      selectedGiftIds.delete(gift.id);
    }
    UpdateDeleteButton();
  });

  select.append(checkbox);

  const nameButton = document.createElement("button");
  nameButton.className = "gift-name__button";
  nameButton.type = "button";
  nameButton.title = "Rename this gift";

  const nameText = document.createElement("span");
  nameText.className = "gift-name__text";
  nameText.textContent = gift.name;
  nameButton.append(nameText);
  nameButton.insertAdjacentHTML("beforeend", PENCIL_ICON.replace("<svg", `<svg class="gift-name__icon"`));

  const nameInput = document.createElement("input");
  nameInput.className = "gift-name__input";
  nameInput.type = "text";
  nameInput.maxLength = 200;
  nameInput.autocomplete = "off";
  nameInput.setAttribute("aria-label", "Gift name");
  nameInput.hidden = true;

  MakeEditable(nameButton, nameInput, {
    getText: () => SavedGift(gift.id)?.name,
    // An empty name keeps the old one
    save: (newName) => newName !== "" && UpdateGift(gift.id, (saved) => {
      saved.name = newName;
    }),
    refocus: () => GiftRowButton(gift.id, ".gift-name__button")?.focus()
  });

  main.append(select, nameButton, nameInput);
  item.append(main);
  item.append(GiftPriceEditor(gift));

  if (gift.link) {
    const link = document.createElement("a");
    link.href = gift.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View";
    item.append(link);
  }

  return item;
}

// The gift's price, edited in place like its name. A gift without a price shows "Add price";
// clearing the box removes the price, and anything that isn't a price can't be saved.
function GiftPriceEditor(gift) {
  const wrapper = document.createElement("div");
  wrapper.className = "gift-price";

  const button = document.createElement("button");
  button.className = "gift-price__button";
  button.type = "button";
  button.title = HasPrice(gift) ? "Change this gift's price" : "Add a price for this gift";
  button.insertAdjacentHTML("beforeend", PENCIL_ICON.replace("<svg", `<svg class="gift-price__icon"`));

  const text = document.createElement("span");
  if (HasPrice(gift)) {
    text.className = "gift-price__text";
    text.textContent = PriceText(gift.price);
  } else {
    text.className = "gift-price__text gift-price__text--empty";
    text.textContent = "Add price";
  }
  button.append(text);

  // "$" sits inside the box, before the amount, as in the Add Gift popup
  const box = document.createElement("div");
  box.className = "gift-price__box";
  box.hidden = true;

  const symbol = document.createElement("span");
  symbol.className = "gift-price__symbol";
  symbol.setAttribute("aria-hidden", "true");
  symbol.textContent = "$";

  const input = document.createElement("input");
  input.className = "gift-price__input";
  input.type = "text";
  input.inputMode = "decimal";
  input.placeholder = "0.00";
  input.autocomplete = "off";
  input.setAttribute("aria-label", `Price of ${gift.name}`);

  box.append(symbol, input);
  wrapper.append(button, box);

  MakeEditable(button, input, {
    box,
    getText: () => {
      const saved = SavedGift(gift.id);
      if (!saved) {
        return undefined;
      }
      return HasPrice(saved) ? saved.price.toFixed(2) : "";
    },
    isValid: (typed) => !Number.isNaN(ParsePrice(typed)),
    save: (typed) => UpdateGift(gift.id, (saved) => {
      saved.price = ParsePrice(typed);
    }),
    refocus: () => GiftRowButton(gift.id, ".gift-price__button")?.focus()
  });

  return wrapper;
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

  // Add Gift needs a name, and a price that reads as one if any was typed
  function UpdateAddGiftSubmit() {
    const priceIsValid = !Number.isNaN(ParsePrice(giftPriceInput.value));
    giftPriceInput.setAttribute("aria-invalid", String(!priceIsValid));
    giftPriceError.hidden = priceIsValid;
    addGiftSubmit.disabled = giftNameInput.value.trim() === "" || !priceIsValid;
  }

  giftNameInput.addEventListener("input", UpdateAddGiftSubmit);
  giftPriceInput.addEventListener("input", UpdateAddGiftSubmit);

  addGiftPopup.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = giftNameInput.value.trim();
    const price = ParsePrice(giftPriceInput.value);
    if (name === "" || Number.isNaN(price)) {
      return;
    }

    const gift = Object.create(giftObj);
    gift.AssignID(NewID());
    gift.AssignName(name);
    gift.AssignLink(NormalizeLink(giftLinkInput.value));
    gift.AssignCategory(giftCategorySelect.value);
    gift.AssignPrice(price);
    UpdateOpenedList((list) => list.gifts.push(gift));

    // Keep the chosen category, so several gifts can be added to it in a row
    const categoryId = giftCategorySelect.value;
    addGiftPopup.reset();
    giftCategorySelect.value = categoryId;
    UpdateAddGiftSubmit();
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

  moveRegistryButton.addEventListener("click", () => {
    SetMoveRegistryOpen(!moveRegistryMenu.classList.contains("is-open"));
  });

  // Close when clicking anywhere outside the menu or its button
  document.addEventListener("click", (event) => {
    if (!moveRegistryMenu.contains(event.target) && !moveRegistryButton.contains(event.target)) {
      SetMoveRegistryOpen(false);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && moveRegistryMenu.classList.contains("is-open")) {
      SetMoveRegistryOpen(false);
      moveRegistryButton.focus();
    }
  });

  categoryNameInput.addEventListener("input", UpdateCategorySubmit);

  categoryForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = categoryNameInput.value.trim();
    if (name === "" || IsCategoryNameTaken(name)) {
      return;
    }

    AddCategory(name);
    categoryForm.reset();
    UpdateCategorySubmit();
    categoryNameInput.focus();
  });

  moveGiftsSelect.addEventListener("change", () => {
    if (moveGiftsSelect.value !== "") {
      MoveSelectedGifts(moveGiftsSelect.value === "none" ? "" : moveGiftsSelect.value);
    }
  });

  RenderGifts();
}

// Gift Lists page: one card per list, each opening that list on list.html
const listsGrid = document.getElementById("lists-grid");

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

  const hasCategories = ListCategories(list).length > 0;
  let number = 0;

  // Empty categories are left out of the PDF
  GroupGiftsByCategory(list).filter((group) => group.gifts.length > 0).forEach((group) => {
    if (hasCategories) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(194, 65, 12);
      const headingLines = doc.splitTextToSize(PdfSafeText(CategoryHeadingText(group)) || "Category", textWidth);

      // Keep a heading on the same page as its first gift
      y += 10;
      if (y + headingLines.length * 24 + 40 > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      headingLines.forEach((line) => WriteLine(line, 24));
      y += 4;
    }

    group.gifts.forEach((gift) => WriteGift(gift));
  });

  function WriteGift(gift) {
    number += 1;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(45, 35, 32);

    // The price sits right-aligned on the name's first line, so the name wraps short of it
    const price = HasPrice(gift) ? PriceText(gift.price) : "";
    const priceRoom = price ? doc.getTextWidth(price) + 16 : 0;
    const nameLines = doc.splitTextToSize(`${number}. ${PdfSafeText(gift.name)}`, textWidth - priceRoom);

    // Keep a gift's name and the first line of its link on the same page
    if (y + nameLines.length * 22 + 15 > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    nameLines.forEach((line, index) => {
      WriteLine(line, 22);
      if (index === 0 && price) {
        doc.text(price, pageWidth - margin, y, { align: "right" });
      }
    });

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
  }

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
