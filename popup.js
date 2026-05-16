// popup.js — Workday Filler
// Skills section: fully preserved, zero changes to logic.
// Edu & Work section: new tab added below.

let currentDelay = 1800;

// ── ELEMENTS: SKILLS ─────────────────────────────────────────
const skillsInput = document.getElementById('skillsInput');
const startBtn    = document.getElementById('startBtn');
const stopBtn     = document.getElementById('stopBtn');
const logText     = document.getElementById('logText');
const footerLinks = document.getElementById('footerLinks');
const statusDot   = document.getElementById('statusDot');

const btnSlow   = document.getElementById('btnSlow');
const btnNormal = document.getElementById('btnNormal');
const btnFast   = document.getElementById('btnFast');
const configBtns = [btnSlow, btnNormal, btnFast];

// ── ELEMENTS: MODAL ──────────────────────────────────────────
const reviewModal  = document.getElementById('reviewModal');
const closeModal   = document.getElementById('closeModal');
const modalRateBtn = document.getElementById('modalRateBtn');
const modalCoffeeBtn = document.getElementById('modalCoffeeBtn');

// ── ELEMENTS: EDU/WORK ───────────────────────────────────────
const ewWorkList   = document.getElementById('ewWorkList');
const ewEduList    = document.getElementById('ewEduList');
const ewStatusText = document.getElementById('ewStatusText');
const manageBtn    = document.getElementById('manageBtn');

// ── POPUP TABS ───────────────────────────────────────────────
document.getElementById('tabSkills').addEventListener('click', () => {
    setPopupTab('skills');
});
document.getElementById('tabEduWork').addEventListener('click', () => {
    setPopupTab('eduwork');
    loadEwEntries();
});

function setPopupTab(tab) {
    document.getElementById('tabSkills').classList.toggle('active', tab === 'skills');
    document.getElementById('tabEduWork').classList.toggle('active', tab === 'eduwork');
    document.getElementById('panelSkills').classList.toggle('active', tab === 'skills');
    document.getElementById('panelEduWork').classList.toggle('active', tab === 'eduwork');
}

// ── SKILLS HELPERS (unchanged) ───────────────────────────────
function showStatus(text, color) {
    footerLinks.style.display = 'none';
    logText.style.display = 'block';
    logText.textContent = text;
    if (color) logText.style.color = color;
}

function showLinks() {
    logText.style.display = 'none';
    footerLinks.style.display = 'flex';
}

// ── INIT ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    checkReviewPopup();

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab.url && tab.url.toLowerCase().includes('workday')) {
        statusDot.className = "status-dot ready";
        startBtn.disabled = false;
        showLinks();
    } else {
        statusDot.className = "status-dot error";
        startBtn.disabled = true;
        showLinks();
    }

    chrome.storage.local.get(['savedText', 'savedDelay'], (result) => {
        if (result.savedText) skillsInput.value = result.savedText;
        setDelayState(result.savedDelay ? parseInt(result.savedDelay) : 1800);
    });
});

// ── REVIEW POPUP (unchanged) ─────────────────────────────────
function checkReviewPopup() {
    chrome.storage.local.get(['nextPromptTime'], (result) => {
        const now = Date.now();
        const ONE_WEEK = 7 * 24 * 60 * 60 * 1000;
        if (!result.nextPromptTime) {
            chrome.storage.local.set({ nextPromptTime: now + ONE_WEEK });
        } else if (now > result.nextPromptTime) {
            reviewModal.style.display = 'flex';
        }
    });
}

function dismissModal() {
    const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
    reviewModal.style.display = 'none';
    chrome.storage.local.set({ nextPromptTime: Date.now() + THIRTY_DAYS });
}

closeModal.addEventListener('click', dismissModal);
modalRateBtn.addEventListener('click', () => { chrome.tabs.create({ url: "https://roybuilds.vercel.app/Workday_web/workday.html" }); dismissModal(); });
modalCoffeeBtn.addEventListener('click', () => { chrome.tabs.create({ url: "https://www.buymeacoffee.com/mrigyank_roy" }); dismissModal(); });

// ── DELAY LOGIC (unchanged) ──────────────────────────────────
function setDelayState(val) {
    currentDelay = val;
    configBtns.forEach(b => b.classList.remove('active'));
    if (val === 2200) btnSlow.classList.add('active');
    else if (val === 1800) btnNormal.classList.add('active');
    else if (val === 1300) btnFast.classList.add('active');
}

btnSlow.addEventListener('click',   () => { setDelayState(2200); saveAll(); });
btnNormal.addEventListener('click', () => { setDelayState(1800); saveAll(); });
btnFast.addEventListener('click',   () => { setDelayState(1300); saveAll(); });

// ── SAVING (unchanged) ───────────────────────────────────────
skillsInput.addEventListener('input', saveAll);

function saveAll() {
    chrome.storage.local.set({ savedText: skillsInput.value, savedDelay: currentDelay });
}

