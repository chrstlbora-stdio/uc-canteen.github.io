// ============================================================================
// UC Canteen — Maestro Burger Pre-Order App
// Written with simple JavaScript: arrays, strings, loops, and basic functions.
// Automatic 5-digit queue numbers — no personal information or login needed!
// ============================================================================

// 1. ARRAYS & STRINGS (Menu, Fries Flavors, Add-Ons, and Pickup Times)
const CURRENCY = '₱';
const QUEUE_STORAGE_KEY = 'uc_canteen_used_queues';

const menuItems = [
  {
    id: 'maestro-burger',
    name: 'Maestro Burger',
    category: 'Sandwiches',
    price: 20,
    servingNote: '1 piece · Classic bun',
    description: 'Classic grilled burger patty with signature dressing on a warm soft bun.',
    image: './assets/menu/maestro-burger.jpg',
    hasFlavor: false,
  },
  {
    id: 'maestro-ham',
    name: 'Maestro Ham',
    category: 'Sandwiches',
    price: 20,
    servingNote: '1 piece · Classic bun',
    description: 'Savory griddled ham slice topped with sweet-tangy ketchup and mayo.',
    image: './assets/menu/maestro-ham.jpg',
    hasFlavor: false,
  },
  {
    id: 'maestro-footlong',
    name: 'Maestro Footlong',
    category: 'Hotdogs',
    price: 40,
    servingNote: '12-inch roll · Filling snack',
    description: 'Full-length footlong sausage in a toasted roll drizzled with house sauce.',
    image: './assets/menu/maestro-footlong.jpg',
    hasFlavor: false,
  },
  {
    id: 'maestro-hotdog',
    name: 'Maestro Hotdog',
    category: 'Hotdogs',
    price: 25,
    servingNote: 'Regular bun · Quick bite',
    description: 'Juicy regular hotdog tucked inside a soft bun with classic ketchup and mayo.',
    image: './assets/menu/maestro-hotdog.jpg',
    hasFlavor: false,
  },
  {
    id: 'maestro-fries-regular',
    name: 'Maestro Fries (Regular)',
    category: 'Fries',
    price: 30,
    servingNote: 'Regular cup · Solo size',
    description: 'Crispy golden french fries served hot in a regular striped snack cup.',
    image: './assets/menu/maestro-fries-regular.jpg',
    hasFlavor: true,
  },
  {
    id: 'maestro-fries-large',
    name: 'Maestro Fries (Large)',
    category: 'Fries',
    price: 60,
    servingNote: 'Large tub · Shareable',
    description: 'Generous large tub of crispy golden french fries made for sharing.',
    image: './assets/menu/maestro-fries-large.jpg',
    hasFlavor: true,
  },
];

// Array of Fries Flavor choices
const friesFlavors = ['BBQ', 'Cheese', 'Sour Cream', 'Salt', 'No Flavor'];

const addOns = [
  { id: 'cheese', name: 'Cheese', price: 10, image: './assets/menu/addon-cheese.jpg' },
  { id: 'egg', name: 'Egg', price: 15, image: './assets/menu/addon-egg.jpg' },
  { id: 'ham', name: 'Ham', price: 15, image: './assets/menu/addon-ham.jpg' },
];

const pickupTimes = [
  'After Current Class',
  'Morning Break (10:30 AM)',
  'Lunch Break (12:00 PM)',
  'Afternoon Break (3:00 PM)',
  'Dismissal (4:30 PM)',
];

// 2. SIMPLE APP STATE VARIABLES
let cart = [];
let usedQueueNumbers = loadUsedQueues();
let latestTicket = null;
let selectedCategory = 'All';
let menuSearchText = '';
let selectedPaymentOption = 'Pay at Counter';

// Track chosen flavor per fries item card
const chosenCardFlavors = {
  'maestro-fries-regular': 'BBQ',
  'maestro-fries-large': 'BBQ',
};

let activeModalItem = null;
let chosenAddOnIds = [];
let deferredInstallPrompt = null;

// 3. BASIC HELPER FUNCTIONS (Numbers, Strings, and Arrays)

// Turn a number like 20 into a string like "₱20.00"
function formatPeso(amount) {
  return CURRENCY + amount.toFixed(2);
}

// Clean extra spaces in optional stall note string
function cleanText(text) {
  return text.trim().replace(/\s+/g, ' ');
}

