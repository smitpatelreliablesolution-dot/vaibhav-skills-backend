const API = "/api/v1";
let token = localStorage.getItem("vs_admin_token") || "";
let cachedProducts = [];
let cachedCategories = [];
let cachedEnquiries = [];
let cachedMedia = [];
let cachedSettings = {};

const loginView = document.getElementById("loginView");
const appView = document.getElementById("appView");
const userControls = document.getElementById("userControls");
const statusBanner = document.getElementById("statusBanner");

function esc(val) {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showStatus(text, isErr = false) {
  statusBanner.textContent = text;
  statusBanner.className = `msg ${isErr ? "err" : "ok"}`;
  statusBanner.classList.remove("hidden");
  setTimeout(() => statusBanner.classList.add("hidden"), 5000);
}

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!(options.body instanceof FormData) && options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${API}${path}`, { ...options, headers });
  if (res.status === 401) {
    logout();
    throw new Error("Session expired");
  }
  return res.json();
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

document.querySelectorAll("form").forEach((formEl) => {
  formEl.setAttribute("novalidate", "");
  formEl.addEventListener("input", (e) => {
    clearSingleFieldError(e.target);
  });
  formEl.addEventListener("change", (e) => {
    clearSingleFieldError(e.target);
  });
});

function clearFormErrors(formEl) {
  if (!formEl) return;
  formEl.querySelectorAll(".field-error").forEach((el) => el.remove());
  formEl.querySelectorAll(".input-error").forEach((el) => el.classList.remove("input-error"));
}

function clearSingleFieldError(target) {
  if (!target || !target.classList) return;
  target.classList.remove("input-error");
  const pwdWrap = target.closest(".pwd-wrap");
  const anchor = pwdWrap || target;
  if (anchor.nextElementSibling && anchor.nextElementSibling.classList.contains("field-error")) {
    anchor.nextElementSibling.remove();
  }
}

function setFieldError(idOrEl, message) {
  const el = typeof idOrEl === "string" ? document.getElementById(idOrEl) : idOrEl;
  if (!el) return;
  clearSingleFieldError(el);
  el.classList.add("input-error");
  const pwdWrap = el.closest(".pwd-wrap");
  const anchor = pwdWrap || el;
  const errDiv = document.createElement("div");
  errDiv.className = "field-error";
  errDiv.setAttribute("role", "alert");
  errDiv.textContent = message;
  anchor.insertAdjacentElement("afterend", errDiv);
}

function applyFieldErrors(formEl, errors) {
  clearFormErrors(formEl);
  const entries = Object.entries(errors).filter(([, msg]) => Boolean(msg));
  entries.forEach(([id, msg]) => setFieldError(id, msg));
  if (entries.length > 0) {
    const firstEl = document.getElementById(entries[0][0]);
    firstEl?.focus();
    return true;
  }
  return false;
}

const EYE_OPEN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>`;

function syncPwdToggleBtn(btn, isVisible) {
  btn.innerHTML = isVisible ? EYE_OFF_SVG : EYE_OPEN_SVG;
  const text = isVisible ? "Hide password" : "Show password";
  btn.setAttribute("aria-label", text);
  btn.setAttribute("aria-pressed", String(isVisible));
  btn.setAttribute("title", text);
}

document.querySelectorAll("[data-pwd-toggle]").forEach((btn) => {
  syncPwdToggleBtn(btn, false);
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.pwdToggle);
    if (!input) return;
    const nextVisible = input.type === "password";
    input.type = nextVisible ? "text" : "password";
    syncPwdToggleBtn(btn, nextVisible);
  });
});

function logout() {
  token = "";
  localStorage.removeItem("vs_admin_token");
  document.getElementById("loginPassword").value = "";
  document.querySelectorAll("[data-pwd-toggle]").forEach((btn) => {
    const input = document.getElementById(btn.dataset.pwdToggle);
    if (input) input.type = "password";
    syncPwdToggleBtn(btn, false);
  });
  document.querySelectorAll("form").forEach((f) => {
    clearFormErrors(f);
  });
  loginView.classList.remove("hidden");
  appView.classList.add("hidden");
  userControls.classList.add("hidden");
}

document.getElementById("logoutBtn").addEventListener("click", () => {
  openConfirmModal({
    title: "Sign Out?",
    message: "Are you sure you want to sign out of the Admin Portal?",
    confirmLabel: "Sign Out",
    onConfirm: () => {
      logout();
    },
  });
});

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const errEl = document.getElementById("loginError");
  errEl.classList.add("hidden");

  const errs = {};
  if (!email) {
    errs.loginEmail = "Admin email is required.";
  } else if (!EMAIL_REGEX.test(email)) {
    errs.loginEmail = "Please enter a valid email address.";
  }
  if (!password) errs.loginPassword = "Password is required.";
  if (applyFieldErrors(form, errs)) return;

  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!data.success) {
    errEl.textContent = data.error || "Login failed";
    errEl.classList.remove("hidden");
    return;
  }
  token = data.token;
  localStorage.setItem("vs_admin_token", token);
  document.getElementById("userEmail").textContent = data.user.email;
  await enterApp();
});

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.remove("hidden");
  });
});

document.getElementById("enqStatusFilter").addEventListener("change", renderEnquiries);

function emptyRowHtml(colspan, message) {
  return `<tr><td colspan="${colspan}" style="text-align:center;color:#64748b;padding:24px 12px;font-size:13px;">${esc(message)}</td></tr>`;
}

