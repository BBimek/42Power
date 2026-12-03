// CarAutomotive Management Simulator
// Mission state is kept in one object so future missions can build on past decisions.

const $ = (id) => document.getElementById(id);

const welcomeScreen = $("welcome-screen");
const missionScreen = $("mission-screen");
const resultScreen = $("result-screen");

const DECISION_TIME = 30;
const SHIFT_START = 7 * 60 + 15;
const PRODUCTION_DEADLINE = 7 * 60 + 30;

const gameState = {
    playerName: "",
    currentMission: 1,
    currentTime: 6 * 60 + 40,
    reputation: 50,
    contacts: [],
    warnings: 0,
    productionImpact: [],
    activityLog: [],
    arrivedOnTime: false,
    mission2Outcome: null
};

let currentStepIndex = 0;
let activeSteps = [];
let timerInterval = null;
let decisionStartedAt = 0;
let decisionLocked = false;
let storyCallback = null;

const morningSteps = [
    {
        label: "BREAKFAST",
        title: "Are you hungry?",
        description: "You have time for a quick breakfast. What do you decide?",
        options: [
            { text: "Have breakfast (10 min)", minutes: 10, log: "Had breakfast (+10 min)." },
            { text: "Skip breakfast", minutes: 0, log: "Skipped breakfast." }
        ]
    },
    {
        label: "MORNING ROUTINE",
        title: "Time to get ready!",
        description: "Would you like to take a shower before work?",
        options: [
            { text: "Take a shower (10 min)", minutes: 10, log: "Took a shower (+10 min)." },
            { text: "Skip the shower", minutes: 0, log: "Skipped the shower." }
        ]
    },
    {
        label: "COFFEE BREAK",
        title: "Need some caffeine?",
        description: "Would you like to make yourself a coffee?",
        options: [
            { text: "Make coffee (5 min)", minutes: 5, log: "Made coffee (+5 min)." },
            { text: "No coffee today", minutes: 0, log: "Skipped coffee." }
        ]
    },
    {
        label: "TRANSPORT",
        title: "How will you get to work?",
        description: "Your shift starts at 7:15 AM. Choose wisely!",
        options: [
            { text: "Take a Bolt (10 min)", minutes: 10, transport: "bolt", log: "Took a Bolt to work (+10 min)." },
            { text: "Take the bus (30 min)", minutes: 30, transport: "bus", log: "Took the bus to work (+30 min)." }
        ]
    }
];

function formatTime(totalMinutes) {
    const safeMinutes = Math.max(0, totalMinutes);
    const hours = Math.floor(safeMinutes / 60);
    const minutes = safeMinutes % 60;
    const period = hours >= 12 ? "PM" : "AM";
    const displayHours = hours % 12 || 12;
    return `${String(displayHours).padStart(2, "0")}:${String(minutes).padStart(2, "0")} ${period}`;
}

function updateStatus(deadline) {
    $("game-clock").textContent = formatTime(gameState.currentTime);
    $("deadline-display").textContent = formatTime(deadline);
    const difference = deadline - gameState.currentTime;
    $("time-left").textContent = difference >= 0
        ? `${difference} MIN`
        : `${Math.abs(difference)} MIN LATE`;
    $("reputation").textContent = `${gameState.reputation}/100`;
}

function changeReputation(amount) {
    gameState.reputation = Math.max(0, Math.min(100, gameState.reputation + amount));
    $("reputation").textContent = `${gameState.reputation}/100`;
}

function addLog(message) {
    gameState.activityLog.push(message);
    renderLog();
}

function renderLog() {
    const container = $("activity-log");
    container.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "ACTIVITY LOG";
    container.appendChild(heading);

    if (gameState.activityLog.length === 0) {
        const empty = document.createElement("p");
        empty.textContent = "No decisions made yet.";
        container.appendChild(empty);
        return;
    }

    gameState.activityLog.forEach((entry) => {
        const paragraph = document.createElement("p");
        paragraph.textContent = entry;
        container.appendChild(paragraph);
    });
}

