import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

// 1. ARRAYS & STRINGS (Menu, Fries Flavors, Add-Ons, and Pickup Times)
const CURRENCY = '₱';
const ORDERS_COLLECTION = 'orders';
const STAFF_EMAIL = 'tokitoyui@gmail.com';

const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
};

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
let db = null;
let auth = null;
let googleProvider = null;
let currentUser = null;
let isStaffUser = false;
let liveOrders = [];
let unsubscribeOrders = null;

let cart = [];
let latestTicket = null;
let selectedCategory = 'All';
let menuSearchText = '';
let selectedPaymentOption = 'Pay at Counter';
let selectedQueueFilter = 'active';

const chosenCardFlavors = {
  'maestro-fries-regular': 'BBQ',
  'maestro-fries-large': 'BBQ',
};

let activeModalItem = null;
let chosenAddOnIds = [];
let deferredInstallPrompt = null;

// 3. FIREBASE SETUP & ERROR HELPER

function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth && auth.currentUser ? auth.currentUser.uid : null,
      email: auth && auth.currentUser ? auth.currentUser.email : null,
      emailVerified: auth && auth.currentUser ? auth.currentUser.emailVerified : null,
      isAnonymous: auth && auth.currentUser ? auth.currentUser.isAnonymous : null,
      tenantId: auth && auth.currentUser ? auth.currentUser.tenantId : null,
      providerInfo:
        auth && auth.currentUser && Array.isArray(auth.currentUser.providerData)
          ? auth.currentUser.providerData.map(function (provider) {
              return {
                providerId: provider.providerId,
                email: provider.email,
              };
            })
          : [],
    },
    operationType: operationType,
    path: path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

async function initFirebase() {
  try {
    const response = await fetch('./firebase-applet-config.json');
    if (!response.ok) {
      throw new Error('Could not load firebase-applet-config.json');
    }
    const firebaseConfig = await response.json();

    const app = initializeApp(firebaseConfig);
    // IMPORTANT: Always pass firestoreDatabaseId from firebase-applet-config.json
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    auth = getAuth(app);
    googleProvider = new GoogleAuthProvider();

    await testConnection();

    // Complete redirect sign-in if popup was blocked and redirected instead
    try {
      await getRedirectResult(auth);
    } catch (redirectError) {
      showQueueError(getStaffSignInErrorMessage(redirectError));
    }

    // Listen for Staff Google Sign-In changes
    onAuthStateChanged(auth, function (user) {
      currentUser = user;
      isStaffUser = Boolean(
        user && user.emailVerified && user.email && user.email.toLowerCase() === STAFF_EMAIL
      );
      if (user) {
        clearQueueError();
      }
      updateStaffUI();
      renderLiveQueue();
    });

    // Listen to live Firestore orders in real time!
    startLiveOrdersListener();
  } catch (error) {
    const grid = document.getElementById('live-queue-grid');
    if (grid) {
      grid.innerHTML =
        '<div class="empty-box" style="grid-column: 1 / -1;">' +
        '<p class="empty-title">Live queue is unavailable right now</p>' +
        '<p class="empty-desc">Make sure firebase-applet-config.json is in the same folder and you are connected to the internet.</p>' +
        '</div>';
    }
    console.error('Firebase init failed:', error);
  }
}

function startLiveOrdersListener() {
  if (!db) {
    return;
  }
  if (unsubscribeOrders) {
    unsubscribeOrders();
  }

  // Bounded query matching firestore.rules `allow list` check
  const liveQuery = query(
    collection(db, ORDERS_COLLECTION),
    where('status', 'in', ['Preparing', 'Ready', 'Completed']),
    limit(30)
  );

  unsubscribeOrders = onSnapshot(
    liveQuery,
    function (snapshot) {
      const incomingOrders = [];
      snapshot.forEach(function (docSnap) {
        const data = docSnap.data();
        incomingOrders.push({
          id: docSnap.id,
          queueNumber: data.queueNumber,
          itemSummary: data.itemSummary,
          itemCount: data.itemCount,
          totalAmount: data.totalAmount,
          pickupTime: data.pickupTime,
          paymentOption: data.paymentOption,
          note: data.note || '',
          status: data.status,
          createdAtMs:
            data.createdAt && typeof data.createdAt.toMillis === 'function'
              ? data.createdAt.toMillis()
              : Date.now(),
          createdAtText:
            data.createdAt && typeof data.createdAt.toDate === 'function'
              ? data.createdAt.toDate().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Just now',
        });
      });

      // Sort newest orders first using basic JS sort
      incomingOrders.sort(function (a, b) {
        return b.createdAtMs - a.createdAtMs;
      });

      liveOrders = incomingOrders;
      const errBox = document.getElementById('queue-error-text');
      if (errBox) {
        errBox.classList.add('hidden');
      }
      renderLiveQueue();
    },
    function (error) {
      const errBox = document.getElementById('queue-error-text');
      if (errBox) {
        errBox.textContent = 'Could not sync live queue from Firebase.';
        errBox.classList.remove('hidden');
      }
      handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
    }
  );
}

