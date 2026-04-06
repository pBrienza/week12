/**
 * Tone.js Step Sequencer
 *
 * Overview:
 * This file implements a browser-based step sequencer using Tone.js.
 * The system is organized into several conceptual layers:
 *
 * 1. Data Model
 *    - pitches: array of note names (rows)
 *    - steps: number of time steps (columns)
 *    - gridState: 2D boolean matrix [row][col]
 *
 * 2. Audio Engine
 *    - Tone.PolySynth used for polyphonic playback
 *
 * 3. Transport / Clock
 *    - setTimeout-based scheduler for flexible BPM updates
 *    - currentStep tracks playback position
 *
 * 4. View (DOM)
 *    - Grid is dynamically constructed
 *    - classList used to reflect state visually
 *
 * 5. Controller (Events)
 *    - User interactions update state and trigger rendering
 *
 * Architectural Principle:
 * State (gridState) is the source of truth.
 * UI is always derived from state, not the other way around.
 */
// --- DATA MODEL ---
// List of pitches (top to bottom) displayed in the sequencer grid
const pitches = [
    "C5", "B4", "A#4", "A4", "G#4", "G4", "F#4",
    "F4", "E4", "D#4", "D4", "C#4", "C4"
];

// Number of steps in the sequencer (16th-note grid)
const steps = 16;
// 2D array storing active/inactive state for each cell [row][col]
const gridState = pitches.map(function () {
    return Array(steps).fill(false);
});

const sampleMap = {
    "Piano" : {
        "C4": "./samples/Piano/C4.wav",
        "C#4": "./samples/Piano/Cs4.wav",
        "D4": "./samples/Piano/D4.wav",
        "D#4": "./samples/Piano/Ds4.wav",
        "E4": "./samples/Piano/E4.wav",
        "F4": "./samples/Piano/F4.wav",
        "F#4": "./samples/Piano/Fs4.wav",
        "G4": "./samples/Piano/G4.wav",
        "G#4": "./samples/Piano/Gs4.wav",
        "A4": "./samples/Piano/A4.wav",
        "A#4": "./samples/Piano/As4.wav",
        "B4": "./samples/Piano/B4.wav",
        "C5": "./samples/Piano/C5.wav"
    },
    "Violin Pizzicato" : {
        "C4": "./samples/Violin Pizzicato/C4.wav",
        "C#4": "./samples/Violin Pizzicato/Cs4.wav",
        "D4": "./samples/Violin Pizzicato/D4.wav",
        "D#4": "./samples/Violin Pizzicato/Ds4.wav",
        "E4": "./samples/Violin Pizzicato/E4.wav",
        "F4": "./samples/Violin Pizzicato/F4.wav",
        "F#4": "./samples/Violin Pizzicato/Fs4.wav",
        "G4": "./samples/Violin Pizzicato/G4.wav",
        "G#4": "./samples/Violin Pizzicato/Gs4.wav",
        "A4": "./samples/Violin Pizzicato/A4.wav",
        "A#4": "./samples/Violin Pizzicato/As4.wav",
        "B4": "./samples/Violin Pizzicato/B4.wav",
        "C5": "./samples/Violin Pizzicato/C5.wav"
    },

};

// --- AUDIO ENGINE ---
// Polyphonic synth used to play notes
 let synth = new Tone.Sampler({
    urls: sampleMap.Piano,
    release: "4n",
    baseUrl: ""
}).toDestination();

// --- TRANSPORT STATE ---
// Tracks playback position and timing state
let currentStep = 0;
let isPlaying = false;
let clockId = null;
let audioEnabled = false;

// --- DOM REFERENCES ---
// Cache DOM elements for performance and clarity
const sequencerEl = document.querySelector("#sequencer");
sequencerEl.style.gridTemplateColumns = "80px repeat(" + steps + ", 44px)";
const playButton = document.querySelector("#play-button");
const stopButton = document.querySelector("#stop-button");
const clearButton = document.querySelector("#clear-button");
const audioButton = document.querySelector("#audio-button");
const bpmSlider = document.querySelector("#bpm-slider");
const bpmValue = document.querySelector("#bpm-value");
const statusEl = document.querySelector("#status");
const soundChoose = document.querySelector("#soundSelect");

// --- TIMING ---
/**
 * Computes duration of one sequencer step (16th note) in milliseconds.
 * @returns {number} Duration in ms
 */
const getStepDurationMs = function () {
    const bpm = Number(bpmSlider.value);
    return 60000 / bpm / 4;
};

/**
 * Updates the BPM display in the UI.
 */
const updateBpmDisplay = function () {
    bpmValue.textContent = bpmSlider.value;
};

// --- UI BUILD ---
/**
 * Builds the sequencer grid in the DOM.
 * Creates header row (steps) and pitch rows (cells).
 * Attaches event listeners to each cell.
 */
