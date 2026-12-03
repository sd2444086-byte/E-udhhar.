

"use strict";

const KEY = "e_udhar_account_v1";

const $ = id => document.getElementById(id);

function getData() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
}

function saveData(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    alert("डेटा सेव नहीं हो पाया। ब्राउज़र स्टोरेज चेक करें।");
    return false;
  }
}

function money(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });
}

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.add("hidden");
  });

  $(pageId).classList.remove("hidden");
  window.scrollTo(0, 0);
}

function today() {
  const d = new Date();
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

function remaining(customer) {
  return Math.max(
    0,
    Number(customer.amount) - Number(customer.paid || 0)
  );
}

// ACCOUNT CREATE
$("accountForm").addEventListener("submit", function(e) {
  e.preventDefault();

  const business = $("businessName").value.trim();
  const owner = $("ownerName").value.trim();
  const mobile = $("ownerMobile").value.trim();

  if (!business) {
    alert("व्यवसाय का नाम लिखें।");
    return;
  }

  if (!/^[0-9]{10}$/.test(mobile)) {
    alert("सही 10 अंकों का मोबाइल नंबर डालें।");
    return;
  }

  const old = getData();

  const data = {
    account: {
      business,
      owner,
      mobile
    },
    customers: old?.customers || []
  };

  if (saveData(data)) {
    renderDashboard();
  }
});

// DASHBOARD
function renderDashboard() {
  const data = getData();

  if (!data || !data.account) {
    showPage("accountPage");
    return;
  }

  const customers = data.customers || [];

  $("shopTitle").textContent = data.account.business;

  const totalDue = customers.reduce(
    (sum, c) => sum + remaining(c), 0
  );

  const paidCount = customers.filter(
    c => Number(c.amount) > 0 && remaining(c) === 0
  ).length;

  const pendingCount = customers.filter(
    c => remaining(c) > 0
  ).length;

  const todayCollection = customers.reduce((sum, c) => {
    return sum + (c.payments || [])
      .filter(p => p.date === today())
      .reduce((s, p) => s + Number(p.amount), 0);
  }, 0);

  $("totalDue").textContent = money(totalDue);
  $("totalCustomers").textContent = customers.length;
  $("todayCollection").textContent = money(todayCollection);
  $("paidCustomers").textContent = paidCount;
  $("pendingCustomers").textContent = pendingCount;

  renderCustomers(customers);

  showPage("dashboardPage");
}

// CUSTOMER LIST
function renderCustomers(customers) {
  const list = $("customerList");
  list.replaceChildren();

  if (!customers.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.innerHTML = `
      <div>♧</div>
      <h3>अभी कोई ग्राहक नहीं है</h3>
      <p>नया ग्राहक जोड़कर शुरुआत करें।</p>
    `;
    list.appendChild(empty);
    return;
  }

  customers.forEach(customer => {
    const card = document.createElement("article");
    card.className = "customer-card";

    const top = document.createElement("div");
    top.className = "customer-card-top";

    const info = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = customer.name;

    const detail = document.createElement("p");
    detail.textContent = customer.mobile + " · " + customer.item;

    const date = document.createElement("small");
    date.textContent = "जमा तारीख: " + customer.dueDate;

    info.append(name, detail, date);

    const amount = document.createElement("div");
    amount.className = "amount";
    amount.textContent = money(remaining(customer));

    top.append(info, amount);

    const actions = document.createElement("div");
    actions.className = "customer-actions";

    const payBtn = document.createElement("button");
    payBtn.className = "paid";
    payBtn.textContent = "भुगतान";
    payBtn.addEventListener("click", () => recordPayment(customer.id));

    const waBtn = document.createElement("button");
    waBtn.className = "whatsapp";
    waBtn.textContent = "WhatsApp";
    waBtn.addEventListener("click", () => sendWhatsApp(customer));

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "हटाएँ";
    deleteBtn.addEventListener("click", () => deleteCustomer(customer.id));

    actions.append(payBtn, waBtn, deleteBtn);
    card.append(top, actions);
    list.appendChild(card);
  });
}

// ADD CUSTOMER PAGE
$("addCustomerBtn").addEventListener("click", () => {
  $("customerForm").reset();
  $("dueDate").value = today();
  showPage("customerPage");
});

$("backBtn").addEventListener("click", renderDashboard);

// SAVE CUSTOMER
$("customerForm").addEventListener("submit", function(e) {
  e.preventDefault();

  const name = $("customerName").value.trim();
  const mobile = $("customerMobile").value.trim();
  const item = $("customerItem").value.trim();
  const amount = Number($("customerAmount").value);
  const dueDate = $("dueDate").value;

  if (!/^[0-9]{10}$/.test(mobile)) {
    alert("ग्राहक का सही 10 अंकों का नंबर डालें।");
    return;
  }

  if (!Number.isFinite(amount) || amount <= 0 || !dueDate) {
    alert("सही राशि और तारीख भरें।");
    return;
  }

  const data = getData();

  if (!data || !data.account) {
    showPage("accountPage");
    return;
  }

  data.customers.push({
    id: Date.now().toString(),
    name,
    mobile,
    item,
    amount,
    paid: 0,
    dueDate,
    payments: [],
    createdAt: today()
  });

  if (saveData(data)) {
    renderDashboard();
  }
});

// RECORD PARTIAL OR FULL PAYMENT
function recordPayment(id) {
  const data = getData();
  const customer = data.customers.find(c => c.id === id);

  if (!customer) return;

  const balance = remaining(customer);

  if (balance <= 0) {
    alert("इस ग्राहक का पूरा भुगतान हो चुका है।");
    return;
  }

  const answer = prompt(
    "कितना भुगतान मिला? बाकी राशि: " + money(balance),
    String(balance)
  );

  if (answer === null) return;

  const amount = Number(answer);

  if (!Number.isFinite(amount) || amount <= 0 || amount > balance) {
    alert("कृपया सही भुगतान राशि डालें।");
    return;
  }

  customer.paid = Number(customer.paid || 0) + amount;
  customer.payments = customer.payments || [];

  customer.payments.push({
    amount,
    date: today()
  });

  if (saveData(data)) {
    alert("भुगतान दर्ज हो गया।");
    renderDashboard();
  }
}

// WHATSAPP REMINDER
function sendWhatsApp(customer) {
  const data = getData();
  const shop = data.account.business;
  const balance = remaining(customer);

  const message =
`नमस्ते ${customer.name} जी,

आपने ${shop} से ${customer.item} लिया था।

कुल राशि: ${money(customer.amount)}
जमा राशि: ${money(customer.paid)}
बाकी राशि: ${money(balance)}

कृपया ${customer.dueDate} तक भुगतान करने की कृपा करें।

धन्यवाद!
${shop}`;

  const phone = "91" + customer.mobile;
  const url = "https://wa.me/" + phone + "?text=" +
    encodeURIComponent(message);

  window.open(url, "_blank");
}

// DELETE CUSTOMER
function deleteCustomer(id) {
  if (!confirm("क्या आप इस ग्राहक को हटाना चाहते हैं?")) return;

  const data = getData();

  data.customers = data.customers.filter(c => c.id !== id);

  if (saveData(data)) renderDashboard();
}

// EDIT BUSINESS NAME
$("settingsBtn").addEventListener("click", () => {
  const data = getData();
  if (!data) return;

  const newName = prompt(
    "व्यवसाय का नाम बदलें:",
    data.account.business
  );

  if (newName === null || !newName.trim()) return;

  data.account.business = newName.trim();

  if (saveData(data)) renderDashboard();
});

// START WEBSITE
const existingData = getData();

if (existingData && existingData.account) {
  renderDashboard();
} else {
  showPage("accountPage");
}

// PWA SERVICE WORKER
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => console.error("Service Worker error:", error));
  });
}

// INSTALL APP FEATURE
let deferredPrompt;

const installBtn = document.getElementById("installBtn");

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;

  if (installBtn) {
    installBtn.classList.remove("hidden");
  }
});

if (installBtn) {
  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();

    await deferredPrompt.userChoice;

    deferredPrompt = null;
    installBtn.classList.add("hidden");
  });
}

window.addEventListener("appinstalled", () => {
  if (installBtn) {
    installBtn.classList.add("hidden");
  }
});