// 4. BASIC HELPER FUNCTIONS (Numbers, Strings, and Safety)

function formatPeso(amount) {
  return CURRENCY + Number(amount).toFixed(2);
}

function cleanText(text) {
  return text.trim().replace(/\s+/g, ' ');
}

// Escape text before placing it inside HTML so typed notes stay safe
function escapeHtml(rawText) {
  return String(rawText)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function findMenuItemById(itemId) {
  for (let i = 0; i < menuItems.length; i++) {
    if (menuItems[i].id === itemId) {
      return menuItems[i];
    }
  }
  return null;
}

function findAddOnById(addOnId) {
  for (let i = 0; i < addOns.length; i++) {
    if (addOns[i].id === addOnId) {
      return addOns[i];
    }
  }
  return null;
}

// Generate an unused 5-digit queue number string (10000 to 99999)
async function generateUniqueQueueNumber() {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = String(Math.floor(10000 + Math.random() * 90000));
    if (!db) {
      return candidate;
    }
    try {
      const existingSnap = await getDoc(doc(db, ORDERS_COLLECTION, candidate));
      if (!existingSnap.exists()) {
        return candidate;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, ORDERS_COLLECTION + '/' + candidate);
    }
  }
  return String(Math.floor(10000 + Math.random() * 90000));
}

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

// Turn the cart array into one neat string (max 500 chars) for Firestore
function buildItemSummaryString(cartItems) {
  const lines = [];
  for (let i = 0; i < cartItems.length; i++) {
    const entry = cartItems[i];
    const extras = [];
    if (entry.flavor) {
      extras.push(entry.flavor);
    }
    for (let j = 0; j < entry.addOnNames.length; j++) {
      extras.push('+' + entry.addOnNames[j]);
    }
    const extraText = extras.length > 0 ? ' (' + extras.join(', ') + ')' : '';
    lines.push(entry.quantity + 'x ' + entry.name + extraText);
  }
  return lines.join(', ').slice(0, 500);
}

function getCartTotals() {
  let totalItems = 0;
  let totalPrice = 0;

  for (let i = 0; i < cart.length; i++) {
    totalItems = totalItems + cart[i].quantity;
    totalPrice = totalPrice + cart[i].unitPrice * cart[i].quantity;
  }

  return { totalItems: totalItems, totalPrice: totalPrice };
}

// 5. CART, ORDER SUBMIT & STAFF ACTIONS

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

