// edu_work.js

let workEntries = [];
let eduEntries  = [];

const DEGREES = [
    'Select One',
    "High School Diploma",
    "Associate's Degree",
    "Bachelor's Degree",
    "Master's Degree",
    "Doctoral Degree (PhD)",
    "Professional Degree (MD/JD/MBA)",
    "Certificate",
    "Diploma",
    "Other"
];

// ── TABS ──────────────────────────────────────────────────────
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
});

// ── LOAD ──────────────────────────────────────────────────────
chrome.storage.local.get(['workEntries', 'eduEntries'], (result) => {
    workEntries = result.workEntries || [];
    eduEntries  = result.eduEntries  || [];
    renderWork();
    renderEdu();
});

// ── WORK ──────────────────────────────────────────────────────
function renderWork() {
    const list = document.getElementById('workList');
    if (workEntries.length === 0) {
        list.innerHTML = `<div class="empty-state"><div class="icon">💼</div><p>No work experience yet.<br>Click "+ Add Entry" to get started.</p></div>`;
        return;
    }
    list.innerHTML = '';
    workEntries.forEach((e, i) => list.appendChild(buildWorkCard(e, i)));
}

function buildWorkCard(entry, index) {
    const card = document.createElement('div');
    card.className = 'entry-card';
    card.innerHTML = `
        <div class="entry-card-header">
            <span class="entry-label">Work Experience ${index + 1}</span>
            <button class="delete-entry-btn" data-index="${index}" data-type="work">🗑 Delete</button>
        </div>
        <div class="form-row">
            <div class="field-group">
                <label class="field-label">Job Title <span class="req">*</span></label>
                <input type="text" placeholder="Software Engineer" data-field="jobTitle" data-index="${index}" data-type="work" value="${esc(entry.jobTitle||'')}">
            </div>
            <div class="field-group">
                <label class="field-label">Company <span class="req">*</span></label>
                <input type="text" placeholder="Google" data-field="companyName" data-index="${index}" data-type="work" value="${esc(entry.companyName||'')}">
            </div>
        </div>
        <div class="form-row single">
            <div class="field-group">
                <label class="field-label">Location</label>
                <input type="text" placeholder="San Francisco, CA" data-field="location" data-index="${index}" data-type="work" value="${esc(entry.location||'')}">
            </div>
        </div>
        <div class="checkbox-row">
            <input type="checkbox" id="cwh-${index}" data-field="currentlyWorkHere" data-index="${index}" data-type="work" ${entry.currentlyWorkHere ? 'checked' : ''}>
            <label for="cwh-${index}">I currently work here</label>
        </div>
        <div class="form-row">
            <div class="field-group">
                <label class="field-label">From Month <span class="req">*</span></label>
                <select data-field="startMonth" data-index="${index}" data-type="work">
                    ${monthOptions(entry.startMonth)}
                </select>
            </div>
            <div class="field-group">
                <label class="field-label">From Year <span class="req">*</span></label>
                <input type="number" placeholder="2020" min="1950" max="2099" data-field="startYear" data-index="${index}" data-type="work" value="${esc(entry.startYear||'')}">
            </div>
        </div>
        <div class="form-row" id="endRow-${index}" style="${entry.currentlyWorkHere ? 'display:none' : ''}">
            <div class="field-group">
                <label class="field-label">To Month</label>
                <select data-field="endMonth" data-index="${index}" data-type="work">
                    ${monthOptions(entry.endMonth)}
                </select>
            </div>
            <div class="field-group">
                <label class="field-label">To Year</label>
                <input type="number" placeholder="2023" min="1950" max="2099" data-field="endYear" data-index="${index}" data-type="work" value="${esc(entry.endYear||'')}">
            </div>
        </div>
        <div class="form-row single">
            <div class="field-group">
                <label class="field-label">Role Description</label>
                <textarea placeholder="Describe your responsibilities..." data-field="roleDescription" data-index="${index}" data-type="work">${esc(entry.roleDescription||'')}</textarea>
            </div>
        </div>
    `;

    const cb     = card.querySelector(`#cwh-${index}`);
    const endRow = card.querySelector(`#endRow-${index}`);
    cb.addEventListener('change', () => {
        endRow.style.display = cb.checked ? 'none' : '';
        workEntries[index].currentlyWorkHere = cb.checked;
    });

    card.querySelectorAll('[data-type="work"]').forEach(el => {
        el.addEventListener('change', syncWorkField);
        el.addEventListener('input',  syncWorkField);
    });

    card.querySelector('.delete-entry-btn').addEventListener('click', (e) => {
        workEntries.splice(parseInt(e.target.dataset.index), 1);
        renderWork();
    });

    return card;
}

