// ============================================================
// STEP SEQUENCER (Tone.js + Node Sample Loader)
// ------------------------------------------------------------
// This file builds a grid-based step sequencer UI and connects
// it to a Tone.js Sampler whose samples are loaded from a Node API.
//
// Core concepts:
// - Grid state (2D array of booleans)
// - Time-based sequencing using a manual clock (setTimeout)
// - Mapping UI interaction to sound playback
// - Dynamic sample loading and instrument switching
// ============================================================

// Total number of steps (columns) in the sequencer
const steps = 16;

// ============================================================
// DOM REFERENCES
// ------------------------------------------------------------
// Grab references to all UI elements we will interact with.
// These allow us to update the interface and respond to user input.
// ============================================================
const sequencerEl = document.querySelector("#sequencer");
// Main grid container element
sequencerEl.style.gridTemplateColumns = "80px repeat(" + steps + ", 44px)";
const playButton = document.querySelector("#play-button");
// Starts playback
const stopButton = document.querySelector("#stop-button");
// Stops playback
const clearButton = document.querySelector("#clear-button");
// Clears all active steps
const audioButton = document.querySelector("#audio-button");
// Unlocks audio context and loads samples
const bpmSlider = document.querySelector("#bpm-slider");
// Controls playback speed
const bpmValue = document.querySelector("#bpm-value");
// Displays BPM value
const statusEl = document.querySelector("#status");
// Displays system status messages
const soundChooser = document.querySelector("#soundSelect")
// Dropdown for selecting instrument/sample set

// ============================================================
// DATA MODEL
// ------------------------------------------------------------
// Defines the musical and structural data used by the sequencer.
// ============================================================

// List of pitches (rows of the sequencer)
// Top = highest pitch, bottom = lowest pitch
const pitches = [
    "C5", "B4", "A#4", "A4", "G#4", "G4", "F#4",
    "F4", "E4", "D#4", "D4", "C#4", "C4"
];

// Fetch available sample sets from the Node server
// This returns an object like:
// { "Piano": { C4: "...", ... }, "Violin": {...} }
const response = await fetch("/api/sample-map");
const sampleMap = await response.json();
Object.keys(sampleMap).forEach((inst)=>{
    // Dynamically create <option> elements for each instrument
    soundChooser.innerHTML += `<option value="${inst}">${inst}</option>`
})
soundChooser.value = "Piano"

// 2D array representing the sequencer state
// gridState[row][col] = true means "play this pitch at this step"
const gridState = pitches.map(function () {
    return Array(steps).fill(false);
});

// ============================================================
// AUDIO ENGINE (Tone.js Sampler)
// ------------------------------------------------------------
// Handles loading and triggering of audio samples.
// ============================================================
let sampler = null;

// Loads the currently selected instrument into a Tone.Sampler
// Must be called AFTER Tone.start() due to browser audio policies
const loadSampler = async function () {

    // Create sampler using selected instrument mapping
    sampler = new Tone.Sampler({
        urls: sampleMap[soundChooser.value],
        release: "4n",
        baseUrl: ""
    }).toDestination();

    await Tone.loaded();
    console.log("Sampler Loaded");
};

// ============================================================
// TRANSPORT STATE
// ------------------------------------------------------------
// Keeps track of playback position and state.
// ============================================================
let currentStep = 0;  // current position in sequence
let isPlaying = false;  // whether sequencer is running
let clockId = null;  // ID for setTimeout loop
let audioEnabled = false;  // whether user has unlocked audio

// ============================================================
// TIMING
// ------------------------------------------------------------
// Converts BPM into step timing.
// ============================================================

// Calculates duration of one step in milliseconds
// Assumes 16th notes: quarter note / 4
const getStepDurationMs = function () {
    const bpm = Number(bpmSlider.value);
    return 60000 / bpm / 4;
};

const updateBpmDisplay = function () {
    bpmValue.textContent = bpmSlider.value;
};

// ============================================================
// UI BUILD
// ------------------------------------------------------------
// Dynamically constructs the sequencer grid in the DOM.
// ============================================================

