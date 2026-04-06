/**
 * files.js
 *
 * This file demonstrates several core Node.js filesystem operations:
 * 1. Reading directory contents
 * 2. Distinguishing between files and folders
 * 3. Recursively walking a directory tree
 * 4. Building a simple index (metadata map) of files
 *
 * Concepts covered:
 * - fs module (filesystem operations)
 * - path module (safe path construction)
 * - recursion
 * - synchronous file operations
 */
// Import Node's filesystem module for reading directories and file metadata
const fs = require("fs");
// Import path module to safely handle file paths across operating systems
const path = require("path");

/**
 * listFiles(dir)
 *
 * Reads a directory and logs each item.
 * Distinguishes between folders and files using fs.statSync().
 *
 * @param {string} dir - Path to the directory to inspect
 */
function listFiles(dir) {
    // Read all items (files + directories) inside the given directory
    const items = fs.readdirSync(dir);

    // Loop through each item in the directory
    items.forEach(item => {
        // Build a full path (important for nested directories)
        const fullPath = path.join(dir, item);
        // Get metadata about the item (file vs directory, size, etc.)
        const stats = fs.statSync(fullPath);

        // Check if the current item is a directory
        if (stats.isDirectory()) {
            // Log directories with a folder icon
            console.log("folder:", fullPath);
        // Otherwise, it is a file
        } else {
            // Log files with a document icon
            console.log("file", fullPath);
        }
    });
}
// Call the function on a directory named "my files"
// NOTE: This path must exist relative to where the script is run
// listFiles("my files")

/**
 * walk(dir)
 *
 * Recursively walks through a directory and returns
 * a flat array of all file paths inside it.
 *
 * This demonstrates recursion:
 * - If we encounter a folder, we call walk() again
 * - If we encounter a file, we store it
 *
 * @param {string} dir - Directory to traverse
 * @returns {string[]} Array of file paths
 */
function walk(dir) {
    // Array to collect all file paths
    const results = [];

    // Read all items in the current directory
    const items = fs.readdirSync(dir);

    // Iterate through each item
    items.forEach(item => {
        // Construct full path to the current item
        const fullPath = path.join(dir, item);
        // Get metadata for the item
        const stat = fs.statSync(fullPath);

        // If it's a directory, recursively walk it
        if (stat.isDirectory()) {
            // Spread the results of the recursive call into our array
            results.push(...walk(fullPath));
        // If it's a file, add it to results
        } else {
            // Store the file path
            results.push(fullPath);
        }
    });

    // Return the complete list of file paths
    return results;
}
// Uncomment to test recursive file listing
// console.log(walk("./my files"));

/**
 * buildIndex(dir)
 *
 * Builds an object (dictionary) where:
 * - Keys = file names
 * - Values = metadata (size + full path)
 *
 * This only indexes files in the top-level directory
 * (not recursive).
 *
 * @param {string} dir - Directory to index
 * @returns {Object} File index
 */
function buildIndex(dir) {
    // Object to store file metadata
    const index = {};

    // Read all items in the directory
    const files = fs.readdirSync(dir);

    // Loop through each item
    files.forEach(file => {
        // Build full path to file
        const fullPath = path.join(dir, file);
        // Get file metadata
        const stat = fs.statSync(fullPath);

        // Only include actual files (ignore directories)
        if (stat.isFile()) {
            // Store metadata keyed by file name
            index[file] = {
                // File size in bytes
                size: stat.size,
                // Absolute or relative path to the file
                path: fullPath
            };
        }
    });

    // Return the completed index object
    return index;
}
// Uncomment to test file indexing
// console.log(buildIndex("./my files"));