function showMissionHeader(number, eyebrow, heading, intro, deadline) {
    $("mission-number").textContent = `MISSION ${String(number).padStart(2, "0")}`;
    $("mission-eyebrow").textContent = eyebrow;
    $("mission-heading").textContent = heading;
    $("mission-intro").textContent = intro;
    updateStatus(deadline);
}

function showMissionScreen() {
    welcomeScreen.classList.add("hidden");
    resultScreen.classList.add("hidden");
    missionScreen.classList.remove("hidden");
    $("display-name").textContent = gameState.playerName;
    $("story-panel").classList.add("hidden");
    $("decision-panel")?.classList.remove("hidden");
}

$("start-button").addEventListener("click", () => {
    const name = $("player-name").value.trim();
    if (!name) {
        alert("Please enter your name first!");
        $("player-name").focus();
        return;
    }

    gameState.playerName = name;
    gameState.currentMission = 1;
    gameState.currentTime = 6 * 60 + 40;
    gameState.reputation = 50;
    gameState.contacts = [];
    gameState.warnings = 0;
    gameState.productionImpact = [];
    gameState.activityLog = [];
    gameState.mission2Outcome = null;

    startMissionOne();
});

function startMissionOne() {
    gameState.currentMission = 1;
    currentStepIndex = 0;
    activeSteps = morningSteps;
    gameState.activityLog = [];

    showMissionScreen();
    showMissionHeader(
        1,
        "YOUR FIRST DAY AT WORK",
        "DON'T BE LATE!",
        "Your shift starts at 7:15 AM. You woke up at 6:40 AM.",
        SHIFT_START
    );
    renderLog();
    showDecision();
}

function showDecision() {
    if (currentStepIndex >= activeSteps.length) {
        clearInterval(timerInterval);
        if (gameState.currentMission === 1) {
            finishMissionOne();
        } else {
            finishMissionTwo();
        }
        return;
    }

    const step = activeSteps[currentStepIndex];
    $("step-label").textContent = step.label;
    $("decision-title").textContent = step.title;
    $("decision-description").textContent = step.description;
    $("decision-options").replaceChildren();
    $("story-panel").classList.add("hidden");
    decisionLocked = false;

    step.options.forEach((option) => {
        const button = document.createElement("button");
        button.className = "option-button";
        button.textContent = option.text;
        button.addEventListener("click", () => makeDecision(option));
        $("decision-options").appendChild(button);
    });

    startDecisionTimer();
}

function startDecisionTimer() {
    clearInterval(timerInterval);
    decisionStartedAt = Date.now();
    $("countdown").textContent = DECISION_TIME;
    $("timer-progress").style.width = "100%";
    $("timer-progress").style.background = "var(--accent)";

    timerInterval = setInterval(() => {
        const elapsed = (Date.now() - decisionStartedAt) / 1000;
        const remaining = Math.max(0, DECISION_TIME - elapsed);
        $("countdown").textContent = Math.ceil(remaining);
        $("timer-progress").style.width = `${(remaining / DECISION_TIME) * 100}%`;

        if (remaining <= 5) {
            $("timer-progress").style.background = "var(--danger)";
        }
        if (remaining <= 0) {
            clearInterval(timerInterval);
            const step = activeSteps[currentStepIndex];
            makeDecision(step.options[step.options.length - 1], true);
        }
    }, 100);
}