function renderEnquiries() {
  const filter = document.getElementById("enqStatusFilter").value;
  const list = filter ? cachedEnquiries.filter((e) => e.status === filter) : cachedEnquiries;
  if (!list.length) {
    document.getElementById("enquiriesBody").innerHTML = emptyRowHtml(
      6,
      cachedEnquiries.length === 0
        ? "No B2B enquiries received yet."
        : "No enquiries match the current filter."
    );
    return;
  }
  document.getElementById("enquiriesBody").innerHTML = list
    .map(
      (e) => `
    <tr>
      <td><strong>${esc(e.referenceId)}</strong><br><span style="font-size:11px;color:#64748b;">${esc((e.locale || "en").toUpperCase())}</span></td>
      <td><strong>${esc(e.companyName)}</strong><br>${esc(e.contactPerson)} (${esc(e.country)})<br>${esc(e.email)}<br>${esc(e.phoneWhatsapp || "")}</td>
      <td><strong>${esc(e.fabricQuality)}</strong><br>${esc(e.quantity)}<br><span style="font-size:11px;">${esc(e.businessType || "")}</span></td>
      <td>GSM: ${esc(e.gsm || "-")} | Width: ${esc(e.width || "-")}<br>Port: ${esc(e.destinationPort || "-")}<br>${
        e.attachmentOriginalName
          ? `<button type="button" class="sm" onclick="downloadEnqFile('${esc(e._id)}', '${esc(e.attachmentOriginalName)}')">Download ${esc(e.attachmentOriginalName)}</button>`
          : ""
      }</td>
      <td>
        <span class="pill ${e.status === "NEW" ? "new" : e.status === "QUOTED" ? "quoted" : ""}">${esc(e.status)}</span>
        <input type="text" placeholder="Internal notes..." value="${esc(e.internalNotes || "")}" onblur="saveEnqNote('${esc(e._id)}', this.value)" style="margin-top:6px;margin-bottom:0;font-size:12px;" />
      </td>
      <td>
        <select onchange="updateEnqStatus('${esc(e._id)}', this.value)" style="margin:0;padding:5px 38px 5px 10px;">
          ${["NEW", "REVIEWED", "QUOTED", "ARCHIVED"]
            .map((st) => `<option value="${st}" ${e.status === st ? "selected" : ""}>${st}</option>`)
            .join("")}
        </select>
      </td>
    </tr>`
    )
    .join("");
}

function renderProductsTable() {
  if (!cachedProducts.length) {
    document.getElementById("productsBody").innerHTML = emptyRowHtml(
      5,
      "No catalog products available yet."
    );
    return;
  }
  document.getElementById("productsBody").innerHTML = cachedProducts
    .map(
      (p) => `
      <tr>
        <td>${esc(p.sortNumber)}</td>
        <td><strong>${esc(p.tradeName)}</strong></td>
        <td>/fabrics/${esc(p.canonicalCategorySlug)}/${esc(p.slug)}</td>
        <td>${esc((p.crossLinkedCategories || []).join(", "))}</td>
        <td class="inline-actions">
          <button type="button" class="sm" onclick="editProduct('${esc(p.slug)}')">Edit</button>
          <button type="button" class="danger sm" onclick="deleteProduct('${esc(p.slug)}')">Delete</button>
        </td>
      </tr>`
    )
    .join("");
}

function renderCategoriesTable() {
  if (!cachedCategories.length) {
    document.getElementById("categoriesBody").innerHTML = emptyRowHtml(
      5,
      "No fabric categories available yet."
    );
    return;
  }
  document.getElementById("categoriesBody").innerHTML = cachedCategories
    .map(
      (c) => `
      <tr>
        <td>${esc(c.sortOrder)}</td>
        <td><code>${esc(c.slug)}</code></td>
        <td><strong>${esc(c.translations?.en?.name || c.slug)}</strong></td>
        <td>${(c.listedQualities || []).length}</td>
        <td><button type="button" class="sm" onclick="editCategory('${esc(c.slug)}')">Edit</button></td>
      </tr>`
    )
    .join("");
}

function renderMediaTable() {
  if (!cachedMedia.length) {
    document.getElementById("mediaBody").innerHTML = emptyRowHtml(5, "No uploaded assets yet.");
    return;
  }
  document.getElementById("mediaBody").innerHTML = cachedMedia
    .map((m) => {
      const isPdf = m.assetKind === "catalogue" || String(m.urlPath || "").toLowerCase().endsWith(".pdf");
      const preview = isPdf
        ? `<div class="upload-pdf-icon">PDF</div>`
        : `<img src="${esc(m.urlPath)}" alt="${esc(m.originalName)}" class="upload-thumb" />`;
      return `<tr>
        <td>${preview}</td>
        <td><strong>${esc(m.originalName)}</strong></td>
        <td>${esc(m.assetKind)}</td>
        <td>${Math.round((m.sizeBytes || 0) / 1024)} KB</td>
        <td class="inline-actions">
          <a href="${esc(m.urlPath)}" target="_blank" rel="noopener noreferrer" class="sm" style="display:inline-block;padding:5px 10px;border:1px solid #cbd5e1;border-radius:8px;text-decoration:none;color:var(--navy);font-weight:600;">Open</a>
          ${m.assetKind === "catalogue" ? `<button type="button" class="orange sm" onclick="setCataloguePdf('${esc(m.urlPath)}')">Set Active Catalogue</button>` : ""}
        </td>
      </tr>`;
    })
    .join("");
}

