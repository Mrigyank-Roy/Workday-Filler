let currentDelay = 1800; // Default Normal

// Elements
const skillsInput = document.getElementById('skillsInput');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const logText = document.getElementById('logText');
const footerLinks = document.getElementById('footerLinks');
const statusDot = document.getElementById('statusDot');

const btnSlow = document.getElementById('btnSlow');
const btnNormal = document.getElementById('btnNormal');
const btnFast = document.getElementById('btnFast');
const configBtns = [btnSlow, btnNormal, btnFast];

// Review Modal Elements
const reviewModal = document.getElementById('reviewModal');
const closeModal = document.getElementById('closeModal');
const modalRateBtn = document.getElementById('modalRateBtn');
const modalCoffeeBtn = document.getElementById('modalCoffeeBtn');

// Helper: Toggle between Links and Status Text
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

// 1. INITIALIZATION
document.addEventListener('DOMContentLoaded', async () => {
    
    // --- CHECK REVIEW POPUP ---
    // Logic: Waits 7 days after install, then repeats every 30 days
    checkReviewPopup();

    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    
    // Check if Workday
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
        if (result.savedDelay) {
            setDelayState(parseInt(result.savedDelay));
        } else {
            setDelayState(1800);
        }
    });
});

// --- FUNCTION: CHECK REVIEW POPUP ---
function checkReviewPopup() {
    chrome.storage.local.get(['nextPromptTime'], (result) => {
        const now = Date.now();
        const ONE_WEEK = 7 * 24 * 60 * 60 * 1000;
        
        if (!result.nextPromptTime) {
            // First install: Schedule for 7 days in the future
            const firstRunDate = now + ONE_WEEK;
            chrome.storage.local.set({ nextPromptTime: firstRunDate });
        } else {
            // Show only if the scheduled date has passed
            if (now > result.nextPromptTime) {
                reviewModal.style.display = 'flex';
            }
        }
    });
}

// --- FUNCTION: DISMISS MODAL ---
function dismissModal() {
    const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
    const nextDate = Date.now() + THIRTY_DAYS;
    
    reviewModal.style.display = 'none';
    // Reschedule for 30 days from now
    chrome.storage.local.set({ nextPromptTime: nextDate });
}

// --- MODAL EVENT LISTENERS ---
closeModal.addEventListener('click', dismissModal);

modalRateBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: "https://roybuilds.vercel.app/Workday_web/workday.html" });
    dismissModal();
});

modalCoffeeBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: "https://www.buymeacoffee.com/mrigyank_roy" });
    dismissModal();
});

// 2. DELAY LOGIC
function setDelayState(val) {
    currentDelay = val;
    configBtns.forEach(b => b.classList.remove('active'));

    if (val === 2200) {
        btnSlow.classList.add('active');
    } else if (val === 1800) {
        btnNormal.classList.add('active');
    } else if (val === 1300) {
        btnFast.classList.add('active');
    }
}

btnSlow.addEventListener('click', () => { setDelayState(2200); saveAll(); });
btnNormal.addEventListener('click', () => { setDelayState(1800); saveAll(); });
btnFast.addEventListener('click', () => { setDelayState(1300); saveAll(); });

// 3. SAVING
skillsInput.addEventListener('input', saveAll);

function saveAll() {
    chrome.storage.local.set({ savedText: skillsInput.value, savedDelay: currentDelay });
}

// 4. START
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

    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
    }, () => {
        chrome.tabs.sendMessage(tab.id, { action: "fillSkills", skills: skills, delay: currentDelay });
    });
});

// 5. STOP
stopBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    chrome.tabs.sendMessage(tab.id, { action: "stopSkills" });
    showStatus("Stopping...", "#F87171");
});

// 6. MESSAGES
chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === 'jobComplete') {
        startBtn.disabled = false;
        startBtn.textContent = "START";
        stopBtn.disabled = true;
        skillsInput.disabled = false;
        
        showStatus("Done", "#10B981");
        
        setTimeout(() => {
            showLinks();
        }, 2000);
    }
    
    if (msg.type === 'log') {
        let displayColor = "#8F8F9C";
        
        if (msg.text.startsWith("Selected:")) {
            displayColor = "#10B981";
        } else if (msg.text.startsWith("Error")) {
            displayColor = "#F87171";
        }
        
        const displayText = msg.text.length > 35 ? msg.text.substring(0, 32) + "..." : msg.text;
        showStatus(displayText, displayColor);
    }
});