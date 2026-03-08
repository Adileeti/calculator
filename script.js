// App State
const state = {
    shopData: null,
};

// API Endpoints
// We use fortnite-api.com v2 which is the most reliable public endpoint
const API_URL = 'https://fortnite-api.com/v2/shop';

document.addEventListener('DOMContentLoaded', () => {
    initThreeJSBackground();
    fetchShopData();
});

// Setup 3D Floating Particles Background using Three.js
function initThreeJSBackground() {
    const canvas = document.getElementById('bg-canvas');
    const scene = new THREE.Scene();

    // Camera
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 30;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // Particles
    const geometry = new THREE.BufferGeometry();
    const particlesCount = 300;
    const posArray = new Float32Array(particlesCount * 3);

    for (let i = 0; i < particlesCount * 3; i++) {
        // Spread particles out
        posArray[i] = (Math.random() - 0.5) * 100;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));

    // Material
    const material = new THREE.PointsMaterial({
        size: 0.15,
        color: 0x00ffcc,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending
    });

    // Mesh
    const particlesMesh = new THREE.Points(geometry, material);
    scene.add(particlesMesh);

    // Mouse interaction
    let mouseX = 0;
    let mouseY = 0;

    document.addEventListener('mousemove', (event) => {
        mouseX = (event.clientX / window.innerWidth) * 2 - 1;
        mouseY = -(event.clientY / window.innerHeight) * 2 + 1;
    });

    // Animation Loop
    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);
        const elapsedTime = clock.getElapsedTime();

        // Slowly rotate particles
        particlesMesh.rotation.y = elapsedTime * 0.05;
        particlesMesh.rotation.x = elapsedTime * 0.02;

        // Subtle mouse parallax
        camera.position.x += (mouseX * 5 - camera.position.x) * 0.05;
        camera.position.y += (mouseY * 5 - camera.position.y) * 0.05;
        camera.lookAt(scene.position);

        renderer.render(scene, camera);
    }

    animate();

    // Handle Resize
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

let currentEntries = []; // Store entries for searching

// Fetch Fortnite Shop Data
async function fetchShopData() {
    const loadingElem = document.getElementById('loading');
    const shopGridElem = document.getElementById('shop-grid');

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (data.status !== 200) {
            throw new Error('API returned non-200 status');
        }

        loadingElem.classList.add('hidden');
        shopGridElem.classList.remove('hidden');

        currentEntries = data.data.entries;
        renderShopItems(currentEntries);
        setupSearch();
        setupModalClose();

    } catch (error) {
        console.error("Failed to fetch shop data:", error);
        loadingElem.innerHTML = `
            <div style="color: #ff4444; font-size: 2rem; margin-bottom: 1rem;">⚠️</div>
            <p>Error loading shop data.</p>
            <p style="font-size: 0.8rem; color: #a0a5ba; margin-top: 0.5rem;">${error.message}</p>
        `;
    }
}