function refreshUploadSlot(targetId) {
  const slot = document.querySelector(`.upload-slot[data-target="${targetId}"]`);
  const input = document.getElementById(targetId);
  if (!slot || !input) return;
  const ui = slot.querySelector(".upload-ui");
  if (!ui) return;
  const val = (input.value || "").trim();
  const accept = slot.dataset.accept || "image/*";
  const isPdf = slot.dataset.pdf === "true" || val.toLowerCase().endsWith(".pdf");

  if (val) {
    const fileName = val.split("/").pop() || val;
    const preview = isPdf
      ? `<div class="upload-pdf-icon">PDF</div>`
      : `<img src="${esc(val)}" alt="${esc(slot.dataset.label || "Preview")}" class="upload-thumb" />`;
    ui.innerHTML = `
      <div class="upload-preview">
        <div class="upload-meta">
          ${preview}
          <div>
            <div class="upload-fname" title="${esc(fileName)}">${esc(fileName)}</div>
            <div style="font-size:11px;color:#15803d;">Uploaded &amp; ready</div>
          </div>
        </div>
        <div class="inline-actions">
          <a href="${esc(val)}" target="_blank" rel="noopener noreferrer" style="padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;text-decoration:none;color:var(--navy);font-size:11px;font-weight:600;">View</a>
          <label style="margin:0;cursor:pointer;padding:4px 8px;border:1px solid #0071bc;border-radius:6px;color:#0071bc;font-size:11px;font-weight:600;background:#fff;">
            Replace
            <input type="file" class="upload-file-hidden" accept="${esc(accept)}" onchange="uploadSlotFile('${esc(targetId)}', this)" />
          </label>
          <button type="button" class="danger sm" onclick="clearUploadSlot('${esc(targetId)}')" title="Remove">&times;</button>
        </div>
      </div>`;
  } else {
    ui.innerHTML = `
      <label class="upload-drop" style="margin:0;font-weight:600;">
        <span style="color:#475569;">${isPdf ? "Choose PDF File (Max 5 MB)" : "Choose Image File (Max 5 MB)"}</span>
        <span style="background:var(--navy);color:#fff;padding:4px 10px;border-radius:6px;font-size:11px;">Browse</span>
        <input type="file" class="upload-file-hidden" accept="${esc(accept)}" onchange="uploadSlotFile('${esc(targetId)}', this)" />
      </label>`;
  }
}

window.uploadSlotFile = async (targetId, fileInput) => {
  const file = fileInput.files && fileInput.files[0];
  if (!file) return;
  const slot = document.querySelector(`.upload-slot[data-target="${targetId}"]`);
  const assetKind = slot?.dataset.kind || "fabric";
  const ui = slot?.querySelector(".upload-ui");
  if (ui) {
    ui.innerHTML = `<div style="font-size:12px;color:#0071bc;font-weight:600;padding:6px;">Uploading ${esc(file.name)}...</div>`;
  }
  try {
    const fd = new FormData();
    fd.append("assetKind", assetKind);
    fd.append("file", file);
    const res = await apiFetch("/admin/media", { method: "POST", body: fd });
    if (res.success && res.urlPath) {
      document.getElementById(targetId).value = res.urlPath;
      cachedMedia.unshift({
        filename: res.filename,
        originalName: file.name,
        assetKind,
        urlPath: res.urlPath,
        sizeBytes: file.size,
      });
      renderMediaTable();
      refreshUploadSlot(targetId);
      showStatus(`Uploaded "${file.name}" cleanly.`);
    } else {
      refreshUploadSlot(targetId);
      showStatus(res.error || "Upload failed", true);
    }
  } catch {
    refreshUploadSlot(targetId);
    showStatus("Upload failed", true);
  }
};

let cachedFinished = [];
let cachedRules = [];
let activeConfirmHandler = null;

function closeConfirmModal() {
  activeConfirmHandler = null;
  document.getElementById("confirmModal").classList.add("hidden");
}

function openConfirmModal({ title, message, confirmLabel = "Delete", onConfirm }) {
  const modal = document.getElementById("confirmModal");
  const titleEl = document.getElementById("confirmTitle");
  const msgEl = document.getElementById("confirmMessage");
  const okBtn = document.getElementById("confirmOkBtn");
  titleEl.textContent = title || "Confirm Delete";
  msgEl.textContent = message || "Are you sure you want to delete this item?";
  okBtn.textContent = confirmLabel;
  okBtn.disabled = false;
  activeConfirmHandler = async () => {
    okBtn.disabled = true;
    okBtn.textContent = confirmLabel === "Sign Out" ? "Signing out..." : "Deleting...";
    try {
      await onConfirm();
      closeConfirmModal();
    } finally {
      okBtn.disabled = false;
      okBtn.textContent = confirmLabel;
    }
  };
  modal.classList.remove("hidden");
}

document.getElementById("confirmCancelBtn").addEventListener("click", closeConfirmModal);
document.getElementById("confirmOkBtn").addEventListener("click", () => {
  if (activeConfirmHandler) activeConfirmHandler();
});
document.getElementById("confirmModal").addEventListener("click", (e) => {
  if (e.target.id === "confirmModal") closeConfirmModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !document.getElementById("confirmModal").classList.contains("hidden")) {
    closeConfirmModal();
  }
});

function renderFinishedTable() {
  if (!cachedFinished.length) {
    document.getElementById("finishedBody").innerHTML = emptyRowHtml(
      5,
      "No finished textile products available yet."
    );
    return;
  }
  document.getElementById("finishedBody").innerHTML = cachedFinished
    .map(
      (f) => `
      <tr>
        <td>${esc(f.sortOrder)}</td>
        <td><code>${esc(f.slug)}</code></td>
        <td><strong>${esc(f.translations?.en?.name || f.slug)}</strong></td>
        <td>${f.linkFromUniformHub ? "Yes" : "No"}</td>
        <td><button type="button" class="danger sm" onclick="deleteFinished('${esc(f.slug)}')">Delete</button></td>
      </tr>`
    )
    .join("");
}

function renderRulesTable() {
  if (!cachedRules.length) {
    document.getElementById("rulesBody").innerHTML = emptyRowHtml(
      5,
      "No 301/410 URL rules configured yet."
    );
    return;
  }
  document.getElementById("rulesBody").innerHTML = cachedRules
    .map(
      (r) => `<tr><td><code>${esc(r.sourcePath)}</code></td><td>${esc(r.targetPath || "-")}</td><td>${esc(r.statusCode)}</td><td>${esc(r.ruleType)}</td><td><button type="button" class="danger sm" onclick="deleteRule('${esc(r._id)}')">Remove</button></td></tr>`
    )
    .join("");
}

window.clearUploadSlot = (targetId) => {
  const slot = document.querySelector(`.upload-slot[data-target="${targetId}"]`);
  const label = slot?.dataset.label || "uploaded file";
  openConfirmModal({
    title: `Remove ${label}?`,
    message: `Are you sure you want to remove "${label}" from this form? Click Save/Update afterward to persist changes.`,
    confirmLabel: "Remove",
    onConfirm: () => {
      const input = document.getElementById(targetId);
      if (input) input.value = "";
      refreshUploadSlot(targetId);
    },
  });
};

