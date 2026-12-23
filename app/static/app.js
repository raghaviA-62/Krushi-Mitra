/* ══════════════════════════════════════════════════
   Krushi Mitra — Core Application JS
   ══════════════════════════════════════════════════ */
const API = '/api';
let token = localStorage.getItem('km_token') || '';
const formData = f => Object.fromEntries(new FormData(f));
const headers = () => ({ 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) });

async function call(path, options = {}) {
  const r = await fetch(API + path, { ...options, headers: { ...headers(), ...(options.headers || {}) } });
  const d = await r.json().catch(() => ({ detail: 'Request failed' }));
  if (!r.ok) throw Error(d.detail || 'Request failed');
  return d;
}

let toastTimer = null;
function note(s, tone = '') {
  const el = document.querySelector('#notice');
  if (el) {
    el.textContent = s;
    el.className = `notice ${tone}`;
  }
  let toast = document.querySelector('#km-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'km-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.textContent = s;
  toast.className = `km-toast show ${tone || 'info'}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.classList.remove('show'); }, 4500);
}

async function normalizeUploadImage(file) {
  if (!file || !file.size) return file;
  const name = (file.name || '').toLowerCase();
  if (/\.(jpe?g|png|webp)$/i.test(name)) return file;
  // Convert AVIF / GIF / BMP / HEIC in-browser via Canvas so backend Pillow accepts it cleanly
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bmp, 0, 0);
    bmp.close?.();
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (blob) return new File([blob], (file.name || 'produce').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  }
  return file;
}

async function auth(payload, path) {
  try {
    const d = await call(path, { method: 'POST', body: JSON.stringify(payload) });
    token = d.access_token;
    localStorage.setItem('km_token', token);
    await loadMe();
    note('You\u2019re signed in.', 'success');
  } catch (e) {
    note(e.message, 'error');
  }
}

document.querySelector('#auth').onsubmit = e => {
  e.preventDefault();
  const d = formData(e.target);
  auth({ email: d.email, password: d.password }, '/auth/login');
};

document.querySelector('#register').onclick = () => {
  const d = formData(document.querySelector('#auth'));
  if (!d.name) {
    note(window.kmLang?.() === 'kn' ? 'ಖಾತೆ ತೆರೆಯಲು ನಿಮ್ಮ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.' : 'Enter your name to create an account.', 'error');
    document.querySelector('#auth [name=name]').focus();
    return;
  }
  const lang = window.kmLang ? window.kmLang() : 'kn';
  auth({ name: d.name, email: d.email, password: d.password, role: d.role, preferred_language: lang }, '/auth/register');
};

async function loadMe() {
  if (!token) return;
  try {
    const me = await call('/me');
    window.kmRole = me.role;
    window.kmUserId = me.id;
    document.querySelector('#hero').classList.add('hidden');
    document.querySelector('.stats-ribbon').classList.add('hidden');
    const features = document.querySelector('#features');
    if (features) features.classList.add('hidden');
    const showcase = document.querySelector('.visual-showcase-section');
    if (showcase) showcase.classList.add('hidden');
    document.querySelector('#account').classList.add('hidden');
    document.querySelector('#dashboard').classList.remove('hidden');
    const isKn = (me.preferred_language || window.kmLang?.() || 'kn') === 'kn';
    document.querySelector('#welcome').textContent = isKn ? `ಸ್ವಾಗತ, ${me.name}` : `Welcome, ${me.name}`;
    document.querySelector('#farmform').style.display = me.role === 'farmer' ? 'grid' : 'none';
    document.querySelector('#productform').style.display = me.role === 'farmer' ? 'grid' : 'none';
    document.querySelector('#notif-wrap')?.classList.remove('hidden');
    const accountLink = document.querySelector('[data-i18n="nav_account"]');
    if (accountLink) { accountLink.textContent = t('nav_workspace'); accountLink.href = '#dashboard'; }
    const cta = document.querySelector('.nav-cta');
    if (cta) cta.classList.add('hidden');
    const d = await call('/dashboard');
    document.querySelector('#dash').textContent = JSON.stringify(d, null, 2);

    // Update Database Status Banner
    if (d.database_engine) {
      const badge = document.querySelector('#db-engine-badge');
      if (badge) badge.textContent = d.database_engine;
    }
    if (d.database_name) {
      const nameLabel = document.querySelector('#db-name-label');
      if (nameLabel) nameLabel.textContent = d.database_name;
    }
    if (d.database_status) {
      const desc = document.querySelector('#db-status-desc');
      if (desc) desc.textContent = isKn ? `🟢 ಡೇಟಾಬೇಸ್ ಸಂಪರ್ಕಗೊಂಡಿದೆ (${d.database_engine})` : `🟢 Database Connected & Synchronized (${d.database_engine})`;
    }

    const labels = isKn ? {
      farms: 'ನಿಮ್ಮ ಹೊಲಗಳು', listed_products: 'ಸಕ್ರಿಯ ಪಟ್ಟಿಗಳು', orders: 'ಆರ್ಡರ್‌ಗಳು',
      available_products: 'ಲಭ್ಯವಿರುವ ಉತ್ಪನ್ನಗಳು', farmers: 'ರೈತರು', buyers: 'ಖರೀದಿದಾರರು', products: 'ಉತ್ಪನ್ನ ಪಟ್ಟಿಗಳು'
    } : {
      farms: 'Your farms', listed_products: 'Active listings', orders: 'Orders',
      available_products: 'Available produce', farmers: 'Farmers', buyers: 'Buyers', products: 'Produce listings'
    };
    const subNote = isKn ? 'ಪ್ರಸ್ತುತ ಒಟ್ಟು' : 'Current total';
    document.querySelector('#dashcards').innerHTML = Object.entries(d)
      .filter(([k]) => !['role', 'ai_status', 'database_engine', 'database_name', 'database_status'].includes(k))
      .map(([k, v]) => `<article class="stat-card"><div class="stat-label">${labels[k] || k.replaceAll('_', ' ')}</div><div class="stat-value">${typeof v === 'number' ? v : esc(String(v))}</div><div class="stat-note">${subNote}</div></article>`)
      .join('');
    loadProducts();
    window.dispatchEvent(new Event('km-ready'));
  } catch (e) {
    token = '';
    localStorage.removeItem('km_token');
    note(e.message, 'error');
  }
}

document.querySelector('#farmform').onsubmit = async e => {
  e.preventDefault();
  try {
    const d = formData(e.target);
    d.area_acres = Number(d.area_acres);
    for (const k of ['latitude', 'longitude']) { if (d[k] === '') delete d[k]; else d[k] = Number(d[k]); }
    const farm = await call('/farms', { method: 'POST', body: JSON.stringify(d) });
    e.target.reset();
    note(`Farm saved to your account (ID ${farm.id}).`, 'success');
    await populateReferenceSelects();
  } catch (x) { note(x.message, 'error'); }
};

document.querySelector('#productform').onsubmit = async e => {
  e.preventDefault();
  const form = e.target;
  const submitBtn = form.querySelector('button[type="submit"], button:not([type])');
  if (submitBtn) submitBtn.disabled = true;
  try {
    const fd = new FormData(form), rawImage = fd.get('image'), d = Object.fromEntries(fd);
    delete d.image;
    for (const k of ['farm_id', 'quantity', 'price_per_unit']) d[k] = Number(d[k]);
    const product = await call('/products', { method: 'POST', body: JSON.stringify(d) });
    const isKn = window.kmLang?.() === 'kn';
    let message = isKn
      ? 'ಉತ್ಪನ್ನ ಪಟ್ಟಿ ಯಶಸ್ವಿಯಾಗಿ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಪ್ರಕಟವಾಗಿದೆ!'
      : 'Produce listing saved to your account and marketplace.';
    let tone = 'success';

    if (rawImage?.size) {
      try {
        const readyImage = await normalizeUploadImage(rawImage);
        const upload = new FormData(); upload.append('image', readyImage);
        const response = await fetch(`/api/my/products/${product.id}/images`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: upload });
        const result = await response.json().catch(() => ({ detail: 'Image upload failed' }));
        if (!response.ok) throw Error(result.detail || 'Upload failed');
      } catch (imgErr) {
        message = isKn
          ? `ಪಟ್ಟಿ ಉಳಿಸಲಾಗಿದೆ, ಆದರೆ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ವಿಫಲವಾಗಿದೆ: ${imgErr.message}`
          : `Listing saved, but its image could not be saved: ${imgErr.message}`;
        tone = 'error';
      }
    }
    form.reset();
    note(message, tone);
    loadProducts();
    if (typeof loadMyListings === 'function') loadMyListings();
  } catch (x) {
    note(x.message, 'error');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
};

document.querySelector('#logout').onclick = () => { localStorage.removeItem('km_token'); location.reload(); };

function defaultProduceImage(p) {
  const name = `${p.name || ''} ${p.category || ''}`.toLowerCase();
  if (/tomato/.test(name)) return '/static/images/tomato.svg';
  if (/onion|chilli|vegetable|potato|carrot|bean|brinjal|cabbage/.test(name)) return '/static/images/vegetables.svg';
  if (/mango|banana|fruit|papaya|guava|citrus|orange/.test(name)) return '/static/images/mango.svg';
  if (/rice|ragi|paddy|maize|sorghum|cereal|millet|wheat/.test(name)) return '/static/images/rice.svg';
  return '/static/images/default-produce.svg';
}

async function loadProducts() {
  const params = new URLSearchParams({
    q: document.querySelector('#search').value,
    category: document.querySelector('#market-category').value,
    location: document.querySelector('#market-location').value,
    sort: document.querySelector('#market-sort').value
  });
  const price = document.querySelector('#max-price').value;
  if (price) params.set('max_price', price);
  try {
    const items = await call('/products?' + params);
    const host = document.querySelector('#products');
    const isKn = window.kmLang?.() === 'kn';
    host.innerHTML = items.length
      ? items.map(p => {
          const isBuyer = window.kmRole === 'buyer';
          const isOwner = window.kmRole === 'farmer' && window.kmUserId && p.farmer_id === window.kmUserId;
          const actionBtn = isBuyer
            ? `<button data-add-cart="${p.id}">${isKn ? 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ' : 'Add to cart'}</button>`
            : isOwner
              ? `<button type="button" class="btn-card-delete" data-delete-product="${p.id}">${isKn ? '🗑️ ಪಟ್ಟಿ ಅಳಿಸಿ' : '🗑️ Delete listing'}</button>`
              : '';
          const trustRow = `<div class="product-trust-row"><span>👨‍🌾 ${esc(p.farmer_name || (isKn ? 'ರೈತ' : 'Farmer'))}</span>${p.farmer_verified ? `<span class="verified-chip">${isKn ? '✓ ಪರಿಶೀಲಿತ' : '✓ Verified'}</span>` : ''}${p.avg_rating ? `<span class="rating-chip">★ ${p.avg_rating} (${p.review_count})</span>` : ''}</div>`;
          return `<article class="product"><img class="product-image" src="${esc(p.image_url || defaultProduceImage(p))}" alt="${esc(p.name)} from ${esc(p.location)}" loading="lazy"><h3>${esc(p.name)}</h3><p>${esc(window.trCategory ? trCategory(p.category) : p.category)} · ${esc(window.trDistrict ? trDistrict(p.location) : p.location)}</p><p>${p.quantity} ${esc(p.unit)} ${isKn ? 'ಲಭ್ಯವಿದೆ' : 'available'}</p><div class="price">₹${p.price_per_unit} / ${esc(p.unit)}</div>${trustRow}<p>${esc(p.quality || (isKn ? 'ರೈತರಿಂದ ನೇರ ಪಟ್ಟಿ' : 'Farmer listed'))}</p>${actionBtn}</article>`;
        }).join('')
      : `<div class="empty">${isKn ? 'ಇನ್ನೂ ಯಾವುದೇ ಉತ್ಪನ್ನಗಳನ್ನು ಪಟ್ಟಿ ಮಾಡಲಾಗಿಲ್ಲ. ರೈತರ ಪಟ್ಟಿಗಳು ಇಲ್ಲಿ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕಾಣುತ್ತವೆ.' : 'No produce listed yet. Farmer listings appear here automatically.'}</div>`;
  } catch (e) {
    document.querySelector('#products').innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

document.querySelector('#search').oninput = loadProducts;
document.querySelector('#market-category').onchange = loadProducts;
document.querySelector('#market-location').onchange = loadProducts;
document.querySelector('#max-price').oninput = loadProducts;
document.querySelector('#market-sort').onchange = loadProducts;

/* ── Scroll-aware topbar ── */
const topbar = document.querySelector('#topbar');
let lastScroll = 0;
window.addEventListener('scroll', () => {
  topbar.classList.toggle('scrolled', window.scrollY > 10);
  lastScroll = window.scrollY;
}, { passive: true });

/* ── Scroll reveal animations ── */
function initScrollReveal() {
  const targets = document.querySelectorAll('.feature-card, .showcase-card, .stat-ribbon-item, .auth-card, .auth-intro, .market-head > div, .hero-copy, .hero-visual');
  targets.forEach((el, index) => {
    el.classList.add('fade-up');
    el.style.transitionDelay = `${(index % 4) * 0.1}s`;
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
    targets.forEach(el => observer.observe(el));
  } else {
    targets.forEach(el => el.classList.add('visible'));
  }
}

/* ── Mobile menu ── */
const mobileBtn = document.querySelector('#mobile-menu-btn');
if (mobileBtn) {
  mobileBtn.addEventListener('click', () => {
    const nav = document.querySelector('.topnav');
    nav.classList.toggle('mobile-open');
  });
}

/* ══════════════════════════════════════════════════
   AUTOMATIC LOCATION DETECTION & WEATHER IN °C
   ══════════════════════════════════════════════════ */
const KARNATAKA_DISTRICTS = [
  { name: "Bengaluru Urban", lat: 12.9716, lng: 77.5946 },
  { name: "Bengaluru Rural", lat: 13.2847, lng: 77.5544 },
  { name: "Mysuru", lat: 12.2958, lng: 76.6394 },
  { name: "Mandya", lat: 12.5238, lng: 76.8971 },
  { name: "Hassan", lat: 13.0072, lng: 76.1030 },
  { name: "Tumakuru", lat: 13.3422, lng: 77.1017 },
  { name: "Kolar", lat: 13.1367, lng: 78.1340 },
  { name: "Chikkaballapura", lat: 13.4325, lng: 77.7275 },
  { name: "Ramanagara", lat: 12.7209, lng: 77.2799 },
  { name: "Shivamogga", lat: 13.9299, lng: 75.5681 },
  { name: "Chikkamagaluru", lat: 13.3161, lng: 75.7720 },
  { name: "Dakshina Kannada", lat: 12.8703, lng: 74.8806 },
  { name: "Udupi", lat: 13.3409, lng: 74.7421 },
  { name: "Uttara Kannada", lat: 14.8038, lng: 74.1240 },
  { name: "Dharwad", lat: 15.4589, lng: 75.0078 },
  { name: "Belagavi", lat: 15.8497, lng: 74.4977 },
  { name: "Vijayapura", lat: 16.8302, lng: 75.7100 },
  { name: "Bagalkot", lat: 16.1691, lng: 75.6615 },
  { name: "Gadag", lat: 15.4167, lng: 75.6333 },
  { name: "Haveri", lat: 14.7958, lng: 75.4014 },
  { name: "Ballari", lat: 15.1394, lng: 76.9214 },
  { name: "Vijayanagara", lat: 15.2689, lng: 76.3909 },
  { name: "Koppal", lat: 15.3524, lng: 76.1557 },
  { name: "Raichur", lat: 16.2120, lng: 77.3439 },
  { name: "Kalaburagi", lat: 17.3297, lng: 76.8343 },
  { name: "Yadgir", lat: 16.7645, lng: 77.1378 },
  { name: "Bidar", lat: 17.9104, lng: 77.5199 },
  { name: "Chitradurga", lat: 14.2251, lng: 76.3980 },
  { name: "Davanagere", lat: 14.4644, lng: 75.9218 },
  { name: "Chamarajanagar", lat: 11.9261, lng: 76.9437 },
  { name: "Kodagu", lat: 12.3375, lng: 75.8069 }
];

function getNearestDistrict(lat, lng) {
  let nearest = KARNATAKA_DISTRICTS[0];
  let minDistance = Infinity;
  for (const d of KARNATAKA_DISTRICTS) {
    const dist = Math.hypot(d.lat - lat, d.lng - lng);
    if (dist < minDistance) {
      minDistance = dist;
      nearest = d;
    }
  }
  return nearest.name;
}

async function fetchLiveTemp(lat, lng) {
  try {
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.current ? Math.round(data.current.temperature_2m) : null;
  } catch {
    return null;
  }
}

function refreshLocationLabels() {
  if (!window.kmUserLocation) return;
  const { lat, lng, district, temp } = window.kmUserLocation;
  const tempDisplay = temp !== null ? ` · ${temp}°C` : ' · 28°C';
  const dispDistrict = window.trDistrict ? trDistrict(district) : district;
  const isKn = window.kmLang?.() === 'kn';

  const locBadgeText = document.querySelector('#location-text');
  if (locBadgeText) locBadgeText.textContent = `📍 ${dispDistrict}${tempDisplay}`;

  const dbGps = document.querySelector('#db-gps-status');
  if (dbGps) dbGps.textContent = `${dispDistrict}${tempDisplay}`;

  const farmStatus = document.querySelector('#farm-loc-status');
  if (farmStatus && farmStatus.classList.contains('detected')) {
    farmStatus.textContent = isKn
      ? `✓ ಸ್ವಯಂ ಪತ್ತೆ: ${dispDistrict} (${Number(lat).toFixed(2)}°N, ${Number(lng).toFixed(2)}°E)${tempDisplay}`
      : `✓ Auto-detected: ${dispDistrict} (${Number(lat).toFixed(2)}°N, ${Number(lng).toFixed(2)}°E)${tempDisplay}`;
  }

  const nearMeBtn = document.querySelector('#btn-near-me');
  if (nearMeBtn) {
    nearMeBtn.textContent = isKn ? `📍 ನನ್ನ ಹತ್ತಿರ (${dispDistrict})` : `📍 Near Me (${dispDistrict})`;
  }
}

async function applyDetectedLocation(lat, lng, isAuto = true) {
  const district = getNearestDistrict(lat, lng);
  const temp = await fetchLiveTemp(lat, lng);
  window.kmUserLocation = { lat, lng, district, temp };

  // Auto-fill Add Farm form
  const farmForm = document.querySelector('#farmform');
  if (farmForm) {
    if (!farmForm.elements.district.value || isAuto) {
      farmForm.elements.district.value = district;
    }
    farmForm.elements.latitude.value = Number(lat).toFixed(4);
    farmForm.elements.longitude.value = Number(lng).toFixed(4);
    document.querySelector('#farm-loc-status')?.classList.add('detected');
  }

  refreshLocationLabels();
}

function initAutoLocation() {
  const locBadge = document.querySelector('#live-location-badge');
  const locBadgeText = document.querySelector('#location-text');

  function requestPosition() {
    if (!('geolocation' in navigator)) {
      if (locBadgeText) locBadgeText.textContent = '📍 Bengaluru Urban · 26°C';
      return;
    }
    if (locBadgeText) locBadgeText.textContent = '📍 Locating GPS…';

    navigator.geolocation.getCurrentPosition(
      pos => {
        applyDetectedLocation(pos.coords.latitude, pos.coords.longitude, true);
      },
      err => {
        // Fallback default
        applyDetectedLocation(12.9716, 77.5946, false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  }

  if (locBadge) {
    locBadge.addEventListener('click', requestPosition);
    locBadge.addEventListener('keydown', e => { if (e.key === 'Enter') requestPosition(); });
  }

  const farmDetectBtn = document.querySelector('#btn-autodetect-farm');
  if (farmDetectBtn) {
    farmDetectBtn.addEventListener('click', () => {
      requestPosition();
      note('Detecting GPS location...', 'success');
    });
  }

  const nearMeBtn = document.querySelector('#btn-near-me');
  if (nearMeBtn) {
    nearMeBtn.addEventListener('click', () => {
      if (window.kmUserLocation && window.kmUserLocation.district) {
        const select = document.querySelector('#market-location');
        if (select) {
          select.value = window.kmUserLocation.district;
          loadProducts();
          note(`Showing produce in ${window.kmUserLocation.district}`, 'success');
        }
      } else {
        requestPosition();
      }
    });
  }

  // Run automatically on load
  requestPosition();
}

/* ── Init ── */
loadMe();
loadProducts();
initAutoLocation();
document.addEventListener('DOMContentLoaded', initScrollReveal);
if (document.readyState !== 'loading') initScrollReveal();