function renderShopItems(entries) {
    const grid = document.getElementById('shop-grid');
    grid.innerHTML = '';

    let displayCount = 0;
    const maxItems = 100; // Show a lot of items

    for (const entry of entries) {
        let itemInfo = null;
        let isBundle = false;
        let isCarOrTrack = false;

        // Determine what the primary item is
        if (entry.brItems && entry.brItems.length > 0) {
            itemInfo = entry.brItems.find(i => i.type && i.type.value === 'outfit') || entry.brItems[0];
        } else if (entry.bundle && entry.bundle.name) {
            itemInfo = entry.bundle;
            isBundle = true;
        } else if (entry.cars && entry.cars.length > 0) {
            itemInfo = entry.cars[0];
            isCarOrTrack = true;
        } else if (entry.tracks && entry.tracks.length > 0) {
            itemInfo = entry.tracks[0];
            isCarOrTrack = true;
        } else if (entry.instruments && entry.instruments.length > 0) {
            itemInfo = entry.instruments[0];
            isCarOrTrack = true;
        }

        if (!itemInfo) continue;

        const name = itemInfo.name || 'Unknown Item';
        let description = 'Item';
        if (isBundle) description = 'Bundle';
        else if (isCarOrTrack && itemInfo.itemType) description = itemInfo.itemType;
        else if (itemInfo.type) description = itemInfo.type.displayValue;

        // Image prioritization
        let imageUrl = '';
        if (entry.newDisplayAsset && entry.newDisplayAsset.renderImages && entry.newDisplayAsset.renderImages.length > 0) {
            imageUrl = entry.newDisplayAsset.renderImages[0].image;
        } else if (isBundle && itemInfo.image) {
            imageUrl = itemInfo.image;
        } else if (itemInfo.images) {
            imageUrl = itemInfo.images.featured || itemInfo.images.icon || itemInfo.images.smallIcon || '';
        }

        if (!imageUrl) continue; // Skip if absolutely no image

        const price = entry.finalPrice;

        // Rarity Colors
        let rarityVal = 'common';
        let rarityColor = 'var(--common)';
        if (itemInfo.rarity && itemInfo.rarity.value) {
            rarityVal = itemInfo.rarity.value.toLowerCase();
            const cMap = {
                'uncommon': 'var(--uncommon)',
                'rare': 'var(--rare)',
                'epic': 'var(--epic)',
                'legendary': 'var(--legendary)',
                'marvel': 'var(--marvel)',
                'gaminglegends': 'var(--epic)',
                'icon': 'var(--icon)'
            };
            if (cMap[rarityVal]) rarityColor = cMap[rarityVal];
        } else if (itemInfo.series && itemInfo.series.colors && itemInfo.series.colors.length > 0) {
            rarityColor = `#${itemInfo.series.colors[0].substring(0, 6)}`;
        }

        // Added dates
        const rawDate = itemInfo.added || entry.inDate || '';
        const addedDate = rawDate ? new Date(rawDate).toLocaleDateString() : 'Unknown';

        // Full description for modal
        const fullDesc = itemInfo.description || (isBundle && entry.bundle.info) || 'No description available.';

        // Create Card Element
        const card = document.createElement('div');
        card.className = 'shop-card fade-in';
        card.style.animationDelay = `${(displayCount % 10) * 0.02}s`;

        card.innerHTML = `
            <div class="card-content">
                <div class="rarity-bg" style="background-color: ${rarityColor}"></div>
                <div class="item-image-container">
                    <img src="${imageUrl}" alt="${name}" class="item-image" crossorigin="anonymous" loading="lazy">
                </div>
                <div class="item-info">
                    <div class="item-name" style="color: ${rarityColor}; font-size: ${name.length > 15 ? '1.1rem' : '1.5rem'}">${name}</div>
                    <div class="item-type">${description}</div>
                    <div class="price-container">
                        <img src="https://fortnite-api.com/images/vbuck.png" class="vbucks-icon" alt="V-Bucks">
                        <span class="price-val">${price}</span>
                    </div>
                </div>
                <div class="date-info">
                    Date: ${addedDate}
                </div>
            </div>
        `;

        // Add Click listener for Modal
        card.addEventListener('click', () => {
            openModal({
                name,
                description: fullDesc,
                imageUrl,
                price,
                type: description,
                rarity: itemInfo.rarity ? itemInfo.rarity.displayValue : 'Standard',
                rarityColor
            });
        });

        grid.appendChild(card);
        displayCount++;

        if (displayCount >= maxItems) break;
    }

    if (displayCount === 0) {
        grid.innerHTML = '<p style="text-align:center; grid-column: 1/-1; color: var(--text-sec);">No items found matching your search.</p>';
    }
}

// Search Functionality
function setupSearch() {
    const searchInput = document.getElementById('search-input');

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();

        if (!query) {
            renderShopItems(currentEntries);
            return;
        }

        const filtered = currentEntries.filter(entry => {
            // Search in devName, offerId, bundles, or brItems names
            const devNameMatch = entry.devName && entry.devName.toLowerCase().includes(query);

            let itemMatch = false;
            if (entry.brItems) {
                itemMatch = entry.brItems.some(i => i.name.toLowerCase().includes(query) || (i.type && i.type.displayValue.toLowerCase().includes(query)));
            } else if (entry.bundle && entry.bundle.name) {
                itemMatch = entry.bundle.name.toLowerCase().includes(query);
            }

            return devNameMatch || itemMatch;
        });

        renderShopItems(filtered);
    });
}

// Modal Functionality
function openModal(data) {
    const modal = document.getElementById('item-modal');

    document.getElementById('modal-image').src = data.imageUrl;
    const titleEl = document.getElementById('modal-title');
    titleEl.textContent = data.name;
    titleEl.style.color = data.rarityColor;

    document.getElementById('modal-desc').textContent = data.description;

    document.getElementById('modal-type').textContent = data.type;
    document.getElementById('modal-rarity').textContent = data.rarity;

    // Add glowing shadow to image based on rarity
    document.getElementById('modal-image').style.filter = `drop-shadow(0 0 30px ${data.rarityColor}80)`;

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
}

function setupModalClose() {
    const modal = document.getElementById('item-modal');
    const closeBtn = document.querySelector('.close-btn');

    closeBtn.addEventListener('click', () => {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    });

    // Close on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
            document.body.style.overflow = '';
        }
    });
}
