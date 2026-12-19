const STORAGE_KEY = "quickbill-draft";
const PRO_KEY = "quickbill-pro";
const LICENSE_SEED = "quickbill-pro-v1";
const form = document.getElementById("invoice-form");
const itemsEl = document.getElementById("items");
const payments = window.QUICKBILL_PAYMENTS || {};

const symbols = { USD: "$", EUR: "€", GBP: "£", CAD: "$" };

function today() {
  return new Date().toISOString().slice(0, 10);
}

function nextNumber() {
  const n = Number(localStorage.getItem("quickbill-count") || "0") + 1;
  return `INV-${String(n).padStart(4, "0")}`;
}

function addItem(data = { description: "", qty: 1, rate: 0 }) {
  const row = document.createElement("div");
  row.className = "item-row";
  row.innerHTML = `
    <label>
      Description
      <input name="description" placeholder="e.g. Website updates, tutoring (hourly)" value="${escapeAttr(data.description)}" />
    </label>
    <div class="item-numbers">
      <label>
        Quantity
        <input name="qty" type="number" min="0" step="0.01" value="${data.qty}" />
        <span class="field-hint">Hours, units, or 1 for a flat fee</span>
      </label>
      <label>
        Rate
        <input name="rate" type="number" min="0" step="0.01" value="${data.rate}" />
        <span class="field-hint">Price per hour, unit, or service</span>
      </label>
    </div>
    <div class="item-foot">
      <span class="line-total">Amount: $0.00</span>
      <button type="button" class="remove-item">Remove</button>
    </div>
  `;
  row.querySelector(".remove-item").addEventListener("click", () => {
    if (itemsEl.children.length > 1) row.remove();
    render();
  });
  row.querySelectorAll("input").forEach((input) => input.addEventListener("input", render));
  itemsEl.appendChild(row);
}

function escapeAttr(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
}

function money(amount, currency) {
  const symbol = symbols[currency] || "$";
  return `${symbol}${amount.toFixed(2)}`;
}

function readForm() {
  const data = Object.fromEntries(new FormData(form).entries());
  const items = [...itemsEl.querySelectorAll(".item-row")].map((row) => ({
    description: row.querySelector('[name="description"]').value,
    qty: Number(row.querySelector('[name="qty"]').value) || 0,
    rate: Number(row.querySelector('[name="rate"]').value) || 0,
  }));
  return {
    fromName: data.fromName || "",
    fromEmail: data.fromEmail || "",
    fromAddress: data.fromAddress || "",
    toName: data.toName || "",
    toEmail: data.toEmail || "",
    toAddress: data.toAddress || "",
    number: data.number || "",
    date: data.date || "",
    due: data.due || "",
    currency: data.currency || "USD",
    tax: Number(data.tax) || 0,
    discount: Number(data.discount) || 0,
    notes: data.notes || "",
    items,
  };
}

function joinMeta(...parts) {
  return parts.filter(Boolean).join("\n");
}

function render() {
  const d = readForm();
  const subtotal = d.items.reduce((sum, item) => sum + item.qty * item.rate, 0);
  const tax = subtotal * (d.tax / 100);
  const total = Math.max(0, subtotal + tax - d.discount);

  document.getElementById("preview-from-name").textContent = d.fromName || "Your business";
  document.getElementById("preview-from-meta").textContent = joinMeta(d.fromEmail, d.fromAddress);
  document.getElementById("preview-to-name").textContent = d.toName || "Client";
  document.getElementById("preview-to-meta").textContent = joinMeta(d.toEmail, d.toAddress);
  document.getElementById("preview-number").textContent = d.number;
  document.getElementById("preview-date").textContent = d.date;
  document.getElementById("preview-due").textContent = d.due || "—";

  [...itemsEl.querySelectorAll(".item-row")].forEach((row, i) => {
    const item = d.items[i];
    row.querySelector(".line-total").textContent = `Amount: ${money(item.qty * item.rate, d.currency)}`;
  });

  document.getElementById("preview-items").innerHTML = d.items
    .map(
      (item) => `
        <tr>
          <td>${item.description || "—"}</td>
          <td>${item.qty}</td>
          <td>${money(item.rate, d.currency)}</td>
          <td>${money(item.qty * item.rate, d.currency)}</td>
        </tr>`
    )
    .join("");

  document.getElementById("preview-subtotal").textContent = money(subtotal, d.currency);
  document.getElementById("preview-tax").textContent = money(tax, d.currency);
  document.getElementById("preview-discount").textContent = money(d.discount, d.currency);
  document.getElementById("preview-total").textContent = money(total, d.currency);
  document.getElementById("tax-row").hidden = d.tax === 0;
  document.getElementById("discount-row").hidden = d.discount === 0;
  document.getElementById("preview-notes").textContent = d.notes;

  localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
}

