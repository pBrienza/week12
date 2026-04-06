// Import Express
const express = require('express');

// Create app
const app = express();

// Port
const PORT = 3000;

// ----------------------------------------
// STATIC FILES
// ----------------------------------------
app.use(express.static('public'));

// ----------------------------------------
// BASIC API
// ----------------------------------------

// Simple API endpoint
app.get('/api/random', (req, res) => {
    res.json({
        mySuperSpecialRandomNumber: Math.random()
    });
});

// ----------------------------------------
// START SERVER
// ----------------------------------------
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});