// ── START SKILLS (unchanged) ─────────────────────────────────
startBtn.addEventListener('click', async () => {
    const skills = skillsInput.value.split('\n').map(s => s.trim()).filter(s => s);
    if (skills.length === 0) {
        showStatus("Input empty!", "#F87171");
        setTimeout(() => showLinks(), 2000);
        return;
    }

    startBtn.disabled = true;
    startBtn.textContent = "RUNNING...";
    stopBtn.disabled = false;
    skillsInput.disabled = true;
    showStatus("Processing...", "#fff");

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.scripting.executeScript(
        { target: { tabId: tab.id }, files: ['content.js'] },
        () => { chrome.tabs.sendMessage(tab.id, { action: "fillSkills", skills, delay: currentDelay }); }
    );
});

// ── STOP SKILLS (unchanged) ──────────────────────────────────
stopBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { action: "stopSkills" });
    showStatus("Stopping...", "#F87171");
});

// ── MESSAGES ─────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg) => {

    // Skills messages (unchanged)
    if (msg.action === 'jobComplete') {
        startBtn.disabled = false;
        startBtn.textContent = "START";
        stopBtn.disabled = true;
        skillsInput.disabled = false;
        showStatus("Done", "#10B981");
        setTimeout(() => showLinks(), 2000);
    }

    if (msg.type === 'log') {
        let displayColor = "#8F8F9C";
        if (msg.text.startsWith("Selected:")) displayColor = "#10B981";
        else if (msg.text.startsWith("Error"))  displayColor = "#F87171";
        const displayText = msg.text.length > 35 ? msg.text.substring(0, 32) + "..." : msg.text;
        showStatus(displayText, displayColor);
    }

    // Edu/Work messages (new)
    if (msg.action === 'eduJobComplete') {
        setAllFillBtns(false);
        setTimeout(() => { ewStatusText.textContent = ''; }, 3000);
    }

    if (msg.type === 'eduLog') {
        let color = '#8F8F9C';
        if (msg.text.startsWith('✓'))     color = '#10B981';
        if (msg.text.startsWith('Error')) color = '#F87171';
        ewStatusText.textContent = msg.text;
        ewStatusText.style.color = color;
    }
});

// ── EDU/WORK: LOAD & RENDER ENTRIES ──────────────────────────
function loadEwEntries() {
    chrome.storage.local.get(['workEntries', 'eduEntries'], (result) => {
        renderEwWork(result.workEntries || []);
        renderEwEdu(result.eduEntries   || []);
    });
}

function renderEwWork(entries) {
    ewWorkList.innerHTML = '';
    if (entries.length === 0) {
        ewWorkList.innerHTML = '<div class="empty-list-msg">No work experience saved yet.</div>';
        return;
    }
    entries.forEach((e, i) => {
        const row = document.createElement('div');
        row.className = 'entry-row';
        row.innerHTML = `
            <div class="entry-row-info">
                <div class="entry-row-title">${esc(e.jobTitle || 'Untitled Role')}</div>
                <div class="entry-row-sub">${esc(e.companyName || '')}${e.startYear ? ' · ' + e.startYear : ''}</div>
            </div>
            <button class="fill-btn" data-type="work" data-index="${i}">Fill</button>
        `;
        row.querySelector('.fill-btn').addEventListener('click', () => triggerFill('work', e));
        ewWorkList.appendChild(row);
    });
}

function renderEwEdu(entries) {
    ewEduList.innerHTML = '';
    if (entries.length === 0) {
        ewEduList.innerHTML = '<div class="empty-list-msg">No education saved yet.</div>';
        return;
    }
    entries.forEach((e, i) => {
        const row = document.createElement('div');
        row.className = 'entry-row';
        row.innerHTML = `
            <div class="entry-row-info">
                <div class="entry-row-title">${esc(e.school || 'Untitled School')}</div>
                <div class="entry-row-sub">${esc(e.degree || '')}${e.fieldOfStudy ? ' · ' + e.fieldOfStudy : ''}</div>
            </div>
            <button class="fill-btn" data-type="edu" data-index="${i}">Fill</button>
        `;
        row.querySelector('.fill-btn').addEventListener('click', () => triggerFill('edu', e));
        ewEduList.appendChild(row);
    });
}

// ── EDU/WORK: TRIGGER FILL ───────────────────────────────────
async function triggerFill(type, entry) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url || !tab.url.toLowerCase().includes('workday')) {
        ewStatusText.textContent = 'Error: Not on a Workday page!';
        ewStatusText.style.color = '#F87171';
        return;
    }

    setAllFillBtns(true);
    ewStatusText.textContent = 'Starting...';
    ewStatusText.style.color = '#8F8F9C';

    chrome.scripting.executeScript(
        { target: { tabId: tab.id }, files: ['content_edu.js'] },
        () => {
            const action = type === 'work' ? 'fillWork' : 'fillEdu';
            chrome.tabs.sendMessage(tab.id, { action, entry });
        }
    );
}

function setAllFillBtns(disabled) {
    document.querySelectorAll('.fill-btn').forEach(btn => btn.disabled = disabled);
}

// ── MANAGE BUTTON ────────────────────────────────────────────
manageBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('edu_work.html') });
});

// ── UTILS ─────────────────────────────────────────────────────
function esc(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}