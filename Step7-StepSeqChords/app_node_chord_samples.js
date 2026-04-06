// ============================================================
// CHORD STEP SEQUENCER (Tone.js + Tonal.js + Node Sample Loader)
// ------------------------------------------------------------
// This file builds a grid-based step sequencer that plays sampled
// instruments and harmonizes active notes into chords using Tonal.js.
//
// Core concepts:
// - Grid state stored as a 2D boolean array
// - Timing with a manual clock using recursive setTimeout
// - Dynamic construction of the sequencer UI
// - Sample loading with Tone.Sampler
// - Chord generation from scale degrees / chord types using Tonal.js
// ============================================================

// Total number of steps (columns) in the sequencer
const steps = 16;
// Debug: print all available Tonal chord type names in the console
console.log(Tonal.ChordType.names())

// ============================================================
// DOM REFERENCES
// ------------------------------------------------------------
// Grab references to the interface elements we need to read from
// and update during interaction and playback.
// ============================================================
const sequencerEl = document.querySelector("#sequencer"); // Main sequencer grid container
sequencerEl.style.gridTemplateColumns = "80px repeat(" + steps + ", 44px)";
const playButton = document.querySelector("#play-button"); // Starts playback
const stopButton = document.querySelector("#stop-button"); // Stops playback
const clearButton = document.querySelector("#clear-button"); // Clears all active cells
const audioButton = document.querySelector("#audio-button"); // Unlocks audio and loads samples
const bpmSlider = document.querySelector("#bpm-slider"); // Controls tempo
const bpmValue = document.querySelector("#bpm-value"); // Displays the current BPM
const statusEl = document.querySelector("#status"); // Displays status messages
const soundChooser = document.querySelector("#soundSelect") // Selects the instrument/sample set
const chordSelect = document.querySelector("#chordSelect") // Selects the chord type used for harmonization

// ============================================================
// DATA MODEL
// ------------------------------------------------------------
// Defines the pitches, sample mappings, chord options, and grid state
// used by the sequencer.
// ============================================================

// List of pitches shown as rows in the sequencer
// Top row = highest pitch, bottom row = lowest pitch
const pitches = [
    "C5", "B4", "A#4", "A4", "G#4", "G4", "F#4",
    "F4", "E4", "D#4", "D4", "C#4", "C4"
];

// Request the available sample sets from the Node server
// Expected shape:
// {
//   "Piano": { "C4": "./samples/Piano/C4.wav", ... },
//   "Violin": { ... }
// }
const response = await fetch("/api/sample-map");
const sampleMap = await response.json();
Object.keys(sampleMap).forEach((inst)=>{
    // Create one dropdown option per instrument returned by the server
    soundChooser.innerHTML += `<option value="${inst}">${inst}</option>`
})
soundChooser.value = "Piano"

// Populate the chord dropdown with all chord types recognized by Tonal.js
Tonal.ChordType.names().forEach((ch)=>{
    chordSelect.innerHTML += `<option value="${ch}">${ch}</option>`
})
chordSelect.value = "fifth"

// 2D array storing whether each cell is active
// gridState[row][col] = true means that pitch should play on that step
const gridState = pitches.map(function () {
    return Array(steps).fill(false);
});

// ============================================================
// AUDIO ENGINE (Tone.js Sampler)
// ------------------------------------------------------------
// Handles sample loading and sample playback.
// ============================================================

// Holds the active Tone.Sampler instance
let sampler = null;