document.querySelectorAll(".upload-slot").forEach((slot) => {
  if (slot.dataset.target) refreshUploadSlot(slot.dataset.target);
});

async function loadDashboard() {
  const [dash, enq, prods, cats, fins, trans, locs, media, rules, health, logs, settings] =
    await Promise.all([
      apiFetch("/admin/dashboard"),
      apiFetch("/admin/enquiries"),
      apiFetch("/admin/products"),
      apiFetch("/admin/categories"),
      apiFetch("/admin/finished-products"),
      apiFetch("/admin/translations"),
      apiFetch("/admin/locales"),
      apiFetch("/admin/media"),
      apiFetch("/admin/url-rules"),
      apiFetch("/admin/email-health"),
      apiFetch("/admin/email-logs"),
      apiFetch("/admin/settings"),
    ]);

  if (dash.success) {
    const s = dash.stats;
    document.getElementById("statsGrid").innerHTML = `
      <div class="stat-card"><div class="stat-label">Total Enquiries</div><div class="stat-val">${s.totalEnquiries}</div></div>
      <div class="stat-card"><div class="stat-label">New Enquiries</div><div class="stat-val" style="color:var(--orange);">${s.newEnquiries}</div></div>
      <div class="stat-card"><div class="stat-label">Fabric Categories</div><div class="stat-val">${s.totalCategories}</div></div>
      <div class="stat-card"><div class="stat-label">Active Products</div><div class="stat-val">${s.totalProducts}</div></div>
    `;
  }

  if (enq.success) {
    cachedEnquiries = enq.enquiries || [];
    renderEnquiries();
  }

  if (prods.success) {
    cachedProducts = prods.products || [];
    renderProductsTable();
  }

  if (cats.success) {
    cachedCategories = cats.categories || [];
    renderCategoriesTable();
  }

  if (fins.success) {
    cachedFinished = fins.finishedProducts || [];
    renderFinishedTable();
  }

  if (locs.success) {
    const sel = document.getElementById("transLocale");
    sel.innerHTML = locs.locales
      .map((l) => `<option value="${esc(l.code)}">${esc(l.name)} (${esc(l.code)} · ${esc(l.dir.toUpperCase())})</option>`)
      .join("");
  }

  if (trans.success) {
    const transRows = trans.translations || [];
    document.getElementById("translationsBody").innerHTML = transRows.length
      ? transRows
          .map(
            (t) =>
              `<tr><td>${esc(t.locale)}</td><td><code>${esc(t.keyPath)}</code></td><td>${esc(t.value)}</td><td>${esc(t.updatedBy)}</td></tr>`
          )
          .join("")
      : emptyRowHtml(4, "No saved translation overrides yet.");
  }

  if (media.success) {
    cachedMedia = media.media || [];
    renderMediaTable();
  }

  if (rules.success) {
    cachedRules = rules.rules || [];
    renderRulesTable();
  }

  if (health.success) {
    const c = health.configuration;
    const checklist = c.dnsChecklist || [];
    document.getElementById("emailHealthBox").innerHTML = `
      <p><strong>SMTP Active:</strong> ${c.smtpConfigured ? `Yes (${esc(c.smtpHost)}:${esc(c.smtpPort)})` : "No (Logging mode locally until SMTP_HOST set in .env)"}</p>
      <p><strong>Enquiry Recipients:</strong> ${esc(c.primaryEnquiryRecipient)}, ${esc(c.additionalEnquiryRecipient)}</p>
      <p><strong>Confirmation Sender:</strong> ${esc(c.autoConfirmationSender)} | <strong>Reply-To:</strong> ${esc(c.customerReplyTo)}</p>
      ${
        checklist.length
          ? `<ul>${checklist.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`
          : `<p style="color:#64748b;">No DNS checklist items available.</p>`
      }
    `;
  }

  if (logs.success) {
    const logRows = logs.logs || [];
    document.getElementById("emailLogsBody").innerHTML = logRows.length
      ? logRows
          .map(
            (l) =>
              `<tr><td>${esc(l.recipient)}</td><td>${esc(l.sender)}</td><td>${esc(l.replyTo)}</td><td>${esc(l.subject)}</td><td>${esc(l.status)}</td><td>${esc(l.createdAt)}</td></tr>`
          )
          .join("")
      : emptyRowHtml(6, "No outbound email logs recorded yet.");
  }

  if (settings.success) {
    cachedSettings = settings.settings || {};
    document.getElementById("setBrand").value = cachedSettings.brandName || "";
    document.getElementById("setYear").value = cachedSettings.establishedYear || 1990;
    document.getElementById("setMobile").value = cachedSettings.mobile || "";
    document.getElementById("setWhatsapp").value = cachedSettings.whatsapp || "";
    document.getElementById("setEmailPrimary").value = cachedSettings.primaryEmail || "";
    document.getElementById("setEmailAdd").value = cachedSettings.additionalEnquiryEmail || "";
    document.getElementById("setEmailFrom").value = cachedSettings.confirmationSenderEmail || "";
    document.getElementById("setWebsite").value = cachedSettings.website || "";
    document.getElementById("setGaId").value = cachedSettings.gaMeasurementId || "";
    document.getElementById("setGscToken").value = cachedSettings.gscVerificationToken || "";
    document.getElementById("setCatPdf").value = cachedSettings.approvedCataloguePdfUrl || "";
    document.getElementById("setAddress").value = cachedSettings.address || "";
    refreshUploadSlot("setCatPdf");
    const settingsForm = document.getElementById("settingsForm");
    clearFormErrors(settingsForm);
  }
}

window.setCataloguePdf = async (urlPath) => {
  const updated = { ...cachedSettings, approvedCataloguePdfUrl: urlPath };
  const res = await apiFetch("/admin/settings", { method: "PUT", body: JSON.stringify(updated) });
  if (res.success) {
    cachedSettings = updated;
    document.getElementById("setCatPdf").value = urlPath;
    refreshUploadSlot("setCatPdf");
    showStatus(res.message || "Approved Catalogue PDF updated cleanly.");
  } else {
    showStatus(res.error || "Failed to update catalogue PDF", true);
  }
};

window.downloadEnqFile = async (id, filename) => {
  const res = await fetch(`${API}/admin/enquiries/${id}/attachment`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    showStatus("Unable to download attachment", true);
    return;
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "attachment";
  a.click();
  URL.revokeObjectURL(url);
};

window.saveEnqNote = async (id, internalNotes) => {
  const res = await apiFetch(`/admin/enquiries/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ internalNotes }),
  });
  if (res.success) showStatus("Internal note saved.");
};

window.updateEnqStatus = async (id, status) => {
  const res = await apiFetch(`/admin/enquiries/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  if (res.success) {
    cachedEnquiries = cachedEnquiries.map((e) => (e._id === id ? { ...e, status } : e));
    renderEnquiries();
    showStatus(`Updated enquiry to ${status}`);
  }
};

window.resetProductForm = () => {
  const form = document.getElementById("productForm");
  form.reset();
  clearFormErrors(form);
  document.getElementById("prodImgMain").value = "";
  document.getElementById("prodImgTex").value = "";
  document.getElementById("prodImgDrape").value = "";
  refreshUploadSlot("prodImgMain");
  refreshUploadSlot("prodImgTex");
  refreshUploadSlot("prodImgDrape");
};

window.editProduct = (slug) => {
  const p = cachedProducts.find((x) => x.slug === slug);
  if (!p) return;
  const form = document.getElementById("productForm");
  clearFormErrors(form);
  const enT = p.translations?.en || {};
  const specs = enT.specs || {};
  document.getElementById("prodSlug").value = p.slug || "";
  document.getElementById("prodName").value = p.tradeName || "";
  document.getElementById("prodCat").value = p.canonicalCategorySlug || "";
  document.getElementById("prodCross").value = (p.crossLinkedCategories || []).join(", ");
  document.getElementById("prodSort").value = p.sortNumber ?? 100;
  document.getElementById("prodPattern").value = p.pattern || "chiffon";
  document.getElementById("prodFeatured").value = String(Boolean(p.isFeaturedDemo));
  document.getElementById("prodImgMain").value = p.images?.main || "";
  document.getElementById("prodImgTex").value = p.images?.texture || "";
  document.getElementById("prodImgDrape").value = p.images?.drape || "";
  refreshUploadSlot("prodImgMain");
  refreshUploadSlot("prodImgTex");
  refreshUploadSlot("prodImgDrape");
  document.getElementById("specComp").value = specs.composition || "";
  document.getElementById("specGsm").value = specs.gsm || "";
  document.getElementById("specWidth").value = specs.width || "";
  document.getElementById("specWeave").value = specs.weave || "";
  document.getElementById("specFinish").value = specs.finish || "";
  document.getElementById("specColours").value = specs.colours || "";
  document.getElementById("specPacking").value = specs.packing || "";
  document.getElementById("specMoq").value = specs.moq || "";
  document.getElementById("specDelivery").value = specs.delivery || "";
  document.getElementById("prodApps").value = (enT.applications || []).join(", ");
  document.getElementById("prodSummary").value = enT.shortSummary || "";
  document.getElementById("prodSummaryFr").value = p.translations?.fr?.shortSummary || "";
  document.getElementById("prodSummaryAr").value = p.translations?.ar?.shortSummary || "";
  document.getElementById("prodSummaryEs").value = p.translations?.es?.shortSummary || "";
  document.getElementById("prodDesc").value = enT.description || "";
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.editCategory = (slug) => {
  const c = cachedCategories.find((x) => x.slug === slug);
  if (!c) return;
  const form = document.getElementById("categoryForm");
  clearFormErrors(form);
  document.getElementById("catSlug").value = c.slug || "";
  document.getElementById("catSort").value = c.sortOrder ?? 1;
  document.getElementById("catImg").value = c.images?.main || "";
  refreshUploadSlot("catImg");
  document.getElementById("catNameEn").value = c.translations?.en?.name || "";
  document.getElementById("catNameFr").value = c.translations?.fr?.name || "";
  document.getElementById("catNameAr").value = c.translations?.ar?.name || "";
  document.getElementById("catNameEs").value = c.translations?.es?.name || "";
  document.getElementById("catTagEn").value = c.translations?.en?.shortTagline || "";
  document.getElementById("catIntroEn").value = c.translations?.en?.intro || "";
  document.getElementById("catQualities").value = (c.listedQualities || []).join(", ");
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.deleteProduct = (slug) => {
  const item = cachedProducts.find((p) => p.slug === slug);
  const label = item?.tradeName || slug;
  openConfirmModal({
    title: "Delete Product?",
    message: `Are you sure you want to permanently delete "${label}" (${slug})? This action cannot be undone.`,
    confirmLabel: "Delete Product",
    onConfirm: async () => {
      const res = await apiFetch(`/admin/products/${slug}`, { method: "DELETE" });
      if (res.success) {
        cachedProducts = cachedProducts.filter((p) => p.slug !== slug);
        renderProductsTable();
        showStatus(res.message || `Deleted product ${slug}`);
      } else {
        showStatus(res.error || "Failed to delete product", true);
      }
    },
  });
};

window.deleteFinished = (slug) => {
  const item = cachedFinished.find((f) => f.slug === slug);
  const label = item?.translations?.en?.name || slug;
  openConfirmModal({
    title: "Delete Finished Product?",
    message: `Are you sure you want to permanently delete "${label}" (${slug})? This action cannot be undone.`,
    confirmLabel: "Delete Product",
    onConfirm: async () => {
      const res = await apiFetch(`/admin/finished-products/${slug}`, { method: "DELETE" });
      if (res.success) {
        cachedFinished = cachedFinished.filter((f) => f.slug !== slug);
        renderFinishedTable();
        showStatus(res.message || `Deleted finished product ${slug}`);
      } else {
        showStatus(res.error || "Failed to delete finished product", true);
      }
    },
  });
};

window.deleteRule = (id) => {
  const rule = cachedRules.find((r) => r._id === id);
  const label = rule ? `${rule.statusCode} ${rule.sourcePath}` : "this URL rule";
  openConfirmModal({
    title: "Delete URL Rule?",
    message: `Are you sure you want to permanently remove ${label}?`,
    confirmLabel: "Delete Rule",
    onConfirm: async () => {
      const res = await apiFetch(`/admin/url-rules/${id}`, { method: "DELETE" });
      if (res.success) {
        cachedRules = cachedRules.filter((r) => r._id !== id);
        renderRulesTable();
        showStatus(res.message || "Removed URL rule");
      } else {
        showStatus(res.error || "Failed to remove URL rule", true);
      }
    },
  });
};

document.getElementById("productForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const rawSlug = document.getElementById("prodSlug").value.trim() || document.getElementById("prodName").value.trim();
  const slug = rawSlug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const prodNameVal = document.getElementById("prodName").value.trim();
  const cat = document.getElementById("prodCat").value.trim();
  const prodSortRaw = document.getElementById("prodSort").value.trim();
  const sortNumVal = Number(prodSortRaw);
  const patternVal = document.getElementById("prodPattern").value.trim();
  const summaryVal = document.getElementById("prodSummary").value.trim();
  const descVal = document.getElementById("prodDesc").value.trim();

  const errs = {};
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    errs.prodSlug = "Canonical slug is required (lowercase letters, numbers and hyphens only).";
  }
  if (prodNameVal.length < 2) errs.prodName = "Trade name must be at least 2 characters.";
  if (cat.length < 2) errs.prodCat = "Canonical category slug is required.";
  if (prodSortRaw === "" || !Number.isInteger(sortNumVal) || sortNumVal < 0) {
    errs.prodSort = "Sort number must be 0 or greater.";
  }
  if (patternVal.length < 2) errs.prodPattern = "Pattern theme is required (min 2 chars).";
  if (!summaryVal) errs.prodSummary = "English short summary is required.";
  if (!descVal) errs.prodDesc = "English description is required.";
  if (applyFieldErrors(form, errs)) return;

  document.getElementById("prodSlug").value = slug;
  const existing = cachedProducts.find((x) => x.slug === slug);
  const crossRaw = document.getElementById("prodCross").value.trim();
  const crossList = crossRaw ? crossRaw.split(",").map((s) => s.trim()).filter(Boolean) : [cat];
  const appsRaw = document.getElementById("prodApps").value.trim();
  const appsList = appsRaw ? appsRaw.split(",").map((s) => s.trim()).filter(Boolean) : [];
  const specs = {
    composition: document.getElementById("specComp").value.trim() || "Per approved master sheet",
    gsm: document.getElementById("specGsm").value.trim() || "Confirmed per buyer spec",
    width: document.getElementById("specWidth").value.trim() || "44 in / 58 in range",
    weave: document.getElementById("specWeave").value.trim() || "Woven",
    finish: document.getElementById("specFinish").value.trim() || "Solid-dyed / PFD / printed",
    colours: document.getElementById("specColours").value.trim() || "Custom shade card",
    packing: document.getElementById("specPacking").value.trim() || "Export roll / bale packing",
    moq: document.getElementById("specMoq").value.trim() || "Confirmed on quotation",
    delivery: document.getElementById("specDelivery").value.trim() || "Order-specific schedule",
  };
  const imgMainVal = document.getElementById("prodImgMain").value.trim();
  const imgTexVal = document.getElementById("prodImgTex").value.trim();
  const imgDrapeVal = document.getElementById("prodImgDrape").value.trim();

  const payload = {
    slug,
    tradeName: prodNameVal,
    canonicalCategorySlug: cat,
    crossLinkedCategories: crossList,
    sortNumber: sortNumVal,
    pattern: patternVal || cat,
    isFeaturedDemo: document.getElementById("prodFeatured").value === "true",
    isActive: true,
    images: {
      ...(imgMainVal ? { main: imgMainVal } : {}),
      ...(imgTexVal ? { texture: imgTexVal } : {}),
      ...(imgDrapeVal ? { drape: imgDrapeVal } : {}),
    },
    translations: {
      ...(existing?.translations || {}),
      en: {
        ...(existing?.translations?.en || {}),
        shortSummary: summaryVal,
        description: descVal,
        specs,
        applications: appsList,
      },
      fr: {
        ...(existing?.translations?.fr || {}),
        shortSummary: document.getElementById("prodSummaryFr").value.trim() || undefined,
      },
      ar: {
        ...(existing?.translations?.ar || {}),
        shortSummary: document.getElementById("prodSummaryAr").value.trim() || undefined,
      },
      es: {
        ...(existing?.translations?.es || {}),
        shortSummary: document.getElementById("prodSummaryEs").value.trim() || undefined,
      },
    },
  };
  const res = await apiFetch("/admin/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (res.success) {
    const saved = res.product || payload;
    const exists = cachedProducts.some((p) => p.slug === saved.slug);
    cachedProducts = (exists
      ? cachedProducts.map((p) => (p.slug === saved.slug ? saved : p))
      : [...cachedProducts, saved]
    ).sort((a, b) => a.sortNumber - b.sortNumber);
    renderProductsTable();
    showStatus(res.message || res.duplicateSortWarning || "Product saved cleanly.");
  } else {
    showStatus(res.error || "Failed to save product", true);
  }
});

document.getElementById("categoryForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const slug = document.getElementById("catSlug").value.trim();
  const catSortRaw = document.getElementById("catSort").value.trim();
  const catSortVal = Number(catSortRaw);
  const catNameEnVal = document.getElementById("catNameEn").value.trim();
  const errs = {};
  if (!slug) errs.catSlug = "Please select a category from the table below first.";
  if (catSortRaw === "" || !Number.isInteger(catSortVal) || catSortVal < 0) {
    errs.catSort = "Sort order must be 0 or greater.";
  }
  if (catNameEnVal.length < 2) errs.catNameEn = "English category name is required (min 2 chars).";
  if (applyFieldErrors(form, errs)) return;

  const existing = cachedCategories.find((x) => x.slug === slug);
  const catImgVal = document.getElementById("catImg").value.trim();
  const payload = {
    sortOrder: catSortVal,
    images: catImgVal ? { main: catImgVal } : {},
    listedQualities: document.getElementById("catQualities").value.split(",").map((s) => s.trim()).filter(Boolean),
    translations: {
      ...(existing?.translations || {}),
      en: {
        ...(existing?.translations?.en || {}),
        name: catNameEnVal,
        shortTagline: document.getElementById("catTagEn").value.trim(),
        intro: document.getElementById("catIntroEn").value.trim(),
      },
      fr: { ...(existing?.translations?.fr || {}), name: document.getElementById("catNameFr").value.trim() },
      ar: { ...(existing?.translations?.ar || {}), name: document.getElementById("catNameAr").value.trim() },
      es: { ...(existing?.translations?.es || {}), name: document.getElementById("catNameEs").value.trim() },
    },
  };
  const res = await apiFetch(`/admin/categories/${slug}`, { method: "PUT", body: JSON.stringify(payload) });
  if (res.success) {
    if (res.category) {
      cachedCategories = cachedCategories
        .map((c) => (c.slug === slug ? res.category : c))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      renderCategoriesTable();
    }
    showStatus(res.message || `Updated category ${slug}`);
  } else {
    showStatus(res.error || "Category update failed", true);
  }
});

document.getElementById("finishedForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const finSlug = document.getElementById("finSlug").value.trim();
  const finSortRaw = document.getElementById("finSort").value.trim();
  const finSort = Number(finSortRaw);
  const finNameEn = document.getElementById("finNameEn").value.trim();
  const finShortEn = document.getElementById("finShortEn").value.trim();
  const finDimEn = document.getElementById("finDimEn").value.trim();
  const finFabEn = document.getElementById("finFabEn").value.trim();
  const finDescEn = document.getElementById("finDescEn").value.trim();
  const finFinishEn = document.getElementById("finFinishEn").value.trim();

  const errs = {};
  if (!finSlug) errs.finSlug = "Slug is required.";
  if (finSortRaw === "" || !Number.isInteger(finSort) || finSort < 0) {
    errs.finSort = "Sort order must be 0 or greater.";
  }
  if (!finNameEn) errs.finNameEn = "English name is required.";
  if (!finShortEn) errs.finShortEn = "Short description is required.";
  if (!finDimEn) errs.finDimEn = "Dimensions are required.";
  if (!finFabEn) errs.finFabEn = "Fabric choices are required.";
  if (!finDescEn) errs.finDescEn = "Description is required.";
  if (!finFinishEn) errs.finFinishEn = "Finishing & packing details are required.";
  if (applyFieldErrors(form, errs)) return;

  const payload = {
    slug: finSlug,
    sortOrder: finSort,
    linkFromUniformHub: document.getElementById("finUniform").value === "true",
    translations: {
      en: {
        name: finNameEn,
        shortDesc: finShortEn,
        description: finDescEn,
        dimensions: finDimEn,
        fabricChoices: finFabEn,
        finishing: finFinishEn,
      },
    },
  };
  const res = await apiFetch("/admin/finished-products", { method: "POST", body: JSON.stringify(payload) });
  if (res.success) {
    showStatus("Finished product saved.");
    loadDashboard();
  } else {
    showStatus(res.error || "Failed", true);
  }
});

document.getElementById("translationForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const keyPath = document.getElementById("transKey").value.trim();
  const value = document.getElementById("transValue").value;
  const errs = {};
  if (keyPath.length < 2) errs.transKey = "Key path must be at least 2 characters.";
  if (!value.trim()) errs.transValue = "Translated value is required.";
  if (applyFieldErrors(form, errs)) return;

  const res = await apiFetch("/admin/translations", {
    method: "PUT",
    body: JSON.stringify({
      locale: document.getElementById("transLocale").value,
      keyPath,
      value,
    }),
  });
  if (res.success) {
    showStatus("Translation override saved.");
    loadDashboard();
  } else {
    showStatus(res.error || "Failed to save translation", true);
  }
});

