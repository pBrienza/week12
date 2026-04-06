/**
 * mySamples.js
 *
 * PURPOSE
 * -------
 * This script scans a local "samples" directory and builds a JavaScript object
 * (sampleMap) that maps:
 *
 *   Instrument name -> Musical note -> File path
 *
 * Example output structure:
 * {
 *   "Piano": {
 *     "C4": "./samples/Piano/C4.wav",
 *     "C#4": "./samples/Piano/Cs4.wav"
 *   }
 * }
 *
 * This is useful for:
 * - Samplers (Web Audio, Tone.js, etc.)
 * - Step sequencers
 * - Mapping MIDI notes to audio files
 *
 * CORE CONCEPTS
 * -------------
 * - Node.js filesystem access (fs)
 * - Path handling (path)
 * - Directory traversal
 * - Data structure construction (objects)
 */

// Import Node's filesystem module
// Used for reading folders and checking file types
const fs = require("fs");

// Import path module for safe cross-platform path handling
// Prevents issues with "/" vs "\" on different operating systems
const path = require("path");

// Absolute path to the "samples" folder
// __dirname = folder where this file lives
const SAMPLES_DIR = path.join(__dirname, "samples");


/**
 * filenameToNote(filename)
 *
 * Converts a filename into a musical note string.
 *
 * Example:
 *   "Cs4.wav" → "C#4"
 *
 * Why?
 * - File systems often avoid "#" in filenames
 * - "s" is used as a substitute for sharp (#)
 *
 * @param {string} filename - Name of the file (e.g., "Cs4.wav")
 * @returns {string} Musical note (e.g., "C#4")
 */
function filenameToNote(filename) {
    // Remove the ".wav" extension
    const name = filename.replace(".wav", "");

    // Replace sharp notation:
    // Cs → C#, Ds → D#, etc.
    return name
        .replace("Cs", "C#")
        .replace("Ds", "D#")
        .replace("Fs", "F#")
        .replace("Gs", "G#")
        .replace("As", "A#");
}


/**
 * buildSampleMap()
 *
 * Reads the samples directory and builds a nested object:
 *
 * Structure:
 * {
 *   instrumentName: {
 *     noteName: filePath
 *   }
 * }
 *
 * Steps:
 * 1. Read all folders inside /samples (each = instrument)
 * 2. For each instrument:
 *    - Read all files inside
 *    - Filter for .wav files
 *    - Convert filenames to musical notes
 *    - Store path in object
 *
 * @returns {Object} sampleMap
 */
function buildSampleMap() {

    // Read all items inside the samples directory
    // These should be instrument folders (e.g., Piano, Violin Pizzicato)
    const instruments = fs.readdirSync(SAMPLES_DIR);

    // Object that will store the final mapping
    const sampleMap = {};

    // Loop through each instrument folder
    instruments.forEach((instrument) => {

        // Full path to this instrument folder
        const instrumentPath = path.join(SAMPLES_DIR, instrument);

        // Skip anything that is NOT a directory
        // (e.g., stray files inside /samples)
        if (!fs.statSync(instrumentPath).isDirectory()) return;

        // Read all files inside this instrument folder
        const files = fs.readdirSync(instrumentPath);

        // Create an empty object for this instrument
        sampleMap[instrument] = {};

        // Loop through each file in the instrument folder
        files.forEach((file) => {

            // Ignore non-WAV files
            if (!file.endsWith(".wav")) return;

            // Convert filename → musical note (e.g., Cs4.wav → C#4)
            const note = filenameToNote(file);

            // Store mapping:
            // sampleMap["Piano"]["C4"] = "./samples/Piano/C4.wav"
            sampleMap[instrument][note] = `./samples/${instrument}/${file}`;
        });
    });

    // Return the completed mapping object
    return sampleMap;
}


// Build the sample map by scanning the filesystem
const sampleMap = buildSampleMap();

// Print the result as formatted JSON
// null = no replacer function
// 2 = indentation level for readability
console.log(JSON.stringify(sampleMap, null, 2));