// Find one food object inside the menuItems array by its id string
function findMenuItemById(itemId) {
  for (let i = 0; i < menuItems.length; i++) {
    if (menuItems[i].id === itemId) {
      return menuItems[i];
    }
  }
  return null;
}

// Find one add-on object inside the addOns array by its id string
function findAddOnById(addOnId) {
  for (let i = 0; i < addOns.length; i++) {
    if (addOns[i].id === addOnId) {
      return addOns[i];
    }
  }
  return null;
}

// Generate an automatic 5-digit queue number string (between 10000 and 99999)
function generateFiveDigitQueueNumber() {
  let queueNum = '';
  let attempts = 0;

  while (attempts < 50) {
    const randomFiveDigits = Math.floor(10000 + Math.random() * 90000);
    queueNum = String(randomFiveDigits);
    if (!usedQueueNumbers.includes(queueNum)) {
      usedQueueNumbers.push(queueNum);
      saveUsedQueues();
      return queueNum;
    }
    attempts = attempts + 1;
  }

  return String(Math.floor(10000 + Math.random() * 90000));
}

function loadUsedQueues() {
  try {
    const text = localStorage.getItem(QUEUE_STORAGE_KEY);
    if (text) {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    // Ignore storage parse error
  }
  return [];
}

function saveUsedQueues() {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(usedQueueNumbers));
  } catch (err) {
    // Ignore private browsing storage restrictions
  }
}

// Build a clean string describing the chosen flavor and add-ons
function formatItemOptions(flavorName, addOnNames) {
  const parts = [];
  if (flavorName) {
    parts.push('Flavor: ' + flavorName);
  }
  if (addOnNames.length > 0) {
    parts.push('Add-Ons: ' + addOnNames.join(', '));
  }
  if (parts.length === 0) {
    return 'Standard (No add-ons)';
  }
  return parts.join(' · ');
}

// Calculate total item count and total peso price in the cart array
function getCartTotals() {
  let totalItems = 0;
  let totalPrice = 0;

  for (let i = 0; i < cart.length; i++) {
    totalItems = totalItems + cart[i].quantity;
    totalPrice = totalPrice + cart[i].unitPrice * cart[i].quantity;
  }

  return { totalItems: totalItems, totalPrice: totalPrice };
}

// 4. CART & QUEUE TICKET FUNCTIONS

function addToCart(itemId, addOnIdList, flavorName, buttonElement) {
  const item = findMenuItemById(itemId);
  if (!item) {
    return;
  }

  const chosenFlavor = item.hasFlavor ? flavorName || chosenCardFlavors[item.id] : '';

  const addOnNames = [];
  let unitPrice = item.price;

  for (let i = 0; i < addOnIdList.length; i++) {
    const addOn = findAddOnById(addOnIdList[i]);
    if (addOn) {
      addOnNames.push(addOn.name);
      unitPrice = unitPrice + addOn.price;
    }
  }

  addOnNames.sort();
  const cartKey = item.id + '__' + chosenFlavor + '__' + addOnNames.join('+');

  let foundExisting = false;
  for (let i = 0; i < cart.length; i++) {
    if (cart[i].cartKey === cartKey) {
      cart[i].quantity = cart[i].quantity + 1;
      foundExisting = true;
      break;
    }
  }

  if (!foundExisting) {
    cart.push({
      cartKey: cartKey,
      name: item.name,
      flavor: chosenFlavor,
      addOnNames: addOnNames,
      unitPrice: unitPrice,
      quantity: 1,
    });
  }

  if (buttonElement) {
    buttonElement.textContent = '✓ Added';
    buttonElement.classList.add('added');
    setTimeout(function () {
      buttonElement.textContent = '+ Quick Add';
      buttonElement.classList.remove('added');
    }, 850);
  }

  renderCart();
}

function changeQuantity(index, changeAmount) {
  cart[index].quantity = cart[index].quantity + changeAmount;
  if (cart[index].quantity <= 0) {
    cart.splice(index, 1);
  }
  renderCart();
}

function clearCart() {
  cart = [];
  renderCart();
}