document.getElementById("localeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const code = document.getElementById("locCode").value.trim().toLowerCase();
  const name = document.getElementById("locName").value.trim();
  const nativeName = document.getElementById("locNative").value.trim();
  const errs = {};
  if (!/^[a-z]{2,5}$/.test(code)) errs.locCode = "Code must be 2–5 lowercase letters (e.g. pt).";
  if (name.length < 2) errs.locName = "English name is required (min 2 chars).";
  if (nativeName.length < 2) errs.locNative = "Native name is required (min 2 chars).";
  if (applyFieldErrors(form, errs)) return;

  const res = await apiFetch("/admin/locales", {
    method: "POST",
    body: JSON.stringify({
      code,
      name,
      nativeName,
      dir: document.getElementById("locDir").value,
      hreflang: code,
    }),
  });
  if (res.success) {
    form.reset();
    showStatus(`Language '${code}' added.`);
    loadDashboard();
  } else {
    showStatus(res.error || "Failed to add language", true);
  }
});

document.getElementById("mediaForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const fileEl = document.getElementById("mediaFile");
  const file = fileEl.files[0];
  if (!file) {
    applyFieldErrors(form, { mediaFile: "Please choose a file to upload (max 5 MB)." });
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    applyFieldErrors(form, { mediaFile: "File size must not exceed 5 MB." });
    return;
  }
  const assetKind = document.getElementById("mediaKind").value;
  const fd = new FormData();
  fd.append("assetKind", assetKind);
  fd.append("file", file);
  const res = await apiFetch("/admin/media", { method: "POST", body: fd });
  if (res.success && res.urlPath) {
    cachedMedia.unshift({
      filename: res.filename,
      originalName: file.name,
      assetKind,
      urlPath: res.urlPath,
      sizeBytes: file.size,
    });
    renderMediaTable();
    form.reset();
    showStatus(`Uploaded "${file.name}" successfully.`);
  } else {
    showStatus(res.error || "Upload failed", true);
  }
});