async function placeOrder(event) {
  event.preventDefault();

  const pickupSelect = document.getElementById('pickup-select');
  const noteInput = document.getElementById('note-input');
  const errorBox = document.getElementById('form-error');
  const submitBtn = event.target.querySelector('button[type="submit"]');

  if (cart.length === 0) {
    errorBox.textContent = 'Please add at least one food item to your tray first.';
    errorBox.classList.remove('hidden');
    return;
  }

  if (!db) {
    errorBox.textContent = 'Still connecting to Firebase. Please wait a second and try again.';
    errorBox.classList.remove('hidden');
    return;
  }

  const totals = getCartTotals();
  if (totals.totalItems > 50) {
    errorBox.textContent = 'Maximum 50 items per single queue order.';
    errorBox.classList.remove('hidden');
    return;
  }

  errorBox.classList.add('hidden');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Saving Order...';

  try {
    const queueNumber = await generateUniqueQueueNumber();
    const safeNote = cleanText(noteInput.value).slice(0, 80);
    const itemSummary = buildItemSummaryString(cart);
    const orderPath = ORDERS_COLLECTION + '/' + queueNumber;

    // Save the order document into Firebase Firestore!
    try {
      await setDoc(doc(db, ORDERS_COLLECTION, queueNumber), {
        queueNumber: queueNumber,
        itemSummary: itemSummary,
        itemCount: totals.totalItems,
        totalAmount: totals.totalPrice,
        pickupTime: pickupSelect.value,
        paymentOption: selectedPaymentOption,
        note: safeNote,
        status: 'Preparing',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (writeErr) {
      handleFirestoreError(writeErr, OperationType.CREATE, orderPath);
    }

    const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    latestTicket = {
      queueNumber: queueNumber,
      pickupTime: pickupSelect.value,
      paymentOption: selectedPaymentOption,
      note: safeNote,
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
  } catch (err) {
    errorBox.textContent = 'Could not send order to Firebase. Please check your connection.';
    errorBox.classList.remove('hidden');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Get Queue Number';
  }
}

async function updateOrderStatus(queueNumber, newStatus) {
  if (!db || !isStaffUser) {
    return;
  }
  const orderPath = ORDERS_COLLECTION + '/' + queueNumber;
  try {
    await updateDoc(doc(db, ORDERS_COLLECTION, queueNumber), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const errBox = document.getElementById('queue-error-text');
    errBox.textContent = 'Could not update order status. Make sure you are signed in as staff.';
    errBox.classList.remove('hidden');
    handleFirestoreError(error, OperationType.UPDATE, orderPath);
  }
}

async function removeOrder(queueNumber) {
  if (!db || !isStaffUser) {
    return;
  }
  const orderPath = ORDERS_COLLECTION + '/' + queueNumber;
  try {
    await deleteDoc(doc(db, ORDERS_COLLECTION, queueNumber));
  } catch (error) {
    const errBox = document.getElementById('queue-error-text');
    errBox.textContent = 'Could not remove order.';
    errBox.classList.remove('hidden');
    handleFirestoreError(error, OperationType.DELETE, orderPath);
  }
}

function showQueueError(message) {
  const errBox = document.getElementById('queue-error-text');
  if (!errBox) {
    return;
  }
  errBox.textContent = message;
  errBox.classList.remove('hidden');
}

function clearQueueError() {
  const errBox = document.getElementById('queue-error-text');
  if (!errBox) {
    return;
  }
  errBox.textContent = '';
  errBox.classList.add('hidden');
}

function getStaffSignInErrorMessage(error) {
  const code = error && error.code ? error.code : '';
  if (code === 'auth/unauthorized-domain') {
    return (
      'This site (' +
      window.location.hostname +
      ') is not authorized yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.'
    );
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In is turned off. Enable Google under Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in window was closed before finishing. Please try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while signing in. Please check your internet connection.';
  }
  return 'Could not sign in (' + (code || 'unknown error') + '). Please try again.';
}

async function signInStaff() {
  if (!auth || !googleProvider) {
    showQueueError('Still connecting to Firebase. Please wait a second and try again.');
    return;
  }
  clearQueueError();
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    const code = error && error.code ? error.code : '';
    // If browser/iframe blocks popups, fall back to redirect sign-in
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return;
      } catch (redirectError) {
        showQueueError(getStaffSignInErrorMessage(redirectError));
        return;
      }
    }
    showQueueError(getStaffSignInErrorMessage(error));
    console.error('Staff sign-in failed:', code, error);
  }
}

async function signOutStaff() {
  if (!auth) {
    return;
  }
  await signOut(auth);
}

function updateStaffUI() {
  const statusEl = document.getElementById('staff-status-text');
  const signInBtn = document.getElementById('staff-signin-btn');
  const signOutBtn = document.getElementById('staff-signout-btn');

  if (!statusEl || !signInBtn || !signOutBtn) {
    return;
  }

  if (currentUser) {
    statusEl.textContent = isStaffUser
      ? 'Staff: ' + currentUser.email
      : 'Signed in: ' + currentUser.email + ' (View Only)';
    statusEl.classList.remove('hidden');
    signInBtn.classList.add('hidden');
    signOutBtn.classList.remove('hidden');
  } else {
    statusEl.textContent = '';
    statusEl.classList.add('hidden');
    signInBtn.classList.remove('hidden');
    signOutBtn.classList.add('hidden');
  }
}

// 6. QUEUE TICKET MODAL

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
      '  <strong>' + item.quantity + '× ' + escapeHtml(item.name) + '</strong>' +
      '  <p class="cart-item-addons">' + escapeHtml(formatItemOptions(item.flavor, item.addOnNames)) + '</p>' +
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

// 7. RENDER FUNCTIONS (Updating HTML from our Arrays)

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
        optionsHtml +=
          '<option value="' + friesFlavors[f] + '"' + isSel + '>' + friesFlavors[f] + '</option>';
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
      '    <p class="cart-item-name">' + escapeHtml(entry.name) + '</p>' +
      '    <p class="cart-item-addons">' + escapeHtml(formatItemOptions(entry.flavor, entry.addOnNames)) + '</p>' +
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

function renderLiveQueue() {
  const grid = document.getElementById('live-queue-grid');
  const countText = document.getElementById('live-queue-count');
  if (!grid || !countText) {
    return;
  }
  grid.innerHTML = '';

  const shownOrders = [];
  for (let i = 0; i < liveOrders.length; i++) {
    const ord = liveOrders[i];
    if (selectedQueueFilter === 'active' && ord.status !== 'Completed') {
      shownOrders.push(ord);
    } else if (selectedQueueFilter === 'completed' && ord.status === 'Completed') {
      shownOrders.push(ord);
    }
  }

  countText.textContent =
    shownOrders.length + (shownOrders.length === 1 ? ' order' : ' orders');

  if (shownOrders.length === 0) {
    grid.innerHTML =
      '<div class="empty-box" style="grid-column: 1 / -1;">' +
      '<p class="empty-title">' +
      (selectedQueueFilter === 'active'
        ? 'No active orders in the queue yet'
        : 'No completed orders yet') +
      '</p>' +
      '<p class="empty-desc">' +
      (selectedQueueFilter === 'active'
        ? 'Place an order above to watch your 5-digit queue number appear here instantly!'
        : 'Orders marked as Completed by staff will show here.') +
      '</p>' +
      '</div>';
    return;
  }

  for (let i = 0; i < shownOrders.length; i++) {
    const ord = shownOrders[i];
    const card = document.createElement('article');
    card.className = 'live-order-card';

    let statusClass = 'live-status-preparing';
    if (ord.status === 'Ready') {
      statusClass = 'live-status-ready';
    } else if (ord.status === 'Completed') {
      statusClass = 'live-status-completed';
    }

    let staffButtonsHtml = '';
    if (isStaffUser) {
      staffButtonsHtml = '<div class="staff-action-row">';
      if (ord.status === 'Preparing') {
        staffButtonsHtml +=
          '<button type="button" class="btn-staff-ready" data-code="' +
          escapeHtml(ord.queueNumber) +
          '">Mark Ready</button>';
      }
      if (ord.status === 'Preparing' || ord.status === 'Ready') {
        staffButtonsHtml +=
          '<button type="button" class="btn-staff-complete" data-code="' +
          escapeHtml(ord.queueNumber) +
          '">Complete</button>';
      }
      staffButtonsHtml +=
        '<button type="button" class="btn-staff-delete" data-code="' +
        escapeHtml(ord.queueNumber) +
        '">Remove</button></div>';
    }

    const noteHtml = ord.note
      ? '<p class="live-order-note">Note: ' + escapeHtml(ord.note) + '</p>'
      : '';

    card.innerHTML =
      '<div>' +
      '  <div class="live-order-top">' +
      '    <span class="live-order-code mono">#' + escapeHtml(ord.queueNumber) + '</span>' +
      '    <span class="live-status-text ' + statusClass + '">' + escapeHtml(ord.status) + '</span>' +
      '  </div>' +
      '  <p class="live-order-items" style="margin-top:12px;">' + escapeHtml(ord.itemSummary) + '</p>' +
      '  <p class="live-order-meta">' +
      escapeHtml(ord.pickupTime) + ' · ' + escapeHtml(ord.paymentOption) + ' · ' + escapeHtml(ord.createdAtText) +
      '  </p>' +
      noteHtml +
      '</div>' +
      '<div class="live-order-footer">' +
      '  <div class="live-order-total-row">' +
      '    <span>' + ord.itemCount + (ord.itemCount === 1 ? ' item' : ' items') + '</span>' +
      '    <strong class="mono">' + formatPeso(ord.totalAmount) + '</strong>' +
      '  </div>' +
      staffButtonsHtml +
      '</div>';

    grid.appendChild(card);
  }

  if (isStaffUser) {
    const readyBtns = grid.querySelectorAll('.btn-staff-ready');
    for (let i = 0; i < readyBtns.length; i++) {
      readyBtns[i].addEventListener('click', function () {
        updateOrderStatus(this.getAttribute('data-code'), 'Ready');
      });
    }

    const completeBtns = grid.querySelectorAll('.btn-staff-complete');
    for (let i = 0; i < completeBtns.length; i++) {
      completeBtns[i].addEventListener('click', function () {
        updateOrderStatus(this.getAttribute('data-code'), 'Completed');
      });
    }

    const deleteBtns = grid.querySelectorAll('.btn-staff-delete');
    for (let i = 0; i < deleteBtns.length; i++) {
      deleteBtns[i].addEventListener('click', function () {
        removeOrder(this.getAttribute('data-code'));
      });
    }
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

// 8. ADD-ONS & FLAVOR MODAL FUNCTIONS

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

// 9. PWA APP INSTALL & OFFLINE STATUS FUNCTIONS

function cleanupStaleDevServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  navigator.serviceWorker.getRegistrations().then(async function (registrations) {
    let removedDevSw = false;

    for (let i = 0; i < registrations.length; i++) {
      const reg = registrations[i];
      const scriptUrl =
        (reg.active && reg.active.scriptURL) ||
        (reg.waiting && reg.waiting.scriptURL) ||
        (reg.installing && reg.installing.scriptURL) ||
        '';
      if (scriptUrl.includes('dev-sw.js')) {
        await reg.unregister();
        removedDevSw = true;
      }
    }

    if (removedDevSw && 'caches' in window) {
      const cacheNames = await caches.keys();
      for (let i = 0; i < cacheNames.length; i++) {
        if (cacheNames[i].includes('workbox-precache')) {
          await caches.delete(cacheNames[i]);
        }
      }
      if (!sessionStorage.getItem('dev_sw_cleaned')) {
        sessionStorage.setItem('dev_sw_cleaned', '1');
        window.location.reload();
      }
    }
  }).catch(function () {
    // Ignore service worker cleanup errors
  });
}

function registerProductionServiceWorker() {
  if (!('serviceWorker' in navigator) || window.location.protocol !== 'https:') {
    return;
  }
  const host = window.location.hostname;
  if (host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1') {
    return;
  }
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {
      // Ignore service worker registration errors
    });
  });
}

