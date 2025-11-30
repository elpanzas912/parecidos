const gis = require('g-i-s');

function googleImageSearch(searchTerm) {
    return new Promise((resolve, reject) => {
        const query = `${searchTerm} face portrait high quality`;
        gis(query, (error, results) => {
            if (error) {
                console.error("GIS Error:", error);
                resolve([]);
            } else {
                resolve(results);
            }
        });
    });
}

async function getCelebrityImage(name) {
    try {
        console.log(`Searching image for: ${name}`);
        const results = await googleImageSearch(name);

        if (results && results.length > 0) {
            // Filter for HTTPS and decent size if possible, but prioritize HTTPS
            const validImages = results.filter(img => img.url.startsWith('https'));

            if (validImages.length > 0) {
                // Return the second image if available, often the first is a generic icon or weird crop
                return validImages[1]?.url || validImages[0].url;
            }

            // Fallback to HTTP if no HTTPS found
            return results[0].url;
        }

        return "https://via.placeholder.com/400x600?text=No+Image+Found";
    } catch (error) {
        console.error("Error in getCelebrityImage:", error);
        return "https://via.placeholder.com/400x600?text=Error";
    }
}

module.exports = { getCelebrityImage };