function applyData(d) {
  for (const [name, value] of Object.entries(d)) {
    if (name === "items") continue;
    const field = form.elements[name];
    if (field) field.value = value ?? "";
  }
  itemsEl.innerHTML = "";
  (d.items?.length ? d.items : [{ description: "", qty: 1, rate: 0 }]).forEach(addItem);
  render();
}

function defaultData() {
  return {
    fromName: "",
    fromEmail: "",
    fromAddress: "",
    toName: "",
    toEmail: "",
    toAddress: "",
    number: nextNumber(),
    date: today(),
    due: "",
    currency: "USD",
    tax: 0,
    discount: 0,
    notes: "Payment due within 14 days.",
    items: [{ description: "", qty: 1, rate: 0 }],
  };
}

const saved = localStorage.getItem(STORAGE_KEY);
applyData(saved ? JSON.parse(saved) : defaultData());

form.addEventListener("input", render);
document.getElementById("add-item").addEventListener("click", () => {
  addItem();
  render();
});

document.getElementById("fill-sample").addEventListener("click", () => {
  applyData({
    fromName: "Maple Pixel Co.",
    fromEmail: "billing@maplepixel.example",
    fromAddress: "412 Cedar Ave, Apt 3\nAustin, TX 78701",
    toName: "Riverside Bakery LLC",
    toEmail: "accounts@riversidebakery.example",
    toAddress: "88 Market Street\nAustin, TX 78702",
    number: "INV-0042",
    date: today(),
    due: "2027-01-02",
    currency: "USD",
    tax: 8.25,
    discount: 50,
    notes:
      "Please pay by bank transfer to Chase ****4419.\nDue in 14 days. Thank you for your business.",
    items: [
      { description: "Homepage + menu redesign", qty: 1, rate: 650 },
      { description: "Product photo editing", qty: 24, rate: 12 },
      { description: "December site care", qty: 1, rate: 80 },
    ],
  });
});

document.getElementById("reset-form").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  applyData(defaultData());
});

function checksum(value) {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, "0").slice(0, 6);
}

function makeLicense(plan) {
  const token = Date.now().toString(36).toUpperCase();
  const payload = `${plan.toUpperCase()}-${token}`;
  return `QBPRO-${payload}-${checksum(LICENSE_SEED + payload)}`;
}

function readLicense(raw) {
  const key = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  const match = key.match(/^QBPRO-(MONTHLY|LIFETIME)-([A-Z0-9]+)-([A-F0-9]{6})$/);
  if (!match) return null;
  const payload = `${match[1]}-${match[2]}`;
  if (checksum(LICENSE_SEED + payload) !== match[3]) return null;
  return { plan: match[1].toLowerCase(), key };
}

function getPro() {
  try {
    return JSON.parse(localStorage.getItem(PRO_KEY) || "null");
  } catch {
    return null;
  }
}