function syncWorkField(e) {
    const el = e.target;
    const i  = parseInt(el.dataset.index);
    const f  = el.dataset.field;
    if (!workEntries[i]) return;
    workEntries[i][f] = el.type === 'checkbox' ? el.checked : el.value;
}

document.getElementById('addWorkBtn').addEventListener('click', () => {
    workEntries.push({ jobTitle:'', companyName:'', location:'', currentlyWorkHere:false, startMonth:'', startYear:'', endMonth:'', endYear:'', roleDescription:'' });
    renderWork();
    document.getElementById('workList').lastElementChild?.scrollIntoView({ behavior:'smooth' });
});

// ── EDUCATION ─────────────────────────────────────────────────
function renderEdu() {
    const list = document.getElementById('eduList');
    if (eduEntries.length === 0) {
        list.innerHTML = `<div class="empty-state"><div class="icon">🎓</div><p>No education entries yet.<br>Click "+ Add Entry" to get started.</p></div>`;
        return;
    }
    list.innerHTML = '';
    eduEntries.forEach((e, i) => list.appendChild(buildEduCard(e, i)));
}

function buildEduCard(entry, index) {
    const card = document.createElement('div');
    card.className = 'entry-card';
    card.innerHTML = `
        <div class="entry-card-header">
            <span class="entry-label">Education ${index + 1}</span>
            <button class="delete-entry-btn" data-index="${index}" data-type="edu">🗑 Delete</button>
        </div>
        <div class="form-row single">
            <div class="field-group">
                <label class="field-label">School or University <span class="req">*</span></label>
                <input type="text" placeholder="e.g. Delhi Technological University" data-field="school" data-index="${index}" data-type="edu" value="${esc(entry.school||'')}">
            </div>
        </div>
        <div class="form-row">
            <div class="field-group">
                <label class="field-label">Degree <span class="req">*</span></label>
                <select data-field="degree" data-index="${index}" data-type="edu">
                    ${DEGREES.map(d => `<option value="${d}" ${entry.degree===d?'selected':''}>${d}</option>`).join('')}
                </select>
            </div>
            <div class="field-group">
                <label class="field-label">Field of Study</label>
                <input type="text" placeholder="e.g. Computer Science" data-field="fieldOfStudy" data-index="${index}" data-type="edu" value="${esc(entry.fieldOfStudy||'')}">
            </div>
        </div>
        <div class="form-row">
            <div class="field-group">
                <label class="field-label">GPA / Overall Result</label>
                <input type="text" placeholder="e.g. 8.5 or 3.9" data-field="gpa" data-index="${index}" data-type="edu" value="${esc(entry.gpa||'')}">
            </div>
            <div class="field-group">
                <!-- spacer -->
            </div>
        </div>
        <div class="form-row">
            <div class="field-group">
                <label class="field-label">From Year</label>
                <input type="number" placeholder="2019" min="1950" max="2099" data-field="startYear" data-index="${index}" data-type="edu" value="${esc(entry.startYear||'')}">
            </div>
            <div class="field-group">
                <label class="field-label">To Year (Actual or Expected)</label>
                <input type="number" placeholder="2023" min="1950" max="2099" data-field="endYear" data-index="${index}" data-type="edu" value="${esc(entry.endYear||'')}">
            </div>
        </div>
    `;

    card.querySelectorAll('[data-type="edu"]').forEach(el => {
        el.addEventListener('change', syncEduField);
        el.addEventListener('input',  syncEduField);
    });

    card.querySelector('.delete-entry-btn').addEventListener('click', (e) => {
        eduEntries.splice(parseInt(e.target.dataset.index), 1);
        renderEdu();
    });

    return card;
}

function syncEduField(e) {
    const el = e.target;
    const i  = parseInt(el.dataset.index);
    const f  = el.dataset.field;
    if (!eduEntries[i]) return;
    eduEntries[i][f] = el.value;
}

document.getElementById('addEduBtn').addEventListener('click', () => {
    eduEntries.push({ school:'', degree:'Select One', fieldOfStudy:'', gpa:'', startYear:'', endYear:'' });
    renderEdu();
    document.getElementById('eduList').lastElementChild?.scrollIntoView({ behavior:'smooth' });
});

// ── SAVE ALL ──────────────────────────────────────────────────
document.getElementById('saveAllBtn').addEventListener('click', () => {
    chrome.storage.local.set({ workEntries, eduEntries }, () => {
        showToast('✓ All entries saved!');
    });
});

// ── UTILS ─────────────────────────────────────────────────────
function esc(str) {
    return String(str).replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function monthOptions(selected) {
    const months = ['','01','02','03','04','05','06','07','08','09','10','11','12'];
    const names  = ['Select Month','January','February','March','April','May','June','July','August','September','October','November','December'];
    return months.map((m, i) => `<option value="${m}" ${selected===m?'selected':''}>${names[i]}</option>`).join('');
}

function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2500);
}