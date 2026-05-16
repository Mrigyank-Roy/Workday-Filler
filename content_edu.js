// content_edu.js — Workday Education & Work Experience Auto-Filler

let isEduProcessRunning = false;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "fillWork") {
        if (isEduProcessRunning) return;
        isEduProcessRunning = true;
        fillWorkExperience(request.entry);
    }
    else if (request.action === "fillEdu") {
        if (isEduProcessRunning) return;
        isEduProcessRunning = true;
        fillEducation(request.entry);
    }
    else if (request.action === "stopEdu") {
        isEduProcessRunning = false;
        sendEduMsg("Stopped by user.");
    }
});

// ─────────────────────────────────────────────────────────────
// WORK EXPERIENCE FILLER
// ─────────────────────────────────────────────────────────────
async function fillWorkExperience(entry) {
    try {
        sendEduMsg("Looking for Work Experience section...");

        const addBtn = findSectionAddButton('work experience');
        if (!addBtn) {
            sendEduMsg("Error: Work Experience 'Add' button not found.");
            return done();
        }

        addBtn.click();
        await sleep(1500);
        if (!isEduProcessRunning) return done();

        const form = getLastForm('workExperience');
        if (!form) { sendEduMsg("Error: Work form did not open."); return done(); }

        // Only fill fields that exist on this page
        if (entry.jobTitle    && fieldExists(form, 'input[name="jobTitle"]'))
            await fillTextField(form, 'jobTitle', entry.jobTitle, "Filling Job Title...");

        if (entry.companyName && fieldExists(form, 'input[name="companyName"]'))
            await fillTextField(form, 'companyName', entry.companyName, "Filling Company...");

        if (entry.location    && fieldExists(form, 'input[name="location"]'))
            await fillTextField(form, 'location', entry.location, "Filling Location...");

        if (entry.currentlyWorkHere) {
            const cb = form.querySelector('input[name="currentlyWorkHere"]');
            if (cb && !cb.checked) { cb.click(); await sleep(500); }
        }

        if (entry.startMonth && entry.startYear && fieldExists(form, '[data-automation-id="formField-startDate"]'))
            await fillWorkDate(form, 'startDate', entry.startMonth, entry.startYear, "Filling Start Date...");

        if (!entry.currentlyWorkHere && entry.endMonth && entry.endYear && fieldExists(form, '[data-automation-id="formField-endDate"]'))
            await fillWorkDate(form, 'endDate', entry.endMonth, entry.endYear, "Filling End Date...");

        if (entry.roleDescription) {
            const textarea = form.querySelector('textarea[id*="roleDescription"]');
            if (textarea) {
                sendEduMsg("Filling Role Description...");
                setNativeValue(textarea, entry.roleDescription);
                textarea.dispatchEvent(new Event('input',  { bubbles: true }));
                textarea.dispatchEvent(new Event('change', { bubbles: true }));
                await sleep(300);
            }
        }

        sendEduMsg("✓ Work Experience filled!");
    } catch (err) {
        sendEduMsg("Error: " + err.message);
        console.error(err);
    }
    done();
}

// ─────────────────────────────────────────────────────────────
// EDUCATION FILLER
// ─────────────────────────────────────────────────────────────
async function fillEducation(entry) {
    try {
        sendEduMsg("Looking for Education section...");

        const addBtn = findSectionAddButton('education');
        if (!addBtn) {
            sendEduMsg("Error: Education 'Add' button not found.");
            return done();
        }

        addBtn.click();
        await sleep(1500);
        if (!isEduProcessRunning) return done();

        const form = getLastForm('education');
        if (!form) { sendEduMsg("Error: Education form did not open."); return done(); }

        // ── School field: two variants across Workday portals ──
        // Variant A: plain text input  → name="schoolName"
        // Variant B: search typeahead  → data-automation-id="searchBox" inside formField-school
        if (entry.school) {
            const plainInput = form.querySelector('input[name="schoolName"]');
            const searchBox  = form.querySelector('[data-automation-id="formField-school"] input[data-automation-id="searchBox"]')
                            || form.querySelector('[data-automation-id="formField-school"] input');

            if (plainInput) {
                // Variant A — just fill like a normal text field
                sendEduMsg("Filling School...");
                setNativeValue(plainInput, entry.school);
                plainInput.dispatchEvent(new Event('input',  { bubbles: true }));
                plainInput.dispatchEvent(new Event('change', { bubbles: true }));
                await sleep(300);
            } else if (searchBox) {
                // Variant B — type, wait for dropdown, click matching result
                sendEduMsg("Filling School...");
                await fillSearchDropdown(searchBox, entry.school);
                await sleep(600);
            }
        }

        // ── Degree dropdown ──
        if (entry.degree && entry.degree !== 'Select One' && fieldExists(form, 'button[name="degree"]')) {
            sendEduMsg("Filling Degree...");
            await fillDegreeDropdown(form, entry.degree);
            await sleep(500);
        }

        // ── Field of Study: search typeahead ──
        if (entry.fieldOfStudy) {
            const fosInput = form.querySelector('[data-automation-id="formField-fieldOfStudy"] input');
            if (fosInput) {
                sendEduMsg("Filling Field of Study...");
                await fillSearchDropdown(fosInput, entry.fieldOfStudy);
                await sleep(600);
            }
        }

        // ── GPA / gradeAverage ──
        if (entry.gpa && fieldExists(form, 'input[name="gradeAverage"]')) {
            sendEduMsg("Filling GPA...");
            const gpaInput = form.querySelector('input[name="gradeAverage"]');
            setNativeValue(gpaInput, entry.gpa);
            gpaInput.dispatchEvent(new Event('input',  { bubbles: true }));
            gpaInput.dispatchEvent(new Event('change', { bubbles: true }));
            await sleep(300);
        }

        // ── From Year (firstYearAttended) — year only, no month ──
        if (entry.startYear && fieldExists(form, '[data-automation-id="formField-firstYearAttended"]')) {
            sendEduMsg("Filling From Year...");
            await fillYearOnlyField(form, 'firstYearAttended', entry.startYear);
            await sleep(400);
        }

        // ── To Year (lastYearAttended) — year only, no month ──
        if (entry.endYear && fieldExists(form, '[data-automation-id="formField-lastYearAttended"]')) {
            sendEduMsg("Filling To Year...");
            await fillYearOnlyField(form, 'lastYearAttended', entry.endYear);
            await sleep(400);
        }

        sendEduMsg("✓ Education filled!");
    } catch (err) {
        sendEduMsg("Error: " + err.message);
        console.error(err);
    }
    done();
}

