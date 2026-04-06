const button = document.getElementById('getData');
const output = document.getElementById('output');

button.addEventListener('click', () => {

    // Make request to your Express API
    fetch('/api/random')
        .then(response => response.json())
        .then(data => {
            // Update the DOM with returned data

            output.textContent = data.mySuperSpecialRandomNumber;
        })
        .catch(err => {
            console.error(err);
        });

});