function placeOrder(event) {
  event.preventDefault();

  const pickupSelect = document.getElementById('pickup-select');
  const noteInput = document.getElementById('note-input');
  const errorBox = document.getElementById('form-error');

  if (cart.length === 0) {
    errorBox.textContent = 'Please add at least one food item to your tray first.';
    errorBox.classList.remove('hidden');
    return;
  }

  errorBox.classList.add('hidden');

  const totals = getCartTotals();
  const queueNumber = generateFiveDigitQueueNumber();
  const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  latestTicket = {
    queueNumber: queueNumber,
    pickupTime: pickupSelect.value,
    paymentOption: selectedPaymentOption,
    note: cleanText(noteInput.value),
    items: JSON.parse(JSON.stringify(cart)),
    totalAmount: totals.totalPrice,
    createdAt: timeString,
  };

  cart = [];
  noteInput.value = '';

  document.getElementById('recent-queue-number').textContent = queueNumber;
  document.getElementById('order-success-banner').classList.remove('hidden');

  renderCart();
  openQueueTicketModal();
}

function openQueueTicketModal() {
  if (!latestTicket) {
    return;
  }

  document.getElementById('ticket-queue-number').textContent = latestTicket.queueNumber;
  document.getElementById('ticket-meta-text').textContent =
    latestTicket.pickupTime + ' · ' + latestTicket.paymentOption + ' · ' + latestTicket.createdAt;
  document.getElementById('ticket-total-amount').textContent = formatPeso(latestTicket.totalAmount);

  const list = document.getElementById('ticket-items-list');
  list.innerHTML = '';

  for (let i = 0; i < latestTicket.items.length; i++) {
    const item = latestTicket.items[i];
    const li = document.createElement('li');
    li.className = 'ticket-item-row';
    li.innerHTML =
      '<div>' +
      '  <strong>' + item.quantity + '× ' + item.name + '</strong>' +
      '  <p class="cart-item-addons">' + formatItemOptions(item.flavor, item.addOnNames) + '</p>' +
      '</div>' +
      '<span class="mono">' + formatPeso(item.unitPrice * item.quantity) + '</span>';
    list.appendChild(li);
  }

  const qrSection = document.getElementById('ticket-qr-section');
  if (latestTicket.paymentOption === 'Pay Online (QR)') {
    document.getElementById('ticket-qr-code-inline').textContent = latestTicket.queueNumber;
    qrSection.classList.remove('hidden');
  } else {
    qrSection.classList.add('hidden');
  }

  document.getElementById('queue-ticket-modal').classList.remove('hidden');
}

function closeQueueTicketModal() {
  document.getElementById('queue-ticket-modal').classList.add('hidden');
}

// 5. RENDER FUNCTIONS (Updating HTML from our Arrays)

function renderPickupOptions() {
  const select = document.getElementById('pickup-select');
  select.innerHTML = '';

  for (let i = 0; i < pickupTimes.length; i++) {
    const option = document.createElement('option');
    option.value = pickupTimes[i];
    option.textContent = pickupTimes[i];
    select.appendChild(option);
  }
}

function renderFlavorDropdownOptions(selectElement, selectedFlavor) {
  selectElement.innerHTML = '';
  for (let i = 0; i < friesFlavors.length; i++) {
    const option = document.createElement('option');
    option.value = friesFlavors[i];
    option.textContent = friesFlavors[i];
    if (friesFlavors[i] === selectedFlavor) {
      option.selected = true;
    }
    selectElement.appendChild(option);
  }
}