// Load the currently selected instrument into a Tone.Sampler
// This must happen after Tone.start() because browsers require a user
// gesture before audio can begin.
const loadSampler = async function () {

    // Build a sampler from the selected instrument's note-to-file mapping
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
// Tracks playback position and whether the sequencer is running.
// ============================================================
let currentStep = 0; // Current playback position
let isPlaying = false; // Whether playback is active
let clockId = null; // Stores the timeout ID for the clock loop
let audioEnabled = false; // Whether the user has unlocked audio

// ============================================================
// TIMING
// ------------------------------------------------------------
// Converts the BPM setting into a duration for each sequencer step.
// ============================================================

// Return the duration of one step in milliseconds
// This sequencer treats each step as a 16th note.
const getStepDurationMs = function () {
    const bpm = Number(bpmSlider.value);
    return 60000 / bpm / 4;
};

// Update the BPM readout next to the slider
const updateBpmDisplay = function () {
    bpmValue.textContent = bpmSlider.value;
};

// ============================================================
// UI BUILD
// ------------------------------------------------------------
// Dynamically creates the sequencer grid in the DOM.
// ============================================================

// Build the full sequencer interface:
// - top-left corner label
// - step number headers
// - pitch labels
// - clickable step buttons
const buildSequencer = function () {
    sequencerEl.innerHTML = "";

    // Create the top-left corner header cell
    const corner = document.createElement("div");
    corner.className = "header-cell";
    corner.textContent = "Pitch";
    sequencerEl.appendChild(corner);

    // Create numbered headers across the top for each step
    for (let step = 0; step < steps; step += 1) {
        const header = document.createElement("div");
        header.className = "header-cell";
        header.textContent = step + 1;
        header.dataset.step = String(step);
        sequencerEl.appendChild(header);
    }

    // Create one pitch label row and one clickable button per step
    for (let row = 0; row < pitches.length; row += 1) {
        const label = document.createElement("div");
        label.className = "note-label";
        label.textContent = pitches[row];
        sequencerEl.appendChild(label);

        for (let col = 0; col < steps; col += 1) {
            // Each button represents one pitch at one step
            const cell = document.createElement("button");
            cell.className = "step-cell";
            cell.dataset.row = String(row);
            cell.dataset.col = String(col);

            // Clicking a cell toggles whether it is active
            cell.addEventListener("click", function () {
                toggleCell(row, col, cell);
            });

            sequencerEl.appendChild(cell);
        }
    }
};

// Flip a cell on/off in both the data model and the UI
const toggleCell = function (row, col, cellEl) {
    gridState[row][col] = !gridState[row][col];
    cellEl.classList.toggle("active", gridState[row][col]);
};

// Remove the temporary "playing" highlight from all cells
const clearPlayingState = function () {
    const playingCells = document.querySelectorAll(".step-cell.playing");
    playingCells.forEach(function (cell) {
        cell.classList.remove("playing");
    });
};

// Highlight every cell in the column that is currently being played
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
// Collects active notes for a step, turns them into chords, and
// triggers the sampler.
// ============================================================

// Play all active notes for a given step.
// Each active note becomes the root of a chord chosen in the UI.
const playStep = function (step) {
    if (!sampler) return;

    // Store every active pitch found in this column
    const notesToPlay = [];

    // Check each row to see whether that pitch is active at this step
    for (let row = 0; row < pitches.length; row += 1) {
        if (gridState[row][step]) {
            notesToPlay.push(pitches[row]);
        }
    }
    // Convert each active note into a chord using the selected chord type
    const chordsToPlay = notesToPlay.map((n)=>{
        // Parse the note so Tonal.js can use it as a chord root
        let note = Tonal.Note.get(n)
        // Build the chord tones for the chosen chord type
        let chord = Tonal.Chord.notes(chordSelect.value, note)
        // If a chord tone is above C5 (MIDI 72), wrap it down an octave
        return chord.map((m) => {
            return Tonal.Note.midi(m) > 72 ? Tonal.Note.transpose(m, "-8P") : m
        })
    })
    // Trigger each generated chord on the sampler
    if (chordsToPlay.length > 0) {
        chordsToPlay.forEach(chord => {
            sampler.triggerAttackRelease(chord);
        });
    }

};

// ============================================================
// CLOCK
// ------------------------------------------------------------
// Drives the sequencer using a recursive setTimeout loop.
// ============================================================

// One clock cycle:
// - highlight the current step
// - play notes/chords for that step
// - advance to the next step
// - schedule the next tick
const tick = function () {
    if (!isPlaying) return;

    highlightCurrentStep(currentStep);
    playStep(currentStep);
    currentStep = (currentStep + 1) % steps;

    clockId = window.setTimeout(function () {
        tick();
    }, getStepDurationMs());
};

// Start playback, but only if audio has already been enabled by the user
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

// Stop playback, clear the active playhead highlight, and reset to step 0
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

// Turn off every active step in both the data model and the UI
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

// Unlock the browser audio context and load the initial sampler
// Browsers block sound until the user interacts with the page.
const enableAudio = async function () {
    await Tone.start();
    audioEnabled = true;

    // load samples AFTER audio context is unlocked
    await loadSampler();

    statusEl.textContent = "Audio + samples loaded.";
    audioButton.textContent = "Audio Enabled";
};

// Build and return a new sampler for a given instrument mapping
const buildSampler = async function (sampleMap) {
    const newSampler = new Tone.Sampler({
        urls: sampleMap,
        baseUrl: "",
        release: "4n"
    }).toDestination();

    await Tone.loaded();
    return newSampler;
};

// Replace the current sampler with a new one when the user changes instruments
const changeSound = async function (val) {
    // Keep a reference to the old sampler so we can dispose of it later
    const oldSampler = sampler;
    // Build the replacement sampler for the newly selected instrument
    const newSampler = await buildSampler(sampleMap[val]);

    // Swap in the new sampler so future playback uses it
    sampler = newSampler;

    // Dispose of the old sampler to free memory and audio resources
    if (oldSampler) {
        oldSampler.dispose();
    }

}

// ============================================================
// EVENT LISTENERS
// ------------------------------------------------------------
// Connect UI controls to sequencer behavior.
// ============================================================

// Button controls
audioButton.addEventListener("click", enableAudio);
playButton.addEventListener("click", startSequencer);
stopButton.addEventListener("click", stopSequencer);
clearButton.addEventListener("click", clearGrid);

// Tempo control
bpmSlider.addEventListener("input", updateBpmDisplay);

// Instrument selection control
soundChooser.addEventListener("change", function(e){
    changeSound(e.target.value)
})


// ============================================================
// INITIALIZATION
// ------------------------------------------------------------
// Set up the initial display values and build the sequencer UI.
// ============================================================
updateBpmDisplay();
buildSequencer();