document.getElementById("ruleForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const ruleType = document.getElementById("ruleType").value;
  const sourcePath = document.getElementById("ruleSource").value.trim();
  const targetPath = document.getElementById("ruleTarget").value.trim();
  const errs = {};
  if (!sourcePath.startsWith("/")) errs.ruleSource = 'Source path must start with "/".';
  if (ruleType === "REDIRECT" && !targetPath) {
    errs.ruleTarget = "Target path is required for a 301 redirect.";
  }
  if (applyFieldErrors(form, errs)) return;

  const res = await apiFetch("/admin/url-rules", {
    method: "POST",
    body: JSON.stringify({
      sourcePath,
      targetPath: targetPath || null,
      statusCode: ruleType === "GONE_SPAM" ? 410 : 301,
      ruleType,
    }),
  });
  if (res.success) {
    form.reset();
    showStatus("URL rule saved.");
    loadDashboard();
  } else {
    showStatus(res.error || "Rule failed", true);
  }
});

document.getElementById("testSmtpBtn").addEventListener("click", async () => {
  const res = await apiFetch("/admin/email-test", { method: "POST" });
  showStatus(res.message || (res.success ? "SMTP verified!" : "SMTP check failed"), !res.success);
});

document.getElementById("settingsForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const setBrand = document.getElementById("setBrand").value.trim();
  const setYear = Number(document.getElementById("setYear").value || 0);
  const setMobile = document.getElementById("setMobile").value.trim();
  const setWhatsapp = document.getElementById("setWhatsapp").value.trim();
  const setEmailPrimary = document.getElementById("setEmailPrimary").value.trim();
  const setEmailAdd = document.getElementById("setEmailAdd").value.trim();
  const setEmailFrom = document.getElementById("setEmailFrom").value.trim();
  const errs = {};
  if (!setBrand) errs.setBrand = "Brand name is required.";
  if (setYear < 1800 || setYear > 2100) errs.setYear = "Enter a valid established year.";
  if (!setMobile) errs.setMobile = "Mobile number is required.";
  if (!setWhatsapp) errs.setWhatsapp = "WhatsApp number is required.";
  if (!EMAIL_REGEX.test(setEmailPrimary)) errs.setEmailPrimary = "Enter a valid primary enquiry email.";
  if (!EMAIL_REGEX.test(setEmailAdd)) errs.setEmailAdd = "Enter a valid additional enquiry email.";
  if (!EMAIL_REGEX.test(setEmailFrom)) errs.setEmailFrom = "Enter a valid sender email.";
  if (applyFieldErrors(form, errs)) return;

  const payload = {
    brandName: setBrand,
    establishedYear: setYear || 1990,
    mobile: setMobile,
    whatsapp: setWhatsapp,
    primaryEmail: setEmailPrimary,
    additionalEnquiryEmail: setEmailAdd,
    confirmationSenderEmail: setEmailFrom,
    website: document.getElementById("setWebsite").value.trim(),
    gaMeasurementId: document.getElementById("setGaId").value.trim(),
    gscVerificationToken: document.getElementById("setGscToken").value.trim(),
    approvedCataloguePdfUrl: document.getElementById("setCatPdf").value.trim() || null,
    address: document.getElementById("setAddress").value.trim(),
  };
  const res = await apiFetch("/admin/settings", { method: "PUT", body: JSON.stringify(payload) });
  if (res.success) {
    cachedSettings = { ...cachedSettings, ...payload };
    showStatus(res.message || "Company & SEO settings saved.");
  } else {
    showStatus(res.error || "Failed to save settings", true);
  }
});