function makeDecision(option, timedOut = false) {
    if (decisionLocked) return;
    decisionLocked = true;
    clearInterval(timerInterval);

    gameState.currentTime += option.minutes || 0;

    const timeoutNote = timedOut ? " (Automatic choice: time expired)" : "";
    addLog(`${option.log || option.text}${timeoutNote}`);

    if (gameState.currentMission === 1 && option.transport === "bolt") {
        if (!gameState.contacts.includes("Vasil — Bolt driver")) {
            gameState.contacts.push("Vasil — Bolt driver");
        }
        addLog("You met Vasil, a Bolt driver, and saved his phone number.");
        addLog("You may be able to contact him if the factory needs help finding staff.");
    }

    $("decision-options").querySelectorAll("button").forEach((button) => {
        button.disabled = true;
    });

    updateStatus(gameState.currentMission === 1 ? SHIFT_START : PRODUCTION_DEADLINE);

    if (gameState.currentMission === 2) {
        if (option.action === "call") {
            changeReputation(2);
            setTimeout(showVasilResponse, 450);
            return;
        }

        if (option.action === "internal") {
            activeSteps = [
                {
                    label: "PRODUCTION PLAN",
                    title: "Choose an internal solution.",
                    description: "One operator is missing. How will you protect the production schedule?",
                    options: [
                        {
                            text: "Reassign a trained operator (5 min)",
                            minutes: 5,
                            action: "reassign",
                            log: "Reassigned a trained operator from another workstation."
                        },
                        {
                            text: "Start one operator short",
                            minutes: 0,
                            action: "short",
                            log: "Started production with one operator missing."
                        }
                    ]
                }
            ];
            currentStepIndex = 0;
            setTimeout(showDecision, 450);
            return;
        }

        if (["wait", "reassign", "short", "agency"].includes(option.action)) {
            gameState.mission2Outcome = option.action;
            currentStepIndex += 1;
            setTimeout(showDecision, 450);
            return;
        }
    }

    currentStepIndex += 1;
    setTimeout(showDecision, 450);
}

function showResult({ eyebrow, title, message, arrival, status, impact, continueLabel }) {
    clearInterval(timerInterval);
    missionScreen.classList.add("hidden");
    welcomeScreen.classList.add("hidden");
    resultScreen.classList.remove("hidden");

    $("result-eyebrow").textContent = eyebrow;
    $("result-title").textContent = title;
    $("result-message").textContent = message;
    $("result-name").textContent = gameState.playerName;
    $("result-arrival").textContent = arrival;
    $("result-status").textContent = status;
    $("result-reputation").textContent = `${gameState.reputation}/100`;
    $("result-contacts").textContent = gameState.contacts.length
        ? gameState.contacts.join(", ")
        : "No contacts saved";
    $("result-impact").textContent = impact;
    $("continue-button").textContent = continueLabel;
}

function finishMissionOne() {
    gameState.arrivedOnTime = gameState.currentTime <= SHIFT_START;

    if (gameState.arrivedOnTime) {
        changeReputation(10);
        showResult({
            eyebrow: "MISSION 01 · COMPLETED",
            title: "WELL DONE, MANAGER!",
            message: "You arrived before your shift started. Your first day begins with a good impression.",
            arrival: formatTime(gameState.currentTime),
            status: "ON TIME",
            impact: "Positive first impression (+10 reputation)",
            continueLabel: "CONTINUE TO MISSION 02 →"
        });
        $("result-status").className = "success";
    } else {
        changeReputation(-15);
        gameState.warnings += 1;
        showResult({
            eyebrow: "MISSION 01 · COMPLETED",
            title: "NOT A GREAT START...",
            message: "You arrived late on your first day. Your supervisor has issued an official warning.",
            arrival: formatTime(gameState.currentTime),
            status: "WARNING RECEIVED",
            impact: "Late arrival and one official warning (-15 reputation)",
            continueLabel: "CONTINUE TO MISSION 02 →"
        });
        $("result-status").className = "warning";
    }
}

$("continue-button").addEventListener("click", () => {
    if (gameState.currentMission === 1) {
        startMissionTwo();
    } else {
        showFinalCampaignScreen();
    }
});