function renderMenu() {
  const menuGrid = document.getElementById('menu-grid');
  menuGrid.innerHTML = '';

  const searchLower = menuSearchText.trim().toLowerCase();
  const filteredItems = [];

  for (let i = 0; i < menuItems.length; i++) {
    const item = menuItems[i];
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch =
      searchLower === '' ||
      item.name.toLowerCase().includes(searchLower) ||
      item.description.toLowerCase().includes(searchLower);

    if (matchesCategory && matchesSearch) {
      filteredItems.push(item);
    }
  }

  if (filteredItems.length === 0) {
    menuGrid.innerHTML =
      '<div class="empty-box" style="grid-column: 1 / -1;">' +
      '<p class="empty-title">No menu items matched your search.</p>' +
      '<p class="empty-desc">Try clearing the search box or clicking All.</p>' +
      '</div>';
    return;
  }

  for (let i = 0; i < filteredItems.length; i++) {
    const item = filteredItems[i];
    const card = document.createElement('article');
    card.className = 'menu-card';

    let flavorHtml = '';
    if (item.hasFlavor) {
      let optionsHtml = '';
      const activeFlavor = chosenCardFlavors[item.id] || 'BBQ';
      for (let f = 0; f < friesFlavors.length; f++) {
        const isSel = friesFlavors[f] === activeFlavor ? ' selected' : '';
        optionsHtml += '<option value="' + friesFlavors[f] + '"' + isSel + '>' + friesFlavors[f] + '</option>';
      }
      flavorHtml =
        '<div class="fries-flavor-box">' +
        '  <label for="flavor-' + item.id + '">Fries Flavor</label>' +
        '  <select id="flavor-' + item.id + '" class="text-input flavor-select" data-id="' + item.id + '">' +
        optionsHtml +
        '  </select>' +
        '</div>';
    }

    card.innerHTML =
      '<div>' +
      '  <div class="menu-img-wrap">' +
      '    <img src="' + item.image + '" alt="' + item.name + '" referrerpolicy="no-referrer" />' +
      '  </div>' +
      '  <div class="menu-card-body">' +
      '    <p class="menu-meta">' + item.category + ' · ' + item.servingNote + '</p>' +
      '    <div class="menu-title-row">' +
      '      <h3>' + item.name + '</h3>' +
      '      <span class="menu-price mono">' + formatPeso(item.price) + '</span>' +
      '    </div>' +
      '    <p class="menu-desc">' + item.description + '</p>' +
      flavorHtml +
      '  </div>' +
      '</div>' +
      '<div class="menu-actions">' +
      '  <button type="button" class="btn-quick-add" data-id="' + item.id + '">+ Quick Add</button>' +
      '  <button type="button" class="btn-customize" data-id="' + item.id + '">Add-Ons</button>' +
      '</div>';

    menuGrid.appendChild(card);
  }

  const flavorSelects = menuGrid.querySelectorAll('.flavor-select');
  for (let i = 0; i < flavorSelects.length; i++) {
    flavorSelects[i].addEventListener('change', function () {
      const id = this.getAttribute('data-id');
      chosenCardFlavors[id] = this.value;
    });
  }

  const quickBtns = menuGrid.querySelectorAll('.btn-quick-add');
  for (let i = 0; i < quickBtns.length; i++) {
    quickBtns[i].addEventListener('click', function () {
      const id = this.getAttribute('data-id');
      addToCart(id, [], chosenCardFlavors[id] || '', this);
    });
  }

  const customBtns = menuGrid.querySelectorAll('.btn-customize');
  for (let i = 0; i < customBtns.length; i++) {
    customBtns[i].addEventListener('click', function () {
      openAddOnModal(this.getAttribute('data-id'));
    });
  }
}

function renderAddOnsSection() {
  const addonsGrid = document.getElementById('addons-grid');
  addonsGrid.innerHTML = '';

  for (let i = 0; i < addOns.length; i++) {
    const addOn = addOns[i];
    const box = document.createElement('div');
    box.className = 'addon-card';
    box.innerHTML =
      '<div class="addon-img-wrap">' +
      '  <img src="' + addOn.image + '" alt="' + addOn.name + '" referrerpolicy="no-referrer" />' +
      '</div>' +
      '<div class="addon-info">' +
      '  <div>' +
      '    <p class="addon-name">' + addOn.name + '</p>' +
      '    <p class="addon-sub">Extra topping</p>' +
      '  </div>' +
      '  <span class="addon-price mono">+' + formatPeso(addOn.price) + '</span>' +
      '</div>';
    addonsGrid.appendChild(box);
  }
}

