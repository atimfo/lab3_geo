let map;
let markers = [];

function initMap(lat, lon, zoom = 13) {
    if (map) {
        map.setView([lat, lon], zoom);
    } else {
        map = L.map('map').setView([lat, lon], zoom);

        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
            maxZoom: 19
        }).addTo(map);
    }
}

function clearMarkers() {
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];
}

function showError(message) {
    const errorDiv = document.getElementById('error');
    errorDiv.textContent = message;
    errorDiv.classList.remove('hidden');
    setTimeout(() => {
        errorDiv.classList.add('hidden');
    }, 5000);
}

async function getCoordinates(location) {
    try {
        const response = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(location)}&limit=1`
        );

        if (!response.ok) {
            throw new Error('Ошибка при запросе геокодирования');
        }

        const data = await response.json();

        if (data.length === 0) {
            throw new Error('Адрес не найден');
        }

        return {
            lat: parseFloat(data[0].lat),
            lon: parseFloat(data[0].lon)
        };
    } catch (error) {
        throw new Error('Адрес не найден ' + error.message);
    }
}

async function getPlaces(lat, lon, radius = 2000) {
    try {
        const query = `
            [out:json];
            (
                node["tourism"="museum"](around:${radius},${lat},${lon});
                node["amenity"="theatre"](around:${radius},${lat},${lon});
                node["tourism"="gallery"](around:${radius},${lat},${lon});
                node["tourism"="attraction"](around:${radius},${lat},${lon});
                way["tourism"="museum"](around:${radius},${lat},${lon});
                way["amenity"="theatre"](around:${radius},${lat},${lon});
                way["tourism"="gallery"](around:${radius},${lat},${lon});
            );
            out center;
        `;

        const response = await fetch('https://overpass-api.de/api/interpreter', {
            method: 'POST',
            body: query
        });

        if (!response.ok) {
            throw new Error('Ошибка при запросе достоприм');
        }

        const data = await response.json();
        return data.elements;
    } catch (error) {
        throw new Error('Не удалось загрузить достоприм ' + error.message);
    }
}

function displayPlaces(places, userLat, userLon) {
    clearMarkers();

    if (places.length === 0) {
        showError('Достопримечательности не найдены');
        return;
    }

    const userMarker = L.marker([userLat, userLon], {
        icon: L.icon({
            iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34],
            shadowSize: [41, 41]
        })
    }).addTo(map);

    userMarker.bindPopup('<b>Ваше местоположение</b>');
    markers.push(userMarker);

    places.forEach(place => {
        const lat = place.lat || place.center?.lat;
        const lon = place.lon || place.center?.lon;

        if (!lat || !lon) return;

        const name = place.tags?.name || 'Без названия';
        const type = place.tags?.tourism || place.tags?.amenity || 'достопримечательность';

        const marker = L.marker([lat, lon]).addTo(map);

        const popupContent = `
            <b>${name}</b><br>
            Тип: ${type}
        `;

        marker.bindPopup(popupContent);
        markers.push(marker);
    });
}

async function searchLocation() {
    const location = document.getElementById('locationInput').value.trim();

    if (!location) {
        showError('Введите адрес или город');
        return;
    }

    try {
        const coords = await getCoordinates(location);

        initMap(coords.lat, coords.lon);

        const places = await getPlaces(coords.lat, coords.lon);

        displayPlaces(places, coords.lat, coords.lon);

    } catch (error) {
        showError(error.message);
    }
}

document.getElementById('searchBtn').addEventListener('click', searchLocation);

document.getElementById('locationInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        searchLocation();
    }
});

initMap(55.7558, 37.6173, 11); // изначально Москва