// ─────────────────────────────────────────────────────────────
// HELPER: Check if a field exists in the form (smart fill)
// ─────────────────────────────────────────────────────────────
function fieldExists(form, selector) {
    return !!form.querySelector(selector);
}

// ─────────────────────────────────────────────────────────────
// HELPER: Find the section "Add" / "Add Another" button
// ─────────────────────────────────────────────────────────────
function findSectionAddButton(sectionName) {
    const groups = document.querySelectorAll('[role="group"]');
    for (const group of groups) {
        const heading = group.querySelector('h4');
        if (heading && heading.textContent.trim().toLowerCase().includes(sectionName)) {
            const buttons = group.querySelectorAll('button');
            for (const btn of buttons) {
                const text = btn.textContent.trim();
                if ((text === 'Add' || text === 'Add Another') && btn.offsetParent !== null) {
                    return btn;
                }
            }
        }
    }
    return null;
}

// ─────────────────────────────────────────────────────────────
// HELPER: Get last form panel for a section
// ─────────────────────────────────────────────────────────────
function getLastForm(prefix) {
    const forms = document.querySelectorAll(`[data-fkit-id*="${prefix}-"][data-fkit-id$="--null"]`);
    if (forms.length === 0) return null;
    return forms[forms.length - 1];
}

// ─────────────────────────────────────────────────────────────
// HELPER: Fill plain text input by name
// ─────────────────────────────────────────────────────────────
async function fillTextField(form, fieldName, value, logMsg) {
    if (!value) return;
    sendEduMsg(logMsg || `Filling ${fieldName}...`);
    const input = form.querySelector(`input[name="${fieldName}"]`);
    if (!input) return;
    input.focus();
    await sleep(100);
    setNativeValue(input, value);
    input.dispatchEvent(new Event('input',  { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(200);
}

// ─────────────────────────────────────────────────────────────
// HELPER: Fill Work Experience date (MM + YYYY spinbuttons)
// ─────────────────────────────────────────────────────────────
async function fillWorkDate(form, fieldId, month, year, logMsg) {
    sendEduMsg(logMsg || `Filling ${fieldId}...`);
    const wrapper    = form.querySelector(`[data-automation-id="formField-${fieldId}"]`);
    if (!wrapper) return;

    const monthInput = wrapper.querySelector('[data-automation-id="dateSectionMonth-input"]');
    const yearInput  = wrapper.querySelector('[data-automation-id="dateSectionYear-input"]');

    if (monthInput) {
        monthInput.focus();
        await sleep(150);
        setNativeValue(monthInput, String(parseInt(month)));
        monthInput.dispatchEvent(new Event('input',  { bubbles: true }));
        monthInput.dispatchEvent(new Event('change', { bubbles: true }));
        fireKeyEvents(monthInput, String(parseInt(month)));
        await sleep(300);
    }

    if (yearInput) {
        yearInput.focus();
        await sleep(150);
        setNativeValue(yearInput, String(year));
        yearInput.dispatchEvent(new Event('input',  { bubbles: true }));
        yearInput.dispatchEvent(new Event('change', { bubbles: true }));
        fireKeyEvents(yearInput, String(year));
        await sleep(300);
    }
}

// ─────────────────────────────────────────────────────────────
// HELPER: Fill Education year-only date field (YYYY spinbutton only)
// ─────────────────────────────────────────────────────────────
async function fillYearOnlyField(form, fieldId, year) {
    const wrapper   = form.querySelector(`[data-automation-id="formField-${fieldId}"]`);
    if (!wrapper) return;
    const yearInput = wrapper.querySelector('[data-automation-id="dateSectionYear-input"]');
    if (!yearInput) return;

    yearInput.focus();
    await sleep(150);
    setNativeValue(yearInput, String(year));
    yearInput.dispatchEvent(new Event('input',  { bubbles: true }));
    yearInput.dispatchEvent(new Event('change', { bubbles: true }));
    fireKeyEvents(yearInput, String(year));
    await sleep(300);
}

// ─────────────────────────────────────────────────────────────
// HELPER: Fill a search typeahead — TYPE → ENTER → WAIT → CLICK FIRST RESULT
// Flow confirmed by user: type value, press Enter to trigger search,
// wait for results list, then click the first visible item.
// ─────────────────────────────────────────────────────────────
async function fillSearchDropdown(input, value) {
    // Step 1: Focus and clear
    input.focus();
    input.click();
    await sleep(150);
    document.execCommand('selectAll', false, null);
    document.execCommand('delete', false, null);
    await sleep(100);

    // Step 2: Type the value
    for (const char of value) {
        document.execCommand('insertText', false, char);
        await sleep(50);
    }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(300);

    // Step 3: Press Enter to trigger the search
    input.dispatchEvent(new KeyboardEvent('keydown',  { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
    input.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));
    input.dispatchEvent(new KeyboardEvent('keyup',    { key: 'Enter', keyCode: 13, bubbles: true, cancelable: true }));

    // Step 4: Wait 800ms after Enter before checking for results
    await sleep(800);

    // Then retry every 600ms for up to 10 seconds until results appear
    const selectors = [
        '[data-automation-id="menuItem"]',
        '[role="option"]',
        'li[role="option"]',
    ];

    let firstItem = null;
    for (let attempt = 0; attempt < 17; attempt++) {
        await sleep(600);
        for (const selector of selectors) {
            const items = document.querySelectorAll(selector);
            for (const item of items) {
                if (item.offsetParent === null) continue; // skip hidden
                firstItem = item;
                break;
            }
            if (firstItem) break;
        }
        if (firstItem) break;
    }

    // Step 5: Click the first visible result
    if (firstItem) {
        firstItem.click();
        await sleep(600);
    }
}

// ─────────────────────────────────────────────────────────────
// HELPER: Fill Degree dropdown (listbox button)
// ─────────────────────────────────────────────────────────────
async function fillDegreeDropdown(form, degreeValue) {
    const degreeBtn = form.querySelector('button[name="degree"]');
    if (!degreeBtn) return;

    degreeBtn.click();
    await sleep(800);

    const listbox = document.querySelector('[role="listbox"]');
    if (!listbox) { document.body.click(); return; }

    const options = listbox.querySelectorAll('[role="option"], li');
    const target  = degreeValue.toLowerCase();

    // Try to match degree name — Workday uses short labels like "Bachelors", "Masters"
    const degreeAliases = {
        "bachelor": ["bachelor", "bachelors", "b.tech", "b.e", "undergraduate"],
        "master":   ["master",   "masters",   "m.tech", "m.e", "postgraduate"],
        "doctor":   ["doctor",   "phd",       "doctoral"],
        "associate":["associate"],
        "high school": ["high school", "diploma", "secondary"],
        "certificate": ["certificate"],
    };

    let clicked = false;
    for (const opt of options) {
        const optText = opt.textContent.trim().toLowerCase();
        // Direct partial match
        if (optText.includes(target.substring(0, 6)) || target.includes(optText.substring(0, 6))) {
            opt.click();
            clicked = true;
            await sleep(400);
            break;
        }
        // Alias match
        for (const [key, aliases] of Object.entries(degreeAliases)) {
            if (aliases.some(a => target.includes(a)) && optText.includes(key)) {
                opt.click();
                clicked = true;
                await sleep(400);
                break;
            }
        }
        if (clicked) break;
    }

    if (!clicked) document.body.click();
}

// ─────────────────────────────────────────────────────────────
// UTIL: Set value on React-controlled input
// ─────────────────────────────────────────────────────────────
function setNativeValue(el, value) {
    const proto = el.tagName === 'TEXTAREA'
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    nativeSetter.call(el, value);
}

// ─────────────────────────────────────────────────────────────
// UTIL: Fire keyboard events for each character (for spinbuttons)
// ─────────────────────────────────────────────────────────────
function fireKeyEvents(el, value) {
    for (const char of value) {
        const kc = char.charCodeAt(0);
        ['keydown', 'keypress', 'keyup'].forEach(type => {
            el.dispatchEvent(new KeyboardEvent(type, {
                key: char, code: `Digit${char}`, keyCode: kc, which: kc,
                bubbles: true, cancelable: true
            }));
        });
    }
}

// ─────────────────────────────────────────────────────────────
// UTILS
// ─────────────────────────────────────────────────────────────
function done() {
    isEduProcessRunning = false;
    chrome.runtime.sendMessage({ action: "eduJobComplete" });
}

function sendEduMsg(text) {
    chrome.runtime.sendMessage({ type: 'eduLog', text });
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}