function startMissionTwo() {
    gameState.currentMission = 2;
    currentStepIndex = 0;
    gameState.activityLog = [];

    // Production is scheduled for 07:30. The manager cannot travel back in time.
    gameState.currentTime = Math.max(gameState.currentTime, SHIFT_START);

    showMissionScreen();
    showMissionHeader(
        2,
        "THE MORNING SHIFT",
        "THE MISSING EMPLOYEE",
        "One operator has failed to show up. Production is scheduled to start at 7:30 AM.",
        PRODUCTION_DEADLINE
    );

    addLog("You arrive at the workshop and check the shift attendance.");
    addLog("One assembly-line operator is absent. The production line is short-staffed.");

    const hasVasil = gameState.contacts.includes("Vasil — Bolt driver");

    if (hasVasil) {
        activeSteps = [
            {
                label: "URGENT STAFFING",
                title: "You remember Vasil.",
                description: "You saved his number during your Bolt ride. What do you do?",
                options: [
                    {
                        text: "Call Vasil (3 min)",
                        minutes: 3,
                        action: "call",
                        log: "Called Vasil to ask for help finding a replacement."
                    },
                    {
                        text: "Handle the problem internally",
                        minutes: 0,
                        action: "internal",
                        log: "Decided to handle the staffing shortage internally."
                    }
                ]
            }
        ];
    } else {
        activeSteps = [
            {
                label: "URGENT STAFFING",
                title: "You need a replacement.",
                description: "You do not have Vasil's contact. How will you deal with the missing operator?",
                options: [
                    {
                        text: "Ask the staffing agency (45 min)",
                        minutes: 45,
                        action: "agency",
                        log: "Contacted the staffing agency. A replacement will take time to arrive."
                    },
                    {
                        text: "Reassign a trained operator (5 min)",
                        minutes: 5,
                        action: "reassign",
                        log: "Started arranging an internal reassignment."
                    },
                    {
                        text: "Start one operator short",
                        minutes: 0,
                        action: "short",
                        log: "Decided to start production with one operator missing."
                    }
                ]
            }
        ];
    }

    renderLog();
    showDecision();
}

// After the call, Vasil explains that he cannot leave his driving shift.
// He knows Petr, a former automotive assembly worker, who may be available.
function showVasilResponse() {
    $("decision-options").replaceChildren();
    $("decision-panel").classList.add("hidden");
    $("story-panel").classList.remove("hidden");
    $("story-text").textContent =
        "Vasil answers. He cannot leave his driving shift, but he knows Petr, " +
        "a former automotive assembly worker. Petr may be able to come to the factory, " +
        "but it will take him about 25 minutes to get there.";
    addLog("Vasil cannot come himself. He recommends Petr, a former assembly worker, who can arrive in about 25 minutes.");

    storyCallback = () => {
        $("story-panel").classList.add("hidden");
        $("decision-panel").classList.remove("hidden");
        activeSteps = [
            {
                label: "PRODUCTION PLAN",
                title: "How will you cover the empty workstation?",
                description: "Production is due to start at 7:30 AM. Choose the best operational response.",
                options: [
                    {
                        text: "Wait for Petr (25 min)",
                        minutes: 25,
                        action: "wait",
                        log: "Waited for Petr to arrive. The production start was delayed."
                    },
                    {
                        text: "Reassign a trained operator (5 min)",
                        minutes: 5,
                        action: "reassign",
                        log: "Reassigned a trained operator from another workstation."
                    },
                    {
                        text: "Start one operator short",
                        minutes: 0,
                        action: "short",
                        log: "Started production with one operator missing."
                    }
                ]
            }
        ];
        currentStepIndex = 0;
        showDecision();
    };
}

$("story-continue").addEventListener("click", () => {
    if (storyCallback) {
        const callback = storyCallback;
        storyCallback = null;
        callback();
    }
});