function applyPro() {
  const pro = getPro();
  const isPro = Boolean(pro);
  document.body.classList.toggle("is-pro", isPro);
  document.getElementById("plan-badge").textContent = isPro
    ? "Pro · no watermark"
    : "Free · watermark included";
  document.getElementById("upgrade-btn").textContent = isPro ? "Pro account" : "Remove watermark";
  document.getElementById("pro-manage").hidden = !isPro;
  document.getElementById("pay-setup-note").hidden = Boolean(payments.monthlyUrl && payments.lifetimeUrl);
}

function activatePro(plan, license) {
  const key = license || makeLicense(plan);
  localStorage.setItem(
    PRO_KEY,
    JSON.stringify({ plan, key, since: new Date().toISOString() })
  );
  applyPro();
  return key;
}

function startCheckout(plan) {
  const url = plan === "lifetime" ? payments.lifetimeUrl : payments.monthlyUrl;
  if (url) {
    const next = new URL(url);
    window.location.href = next.toString();
    return;
  }
  const key = activatePro(plan);
  const msg = document.getElementById("license-msg");
  msg.hidden = false;
  msg.classList.remove("is-error");
  msg.textContent = `Pro preview is on. Your license key is ${key}. Add Stripe payment links in config.js before taking real payments.`;
}

const paywall = document.getElementById("paywall");
document.getElementById("upgrade-btn").addEventListener("click", () => paywall.showModal());
document.querySelectorAll(".js-open-paywall").forEach((button) => {
  button.addEventListener("click", () => paywall.showModal());
});
const supportEmail = window.QUICKBILL_SUPPORT_EMAIL;
const supportLink = document.getElementById("support-email");
if (supportEmail && supportLink) {
  supportLink.href = `mailto:${supportEmail}`;
  supportLink.textContent = supportEmail;
}
paywall.querySelectorAll("[data-plan]").forEach((button) => {
  button.addEventListener("click", () => startCheckout(button.dataset.plan));
});
document.getElementById("activate-license").addEventListener("click", () => {
  const parsed = readLicense(document.getElementById("license-key").value);
  const msg = document.getElementById("license-msg");
  msg.hidden = false;
  if (!parsed) {
    msg.classList.add("is-error");
    msg.textContent = "That license key is not valid.";
    return;
  }
  activatePro(parsed.plan, parsed.key);
  msg.classList.remove("is-error");
  msg.textContent = "Pro is active on this browser. The watermark is off.";
});
document.getElementById("deactivate-pro").addEventListener("click", () => {
  localStorage.removeItem(PRO_KEY);
  applyPro();
  document.getElementById("license-msg").hidden = true;
});
document.getElementById("manage-billing").addEventListener("click", () => {
  if (payments.portalUrl) {
    window.location.href = payments.portalUrl;
    return;
  }
  const msg = document.getElementById("license-msg");
  msg.hidden = false;
  msg.classList.remove("is-error");
  msg.textContent = getPro()?.key
    ? `Keep this license key: ${getPro().key}`
    : "No license key saved on this device.";
});

const checkout = new URLSearchParams(window.location.search);
if (checkout.get("checkout") === "success") {
  const plan = checkout.get("plan") === "lifetime" ? "lifetime" : "monthly";
  activatePro(plan);
  history.replaceState({}, "", window.location.pathname);
  paywall.showModal();
  const msg = document.getElementById("license-msg");
  msg.hidden = false;
  msg.classList.remove("is-error");
  msg.textContent = `Payment received. Pro is on. Save your license key: ${getPro().key}`;
}
applyPro();

document.getElementById("download-pdf").addEventListener("click", async () => {
  const invoice = document.getElementById("invoice");
  const data = readForm();
  await html2pdf()
    .set({
      margin: 0,
      filename: `${data.number || "invoice"}.pdf`,
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: "in", format: "letter", orientation: "portrait" },
    })
    .from(invoice)
    .save();

  const current = Number(localStorage.getItem("quickbill-count") || "0");
  const used = Number(String(data.number).replace(/\D/g, "")) || current;
  localStorage.setItem("quickbill-count", String(Math.max(current, used)));
});