function renderCart() {
  const cartList = document.getElementById('cart-list');
  const cartEmpty = document.getElementById('cart-empty');
  const clearBtn = document.getElementById('clear-cart-btn');
  const mobileBar = document.getElementById('mobile-tray-bar');

  const totals = getCartTotals();

  document.getElementById('header-tray-count').textContent = String(totals.totalItems);
  document.getElementById('cart-total').textContent = formatPeso(totals.totalPrice);
  document.getElementById('qr-amount-text').textContent = formatPeso(totals.totalPrice);
  document.getElementById('cart-count-label').textContent =
    'Total (' + totals.totalItems + (totals.totalItems === 1 ? ' item)' : ' items)');

  document.getElementById('mobile-tray-label').textContent =
    'View Order Tray (' + totals.totalItems + (totals.totalItems === 1 ? ' item)' : ' items)');
  document.getElementById('mobile-tray-total').textContent = formatPeso(totals.totalPrice);

  if (cart.length === 0) {
    cartList.classList.add('hidden');
    cartEmpty.classList.remove('hidden');
    clearBtn.classList.add('hidden');
    mobileBar.classList.add('hidden');
    cartList.innerHTML = '';
    return;
  }

  cartList.classList.remove('hidden');
  cartEmpty.classList.add('hidden');
  clearBtn.classList.remove('hidden');
  mobileBar.classList.remove('hidden');
  cartList.innerHTML = '';

  for (let i = 0; i < cart.length; i++) {
    const entry = cart[i];
    const li = document.createElement('li');
    li.className = 'cart-item';

    li.innerHTML =
      '<div class="cart-item-top">' +
      '  <div>' +
      '    <p class="cart-item-name">' + entry.name + '</p>' +
      '    <p class="cart-item-addons">' + formatItemOptions(entry.flavor, entry.addOnNames) + '</p>' +
      '  </div>' +
      '  <strong class="mono">' + formatPeso(entry.unitPrice * entry.quantity) + '</strong>' +
      '</div>' +
      '<div class="cart-item-bottom">' +
      '  <span class="cart-item-addons mono">' + formatPeso(entry.unitPrice) + ' each</span>' +
      '  <div class="qty-controls">' +
      '    <button type="button" class="qty-btn" data-index="' + i + '" data-delta="-1">−</button>' +
      '    <span class="qty-value mono">' + entry.quantity + '</span>' +
      '    <button type="button" class="qty-btn" data-index="' + i + '" data-delta="1">+</button>' +
      '  </div>' +
      '</div>';

    cartList.appendChild(li);
  }

  const qtyButtons = cartList.querySelectorAll('.qty-btn');
  for (let i = 0; i < qtyButtons.length; i++) {
    qtyButtons[i].addEventListener('click', function () {
      const idx = Number(this.getAttribute('data-index'));
      const delta = Number(this.getAttribute('data-delta'));
      changeQuantity(idx, delta);
    });
  }
}

function updatePaymentOptionUI() {
  const cashBtn = document.getElementById('tray-cash-btn');
  const onlineBtn = document.getElementById('tray-online-btn');
  const qrBox = document.getElementById('tray-qr-box');

  if (selectedPaymentOption === 'Pay Online (QR)') {
    onlineBtn.classList.add('active');
    cashBtn.classList.remove('active');
    qrBox.classList.remove('hidden');
  } else {
    cashBtn.classList.add('active');
    onlineBtn.classList.remove('active');
    qrBox.classList.add('hidden');
  }
}

// 6. ADD-ONS & FLAVOR MODAL FUNCTIONS

function openAddOnModal(itemId) {
  const item = findMenuItemById(itemId);
  if (!item) {
    return;
  }

  activeModalItem = item;
  chosenAddOnIds = [];

  document.getElementById('addon-modal-kicker').textContent = item.category + ' · Customize Order';
  document.getElementById('addon-modal-title').textContent = item.name;
  document.getElementById('addon-modal-img').src = item.image;
  document.getElementById('addon-modal-img').alt = item.name;
  document.getElementById('addon-modal-desc').textContent = item.description;
  document.getElementById('addon-modal-base').textContent = 'Base price: ' + formatPeso(item.price);

  const flavorGroup = document.getElementById('modal-flavor-group');
  const flavorSelect = document.getElementById('modal-flavor-select');

  if (item.hasFlavor) {
    flavorGroup.classList.remove('hidden');
    renderFlavorDropdownOptions(flavorSelect, chosenCardFlavors[item.id] || 'BBQ');
  } else {
    flavorGroup.classList.add('hidden');
  }

  renderAddOnModalChoices();
  document.getElementById('addon-modal').classList.remove('hidden');
}