const buildSequencer = function () {
    sequencerEl.innerHTML = "";

    const corner = document.createElement("div");
    corner.className = "header-cell";
    corner.textContent = "Pitch";
    sequencerEl.appendChild(corner);

    for (let step = 0; step < steps; step += 1) {
        const header = document.createElement("div");
        header.className = "header-cell";
        header.textContent = step + 1;
        header.dataset.step = String(step);
        sequencerEl.appendChild(header);
    }

    for (let row = 0; row < pitches.length; row += 1) {
        const label = document.createElement("div");
        label.className = "note-label";
        label.textContent = pitches[row];
        sequencerEl.appendChild(label);

        for (let col = 0; col < steps; col += 1) {
            const cell = document.createElement("button");
            cell.className = "step-cell";
            cell.dataset.row = String(row);
            cell.dataset.col = String(col);
            cell.setAttribute("aria-label", pitches[row] + " step " + (col + 1));

            cell.addEventListener("click", function () {
                toggleCell(row, col, cell);
            });

            sequencerEl.appendChild(cell);
        }
    }
};

/**
 * Toggles a cell's state and updates its visual representation.
 * @param {number} row - Pitch index
 * @param {number} col - Step index
 * @param {HTMLElement} cellEl - DOM element for the cell
 */
const toggleCell = function (row, col, cellEl) {
    gridState[row][col] = !gridState[row][col];
    cellEl.classList.toggle("active", gridState[row][col]);
};

/**
 * Removes playback highlight from all cells.
 */
const clearPlayingState = function () {
    const playingCells = document.querySelectorAll(".step-cell.playing");
    playingCells.forEach(function (cell) {
        cell.classList.remove("playing");
    });
};

/**
 * Highlights all cells in the current step column.
 * @param {number} step - Current step index
 */
const highlightCurrentStep = function (step) {
    clearPlayingState();
    const currentCells = document.querySelectorAll('.step-cell[data-col="' + step + '"]');
    currentCells.forEach(function (cell) {
        cell.classList.add("playing");
    });
};

/**
 * Collects and triggers all active notes for a given step.
 * @param {number} step - Step index
 */
const playStep = function (step) {
    const notesToPlay = [];

    for (let row = 0; row < pitches.length; row += 1) {
        if (gridState[row][step]) {
            notesToPlay.push(pitches[row]);
        }
    }

    if (notesToPlay.length > 0) {
        synth.triggerAttackRelease(notesToPlay, "16n");
    }
};

// --- CLOCK ---
/**
 * Advances the sequencer by one step and schedules the next tick.
 * Uses recursive setTimeout for dynamic BPM responsiveness.
 */
const tick = function () {
    if (!isPlaying) {
        return;
    }

    highlightCurrentStep(currentStep);
    playStep(currentStep);
    currentStep = (currentStep + 1) % steps;

    clockId = window.setTimeout(function () {
        tick();
    }, getStepDurationMs());
};

/**
 * Starts playback of the sequencer.
 * Ensures audio context is enabled before starting.
 */
const startSequencer = async function () {
    if (!audioEnabled) {
        statusEl.textContent = "Enable audio first.";
        return;
    }

    if (isPlaying) {
        return;
    }

    await Tone.start();
    isPlaying = true;
    statusEl.textContent = "Playing.";
    tick();
};

/**
 * Stops playback and resets transport state.
 */
const stopSequencer = function () {
    isPlaying = false;
    if (clockId !== null) {
        window.clearTimeout(clockId);
        clockId = null;
    }
    clearPlayingState();
    currentStep = 0;
    statusEl.textContent = "Stopped.";
};

/**
 * Clears all active steps in the grid and updates UI.
 */
const clearGrid = function () {
    for (let row = 0; row < pitches.length; row += 1) {
        for (let col = 0; col < steps; col += 1) {
            gridState[row][col] = false;
        }
    }

    const cells = document.querySelectorAll(".step-cell");
    cells.forEach(function (cell) {
        cell.classList.remove("active");
    });
};

/**
 * Enables the Web Audio context (required by browser policy).
 * Must be triggered by user interaction.
 */
const enableAudio = async function () {
    await Tone.start();
    audioEnabled = true;
    statusEl.textContent = "Audio enabled.";
    audioButton.textContent = "Audio Enabled";
};


const buildSampler = async function (sampleMap) {
    const newSampler = new Tone.Sampler({
        urls: sampleMap,
        baseUrl: "",
        release: "4n"
    }).toDestination();

    await Tone.loaded();
    return newSampler;
};


const changeSound = async function (val) {
    const oldSampler = synth;
    const newSampler = await buildSampler(sampleMap[val]);

    synth = newSampler;

    setTimeout(()=>{
        if (oldSampler) {
            oldSampler.dispose();
        }
    },250)
}

// --- EVENT LISTENERS ---
// Wire UI controls to functionality
audioButton.addEventListener("click", function () {
    enableAudio();
});

playButton.addEventListener("click", function () {
    startSequencer();
});

stopButton.addEventListener("click", function () {
    stopSequencer();
});

clearButton.addEventListener("click", function () {
    clearGrid();
});

bpmSlider.addEventListener("input", function () {
    updateBpmDisplay();
});

soundChoose.addEventListener("change", function(e){
    changeSound(e.target.value)
})

updateBpmDisplay();
buildSequencer();