document.getElementById("passwordForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const currentPassword = document.getElementById("pwdCurrent").value;
  const newPassword = document.getElementById("pwdNew").value;
  const errs = {};
  if (!currentPassword) errs.pwdCurrent = "Current password is required.";
  if (!newPassword) {
    errs.pwdNew = "New password is required.";
  } else if (newPassword.length < 8) {
    errs.pwdNew = "New password must be at least 8 characters.";
  }
  if (applyFieldErrors(form, errs)) return;

  const res = await apiFetch("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({
      currentPassword,
      newPassword,
    }),
  });
  if (res.success) {
    form.reset();
    ["pwdCurrent", "pwdNew"].forEach((id) => {
      const inp = document.getElementById(id);
      const btn = document.querySelector(`[data-pwd-toggle="${id}"]`);
      if (inp) inp.type = "password";
      if (btn) syncPwdToggleBtn(btn, false);
    });
    showStatus("Password updated successfully.");
  } else {
    showStatus(res.error || "Password update failed", true);
  }
});

async function enterApp() {
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  userControls.classList.remove("hidden");
  await loadDashboard();
}

if (token) {
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  userControls.classList.remove("hidden");
  Promise.all([apiFetch("/auth/me"), loadDashboard()])
    .then(([me]) => {
      if (me?.success && me.user?.email) {
        document.getElementById("userEmail").textContent = me.user.email;
      } else {
        logout();
      }
    })
    .catch(logout);
} else {
  loginView.classList.remove("hidden");
  appView.classList.add("hidden");
  userControls.classList.add("hidden");
}

function syncMobileTableLabels() {
  document.querySelectorAll("table").forEach((tbl) => {
    const headers = Array.from(tbl.querySelectorAll("thead th")).map((th) =>
      (th.textContent || "").trim()
    );
    tbl.querySelectorAll("tbody tr").forEach((tr) => {
      tr.querySelectorAll("td").forEach((td, idx) => {
        if (!td.hasAttribute("colspan") && headers[idx]) {
          td.setAttribute("data-label", headers[idx]);
        }
      });
    });
  });
}

document.querySelectorAll("tbody").forEach((tb) => {
  new MutationObserver(() => syncMobileTableLabels()).observe(tb, { childList: true });
});
syncMobileTableLabels();
