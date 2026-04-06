const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

app.use(express.static(__dirname));
app.use("/samples", express.static(path.join(__dirname, "samples")));

const filenameToNote = function (filenameStem) {
    return filenameStem.replace(/s/g, "#");
};

app.get("/api/sample-map", (req, res) => {
    const baseDir = path.join(__dirname, "samples");

    fs.readdir(baseDir, (err, folders) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: "Cannot read samples directory" });
        }

        const sampleMap = {};
        let pending = folders.length;

        if (!pending) {
            return res.json(sampleMap);
        }

        folders.forEach(function (folder) {
            const instrumentPath = path.join(baseDir, folder);

            fs.stat(instrumentPath, (err, stats) => {
                if (err || !stats.isDirectory()) {
                    if (!--pending) res.json(sampleMap);
                    return;
                }

                fs.readdir(instrumentPath, (err, files) => {
                    if (err) {
                        console.error(err);
                        if (!--pending) res.json(sampleMap);
                        return;
                    }

                    sampleMap[folder] = {};

                    files.forEach(function (file) {
                        const ext = path.extname(file);
                        const stem = path.basename(file, ext);

                        if (ext === ".wav" || ext === ".mp3") {
                            const noteName = filenameToNote(stem);
                            sampleMap[folder][noteName] = "./samples/" + encodeURIComponent(folder) + "/" + encodeURIComponent(file);
                        }
                    });

                    if (!--pending) {
                        console.log(sampleMap);
                        res.json(sampleMap);
                    }
                });
            });
        });
    });
});

app.listen(PORT, () => {
    console.log("Server running at http://localhost:" + PORT);
});