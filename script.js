const DB_URL = "https://aducsf-app-default-rtdb.firebaseio.com";
const ADMIN_PASSWORD = "Josina47";
const MAX_TEAMS = 2;

let isSiteOpen = true;
let isRetreatOpen = false;
let isAdminAuthenticated = false;
let currentPage = "home";
let latestGroupedTeams = {};

const TEAM_ORDER = [
  "Evangelism Mobilizers Team",
  "Worship Team",
  "Pray Mobilizer Team",
  "Love and Care Team",
  "Fund Team",
  "Digital Media Team",
  "Natanim Team",
  "General Fellowship Member"
];

function normalizePhone(phone) {
  return String(phone || "").replace(/\D+/g, "").replace(/^251/, "0");
}

function normalizeName(name) {
  return String(name || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function getSelectedTeams() {
  return Array.from(document.querySelectorAll('input[name="mTeam"]:checked')).map((cb) => cb.value);
}

function updateTeamSelectionUI(alertMessage = "") {
  const checkboxes = Array.from(document.querySelectorAll('input[name="mTeam"]'));
  const selected = getSelectedTeams();
  const counter = document.getElementById("team-selection-counter");
  const alertBox = document.getElementById("member-alert");

  if (counter) {
    counter.textContent = `${selected.length} / ${MAX_TEAMS} Selected`;
  }

  checkboxes.forEach((cb) => {
    const label = cb.closest(".team-option");
    if (label) {
      label.classList.toggle("selected", cb.checked);
    }
    if (selected.length >= MAX_TEAMS && !cb.checked) {
      cb.disabled = true;
      if (label) label.style.opacity = "0.55";
    } else {
      cb.disabled = false;
      if (label) label.style.opacity = "1";
    }
  });

  if (alertMessage && alertBox) {
    alertBox.innerHTML = `<div class="alert alert-warning">${escapeHtml(alertMessage)}</div>`;
  }
}

document.querySelectorAll('input[name="mTeam"]').forEach((cb) => {
  cb.addEventListener("change", () => {
    const selected = getSelectedTeams();
    if (selected.length > MAX_TEAMS) {
      cb.checked = false;
      updateTeamSelectionUI("You can select a maximum of 2 teams only.");
    } else {
      const alertBox = document.getElementById("member-alert");
      if (alertBox && alertBox.textContent.includes("maximum of 2 teams")) {
        alertBox.innerHTML = "";
      }
      updateTeamSelectionUI();
    }
  });
});

function applySiteVisibility() {
  const closedScreen = document.getElementById("site-closed-screen");
  const allPages = document.querySelectorAll(".page");

  if (!isSiteOpen && currentPage !== "admin") {
    allPages.forEach((p) => p.classList.remove("active"));
    closedScreen.classList.remove("hidden");
  } else {
    closedScreen.classList.add("hidden");
    allPages.forEach((p) => p.classList.remove("active"));
    const targetPage = document.getElementById("page-" + currentPage);
    if (targetPage) targetPage.classList.add("active");
  }

  const adminSiteBadge = document.getElementById("admin-site-status");
  if (adminSiteBadge) {
    if (isSiteOpen) {
      adminSiteBadge.textContent = "Open (Live)";
      adminSiteBadge.className = "pill pill-open";
    } else {
      adminSiteBadge.textContent = "Closed";
      adminSiteBadge.className = "pill pill-closed";
    }
  }
}

window.navigate = function (pageName) {
  currentPage = pageName;
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
  const targetBtn = document.querySelector(`.nav-btn[data-page="${pageName}"]`);
  if (targetBtn) targetBtn.classList.add("active");

  applySiteVisibility();

  if (pageName === "home") {
    fetchSiteStatus();
    fetchRetreatStatus();
    fetchMaintenanceDate();
  }
  if (pageName === "retreat") {
    fetchSiteStatus();
    fetchRetreatStatus();
  }
  if (pageName === "admin") {
    fetchSiteStatus();
    fetchMaintenanceDate();
    if (isAdminAuthenticated) {
      loadAdminData();
    }
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
};

function renderRetreatState() {
  const homeStatus = document.getElementById("home-retreat-status");
  const badge = document.getElementById("retreat-status-badge");
  const closedBox = document.getElementById("retreat-closed-box");
  const openBox = document.getElementById("retreat-open-box");
  const adminBadge = document.getElementById("admin-retreat-status");

  if (isRetreatOpen) {
    if (homeStatus) homeStatus.innerHTML = `<span class="pill pill-open">Open Now</span>`;
    if (badge) { badge.textContent = "Open"; badge.className = "pill pill-open"; }
    if (closedBox) closedBox.classList.add("hidden");
    if (openBox) openBox.classList.remove("hidden");
    if (adminBadge) { adminBadge.textContent = "Open"; adminBadge.className = "pill pill-open"; }
  } else {
    if (homeStatus) homeStatus.innerHTML = `<span class="pill pill-closed">Closed</span>`;
    if (badge) { badge.textContent = "Closed"; badge.className = "pill pill-closed"; }
    if (closedBox) closedBox.classList.remove("hidden");
    if (openBox) openBox.classList.add("hidden");
    if (adminBadge) { adminBadge.textContent = "Closed"; adminBadge.className = "pill pill-closed"; }
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return res;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

async function fetchSiteStatus() {
  try {
    const res = await fetchWithTimeout(`${DB_URL}/settings/siteOpen.json`);
    if (res.ok) {
      const val = await res.json();
      isSiteOpen = val === null ? true : Boolean(val);
    }
  } catch (_) {}
  applySiteVisibility();
}

async function fetchRetreatStatus() {
  try {
    const res = await fetchWithTimeout(`${DB_URL}/settings/retreatOpen.json`);
    if (res.ok) {
      const val = await res.json();
      isRetreatOpen = Boolean(val);
    }
  } catch (_) {}
  renderRetreatState();
}

async function fetchMaintenanceDate() {
  try {
    const res = await fetchWithTimeout(`${DB_URL}/settings/lastMaintenance.json`);
    let text = "Not recorded yet";
    if (res.ok) {
      const val = await res.json();
      if (val) text = formatDate(val);
    }
    const homeEl = document.getElementById("home-maintenance-date");
    const adminEl = document.getElementById("admin-maintenance-date");
    if (homeEl) homeEl.textContent = text;
    if (adminEl) adminEl.textContent = text;
  } catch (_) {}
}

window.recordMaintenanceUpdate = async function () {
  const nowIso = new Date().toISOString();
  try {
    const res = await fetchWithTimeout(`${DB_URL}/settings/lastMaintenance.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nowIso)
    });
    if (!res.ok) throw new Error("Status " + res.status);
    await fetchMaintenanceDate();
    alert("Maintenance update timestamp saved.");
  } catch (err) {
    alert("Failed to save maintenance date: " + err.message);
  }
};

window.setSiteOpen = async function (open) {
  try {
    const res = await fetchWithTimeout(`${DB_URL}/settings/siteOpen.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(open)
    });
    if (!res.ok) throw new Error("Status " + res.status);
    isSiteOpen = open;
    applySiteVisibility();
  } catch (err) {
    alert("Failed to update website status: " + err.message);
  }
};

window.setRetreatOpen = async function (open) {
  try {
    const res = await fetchWithTimeout(`${DB_URL}/settings/retreatOpen.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(open)
    });
    if (!res.ok) throw new Error("Status " + res.status);
    isRetreatOpen = open;
    renderRetreatState();
  } catch (err) {
    alert("Failed to update retreat status: " + err.message);
  }
};

// Member Form Submit with Duplicate Check & Max 2 Teams Rule
document.getElementById("memberForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const alertBox = document.getElementById("member-alert");
  const submitBtn = document.getElementById("memberSubmitBtn");
  const originalText = submitBtn.textContent;

  if (!isSiteOpen) {
    alertBox.innerHTML = `<div class="alert alert-danger">Website registration is currently closed by Admin.</div>`;
    return;
  }

  const selectedTeams = getSelectedTeams();
  if (selectedTeams.length === 0) {
    alertBox.innerHTML = `<div class="alert alert-warning">Please select at least 1 team (up to a maximum of 2 teams).</div>`;
    return;
  }
  if (selectedTeams.length > MAX_TEAMS) {
    alertBox.innerHTML = `<div class="alert alert-warning">You can select a maximum of 2 teams only.</div>`;
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Checking & Submitting...";
  alertBox.innerHTML = "";

  const fullName = document.getElementById("mFullName").value.trim();
  const phone = document.getElementById("mPhone").value.trim();
  const normPhone = normalizePhone(phone);
  const normName = normalizeName(fullName);

  try {
    const existingRes = await fetchWithTimeout(`${DB_URL}/members.json`);
    const existingData = (existingRes.ok ? await existingRes.json() : {}) || {};
    const existingList = Object.values(existingData);

    const isDuplicate = existingList.some((item) => {
      const samePhone = normPhone && normalizePhone(item.phone) === normPhone;
      const sameName = normName && normalizeName(item.fullName) === normName;
      return samePhone || sameName;
    });

    if (isDuplicate) {
      alertBox.innerHTML = `<div class="alert alert-warning"><strong>Already Registered:</strong> A member with this phone number or full name is already registered. Duplicate registration is not allowed.</div>`;
      return;
    }

    const payload = {
      fullName,
      phone,
      gender: document.getElementById("mGender").value,
      department: document.getElementById("mDepartment").value.trim(),
      year: document.getElementById("mYear").value,
      teams: selectedTeams,
      team: selectedTeams.join(", "),
      createdAt: new Date().toISOString()
    };

    const res = await fetchWithTimeout(`${DB_URL}/members.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error(`Server responded with status ${res.status}`);

    alertBox.innerHTML = `<div class="alert alert-success">Registration submitted successfully! Welcome to ADUCSF (${escapeHtml(selectedTeams.join(" & "))}).</div>`;
    e.target.reset();
    updateTeamSelectionUI();
    if (isAdminAuthenticated) loadAdminData();
  } catch (err) {
    const msg = err.name === "AbortError"
      ? "Request timed out. Please check your internet connection and try again."
      : err.message;
    alertBox.innerHTML = `<div class="alert alert-danger">Error saving registration: ${escapeHtml(msg)}</div>`;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
});

// Retreat Form Submit with Duplicate Check
document.getElementById("retreatForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const alertBox = document.getElementById("retreat-alert");
  const submitBtn = document.getElementById("retreatSubmitBtn");
  const originalText = submitBtn.textContent;
  alertBox.innerHTML = "";

  if (!isSiteOpen || !isRetreatOpen) {
    alertBox.innerHTML = `<div class="alert alert-danger">Retreat registration is currently closed.</div>`;
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Checking & Submitting...";

  const fullName = document.getElementById("rFullName").value.trim();
  const phone = document.getElementById("rPhone").value.trim();
  const normPhone = normalizePhone(phone);
  const normName = normalizeName(fullName);

  try {
    const existingRes = await fetchWithTimeout(`${DB_URL}/retreatRegistrations.json`);
    const existingData = (existingRes.ok ? await existingRes.json() : {}) || {};
    const existingList = Object.values(existingData);

    const isDuplicate = existingList.some((item) => {
      const samePhone = normPhone && normalizePhone(item.phone) === normPhone;
      const sameName = normName && normalizeName(item.fullName) === normName;
      return samePhone || sameName;
    });

    if (isDuplicate) {
      alertBox.innerHTML = `<div class="alert alert-warning"><strong>Already Registered for Retreat:</strong> This phone number or full name has already been registered for the retreat.</div>`;
      return;
    }

    const payload = {
      fullName,
      phone,
      departmentAndYear: document.getElementById("rDepartment").value.trim(),
      paymentMethod: document.getElementById("rMethod").value,
      txRef: document.getElementById("rTxRef").value.trim(),
      createdAt: new Date().toISOString()
    };

    const res = await fetchWithTimeout(`${DB_URL}/retreatRegistrations.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error(`Server responded with status ${res.status}`);

    alertBox.innerHTML = `<div class="alert alert-success">Retreat registration recorded! Please keep your payment reference safe.</div>`;
    e.target.reset();
    if (isAdminAuthenticated) loadAdminData();
  } catch (err) {
    const msg = err.name === "AbortError"
      ? "Request timed out. Please check your internet connection and try again."
      : err.message;
    alertBox.innerHTML = `<div class="alert alert-danger">Error saving retreat registration: ${escapeHtml(msg)}</div>`;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalText;
  }
});

// Admin Login
document.getElementById("adminLoginForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("adminPasswordInput");
  const alertBox = document.getElementById("admin-login-alert");

  if (input.value === ADMIN_PASSWORD) {
    isAdminAuthenticated = true;
    alertBox.innerHTML = "";
    input.value = "";
    document.getElementById("admin-login-card").classList.add("hidden");
    document.getElementById("admin-panel").classList.remove("hidden");
    fetchSiteStatus();
    fetchMaintenanceDate();
    loadAdminData();
  } else {
    alertBox.innerHTML = `<div class="alert alert-danger">Incorrect admin password.</div>`;
  }
});

window.logoutAdmin = function () {
  isAdminAuthenticated = false;
  latestGroupedTeams = {};
  document.getElementById("admin-panel").classList.add("hidden");
  document.getElementById("admin-login-card").classList.remove("hidden");
  document.getElementById("members-by-team-container").innerHTML = `<p class="muted">Unlock admin to view team lists.</p>`;
  document.getElementById("members-tbody").innerHTML = `<tr><td colspan="8" class="muted">Unlock admin to view records.</td></tr>`;
  document.getElementById("retreat-tbody").innerHTML = `<tr><td colspan="7" class="muted">Unlock admin to view records.</td></tr>`;
};

window.copyTeamListForLeader = async function (encodedTeamName) {
  const teamName = decodeURIComponent(encodedTeamName);
  const members = latestGroupedTeams[teamName] || [];

  if (!members.length) {
    alert(`No registered members under ${teamName} yet.`);
    return;
  }

  const lines = [
    `ADUCSF — ${teamName} (${members.length} Member${members.length === 1 ? "" : "s"})`,
    "----------------------------------------",
    ...members.map((m, idx) =>
      `${idx + 1}. ${m.fullName || "-"} | Phone: ${m.phone || "-"} | ${m.department || "-"} (${m.year || "-"})`
    )
  ];
  const textToCopy = lines.join("\n");

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(textToCopy);
    } else {
      const tempArea = document.createElement("textarea");
      tempArea.value = textToCopy;
      document.body.appendChild(tempArea);
      tempArea.select();
      document.execCommand("copy");
      document.body.removeChild(tempArea);
    }
    alert(`Copied ${members.length} member(s) from "${teamName}"! You can paste and send it to the team leader.`);
  } catch (_) {
    prompt("Copy the list below to send to the team leader:", textToCopy);
  }
};

function formatDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extractMemberTeams(m) {
  let rawList = [];
  if (Array.isArray(m.teams) && m.teams.length) {
    rawList = m.teams;
  } else if (typeof m.team === "string" && m.team.trim()) {
    rawList = m.team.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return rawList
    .slice(0, MAX_TEAMS)
    .map((t) => (t === "Pray Team" ? "Pray Mobilizer Team" : t));
}

function renderGroupedTeams(mRows) {
  const container = document.getElementById("members-by-team-container");
  if (!mRows.length) {
    latestGroupedTeams = {};
    container.innerHTML = `<p class="muted">No members registered yet.</p>`;
    return;
  }

  const grouped = {};
  TEAM_ORDER.forEach((t) => { grouped[t] = []; });

  mRows.forEach((m) => {
    const teams = extractMemberTeams(m);
    const targetTeams = teams.length ? teams : ["General Fellowship Member"];
    targetTeams.forEach((teamName) => {
      if (!grouped[teamName]) grouped[teamName] = [];
      grouped[teamName].push(m);
    });
  });

  latestGroupedTeams = grouped;
  const allTeams = Object.keys(grouped);

  container.innerHTML = allTeams.map((teamName) => {
    const members = grouped[teamName];
    const encodedTeam = encodeURIComponent(teamName);
    return `
      <div class="team-group-card">
        <div class="team-group-header">
          <h3 style="margin-bottom: 0; color: #fff;">${escapeHtml(teamName)}</h3>
          <div class="team-header-actions">
            <span class="pill pill-orange">${members.length} Member${members.length === 1 ? "" : "s"}</span>
            <button type="button" class="btn btn-orange btn-sm" onclick="copyTeamListForLeader('${encodedTeam}')">
              Copy List for Leader
            </button>
          </div>
        </div>
        ${members.length ? `
          <div class="table-wrap" style="margin-top: 0;">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Full Name</th>
                  <th>Phone</th>
                  <th>Gender</th>
                  <th>Department</th>
                  <th>Year</th>
                </tr>
              </thead>
              <tbody>
                ${members.map((m, i) => `
                  <tr>
                    <td>${i + 1}</td>
                    <td><strong>${escapeHtml(m.fullName)}</strong></td>
                    <td>${escapeHtml(m.phone)}</td>
                    <td>${escapeHtml(m.gender)}</td>
                    <td>${escapeHtml(m.department)}</td>
                    <td>${escapeHtml(m.year)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<p class="muted" style="font-size: 0.85rem;">No members registered under this team yet.</p>`}
      </div>
    `;
  }).join("");
}

async function loadAdminData() {
  if (!isAdminAuthenticated) return;
  try {
    const [mRes, rRes] = await Promise.all([
      fetchWithTimeout(`${DB_URL}/members.json`),
      fetchWithTimeout(`${DB_URL}/retreatRegistrations.json`)
    ]);

    const mData = (mRes.ok ? await mRes.json() : {}) || {};
    const rData = (rRes.ok ? await rRes.json() : {}) || {};

    const mRows = Object.values(mData).reverse();
    const rRows = Object.values(rData).reverse();

    const uniqueKeys = new Set();
    [...mRows, ...rRows].forEach((person) => {
      const key = normalizePhone(person.phone) || normalizeName(person.fullName);
      if (key) uniqueKeys.add(key);
    });

    document.getElementById("stat-members").textContent = mRows.length;
    document.getElementById("stat-retreat").textContent = rRows.length;
    document.getElementById("stat-total-unique").textContent = uniqueKeys.size;

    renderGroupedTeams(mRows);

    const mBody = document.getElementById("members-tbody");
    mBody.innerHTML = mRows.length
      ? mRows.map((m, idx) => {
          const teamsLabel = extractMemberTeams(m).join(", ") || m.team || "-";
          return `
            <tr>
              <td>${idx + 1}</td>
              <td>${escapeHtml(m.fullName)}</td>
              <td>${escapeHtml(m.phone)}</td>
              <td>${escapeHtml(m.gender)}</td>
              <td>${escapeHtml(m.department)}</td>
              <td>${escapeHtml(m.year)}</td>
              <td>${escapeHtml(teamsLabel)}</td>
              <td>${escapeHtml(formatDate(m.createdAt))}</td>
            </tr>`;
        }).join("")
      : `<tr><td colspan="8" class="muted">No member records yet.</td></tr>`;

    const rBody = document.getElementById("retreat-tbody");
    rBody.innerHTML = rRows.length
      ? rRows.map((r, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(r.fullName)}</td>
            <td>${escapeHtml(r.phone)}</td>
            <td>${escapeHtml(r.departmentAndYear)}</td>
            <td>${escapeHtml(r.paymentMethod)}</td>
            <td>${escapeHtml(r.txRef)}</td>
            <td>${escapeHtml(formatDate(r.createdAt))}</td>
          </tr>`).join("")
      : `<tr><td colspan="7" class="muted">No retreat registrations yet.</td></tr>`;
  } catch (err) {
    console.error("Failed to load admin data:", err);
  }
}

updateTeamSelectionUI();
fetchSiteStatus();
fetchRetreatStatus();
fetchMaintenanceDate();
