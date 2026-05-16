let isProcessRunning = false;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "fillSkills") {
        if (isProcessRunning) return;
        isProcessRunning = true;
        fillSkillsSequence(request.skills, request.delay);
    } 
    else if (request.action === "stopSkills") {
        isProcessRunning = false;
        sendMsg("Stopped by user.");
    }
});

async function fillSkillsSequence(skills, delay) {
    const INPUT_SELECTOR = 'input[data-automation-id="searchBox"]'; 
    const DROPDOWN_ROW_SELECTOR = 'div[data-automation-id="menuItem"]'; 
    const CHECKBOX_SELECTOR = '[data-automation-id="checkbox"]'; 

    const input = document.querySelector(INPUT_SELECTOR);
    if (!input) {
        sendMsg("Error: Search box not found.");
        chrome.runtime.sendMessage({ action: "jobComplete" });
        return;
    }

    for (const skill of skills) {
        if (!isProcessRunning) break;
        sendMsg(`Processing: ${skill}`); // Default Grey text

        try {
            // 1. Reset
            document.body.click(); 
            await sleep(200);
            
            input.focus();
            input.click();
            document.execCommand('selectAll');
            document.execCommand('delete');
            await sleep(100);

            // 2. Type
            document.execCommand('insertText', false, skill);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            
            // 3. Enter
            ['keydown', 'keypress', 'keyup'].forEach(type => {
                input.dispatchEvent(new KeyboardEvent(type, {
                    key: 'Enter', code: 'Enter', keyCode: 13, which: 13, 
                    bubbles: true, cancelable: true
                }));
            });

            await sleep(delay);
            if (!isProcessRunning) break;

            // 4. Find Match
            const allRows = document.querySelectorAll(DROPDOWN_ROW_SELECTOR);
            let matchFound = false;

            for (const row of allRows) {
                if (row.offsetParent === null) continue;

                if (row.innerText.toLowerCase().includes(skill.toLowerCase())) {
                    const checkbox = row.querySelector(CHECKBOX_SELECTOR);
                    if (checkbox) {
                        row.style.backgroundColor = "#dcfce7"; 
                        checkbox.click();
                        
                        // Safety click sequence
                        checkbox.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
                        checkbox.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
                        
                        // *** NEW: Send "Selected" message ***
                        sendMsg(`Selected: ${skill}`);
                        
                        matchFound = true;
                        break; 
                    }
                }
            }

            if (!matchFound) {
                // Optional: Log not found
            }

            await sleep(delay);
            if (document.activeElement) document.activeElement.blur();

        } catch (err) {
            console.error(err);
        }
    }

    isProcessRunning = false;
    chrome.runtime.sendMessage({ action: "jobComplete" });
}

function sendMsg(text) {
    chrome.runtime.sendMessage({ type: 'log', text: text });
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}