function finishMissionTwo() {
    // The final decision is stored on the last log entry's associated action.
    const finalStep = activeSteps[activeSteps.length - 1];
    const chosenText = gameState.activityLog[gameState.activityLog.length - 1] || "";
    let outcome = "short";

    if (chosenText.toLowerCase().includes("petr") || chosenText.toLowerCase().includes("waited")) {
        outcome = "wait";
    } else if (chosenText.toLowerCase().includes("reassigned")) {
        outcome = "reassign";
    } else if (chosenText.toLowerCase().includes("staffing agency")) {
        outcome = "agency";
    } else if (chosenText.toLowerCase().includes("started production")) {
        outcome = "short";
    }

    // The action is captured directly from the selected option.
    outcome = gameState.mission2Outcome || outcome;

    let status;
    let impact;
    let message;
    let reputationChange = 0;

    if (outcome === "wait") {
        status = "PRODUCTION DELAYED";
        const delay = Math.max(0, gameState.currentTime - PRODUCTION_DEADLINE);
        impact = delay > 0
            ? `Petr arrives, but production starts ${delay} minutes late.`
            : "Petr arrives before the production deadline.";
        message = "You chose to wait for Petr. The line gets a qualified operator, but the production start may be delayed.";
        reputationChange = -5;
    } else if (outcome === "reassign") {
        status = "PRODUCTION STARTED";
        impact = "The line starts on time; another workstation loses one trained operator.";
        message = "You reassigned a trained operator. Production can start, but another workstation will need to adjust.";
        reputationChange = 5;
    } else if (outcome === "agency") {
        status = "MAJOR DELAY";
        impact = "The staffing agency needs 45 minutes to provide a replacement.";
        message = "You contacted the staffing agency. It is a safe long-term option, but too slow for today's production start.";
        reputationChange = -10;
    } else {
        status = "OPERATIONAL RISK";
        impact = "Production starts short-staffed. Workload and quality risks increase.";
        message = "You started production without a replacement. The schedule is protected, but the remaining team is under pressure.";
        reputationChange = -10;
    }

    changeReputation(reputationChange);
    gameState.mission2Outcome = outcome;
    gameState.productionImpact.push(impact);
    addLog(`Mission outcome: ${status}. Reputation change: ${reputationChange >= 0 ? "+" : ""}${reputationChange}.`);

    showResult({
        eyebrow: "MISSION 02 · COMPLETED",
        title: outcome === "reassign" ? "A MANAGER'S DECISION" : "DECISION RECORDED",
        message,
        arrival: formatTime(gameState.currentTime),
        status,
        impact: `${impact} (${reputationChange >= 0 ? "+" : ""}${reputationChange} reputation)`,
        continueLabel: "FINISH DAY →"
    });

    $("result-status").className = outcome === "reassign" ? "success" : "warning";
}


function showFinalCampaignScreen() {
    resultScreen.classList.remove("hidden");
    $("result-eyebrow").textContent = "END OF CURRENT DEMO";
    $("result-title").textContent = "SHIFT ONE COMPLETE";
    $("result-message").textContent =
        "You have completed the first two missions. Your decisions will shape the next stage of your management career.";
    $("result-status").textContent = "DEMO COMPLETED";
    $("result-status").className = "success";
    $("result-arrival").textContent = formatTime(gameState.currentTime);
    $("result-reputation").textContent = `${gameState.reputation}/100`;
    $("result-impact").textContent = gameState.productionImpact.join(" ");
    $("continue-button").classList.add("hidden");
}

$("restart-button").addEventListener("click", () => {
    clearInterval(timerInterval);
    gameState.playerName = "";
    gameState.currentMission = 1;
    gameState.currentTime = 6 * 60 + 40;
    gameState.reputation = 50;
    gameState.contacts = [];
    gameState.warnings = 0;
    gameState.productionImpact = [];
    gameState.activityLog = [];
    gameState.mission2Outcome = null;

    $("continue-button").classList.remove("hidden");
    $("result-status").className = "";
    $("player-name").value = "";
    resultScreen.classList.add("hidden");
    welcomeScreen.classList.remove("hidden");
    $("player-name").focus();
});