// Builds the grid layout:
// - Top row: step numbers
// - First column: pitch labels
// - Remaining cells: clickable step buttons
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

            cell.addEventListener("click", function () {
                toggleCell(row, col, cell);
            });

            sequencerEl.appendChild(cell);
        }
    }
};

const toggleCell = function (row, col, cellEl) {
    // Toggle internal state and visual class
    gridState[row][col] = !gridState[row][col];
    cellEl.classList.toggle("active", gridState[row][col]);
};

// Removes "playing" highlight from all cells
const clearPlayingState = function () {
    const playingCells = document.querySelectorAll(".step-cell.playing");
    playingCells.forEach(function (cell) {
        cell.classList.remove("playing");
    });
};

// Highlights the current column being played
const highlightCurrentStep = function (step) {
    clearPlayingState();
    const currentCells = document.querySelectorAll('.step-cell[data-col="' + step + '"]');
    currentCells.forEach(function (cell) {
        cell.classList.add("playing");
    });
};

// ============================================================
// PLAYBACK
// ------------------------------------------------------------
// Determines which notes to play at each step and triggers audio.
// ============================================================
const playStep = function (step) {
    if (!sampler) return;

    // Collect all active notes for this step
    const notesToPlay = [];

    for (let row = 0; row < pitches.length; row += 1) {
        if (gridState[row][step]) {
            notesToPlay.push(pitches[row]);
        }
    }

    if (notesToPlay.length > 0) {
        notesToPlay.forEach(note => {
            console.log(note)
            console.log(sampler)
            sampler.triggerAttackRelease(note);
        });
    }

};

// ============================================================
// CLOCK
// ------------------------------------------------------------
// Drives sequencing using a recursive setTimeout loop.
// ============================================================

// Main loop:
// - highlight UI
// - play notes
// - advance step
// - schedule next tick
const tick = function () {
    if (!isPlaying) return;

    highlightCurrentStep(currentStep);
    playStep(currentStep);
    currentStep = (currentStep + 1) % steps;

    clockId = window.setTimeout(function () {
        tick();
    }, getStepDurationMs());
};

// Starts playback if audio is enabled
const startSequencer = async function () {
    if (!audioEnabled) {
        statusEl.textContent = "Enable audio first.";
        return;
    }

    if (isPlaying) return;

    await Tone.start();
    isPlaying = true;
    statusEl.textContent = "Playing.";
    tick();
};

// Stops playback and resets state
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

// Clears all active steps in both data and UI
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

// Unlocks audio context and loads samples
// Required due to browser autoplay restrictions
const enableAudio = async function () {
    await Tone.start();
    audioEnabled = true;

    // load samples AFTER audio context is unlocked
    await loadSampler();

    statusEl.textContent = "Audio + samples loaded.";
    audioButton.textContent = "Audio Enabled";
};

// Helper function to create a new sampler instance
const buildSampler = async function (sampleMap) {
    const newSampler = new Tone.Sampler({
        urls: sampleMap,
        baseUrl: "",
        release: "4n"
    }).toDestination();

    await Tone.loaded();
    return newSampler;
};

// Switches instrument by replacing sampler
// Disposes old sampler to free memory
const changeSound = async function (val) {
    const oldSampler = sampler;
    const newSampler = await buildSampler(sampleMap[val]);

    sampler = newSampler;


        if (oldSampler) {
            oldSampler.dispose();
        }

}

// ============================================================
// EVENT LISTENERS
// ------------------------------------------------------------
// Connect UI actions to behavior.
// ============================================================
audioButton.addEventListener("click", enableAudio);
playButton.addEventListener("click", startSequencer);
stopButton.addEventListener("click", stopSequencer);
clearButton.addEventListener("click", clearGrid);

bpmSlider.addEventListener("input", updateBpmDisplay);

soundChooser.addEventListener("change", function(e){
    changeSound(e.target.value)
})


// ============================================================
// INITIALIZATION
// ------------------------------------------------------------
// Set initial UI state and build grid.
// ============================================================
updateBpmDisplay();
buildSequencer();