function setupPWAInstallAndOffline() {
  cleanupStaleDevServiceWorker();
  registerProductionServiceWorker();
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

// 10. START THE APP WHEN PAGE LOADS

function setupEventListeners() {
  document.getElementById('header-tray-btn').addEventListener('click', function () {
    document.getElementById('order-tray').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('clear-cart-btn').addEventListener('click', clearCart);
  document.getElementById('order-form').addEventListener('submit', placeOrder);
  document.getElementById('view-ticket-btn').addEventListener('click', openQueueTicketModal);

  const staffSignInBtn = document.getElementById('staff-signin-btn');
  if (staffSignInBtn) {
    staffSignInBtn.addEventListener('click', signInStaff);
  }
  const staffSignOutBtn = document.getElementById('staff-signout-btn');
  if (staffSignOutBtn) {
    staffSignOutBtn.addEventListener('click', signOutStaff);
  }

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

  const queueTabs = document.querySelectorAll('#queue-filter-tabs .tab-btn');
  for (let i = 0; i < queueTabs.length; i++) {
    queueTabs[i].addEventListener('click', function () {
      for (let j = 0; j < queueTabs.length; j++) {
        queueTabs[j].classList.remove('active');
      }
      this.classList.add('active');
      selectedQueueFilter = this.getAttribute('data-filter');
      renderLiveQueue();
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
initFirebase();
