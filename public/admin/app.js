const API = "/api/v1";
let token = localStorage.getItem("vs_admin_token") || "";

const loginView = document.getElementById("loginView");
const appView = document.getElementById("appView");
const userControls = document.getElementById("userControls");
const statusBanner = document.getElementById("statusBanner");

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

function logout() {
  token = "";
  localStorage.removeItem("vs_admin_token");
  loginView.classList.remove("hidden");
  appView.classList.add("hidden");
  userControls.classList.add("hidden");
}

document.getElementById("logoutBtn").addEventListener("click", logout);

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const errEl = document.getElementById("loginError");
  errEl.classList.add("hidden");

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

async function loadDashboard() {
  const [dash, enq, prods, trans, locs, media, rules, health, logs] = await Promise.all([
    apiFetch("/admin/dashboard"),
    apiFetch("/admin/enquiries"),
    apiFetch("/admin/products"),
    apiFetch("/admin/translations"),
    apiFetch("/admin/locales"),
    apiFetch("/admin/media"),
    apiFetch("/admin/url-rules"),
    apiFetch("/admin/email-health"),
    apiFetch("/admin/email-logs"),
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
    document.getElementById("enquiriesBody").innerHTML = enq.enquiries
      .map(
        (e) => `
      <tr>
        <td><strong>${e.referenceId}</strong><br><span style="font-size:11px;color:#64748b;">${(e.locale || "en").toUpperCase()}</span></td>
        <td><strong>${e.companyName}</strong><br>${e.contactPerson} (${e.country})<br>${e.email}<br>${e.phoneWhatsapp || ""}</td>
        <td><strong>${e.fabricQuality}</strong><br>${e.quantity}<br><span style="font-size:11px;">${e.businessType || ""}</span></td>
        <td>GSM: ${e.gsm || "-"} | Width: ${e.width || "-"}<br>Port: ${e.destinationPort || "-"}<br>${e.attachmentOriginalName ? `File: ${e.attachmentOriginalName}` : ""}</td>
        <td><span class="pill ${e.status === "NEW" ? "new" : e.status === "QUOTED" ? "quoted" : ""}">${e.status}</span></td>
        <td>
          <select onchange="updateEnqStatus('${e._id}', this.value)" style="margin:0;padding:4px 6px;">
            ${["NEW", "REVIEWED", "QUOTED", "ARCHIVED"]
              .map((st) => `<option value="${st}" ${e.status === st ? "selected" : ""}>${st}</option>`)
              .join("")}
          </select>
        </td>
      </tr>`
      )
      .join("");
  }

  if (prods.success) {
    document.getElementById("productsBody").innerHTML = prods.products
      .map(
        (p) => `
      <tr>
        <td>${p.sortNumber}</td>
        <td><strong>${p.tradeName}</strong></td>
        <td>/fabrics/${p.canonicalCategorySlug}/${p.slug}</td>
        <td>${(p.crossLinkedCategories || []).join(", ")}</td>
        <td><button class="danger" onclick="deleteProduct('${p.slug}')">Delete</button></td>
      </tr>`
      )
      .join("");
  }

  if (locs.success) {
    const sel = document.getElementById("transLocale");
    sel.innerHTML = locs.locales
      .map((l) => `<option value="${l.code}">${l.name} (${l.code} · ${l.dir.toUpperCase()})</option>`)
      .join("");
  }

  if (trans.success) {
    document.getElementById("translationsBody").innerHTML = trans.translations
      .map(
        (t) => `<tr><td>${t.locale}</td><td><code>${t.keyPath}</code></td><td>${t.value}</td><td>${t.updatedBy}</td></tr>`
      )
      .join("");
  }

  if (media.success) {
    document.getElementById("mediaBody").innerHTML = media.media
      .map(
        (m) => `<tr><td>${m.originalName}</td><td>${m.assetKind}</td><td><code>${m.urlPath}</code></td><td>${Math.round(m.sizeBytes / 1024)} KB</td></tr>`
      )
      .join("");
  }

  if (rules.success) {
    document.getElementById("rulesBody").innerHTML = rules.rules
      .map(
        (r) => `<tr><td><code>${r.sourcePath}</code></td><td>${r.targetPath || "-"}</td><td>${r.statusCode}</td><td>${r.ruleType}</td><td><button class="danger" onclick="deleteRule('${r._id}')">Remove</button></td></tr>`
      )
      .join("");
  }

  if (health.success) {
    const c = health.configuration;
    document.getElementById("emailHealthBox").innerHTML = `
      <p><strong>SMTP Active:</strong> ${c.smtpConfigured ? "Yes" : "No (Logging mode locally until SMTP_HOST set)"}</p>
      <p><strong>Enquiry Recipients:</strong> ${c.primaryEnquiryRecipient}, ${c.additionalEnquiryRecipient}</p>
      <p><strong>Confirmation Sender:</strong> ${c.autoConfirmationSender} | <strong>Reply-To:</strong> ${c.customerReplyTo}</p>
      <ul>${c.dnsChecklist.map((i) => `<li>${i}</li>`).join("")}</ul>
    `;
  }

  if (logs.success) {
    document.getElementById("emailLogsBody").innerHTML = logs.logs
      .map(
        (l) => `<tr><td>${l.recipient}</td><td>${l.sender}</td><td>${l.replyTo}</td><td>${l.subject}</td><td>${l.status}</td><td>${l.createdAt}</td></tr>`
      )
      .join("");
  }
}

window.updateEnqStatus = async (id, status) => {
  const res = await apiFetch(`/admin/enquiries/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  if (res.success) {
    showStatus(`Updated enquiry to ${status}`);
    loadDashboard();
  }
};

window.deleteProduct = async (slug) => {
  const res = await apiFetch(`/admin/products/${slug}`, { method: "DELETE" });
  if (res.success) {
    showStatus(`Deleted product ${slug}`);
    loadDashboard();
  }
};

window.deleteRule = async (id) => {
  const res = await apiFetch(`/admin/url-rules/${id}`, { method: "DELETE" });
  if (res.success) {
    showStatus("Removed URL rule");
    loadDashboard();
  }
};

document.getElementById("productForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    slug: document.getElementById("prodSlug").value.trim(),
    tradeName: document.getElementById("prodName").value.trim(),
    canonicalCategorySlug: document.getElementById("prodCat").value.trim(),
    crossLinkedCategories: [document.getElementById("prodCat").value.trim()],
    sortNumber: Number(document.getElementById("prodSort").value),
    pattern: document.getElementById("prodCat").value.trim(),
    translations: {
      en: {
        shortSummary: document.getElementById("prodSummary").value.trim(),
        description: document.getElementById("prodDesc").value.trim(),
      },
    },
  };
  const res = await apiFetch("/admin/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (res.success) {
    showStatus(res.duplicateSortWarning || "Product saved cleanly.");
    loadDashboard();
  } else {
    showStatus(res.error || "Failed to save product", true);
  }
});

document.getElementById("translationForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const res = await apiFetch("/admin/translations", {
    method: "PUT",
    body: JSON.stringify({
      locale: document.getElementById("transLocale").value,
      keyPath: document.getElementById("transKey").value.trim(),
      value: document.getElementById("transValue").value,
    }),
  });
  if (res.success) {
    showStatus("Translation override saved.");
    loadDashboard();
  }
});

document.getElementById("localeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = document.getElementById("locCode").value.trim().toLowerCase();
  const res = await apiFetch("/admin/locales", {
    method: "POST",
    body: JSON.stringify({
      code,
      name: document.getElementById("locName").value.trim(),
      nativeName: document.getElementById("locNative").value.trim(),
      dir: document.getElementById("locDir").value,
      hreflang: code,
    }),
  });
  if (res.success) {
    showStatus(`Language '${code}' added.`);
    loadDashboard();
  }
});

document.getElementById("mediaForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData();
  fd.append("assetKind", document.getElementById("mediaKind").value);
  fd.append("file", document.getElementById("mediaFile").files[0]);
  const res = await apiFetch("/admin/media", { method: "POST", body: fd });
  if (res.success) {
    showStatus(`Uploaded to ${res.urlPath}`);
    loadDashboard();
  } else {
    showStatus(res.error || "Upload failed", true);
  }
});

document.getElementById("ruleForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const ruleType = document.getElementById("ruleType").value;
  const res = await apiFetch("/admin/url-rules", {
    method: "POST",
    body: JSON.stringify({
      sourcePath: document.getElementById("ruleSource").value.trim(),
      targetPath: document.getElementById("ruleTarget").value.trim() || null,
      statusCode: ruleType === "GONE_SPAM" ? 410 : 301,
      ruleType,
    }),
  });
  if (res.success) {
    showStatus("URL rule saved.");
    loadDashboard();
  } else {
    showStatus(res.error || "Rule failed", true);
  }
});

async function enterApp() {
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  userControls.classList.remove("hidden");
  await loadDashboard();
}

if (token) {
  apiFetch("/auth/me")
    .then((res) => {
      if (res.success) {
        document.getElementById("userEmail").textContent = res.user.email;
        return enterApp();
      }
      logout();
    })
    .catch(logout);
}