function renderAddOnModalChoices() {
  const container = document.getElementById('addon-choices');
  container.innerHTML = '';

  let total = activeModalItem.price;

  for (let i = 0; i < addOns.length; i++) {
    const addOn = addOns[i];
    const isSelected = chosenAddOnIds.includes(addOn.id);
    if (isSelected) {
      total = total + addOn.price;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'addon-choice-btn' + (isSelected ? ' selected' : '');
    btn.setAttribute('data-addon-id', addOn.id);

    btn.innerHTML =
      '<div class="addon-choice-left">' +
      '  <img src="' + addOn.image + '" alt="' + addOn.name + '" class="addon-thumb" referrerpolicy="no-referrer" />' +
      '  <div>' +
      '    <p style="font-weight:700;font-size:0.9rem;">' + addOn.name + '</p>' +
      '    <p class="mono" style="font-size:0.78rem;color:#52525b;">+' + formatPeso(addOn.price) + '</p>' +
      '  </div>' +
      '</div>' +
      '<span class="addon-check">✓</span>';

    btn.addEventListener('click', function () {
      const id = this.getAttribute('data-addon-id');
      const index = chosenAddOnIds.indexOf(id);
      if (index === -1) {
        chosenAddOnIds.push(id);
      } else {
        chosenAddOnIds.splice(index, 1);
      }
      renderAddOnModalChoices();
    });

    container.appendChild(btn);
  }

  document.getElementById('addon-modal-total').textContent = formatPeso(total);
}

function closeAddOnModal() {
  activeModalItem = null;
  document.getElementById('addon-modal').classList.add('hidden');
}

// 7. PWA APP INSTALL & OFFLINE STATUS FUNCTIONS

function setupPWAInstallAndOffline() {
  const installBtn = document.getElementById('install-app-btn');
  const installModal = document.getElementById('install-guide-modal');
  const guideText = document.getElementById('install-guide-text');
  const offlineBanner = document.getElementById('offline-banner');

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    installBtn.classList.add('hidden');
  }

  const userAgent = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(userAgent);

  if (isIOS && !isStandalone) {
    installBtn.textContent = 'Install on iOS';
  }

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (!isStandalone) {
      installBtn.classList.remove('hidden');
      installBtn.textContent = 'Install App';
    }
  });

  window.addEventListener('appinstalled', function () {
    deferredInstallPrompt = null;
    installBtn.classList.add('hidden');
  });

  installBtn.addEventListener('click', async function () {
    if (deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        installBtn.classList.add('hidden');
        deferredInstallPrompt = null;
      }
      return;
    }

    if (isIOS) {
      guideText.textContent =
        'Install UC Canteen on your iPhone or iPad to open it like a regular app with offline menu access.';
    } else {
      guideText.textContent =
        'Save UC Canteen as an app on your phone or computer so you can open Maestro Burger directly from your home screen.';
    }
    installModal.classList.remove('hidden');
  });

  document.getElementById('close-install-modal').addEventListener('click', function () {
    installModal.classList.add('hidden');
  });
  document.getElementById('confirm-close-install').addEventListener('click', function () {
    installModal.classList.add('hidden');
  });

  function updateOnlineNotice() {
    if (navigator.onLine) {
      offlineBanner.classList.add('hidden');
    } else {
      offlineBanner.classList.remove('hidden');
    }
  }

  updateOnlineNotice();
  window.addEventListener('online', updateOnlineNotice);
  window.addEventListener('offline', updateOnlineNotice);
}

// 8. START THE APP WHEN PAGE LOADS

function setupEventListeners() {
  document.getElementById('header-tray-btn').addEventListener('click', function () {
    document.getElementById('order-tray').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('clear-cart-btn').addEventListener('click', clearCart);
  document.getElementById('order-form').addEventListener('submit', placeOrder);
  document.getElementById('view-ticket-btn').addEventListener('click', openQueueTicketModal);

  document.getElementById('tray-cash-btn').addEventListener('click', function () {
    selectedPaymentOption = 'Pay at Counter';
    updatePaymentOptionUI();
  });

  document.getElementById('tray-online-btn').addEventListener('click', function () {
    selectedPaymentOption = 'Pay Online (QR)';
    updatePaymentOptionUI();
  });

  document.getElementById('menu-search').addEventListener('input', function () {
    menuSearchText = this.value;
    renderMenu();
  });

  const catTabs = document.querySelectorAll('#category-tabs .tab-btn');
  for (let i = 0; i < catTabs.length; i++) {
    catTabs[i].addEventListener('click', function () {
      for (let j = 0; j < catTabs.length; j++) {
        catTabs[j].classList.remove('active');
      }
      this.classList.add('active');
      selectedCategory = this.getAttribute('data-category');
      renderMenu();
    });
  }

  document.getElementById('close-addon-modal').addEventListener('click', closeAddOnModal);
  document.getElementById('confirm-addon-btn').addEventListener('click', function () {
    if (activeModalItem) {
      const selectedFlavor = activeModalItem.hasFlavor
        ? document.getElementById('modal-flavor-select').value
        : '';
      addToCart(activeModalItem.id, chosenAddOnIds, selectedFlavor, null);
      closeAddOnModal();
    }
  });

  document.getElementById('close-ticket-modal').addEventListener('click', closeQueueTicketModal);
  document.getElementById('done-ticket-btn').addEventListener('click', closeQueueTicketModal);
}

// Run everything on startup
renderPickupOptions();
renderMenu();
renderAddOnsSection();
renderCart();
updatePaymentOptionUI();
setupEventListeners();
setupPWAInstallAndOffline();
