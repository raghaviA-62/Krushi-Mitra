/* ══════════════════════════════════════════════════
   Krushi Mitra — Multi-Dashboard, APMC Live & Workspace JS
   ══════════════════════════════════════════════════ */
const toolHost = document.querySelector('#tools'), activity = document.querySelector('#activity');
let workspaceLoading = false;

/* ── Comprehensive Agricultural Catalog ── */
const AGRICULTURAL_CATALOG = {
  "Cereals & Millets": ["Rice (Paddy)", "Ragi (Finger Millet)", "Maize (Corn)", "Sorghum (Jowar)", "Pearl Millet (Bajra)", "Foxtail Millet (Navane)", "Wheat", "Barley"],
  "Pulses & Legumes": ["Red Gram (Toor Dal)", "Green Gram (Moong)", "Black Gram (Urad)", "Chickpea (Bengal Gram)", "Horse Gram (Huruli)", "Cowpea (Alasande)", "Soybean", "Lentil (Masoor)"],
  "Oilseeds": ["Groundnut (Peanut)", "Sunflower", "Sesame (Til / Ellu)", "Mustard", "Castor", "Coconut", "Linseed", "Safflower"],
  "Vegetables (Horticulture)": ["Tomato", "Onion", "Chilli (Green / Dry)", "Potato", "Brinjal (Eggplant)", "Cabbage", "Cauliflower", "Okra (Lady's Finger)", "Carrot", "Cucumber", "Beans", "Garlic", "Ginger", "Capsicum", "Pumpkin"],
  "Fruits": ["Mango (Alphonso / Badami)", "Banana (Yelakki / Robusta)", "Papaya", "Pomegranate", "Guava", "Watermelon", "Grapes", "Citrus (Sweet Lime)", "Sapota (Chikoo)", "Pineapple"],
  "Spices & Condiments": ["Turmeric", "Black Pepper", "Cardamom", "Coriander (Dhania)", "Cumin (Jeera)", "Fenugreek (Methi)", "Clove", "Cinnamon", "Fennel Seeds"],
  "Commercial & Plantation": ["Sugarcane", "Cotton", "Coffee (Arabica / Robusta)", "Arecanut (Betel Nut)", "Tea", "Tobacco", "Rubber", "Cashew Nut"],
  "Dairy & Farm Products": ["Cow Milk", "Buffalo Milk", "Desi Ghee", "Farm Fresh Eggs", "Natural Honey", "Jaggery (Bella)"],
  "Organic Inputs & Compost": ["Vermicompost", "Farmyard Manure (FYM)", "Jeevamrutha", "Neem Cake", "Bio-Fertilizer", "Cocopeat"]
};

let marketRatesData = [];

const words = {
  en: { market: 'Marketplace', account: 'My account', tagline: 'FARM SMART. SELL DIRECT.', hero: 'Your farm,<br><span>with a little more certainty.</span>', intro: 'Keep your farm details in one place and connect directly with buyers in your area.', get_started: 'Get started →' },
  kn: { market: 'ಮಾರುಕಟ್ಟೆ', account: 'ನನ್ನ ಖಾತೆ', tagline: 'ಸ್ಮಾರ್ಟ್ ಕೃಷಿ. ನೇರ ಮಾರಾಟ.', hero: 'ನಿಮ್ಮ ಕೃಷಿ,<br><span>ಇನ್ನಷ್ಟು ಖಚಿತ ನಿರ್ಧಾರಗಳೊಂದಿಗೆ.</span>', intro: 'ನಿಮ್ಮ ಕೃಷಿ ವಿವರಗಳನ್ನು ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ ಇಟ್ಟು, ನಿಮ್ಮ ಪ್ರದೇಶದ ಖರೀದಿದಾರರನ್ನು ನೇರವಾಗಿ ಸಂಪರ್ಕಿಸಿ.', get_started: 'ಪ್ರಾರಂಭಿಸಿ →' }
};

window.addEventListener('km-ready', () => {
  document.querySelector('#app-sidebar')?.classList.remove('hidden');
  document.querySelector('.page-shell')?.classList.add('has-sidebar');
  initDashboardTabs();
  initSoilAssistant();
  initMarketMarginCalculator();
  mountApmcExplorer('#apmc-dashboard-explorer', { allowMarginLoad: true });
  initNotifications();
});

function applyLanguage(lang) {
  if (typeof window.applyPageLocalization === 'function') {
    window.applyPageLocalization(lang);
  } else {
    document.documentElement.lang = lang;
    const langBtn = document.querySelector('#language');
    if (langBtn) langBtn.textContent = lang === 'kn' ? 'English' : 'ಕನ್ನಡ';
    localStorage.setItem('km_lang', lang);
  }
  if (typeof refreshLocationLabels === 'function') refreshLocationLabels();
  if (typeof populateMarketplaceCategories === 'function') populateMarketplaceCategories();
  if (typeof loadProducts === 'function') loadProducts();
  if (typeof loadApmcTopTicker === 'function') loadApmcTopTicker();
  if (typeof buildSidebar === 'function') buildSidebar();
  if (typeof recalculateMargins === 'function') recalculateMargins();
  if (typeof populateOverviewMandiTicker === 'function' && marketRatesData.length) populateOverviewMandiTicker(marketRatesData);
  if (document.querySelector('#apmc-dashboard-explorer')?.innerHTML.trim()) {
    mountApmcExplorer('#apmc-dashboard-explorer', { allowMarginLoad: true });
  }
  if (typeof loadApmcTrendChart === 'function' && document.querySelector('#apmc-trend-panel') && !document.querySelector('#apmc-trend-panel').classList.contains('hidden')) {
    loadApmcTrendChart(window.kmActiveTrendCrop || 'Tomato', window.kmActiveTrendMandi || '');
  }
  if (token && !workspaceLoading) {
    if (typeof loadActivity === 'function') loadActivity();
    if (typeof renderOnboardingStepper === 'function' && window.kmMe) renderOnboardingStepper(window.kmMe);
    if (window.kmRole === 'farmer' && typeof loadMyListings === 'function') loadMyListings();
    if (window.kmRole === 'farmer' && typeof loadFarmerSchemes === 'function') loadFarmerSchemes();
    if (window.kmRole === 'buyer' && typeof refreshCart === 'function') refreshCart();
  }
}

function slug(value) { return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

function card(title, body) {
  return `<article class="tool-card" id="tool-${slug(title)}"><h3>${title}</h3>${body}</article>`;
}

/* ══════════════════════════════════════════════════
   KARNATAKA APMC LIVE MANDI TICKER & EXPLORER (150+ MANDIS)
   ══════════════════════════════════════════════════ */
async function loadApmcTopTicker() {
  const track = document.querySelector('#apmc-ticker-track');
  const meta = document.querySelector('#apmc-ticker-meta');
  if (!track) return;

  try {
    const districtParam = window.kmUserLocation?.district ? `?district=${encodeURIComponent(window.kmUserLocation.district)}&limit=22` : '?limit=22';
    const res = await call('/apmc/ticker' + districtParam);
    const items = res.items || [];
    if (meta) {
      meta.textContent = window.kmLang?.() === 'kn'
        ? `${res.total_mandis} ತಾಲೂಕು ಮಂಡಿಗಳು · ${res.total_districts} ಜಿಲ್ಲೆಗಳು · ಇಂದು ${Math.round(res.total_arrival_tonnes)} ಟನ್`
        : `${res.total_mandis} Taluk Mandis · ${res.total_districts} Districts · ${Math.round(res.total_arrival_tonnes)}T Today`;
    }
    if (!items.length) return;

    const renderChip = item => {
      const arrow = item.trend === 'up' ? '▲' : item.trend === 'down' ? '▼' : '●';
      const cls = item.trend === 'up' ? 'trend-up' : item.trend === 'down' ? 'trend-down' : 'trend-flat';
      const sign = item.change_pct > 0 ? '+' : '';
      return `
        <button type="button" class="apmc-tick-chip" data-open-apmc="true" title="${esc(item.mandi)} (${esc(item.district)}) · Min ₹${item.min_price_qtl} / Max ₹${item.max_price_qtl} per quintal">
          <span class="tick-crop">${esc(item.crop)}</span>
          <span class="tick-mandi">${esc(item.taluk)}</span>
          <span class="tick-price">₹${item.mandi_price}/kg</span>
          <span class="tick-qtl">(₹${Math.round(item.modal_price_qtl)}/q)</span>
          <span class="tick-chg ${cls}">${arrow} ${sign}${item.change_pct}%</span>
        </button>
      `;
    };

    const markup = items.map(renderChip).join('');
    // Duplicate track items so marquee scrolls seamlessly without a gap
    track.innerHTML = markup + markup;
  } catch (e) {
    track.innerHTML = `<span class="apmc-ticker-loading">Karnataka APMC Live Feed reconnecting…</span>`;
  }
}

function initApmcLiveTicker() {
  loadApmcTopTicker();
  setInterval(loadApmcTopTicker, 60000);

  const modal = document.querySelector('#apmc-explorer-modal');
  const closeBtn = document.querySelector('#apmc-modal-close');
  const openBtn = document.querySelector('#btn-open-apmc-explorer');
  const syncBtn = document.querySelector('#btn-apmc-quick-sync');

  function openApmcModal() {
    if (!modal) return;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    mountApmcExplorer('#apmc-modal-explorer', { allowMarginLoad: !!token && window.kmRole !== 'buyer' });
  }

  function closeApmcModal() {
    if (!modal) return;
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  openBtn?.addEventListener('click', openApmcModal);
  closeBtn?.addEventListener('click', closeApmcModal);
  modal?.addEventListener('click', e => {
    if (e.target === modal) closeApmcModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) closeApmcModal();
  });

  document.querySelector('#apmc-ticker-track')?.addEventListener('click', e => {
    if (e.target.closest('[data-open-apmc]')) openApmcModal();
  });

  syncBtn?.addEventListener('click', async () => {
    const oldText = syncBtn.textContent;
    syncBtn.textContent = '⟳ Syncing…';
    syncBtn.disabled = true;
    try {
      const res = await call('/apmc/sync', { method: 'POST' });
      await loadApmcTopTicker();
      if (modal && !modal.classList.contains('hidden')) {
        mountApmcExplorer('#apmc-modal-explorer', { allowMarginLoad: !!token && window.kmRole !== 'buyer' });
      }
      if (document.querySelector('#apmc-dashboard-explorer')?.innerHTML.trim()) {
        mountApmcExplorer('#apmc-dashboard-explorer', { allowMarginLoad: true });
      }
      note(`Synced ${res.records_loaded} arrival records across ${res.total_mandis} Karnataka APMC mandis.`, 'success');
    } catch (err) {
      note(`APMC sync failed: ${err.message}`, 'error');
    } finally {
      syncBtn.textContent = oldText;
      syncBtn.disabled = false;
    }
  });
}

async function mountApmcExplorer(selector, options = {}) {
  const host = document.querySelector(selector);
  if (!host) return;

  const isKn = window.kmLang?.() === 'kn';
  const uid = selector.replace(/[^a-z0-9]/gi, '');
  host.innerHTML = `<div class="apmc-explorer-loading">${isKn ? 'ಕರ್ನಾಟಕದ 150+ ತಾಲೂಕು APMC ಮಂಡಿ ದರಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ…' : 'Loading live arrivals across 150+ Karnataka Taluk APMCs…'}</div>`;

  try {
    const [summary, districts] = await Promise.all([
      call('/apmc/summary'),
      call('/apmc/districts')
    ]);

    const districtOpts = districts.map(d => {
      const dLabel = window.trDistrict ? trDistrict(d.district) : d.district;
      return `<option value="${esc(d.district)}">${esc(dLabel)} (${d.mandi_count} · ${Math.round(d.arrival_tonnes)}T)</option>`;
    }).join('');

    const categories = [...new Set(Object.keys(AGRICULTURAL_CATALOG))];

    host.innerHTML = `
      <div class="apmc-explorer-shell">
        <div class="apmc-summary-strip">
          <div class="apmc-kpi"><small>${isKn ? 'ಸಕ್ರಿಯ ತಾಲೂಕು ಮಂಡಿಗಳು' : 'Active Taluk Mandis'}</small><strong>${summary.total_mandis}</strong></div>
          <div class="apmc-kpi"><small>${isKn ? 'ಕರ್ನಾಟಕ ಜಿಲ್ಲೆಗಳು' : 'Karnataka Districts'}</small><strong>${summary.total_districts} / 31</strong></div>
          <div class="apmc-kpi"><small>${isKn ? 'ದೈನಂದಿನ ಒಟ್ಟು ಆಗಮನ' : 'Daily Wholesale Arrivals'}</small><strong>${Number(summary.total_arrival_tonnes).toLocaleString()} T</strong></div>
          <div class="apmc-kpi"><small>${isKn ? 'ಇಂದಿನ ಗರಿಷ್ಠ ಏರಿಕೆ' : 'Top Gainer Today'}</small><strong>${esc(summary.top_gainer.crop)} (+${summary.top_gainer.change_pct}%)</strong></div>
          <div class="apmc-kpi"><small>${isKn ? 'ಸಿಂಕ್ ಮೂಲ' : 'Sync Source'}</small><strong style="font-size:12px">${esc(summary.sync_source)}</strong></div>
        </div>

        <div class="apmc-filter-bar">
          <input type="search" id="apmc-q-${uid}" placeholder="${isKn ? 'ಬೆಳೆ, ತಾಲೂಕು ಅಥವಾ ಮಂಡಿ ಹುಡುಕಿ (ಉದಾ: ಬ್ಯಾಡಗಿ, ರಾಗಿ, ಕೋಲಾರ)…' : 'Search crop, taluk or mandi (e.g. Byadgi, Ragi, Kolar)…'}">
          <select id="apmc-dist-${uid}">
            <option value="">${isKn ? 'ಎಲ್ಲಾ 31 ಜಿಲ್ಲೆಗಳು' : 'All 31 Districts'}</option>
            ${districtOpts}
          </select>
          <select id="apmc-cat-${uid}">
            <option value="">${isKn ? 'ಎಲ್ಲಾ ವರ್ಗಗಳು' : 'All Categories'}</option>
            ${categories.map(c => `<option value="${esc(c)}">${esc(window.trCategory ? trCategory(c) : c)}</option>`).join('')}
          </select>
          <select id="apmc-trend-${uid}">
            <option value="">${isKn ? 'ಎಲ್ಲಾ ಪ್ರವೃತ್ತಿ' : 'All Trends'}</option>
            <option value="up">${isKn ? 'ಏರಿಕೆ ▲' : 'Rising ▲'}</option>
            <option value="down">${isKn ? 'ಇಳಿಕೆ ▼' : 'Falling ▼'}</option>
            <option value="stable">${isKn ? 'ಸ್ಥಿರ ●' : 'Stable ●'}</option>
          </select>
          <select id="apmc-sort-${uid}">
            <option value="arrival_tonnes">${isKn ? 'ಗರಿಷ್ಠ ಆಗಮನ' : 'Highest Arrivals'}</option>
            <option value="price_desc">${isKn ? 'ಗರಿಷ್ಠ ಮಾದರಿ ಬೆಲೆ' : 'Highest Modal Price'}</option>
            <option value="price_asc">${isKn ? 'ಕನಿಷ್ಠ ಮಾದರಿ ಬೆಲೆ' : 'Lowest Modal Price'}</option>
            <option value="change_desc">${isKn ? 'ಹೆಚ್ಚು ಬೆಲೆ ಏರಿಕೆ' : 'Top Price Gainers'}</option>
            <option value="mandi">${isKn ? 'ಜಿಲ್ಲೆ ಮತ್ತು ಮಂಡಿ A–Z' : 'District & Mandi A–Z'}</option>
          </select>
        </div>

        <div class="apmc-table-meta" id="apmc-meta-${uid}"></div>
        <div class="apmc-table-wrap">
          <table class="apmc-table">
            <thead>
              <tr>
                <th>${isKn ? 'ಬೆಳೆ ಮತ್ತು ತಳಿ' : 'Commodity & Variety'}</th>
                <th>${isKn ? 'ತಾಲೂಕು APMC ಮಂಡಿ' : 'Taluk APMC Mandi'}</th>
                <th>${isKn ? 'ಕನಿಷ್ಠ – ಗರಿಷ್ಠ (₹/ಕ್ವಿಂ)' : 'Min – Max (₹/qtl)'}</th>
                <th>${isKn ? 'ಮಾದರಿ ದರ' : 'Modal Rate'}</th>
                <th>${isKn ? 'MSP ಬೆಂಬಲ ಬೆಲೆ' : 'MSP Benchmark'}</th>
                <th>${isKn ? 'ಆಗಮನ' : 'Arrivals'}</th>
                <th>${isKn ? '24ಗಂ ಬದಲಾವಣೆ' : '24h Trend'}</th>
                <th>${isKn ? '7-ದಿನ ಟ್ರೆಂಡ್' : '7d Chart'}</th>
                ${options.allowMarginLoad ? `<th>${isKn ? 'ಲಾಭಾಂಶ' : 'Margin'}</th>` : ''}
              </tr>
            </thead>
            <tbody id="apmc-rows-${uid}"></tbody>
          </table>
        </div>
      </div>
    `;

    const qEl = document.querySelector(`#apmc-q-${uid}`);
    const distEl = document.querySelector(`#apmc-dist-${uid}`);
    const catEl = document.querySelector(`#apmc-cat-${uid}`);
    const trendEl = document.querySelector(`#apmc-trend-${uid}`);
    const sortEl = document.querySelector(`#apmc-sort-${uid}`);
    const metaEl = document.querySelector(`#apmc-meta-${uid}`);
    const rowsEl = document.querySelector(`#apmc-rows-${uid}`);

    async function refreshRows() {
      const qs = new URLSearchParams({
        q: qEl.value.trim(),
        district: distEl.value,
        category: catEl.value,
        trend: trendEl.value,
        sort: sortEl.value,
        limit: '120'
      });
      const data = await call('/apmc/mandis?' + qs);
      const list = data.items || [];
      metaEl.textContent = `Showing ${list.length} of ${data.total} commodity arrivals across ${data.total_mandis} Karnataka taluk mandis · Arrival Date: ${list[0]?.arrival_date || 'Today'}`;

      if (!list.length) {
        rowsEl.innerHTML = `<tr><td colspan="${options.allowMarginLoad ? 9 : 8}" style="text-align:center;padding:24px;color:var(--muted)">No matching APMC arrivals found. Try clearing filters.</td></tr>`;
        return;
      }

      rowsEl.innerHTML = list.map(r => {
        const cls = r.trend === 'up' ? 'trend-up' : r.trend === 'down' ? 'trend-down' : 'trend-flat';
        const arrow = r.trend === 'up' ? '▲' : r.trend === 'down' ? '▼' : '●';
        const sign = r.change_pct > 0 ? '+' : '';
        const mspBadge = r.above_msp
          ? `<span class="msp-pill above">Above MSP (₹${r.msp}/kg)</span>`
          : `<span class="msp-pill below">Below MSP (₹${r.msp}/kg)</span>`;
        return `
          <tr>
            <td><strong>${esc(r.crop)}</strong><br><small class="muted-cell">${esc(r.variety)} · ${esc(r.category)}</small></td>
            <td><strong>${esc(r.mandi)}</strong><br><small class="muted-cell">${esc(r.district)} District</small></td>
            <td>₹${Math.round(r.min_price_qtl).toLocaleString()} – ₹${Math.round(r.max_price_qtl).toLocaleString()}</td>
            <td><strong class="rate-strong">₹${r.mandi_price}/kg</strong><br><small class="muted-cell">₹${Math.round(r.modal_price_qtl).toLocaleString()}/qtl</small></td>
            <td>${mspBadge}</td>
            <td><strong>${r.arrival_tonnes} T</strong></td>
            <td><span class="tick-chg ${cls}">${arrow} ${sign}${r.change_pct}%</span></td>
            <td><button type="button" class="btn btn-outline btn-sm" data-load-trend='${JSON.stringify({ crop: r.crop, mandi: r.mandi }).replace(/'/g, "&apos;")}'>📈 ${isKn ? 'ನೋಡಿ' : 'Trend'}</button></td>
            ${options.allowMarginLoad ? `<td><button type="button" class="btn btn-secondary btn-sm" data-load-margin='${JSON.stringify({ mandi: r.mandi_price, retail: r.retail_price, crop: r.crop }).replace(/'/g, "&apos;")}'>Calc ➔</button></td>` : ''}
          </tr>
        `;
      }).join('');
    }

    rowsEl.addEventListener('click', e => {
      const trendBtn = e.target.closest('[data-load-trend]');
      if (trendBtn) {
        const item = JSON.parse(trendBtn.dataset.loadTrend);
        document.querySelector('#apmc-modal-close')?.click();
        switchDashboardView('view-pricing');
        if (typeof loadApmcTrendChart === 'function') {
          loadApmcTrendChart(item.crop, item.mandi);
          document.querySelector('#apmc-trend-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }
      const btn = e.target.closest('[data-load-margin]');
      if (!btn) return;
      const item = JSON.parse(btn.dataset.loadMargin);
      switchDashboardView('view-pricing');
      const mandiEl = document.querySelector('#calc-mandi-rate');
      const retailEl = document.querySelector('#calc-retail-rate');
      const costEl = document.querySelector('#calc-cost');
      const directEl = document.querySelector('#calc-direct-price');
      if (mandiEl && retailEl && costEl && directEl) {
        mandiEl.value = item.mandi;
        retailEl.value = item.retail;
        costEl.value = Math.round(item.mandi * 0.6 * 10) / 10;
        directEl.value = Math.round((item.mandi + (item.retail - item.mandi) * 0.45) * 10) / 10;
        recalculateMargins();
        document.querySelector('#margin-calc-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        note(`Loaded ${item.crop} APMC rate (₹${item.mandi}/kg) into Margin Calculator.`, 'success');
      }
    });

    [qEl, distEl, catEl, trendEl, sortEl].forEach(el => {
      el?.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', refreshRows);
    });

    await refreshRows();
  } catch (e) {
    host.innerHTML = `<div class="notice error">Could not load Karnataka APMC feed: ${esc(e.message)}</div>`;
  }
}

/* ══════════════════════════════════════════════════
   NOTIFICATIONS BELL
   ══════════════════════════════════════════════════ */
function initNotifications() {
  const btn = document.querySelector('#notif-btn');
  const panel = document.querySelector('#notif-panel');
  const refreshBtn = document.querySelector('#notif-refresh');
  if (!btn || !panel) return;

  if (!btn.dataset.bound) {
    btn.dataset.bound = 'true';
    btn.addEventListener('click', e => {
      e.stopPropagation();
      panel.classList.toggle('hidden');
    });
    refreshBtn?.addEventListener('click', e => {
      e.stopPropagation();
      loadNotifications();
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('#notif-wrap')) panel.classList.add('hidden');
    });
  }
  loadNotifications();
}

async function loadNotifications() {
  if (!token) return;
  const listEl = document.querySelector('#notif-list');
  const countEl = document.querySelector('#notif-count');
  if (!listEl || !countEl) return;
  try {
    const items = await call('/notifications');
    const unread = items.filter(n => !n.read).length;
    countEl.textContent = String(unread);
    countEl.classList.toggle('hidden', unread === 0);

    listEl.innerHTML = items.length
      ? items.slice(0, 12).map(n => `
          <div class="notif-item ${n.read ? 'read' : 'unread'}" data-notif-id="${n.id}">
            <strong>${esc(n.title)}</strong>
            <p>${esc(n.message)}</p>
          </div>
        `).join('')
      : '<p style="font-size:12px;color:var(--muted);padding:10px">No notifications yet.</p>';

    if (!listEl.dataset.bound) {
      listEl.dataset.bound = 'true';
      listEl.addEventListener('click', async e => {
        const row = e.target.closest('[data-notif-id]');
        if (!row || row.classList.contains('read')) return;
        try {
          await call(`/notifications/${row.dataset.notifId}`, { method: 'PATCH' });
          row.classList.remove('unread');
          row.classList.add('read');
          const cur = Math.max(0, Number(countEl.textContent || 0) - 1);
          countEl.textContent = String(cur);
          countEl.classList.toggle('hidden', cur === 0);
        } catch {}
      });
    }
  } catch {}
}

/* ══════════════════════════════════════════════════
   DASHBOARD TAB NAVIGATION (ROLE-AWARE)
   ══════════════════════════════════════════════════ */
function initDashboardTabs() {
  const tabs = document.querySelectorAll('.dash-tab-btn');
  const panes = document.querySelectorAll('.dash-view-pane');
  if (!tabs.length || !panes.length) return;

  const role = window.kmRole || 'farmer';
  let firstVisibleTab = null;

  tabs.forEach(tab => {
    const allowed = (tab.dataset.roles || 'farmer,buyer,admin').split(',');
    const visible = allowed.includes(role);
    tab.classList.toggle('hidden', !visible);
    if (visible && !firstVisibleTab) firstVisibleTab = tab;

    if (!tab.dataset.boundTab) {
      tab.dataset.boundTab = 'true';
      tab.addEventListener('click', () => {
        const targetView = tab.dataset.view;
        tabs.forEach(t => t.classList.toggle('active', t === tab));
        panes.forEach(pane => pane.classList.toggle('active', pane.id === targetView));
        document.querySelector('#dash-tab-nav')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  });

  // Hide overview weather for buyers if not applicable
  const activeTab = document.querySelector('.dash-tab-btn.active:not(.hidden)') || firstVisibleTab;
  if (activeTab) activeTab.click();
}

function switchDashboardView(viewId) {
  const tab = document.querySelector(`.dash-tab-btn[data-view="${viewId}"]:not(.hidden)`);
  if (tab) tab.click();
}

/* ══════════════════════════════════════════════════
   WEATHER FORMATTER
   ══════════════════════════════════════════════════ */
function formatWeatherResult(data) {
  if (!data || !data.weather) return `<pre>${JSON.stringify(data, null, 2)}</pre>`;
  const cur = data.weather.current || {};
  const daily = data.weather.daily || {};
  const dates = daily.time || [];
  const maxTemps = daily.temperature_2m_max || [];
  const minTemps = daily.temperature_2m_min || [];
  const rainProbs = daily.precipitation_probability_max || [];

  let html = `
    <div class="weather-report-card">
      <div class="weather-current-row">
        <div>
          <span class="weather-temp-main">${cur.temperature_2m !== undefined ? Math.round(cur.temperature_2m) : '--'}°C</span>
          <span class="weather-temp-label">Live Farm Temperature</span>
        </div>
        <div class="weather-sub-metrics">
          <div>💧 Humidity: <strong>${cur.relative_humidity_2m ?? '--'}%</strong></div>
          <div>💨 Wind: <strong>${cur.wind_speed_10m ?? '--'} km/h</strong></div>
          <div>🌧 Rain: <strong>${cur.precipitation ?? 0} mm</strong></div>
        </div>
      </div>
  `;

  if (data.advisories && data.advisories.length) {
    html += `<div class="weather-advisories"><strong>🌾 Field Advisory:</strong><ul>${data.advisories.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  }

  if (dates.length) {
    html += `<div class="weather-daily-grid">`;
    for (let i = 0; i < Math.min(dates.length, 7); i++) {
      const dayName = new Date(dates[i]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      html += `
        <div class="weather-day-item">
          <span class="w-date">${dayName}</span>
          <span class="w-temp">${Math.round(maxTemps[i] || 0)}°C / ${Math.round(minTemps[i] || 0)}°C</span>
          <span class="w-rain">🌧 ${rainProbs[i] ?? 0}% rain</span>
        </div>
      `;
    }
    html += `</div>`;
  }

  html += `</div>`;
  return html;
}

/* ══════════════════════════════════════════════════
   AI SOIL & CROP ASSISTANT
   ══════════════════════════════════════════════════ */
const SOIL_PRESETS = {
  "mandya": { N: 55, P: 28, K: 42, ph: 6.5, temperature: 26, humidity: 65, rainfall: 85 },
  "belagavi": { N: 85, P: 38, K: 55, ph: 7.4, temperature: 27, humidity: 60, rainfall: 95 },
  "shivamogga": { N: 45, P: 18, K: 35, ph: 5.6, temperature: 24, humidity: 80, rainfall: 190 },
  "raichur": { N: 95, P: 45, K: 60, ph: 7.2, temperature: 31, humidity: 50, rainfall: 75 },
  "kolar": { N: 60, P: 32, K: 48, ph: 6.8, temperature: 27, humidity: 55, rainfall: 70 }
};

function initSoilAssistant() {
  const presetDropdown = document.querySelector('#soil-preset-dropdown');
  const soilForm = document.querySelector('#soil-assistant-form');
  const outputBox = document.querySelector('#soil-output-card');

  if (presetDropdown && soilForm && !presetDropdown.dataset.bound) {
    presetDropdown.dataset.bound = 'true';
    presetDropdown.addEventListener('change', () => {
      const val = presetDropdown.value;
      if (SOIL_PRESETS[val]) {
        const p = SOIL_PRESETS[val];
        for (const [key, num] of Object.entries(p)) {
          if (soilForm.elements[key]) soilForm.elements[key].value = num;
        }
      }
    });
  }

  if (soilForm && outputBox && !soilForm.dataset.bound) {
    soilForm.dataset.bound = 'true';
    soilForm.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(soilForm);
      const payload = {};
      for (const [k, v] of fd.entries()) payload[k] = Number(v);

      outputBox.innerHTML = `
        <div class="advisor-loading-box">
          <div class="pulse-dot ai-dot" style="width:16px;height:16px;margin:0 auto 12px"></div>
          <strong>Analyzing Soil Chemical Balance…</strong>
          <p>Evaluating ICAR & UAS Karnataka agronomic suitability models…</p>
        </div>
      `;

      try {
        const res = await call('/crop-recommendations', { method: 'POST', body: JSON.stringify(payload) });
        renderSoilResults(res, outputBox);
      } catch (err) {
        outputBox.innerHTML = `<div class="notice error">Failed to evaluate soil: ${esc(err.message)}</div>`;
      }
    });
  }
}

function renderSoilResults(data, container) {
  const recs = data.recommendations || [];
  const advisories = data.soil_health_advisory || [];
  const engine = data.engine || 'Agronomic Intelligence Engine';

  let html = `
    <div class="soil-results-content">
      <div class="soil-res-badge">✓ ${esc(engine)}</div>
      <h4 class="soil-recs-title">🌟 Top Recommended Crops</h4>
      <div class="soil-rec-list">
  `;

  recs.forEach((r, idx) => {
    const pct = Math.round(r.model_class_probability * 100);
    const star = idx === 0 ? '🥇 Best Match' : idx === 1 ? '🥈 Strong Suitability' : '🥉 Alternative';
    html += `
      <div class="soil-rec-item">
        <div class="rec-header">
          <strong>${esc(r.crop)}</strong>
          <span class="rec-score">${pct}% Compatibility</span>
        </div>
        <div class="rec-bar-wrap">
          <div class="rec-bar-fill" style="width:${pct}%"></div>
        </div>
        <small class="rec-star">${star}</small>
      </div>
    `;
  });

  html += `</div>`;

  if (advisories.length) {
    html += `
      <div class="soil-advisory-box">
        <h4>🧪 Soil Health & Nutrient Correction</h4>
        <ul>
          ${advisories.map(a => `<li>${esc(a)}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  html += `
      <div class="soil-action-note">
        <small>💡 Tip: Use your best-suited crop above when creating a new field tracking entry under <strong>My Land & Fields</strong>.</small>
      </div>
    </div>
  `;

  container.innerHTML = html;
}

/* ══════════════════════════════════════════════════
   MARKET INTELLIGENCE & PRICE MARGIN CALCULATOR
   ══════════════════════════════════════════════════ */
async function initMarketMarginCalculator() {
  try {
    const rates = await call('/market-rates');
    marketRatesData = rates;
    populateMarketCalculator(rates);
    populateOverviewMandiTicker(rates);
  } catch (e) {
    console.error('Could not load market rates:', e);
  }
}

function populateMarketCalculator(rates) {
  const cropSelect = document.querySelector('#margin-crop-select');
  if (!cropSelect || !rates.length) return;

  cropSelect.innerHTML = rates.map((r, i) =>
    `<option value="${i}">${esc(r.crop)} · ${esc(r.taluk || r.mandi)} APMC: ₹${r.mandi_price}/${r.unit} | Retail: ₹${r.retail_price}/${r.unit}</option>`
  ).join('');

  if (!cropSelect.dataset.bound) {
    cropSelect.dataset.bound = 'true';
    cropSelect.addEventListener('change', updateCalculatorValues);

    const costInput = document.querySelector('#calc-cost');
    const qtyInput = document.querySelector('#calc-qty');
    const directPriceInput = document.querySelector('#calc-direct-price');

    [costInput, qtyInput, directPriceInput].forEach(inp => {
      if (inp) inp.addEventListener('input', recalculateMargins);
    });
  }

  updateCalculatorValues();
}

function updateCalculatorValues() {
  const cropSelect = document.querySelector('#margin-crop-select');
  if (!cropSelect || !marketRatesData.length) return;

  const idx = Number(cropSelect.value) || 0;
  const item = marketRatesData[idx];
  if (!item) return;

  document.querySelector('#calc-mandi-rate').value = item.mandi_price;
  document.querySelector('#calc-retail-rate').value = item.retail_price;

  const estimatedCost = Math.round(item.mandi_price * 0.6 * 10) / 10;
  document.querySelector('#calc-cost').value = estimatedCost;

  const recommendedDirect = Math.round((item.mandi_price + (item.retail_price - item.mandi_price) * 0.45) * 10) / 10;
  document.querySelector('#calc-direct-price').value = recommendedDirect;

  recalculateMargins();
}

function recalculateMargins() {
  const mandiRate = Number(document.querySelector('#calc-mandi-rate')?.value) || 0;
  const retailRate = Number(document.querySelector('#calc-retail-rate')?.value) || 0;
  const cost = Number(document.querySelector('#calc-cost')?.value) || 0;
  const qty = Number(document.querySelector('#calc-qty')?.value) || 0;
  const directPrice = Number(document.querySelector('#calc-direct-price')?.value) || 0;

  const totalCost = cost * qty;
  const mandiRevenue = mandiRate * qty;
  const mandiProfit = Math.max(0, mandiRevenue - totalCost);
  const mandiMarginPct = totalCost > 0 ? Math.round((mandiProfit / totalCost) * 100) : 0;

  const directRevenue = directPrice * qty;
  const directProfit = Math.max(0, directRevenue - totalCost);
  const directMarginPct = totalCost > 0 ? Math.round((directProfit / totalCost) * 100) : 0;

  const extraProfit = directProfit - mandiProfit;
  const extraProfitPct = mandiProfit > 0 ? Math.round((extraProfit / mandiProfit) * 100) : 0;
  const buyerSavingPerKg = Math.max(0, Math.round((retailRate - directPrice) * 10) / 10);
  const buyerSavingPct = retailRate > 0 ? Math.round((buyerSavingPerKg / retailRate) * 100) : 0;

  document.querySelector('#res-mandi-price').textContent = `₹${mandiRate} / kg`;
  document.querySelector('#res-mandi-profit').textContent = `₹${Math.round(mandiProfit).toLocaleString()}`;
  document.querySelector('#res-mandi-margin').textContent = `${mandiMarginPct}%`;

  document.querySelector('#res-direct-price').textContent = `₹${directPrice} / kg`;
  document.querySelector('#res-direct-profit').textContent = `₹${Math.round(directProfit).toLocaleString()}`;
  document.querySelector('#res-direct-margin').textContent = `${directMarginPct}%`;

  const isKn = window.kmLang?.() === 'kn';
  const extraProfitEl = document.querySelector('#res-extra-profit');
  if (extraProfitEl) {
    extraProfitEl.textContent = extraProfit >= 0
      ? (isKn
          ? `+₹${Math.round(extraProfit).toLocaleString()} ನಿಮಗೆ ಹೆಚ್ಚುವರಿ ಲಾಭ (+${extraProfitPct}% ಹೆಚ್ಚಳ)`
          : `+₹${Math.round(extraProfit).toLocaleString()} Extra Profit for You (+${extraProfitPct}% gain)`)
      : (isKn
          ? `₹${Math.round(extraProfit).toLocaleString()} (ನೇರ ಬೆಲೆ ಮಂಡಿ ದರಕ್ಕಿಂತ ಕಡಿಮೆಯಿದೆ)`
          : `₹${Math.round(extraProfit).toLocaleString()} (Direct price is below mandi rate)`);
  }

  const buyerSavingEl = document.querySelector('#res-buyer-savings');
  if (buyerSavingEl) {
    buyerSavingEl.textContent = buyerSavingPerKg > 0
      ? (isKn
          ? `ನಿಮ್ಮ ಖರೀದಿದಾರರಿಗೂ ಪ್ರತಿ ಕೆ.ಜಿ ಗೆ ₹${buyerSavingPerKg} ಉಳಿತಾಯ (ಸೂಪರ್‌ಮಾರ್ಕೆಟ್‌ಗಿಂತ ${buyerSavingPct}% ಕಡಿಮೆ)!`
          : `Your buyers save ₹${buyerSavingPerKg}/kg (${buyerSavingPct}% cheaper than supermarket retail)!`)
      : (isKn ? `ನೇರ ಬೆಲೆ ಚಿಲ್ಲರೆ ದರಕ್ಕೆ ಸಮ ಅಥವಾ ಹೆಚ್ಚಾಗಿದೆ.` : `Direct price is equal to or higher than retail rate.`);
  }
}

function populateOverviewMandiTicker(rates) {
  const box = document.querySelector('#overview-mandi-box');
  if (!box || !rates.length) return;
  const isKn = window.kmLang?.() === 'kn';

  box.innerHTML = `
    <div class="mandi-ticker-grid">
      ${rates.slice(0, 6).map(r => `
        <div class="mandi-ticker-pill">
          <span class="crop-name">${esc(r.crop)}</span>
          <span class="crop-rate">₹${r.mandi_price}/${r.unit}</span>
          <span class="crop-msp">${esc((r.mandi || '').split(',')[0])} · MSP ₹${r.msp}</span>
        </div>
      `).join('')}
    </div>
    <div class="ticker-footer" style="margin-top:12px">
      <button type="button" class="btn btn-secondary btn-sm" onclick="switchDashboardView('view-pricing')">
        ${isKn ? 'ಎಲ್ಲಾ 150+ APMC ಮಂಡಿಗಳು ಮತ್ತು ಲಾಭಾಂಶ ಲೆಕ್ಕಾಚಾರ ತೆರೆಯಿರಿ ➔' : 'Open Full 150+ APMC Mandis & Margin Calculator ➔'}
      </button>
    </div>
  `;
}

/* ══════════════════════════════════════════════════
   REFERENCE DROPDOWNS & CASCADING CATEGORIES
   ══════════════════════════════════════════════════ */
function buildSidebar() {
  const nav = document.querySelector('#sidebar-links');
  if (!nav) return;
  const role = window.kmRole || 'farmer';
  const isKn = window.kmLang?.() === 'kn';
  const allItems = [
    [isKn ? '📊 ಅವಲೋಕನ' : '📊 Overview', '#dashboard', 'view-overview', ['farmer', 'buyer', 'admin']],
    [isKn ? '🌾 ನನ್ನ ಭೂಮಿ ಮತ್ತು ಹೊಲಗಳು' : '🌾 My Land & Fields', '#dashboard', 'view-land', ['farmer']],
    [isKn ? '🧪 AI ಮಣ್ಣು ಮತ್ತು ಬೆಳೆ ಸಲಹೆಗಾರ' : '🧪 AI Soil & Crop Advisor', '#dashboard', 'view-soil', ['farmer']],
    [isKn ? '📈 APMC ಮಂಡಿಗಳು ಮತ್ತು ಲಾಭಾಂಶ' : '📈 APMC Mandis & Margins', '#dashboard', 'view-pricing', ['farmer', 'buyer', 'admin']],
    [isKn ? '📦 ಉತ್ಪನ್ನ ಮಾರಾಟ ಮತ್ತು ಆರ್ಡರ್‌ಗಳು' : '📦 Produce Sales & Orders', '#dashboard', 'view-harvest', ['farmer']],
    [isKn ? '🛒 ನನ್ನ ಕಾರ್ಟ್ ಮತ್ತು ಆರ್ಡರ್‌ಗಳು' : '🛒 My Cart & Orders', '#dashboard', 'view-buyer', ['buyer']],
    [isKn ? '💰 ಕೃಷಿ ಹಣಕಾಸು' : '💰 Farm Finances', '#dashboard', 'view-finances', ['farmer']],
    [isKn ? '🏛️ ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು' : '🏛️ Govt Schemes', '#dashboard', 'view-schemes', ['farmer']],
    [isKn ? '🛠️ ನಿರ್ವಾಹಕ ಫಲಕ' : '🛠️ Admin Console', '#dashboard', 'view-admin', ['admin']],
    [isKn ? '🚀 ಮುಂದಿನ ಸೌಲಭ್ಯಗಳು' : '🚀 Things to Come', '#dashboard', 'view-roadmap', ['farmer', 'buyer', 'admin']],
    [isKn ? '🏬 ಮಾರುಕಟ್ಟೆ ನೋಡಿ' : '🏬 Browse Marketplace', '#market', '', ['farmer', 'buyer', 'admin']],
    [isKn ? '✦ ಇತ್ತೀಚಿನ ಚಟುವಟಿಕೆ' : '✦ Recent Activity', '#activity-card', '', ['farmer', 'buyer', 'admin']]
  ];

  const items = allItems.filter(it => it[3].includes(role));

  nav.innerHTML = items.map(([label, href, viewTarget], index) =>
    `<a class="sidebar-link${index === 0 ? ' active' : ''}" href="${href}" data-view-target="${viewTarget}" data-sidebar-idx="${index}">
      <span class="sidebar-number">${String(index + 1).padStart(2, '0')}</span>
      <span>${esc(label)}</span>
    </a>`
  ).join('');

  if (!nav.dataset.bound) {
    nav.dataset.bound = 'true';
    nav.addEventListener('click', e => {
      const link = e.target.closest('.sidebar-link');
      if (!link) return;
      e.preventDefault();
      const viewTarget = link.dataset.viewTarget;
      const href = link.getAttribute('href');
      if (viewTarget) {
        switchDashboardView(viewTarget);
      } else if (href) {
        if (href === '#activity-card') {
          document.querySelector('#workspace')?.classList.remove('hidden');
          if (typeof loadActivity === 'function') loadActivity();
        }
        const targetEl = document.querySelector(href);
        targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      nav.querySelectorAll('.sidebar-link').forEach(a => a.classList.toggle('active', a === link));
    });
  }
}

function populateMarketplaceCategories() {
  const categories = Object.keys(AGRICULTURAL_CATALOG);
  const isKn = window.kmLang?.() === 'kn';
  const marketCategorySelect = document.querySelector('#market-category');
  if (marketCategorySelect) {
    const oldVal = marketCategorySelect.value;
    marketCategorySelect.innerHTML = `<option value="">${isKn ? 'ಎಲ್ಲಾ ವರ್ಗಗಳು' : 'All Categories'}</option>` +
      categories.map(cat => `<option value="${esc(cat)}">${esc(window.trCategory ? trCategory(cat) : cat)}</option>`).join('');
    if (oldVal) marketCategorySelect.value = oldVal;
  }
}

async function populateReferenceSelects() {
  try {
    const [farms, crops] = await Promise.all([
      call('/farms'),
      call('/crops').catch(() => [])
    ]);

    const farmOptions = '<option value="">Choose farm</option>' + farms.map(f => `<option value="${f.id}">${esc(f.name)} · ${esc(f.district)}</option>`).join('');
    document.querySelectorAll('[data-farm-select]').forEach(el => { const old = el.value; el.innerHTML = farmOptions; if (old) el.value = old; });

    // Populate Crops for Track Crop forms
    const cropOptions = '<option value="">Choose crop</option>' + crops.map(c => `<option value="${c.id}">${esc(c.name)} (${esc(c.category)})</option>`).join('');
    document.querySelectorAll('[data-crop-select]').forEach(el => { const old = el.value; el.innerHTML = cropOptions; if (old) el.value = old; });

    // Populate Flat Crop Names (e.g. Disease Screening)
    const allCropNames = Object.values(AGRICULTURAL_CATALOG).flat();
    document.querySelectorAll('[data-crop-name-select]').forEach(el => {
      if (el.id === 'prod-name-dropdown') return;
      const old = el.value;
      el.innerHTML = '<option value="">Choose crop (optional)</option>' + allCropNames.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
      if (old) el.value = old;
    });

    // Populate Farm Districts (include Karnataka districts if user hasn't added a farm yet)
    const districts = [...new Set(farms.map(f => f.district).filter(Boolean))];
    document.querySelectorAll('[data-farm-district-select]').forEach(el => {
      const old = el.value;
      el.innerHTML = '<option value="">Choose farm district</option>' + districts.map(d => `<option>${esc(d)}</option>`).join('');
      if (old) el.value = old;
    });

    populateMarketplaceCategories();
    const categories = Object.keys(AGRICULTURAL_CATALOG);
    const isKn = window.kmLang?.() === 'kn';

    const prodCategorySelect = document.querySelector('#prod-category-dropdown');
    const prodNameSelect = document.querySelector('#prod-name-dropdown');

    if (prodCategorySelect && prodNameSelect) {
      prodCategorySelect.innerHTML = `<option value="">${isKn ? 'ವರ್ಗ ಆಯ್ಕೆಮಾಡಿ' : 'Choose Category'}</option>` + categories.map(cat => `<option value="${esc(cat)}">${esc(window.trCategory ? trCategory(cat) : cat)}</option>`).join('');

      if (!prodCategorySelect.dataset.bound) {
        prodCategorySelect.dataset.bound = 'true';
        prodCategorySelect.addEventListener('change', () => {
          const selectedCat = prodCategorySelect.value;
          const knNow = window.kmLang?.() === 'kn';
          if (!selectedCat || !AGRICULTURAL_CATALOG[selectedCat]) {
            prodNameSelect.innerHTML = `<option value="">${knNow ? 'ಮೊದಲು ವರ್ಗ ಆಯ್ಕೆಮಾಡಿ…' : 'Select category first…'}</option>`;
            return;
          }
          const cropList = AGRICULTURAL_CATALOG[selectedCat];
          prodNameSelect.innerHTML = `<option value="">${knNow ? 'ಉತ್ಪನ್ನ ಆಯ್ಕೆಮಾಡಿ' : 'Select Produce'}</option>` +
            cropList.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('') +
            `<option value="Other">${knNow ? 'ಇತರೆ (Other)' : 'Other (Custom produce)'}</option>`;
        });
      }

      if (prodCategorySelect.value) {
        prodCategorySelect.dispatchEvent(new Event('change'));
      }
    }

    const listing = document.querySelector('#productform');
    if (listing && !listing.dataset.boundFarm) {
      listing.dataset.boundFarm = 'true';
      listing.elements.farm_id?.addEventListener('change', () => {
        const farm = farms.find(f => String(f.id) === listing.elements.farm_id.value);
        if (farm && listing.elements.location) listing.elements.location.value = farm.district;
      });
    }

    if (farms.length > 0) {
      loadOverviewWeather(farms[0].id);
    } else {
      const wBox = document.querySelector('#overview-weather-box');
      if (wBox) wBox.innerHTML = `<p style="font-size:13px;color:var(--muted)">Add your first field under <strong>My Land & Fields</strong> (GPS coordinates auto-fill!) to unlock 7-day micro-climate radar in °C.</p>`;
    }
  } catch (e) {
    note(`Could not load farms and crop catalog: ${e.message}`, 'error');
  }
}

async function loadOverviewWeather(farmId) {
  const box = document.querySelector('#overview-weather-box');
  if (!box || !farmId) return;
  try {
    const res = await call(`/weather/${farmId}`);
    box.innerHTML = formatWeatherResult(res);
  } catch {
    box.innerHTML = `<p style="font-size:12px;color:var(--muted)">Weather radar available when GPS coordinates are saved on your farm.</p>`;
  }
}

/* ══════════════════════════════════════════════════
   FARMER INVENTORY & RICH VISUAL RENDERERS
   ══════════════════════════════════════════════════ */
async function loadMyListings() {
  const host = document.querySelector('#my-listings-manager');
  if (!host || window.kmRole !== 'farmer') return;
  const isKn = window.kmLang?.() === 'kn';
  try {
    const items = await call('/my/products');
    if (!items.length) {
      host.innerHTML = `<p style="color:var(--muted);font-size:13px">${isKn ? 'ಇನ್ನೂ ಯಾವುದೇ ಉತ್ಪನ್ನಗಳನ್ನು ಪಟ್ಟಿ ಮಾಡಲಾಗಿಲ್ಲ. ನೇರವಾಗಿ ಮಾರಾಟ ಮಾಡಲು ಮೇಲೆ ಫಸಲು ಪ್ರಕಟಿಸಿ.' : 'No produce listed yet. Publish a harvest above to start selling directly.'}</p>`;
      return;
    }
    const seenKeys = new Set();
    const dupIds = [];
    for (const p of items) {
      const k = `${p.name}|${p.category}|${p.location}|${p.price_per_unit}|${p.quantity}`;
      if (seenKeys.has(k)) dupIds.push(p.id);
      else seenKeys.add(k);
    }
    host.innerHTML = `
      ${dupIds.length ? `<div style="margin-bottom:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><small style="color:var(--muted)">${isKn ? `${dupIds.length} ನಕಲಿ (duplicate) ಪಟ್ಟಿಗಳು ಕಂಡುಬಂದಿವೆ` : `${dupIds.length} duplicate listings detected`}</small><button type="button" class="btn btn-secondary btn-sm" data-dedupe-listings="${dupIds.join(',')}">${isKn ? `🧹 ${dupIds.length} ನಕಲಿ ಪಟ್ಟಿಗಳನ್ನು ಅಳಿಸಿ` : `🧹 Remove ${dupIds.length} Duplicates`}</button></div>` : ''}
      <div class="my-listings-grid">
        ${items.map(p => `
          <div class="my-listing-item">
            <div>
              <strong>${esc(p.name)}</strong> <span class="order-status-badge status-${esc(p.status)}">${esc(p.status)}</span>
              <div style="font-size:12px;color:var(--muted)">${p.quantity} ${esc(p.unit)} · ₹${p.price_per_unit}/${esc(p.unit)} · ${esc(window.trDistrict ? trDistrict(p.location) : p.location)}</div>
            </div>
            <div class="my-listing-actions">
              ${p.status === 'available'
                ? `<button type="button" class="btn btn-outline btn-sm" data-listing-status="${p.id}" data-next="removed">${isKn ? 'ನಿಲ್ಲಿಸಿ' : 'Pause'}</button>`
                : `<button type="button" class="btn btn-secondary btn-sm" data-listing-status="${p.id}" data-next="available">${isKn ? 'ಸಕ್ರಿಯಗೊಳಿಸಿ' : 'Re-Activate'}</button>`}
              <button type="button" class="btn btn-danger-sm" data-delete-product="${p.id}">${isKn ? '🗑️ ಅಳಿಸಿ' : '🗑️ Delete'}</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (e) {
    host.innerHTML = `<p class="notice error">${esc(e.message)}</p>`;
  }
}

function renderFieldRecords(farms, crops, irrigation = []) {
  const stages = ['sowing', 'germination', 'vegetative', 'flowering', 'fruiting', 'maturity', 'harvest'];
  return `
    <div class="rich-records-wrap">
      ${farms.length ? `<h4>Registered Fields (${farms.length})</h4><div class="rich-mini-grid">${farms.map(f => `<div class="rich-mini-card"><strong>${esc(f.name)}</strong><span>${esc(f.district)} · ${f.area_acres} acres</span></div>`).join('')}</div>` : ''}
      ${crops.length ? `
        <h4 style="margin-top:12px">Active Crop Schedules (${crops.length})</h4>
        <div class="rich-mini-list">
          ${crops.map(c => `
            <div class="rich-mini-row">
              <div><strong>${esc(c.crop)}</strong> (${c.area_acres} acres) · <small>${esc(c.status)}</small></div>
              <select class="stage-mini-select" data-crop-stage="${c.id}">
                <option value="">Stage: ${esc(c.growth_stage || 'Set stage')}</option>
                ${stages.map(s => `<option value="${s}" ${c.growth_stage === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
          `).join('')}
        </div>
      ` : '<p style="font-size:12px;color:var(--muted);margin-top:8px">No crops assigned yet.</p>'}
      ${irrigation.length ? `
        <h4 style="margin-top:12px">Irrigation Tasks</h4>
        <div class="rich-mini-list">
          ${irrigation.slice(0, 5).map(ir => `
            <div class="rich-mini-row">
              <span>${ir.completed ? '✅' : '💧'} ${new Date(ir.scheduled_for).toLocaleString()} ${ir.notes ? '· ' + esc(ir.notes) : ''}</span>
              ${!ir.completed ? `<button type="button" class="btn btn-secondary btn-sm" data-complete-irrigation="${ir.id}">Mark Done</button>` : '<small style="color:var(--forest)">Completed</small>'}
            </div>
          `).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

function renderFinanceReport(res) {
  const inc = Number(res.total_income || 0);
  const exp = Number(res.total_expenses || 0);
  const profit = Number(res.estimated_profit || 0);
  const total = Math.max(1, inc + exp);
  const incPct = Math.round((inc / total) * 100);
  return `
    <div class="finance-visual-card">
      <div class="finance-kpi-row">
        <div class="f-kpi f-inc"><small>Total Income (${res.income_count})</small><strong>₹${inc.toLocaleString()}</strong></div>
        <div class="f-kpi f-exp"><small>Total Expenses (${res.expense_count})</small><strong>₹${exp.toLocaleString()}</strong></div>
        <div class="f-kpi ${profit >= 0 ? 'f-pos' : 'f-neg'}"><small>Net Profit / Loss</small><strong>${profit >= 0 ? '+' : ''}₹${profit.toLocaleString()}</strong></div>
      </div>
      <div class="finance-bar"><div class="finance-bar-inc" style="width:${incPct}%"></div></div>
      <small style="color:var(--muted)">Income vs Expense Ratio (${incPct}% income)</small>
    </div>
  `;
}

function renderDiseaseResult(res) {
  if (res.status === 'predicted') {
    return `
      <div class="disease-visual-card">
        <div class="soil-res-badge">✓ ${esc(res.model_version)}</div>
        <h4>${esc(res.disease)} (${Math.round((res.confidence || 0) * 100)}% confidence)</h4>
        <p>${esc(res.note)}</p>
      </div>
    `;
  }
  const m = res.metrics || {};
  return `
    <div class="disease-visual-card">
      <div class="soil-res-badge">🔬 Preliminary Visual Chlorophyll Screen</div>
      <h4 style="margin:8px 0 4px;color:var(--forest)">${esc(res.visual_health_indicator || res.message || 'Analyzed')}</h4>
      ${m.healthy_green_pct !== undefined ? `
        <div class="leaf-metrics-bars">
          <div><small>Healthy Green: <strong>${m.healthy_green_pct}%</strong></small><div class="rec-bar-wrap"><div class="rec-bar-fill" style="width:${m.healthy_green_pct}%"></div></div></div>
          <div><small>Yellowing / Chlorosis: <strong>${m.yellowing_chlorosis_pct}%</strong></small><div class="rec-bar-wrap"><div class="rec-bar-fill" style="width:${m.yellowing_chlorosis_pct}%;background:var(--amber)"></div></div></div>
          <div><small>Dark / Necrotic Spots: <strong>${m.dark_spot_pct}%</strong></small><div class="rec-bar-wrap"><div class="rec-bar-fill" style="width:${m.dark_spot_pct}%;background:var(--clay)"></div></div></div>
        </div>
      ` : ''}
      ${res.recommended_action ? `<p style="margin-top:10px;font-size:12px"><strong>Action:</strong> ${esc(res.recommended_action)}</p>` : ''}
      <small style="color:var(--muted)">${esc(res.note || '')}</small>
    </div>
  `;
}

/* ══════════════════════════════════════════════════
   VOICE ASSISTANT, ONBOARDING, TRENDS, SCHEMES & UPI
   ══════════════════════════════════════════════════ */
function speakText(text, lang) {
  if (!text || !('speechSynthesis' in window)) {
    note(window.kmLang?.() === 'kn' ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಓದುವಿಕೆ ಬೆಂಬಲವಿಲ್ಲ.' : 'Voice read-aloud is not supported in this browser.', 'error');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(String(text));
    const targetLang = (lang || window.kmLang?.() || 'kn') === 'kn' ? 'kn-IN' : 'en-IN';
    utter.lang = targetLang;
    const voices = window.speechSynthesis.getVoices?.() || [];
    const matched = voices.find(v => v.lang?.toLowerCase().startsWith(targetLang.split('-')[0])) || voices.find(v => v.lang?.toLowerCase().includes('in'));
    if (matched) utter.voice = matched;
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  } catch (e) {
    note(e.message || 'Voice playback failed.', 'error');
  }
}

function startVoiceDictation(btn, inputEl, onRecognized) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const isKn = window.kmLang?.() === 'kn';
  if (!SR) {
    note(isKn ? 'ಧ್ವನಿ ಇನ್‌ಪುಟ್ Chrome ಅಥವಾ Edge ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಲಭ್ಯವಿದೆ.' : 'Voice dictation requires Chrome or Edge SpeechRecognition support.', 'error');
    return;
  }
  if (!inputEl) return;
  try {
    const rec = new SR();
    rec.lang = isKn ? 'kn-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    btn.classList.add('listening');
    btn.disabled = true;
    rec.onresult = ev => {
      const transcript = ev.results?.[0]?.[0]?.transcript?.trim() || '';
      if (transcript) {
        inputEl.value = transcript;
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        if (typeof onRecognized === 'function') onRecognized(transcript);
        note((isKn ? 'ಗುರುತಿಸಿದ ಧ್ವನಿ: ' : 'Heard: ') + transcript, 'success');
      }
    };
    rec.onerror = ev => {
      note((isKn ? 'ಧ್ವನಿ ದೋಷ: ' : 'Voice error: ') + (ev.error || 'mic unavailable'), 'error');
    };
    rec.onend = () => {
      btn.classList.remove('listening');
      btn.disabled = false;
    };
    rec.start();
  } catch (e) {
    btn.classList.remove('listening');
    btn.disabled = false;
    note(e.message || 'Microphone error.', 'error');
  }
}

function initVoiceControls() {
  const searchMic = document.querySelector('#search-voice-btn');
  if (searchMic && !('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
    searchMic.title = 'Voice search requires Chrome/Edge';
  }
}

async function renderOnboardingStepper(me) {
  const box = document.querySelector('#onboarding-stepper');
  if (!box || !me) return;
  const isKn = window.kmLang?.() === 'kn';
  try {
    let steps = [];
    if (me.role === 'farmer') {
      const [farms, crops, products] = await Promise.all([
        call('/farms').catch(() => []),
        call('/farm-crops').catch(() => []),
        call('/my/products').catch(() => []),
      ]);
      steps = [
        { done: farms.length > 0, view: 'view-land', title: isKn ? '1. ಹೊಲ ಸೇರಿಸಿ' : '1. Save Your Farm', sub: isKn ? `${farms.length} ಹೊಲಗಳು` : `${farms.length} farm(s)` },
        { done: crops.length > 0, view: 'view-soil', title: isKn ? '2. ಮಣ್ಣು & ಬೆಳೆ ಟ್ರ್ಯಾಕ್' : '2. Soil & Crop Plan', sub: isKn ? `${crops.length} ಬೆಳೆಗಳು` : `${crops.length} tracked crop(s)` },
        { done: products.length > 0, view: 'view-harvest', title: isKn ? '3. ಫಸಲು ಮಾರಾಟ ಪಟ್ಟಿ' : '3. List Produce Direct', sub: isKn ? `${products.length} ಪಟ್ಟಿಗಳು` : `${products.length} listing(s)` },
      ];
    } else if (me.role === 'buyer') {
      const [cart, orders] = await Promise.all([
        call('/cart').catch(() => ({ items: [] })),
        call('/orders').catch(() => []),
      ]);
      const hasCart = (cart?.items?.length || 0) > 0 || orders.length > 0;
      const hasOrder = orders.length > 0;
      const hasPaid = orders.some(o => o.payment_status && o.payment_status !== 'unpaid');
      steps = [
        { done: hasCart, scroll: '#market', title: isKn ? '1. ಮಾರುಕಟ್ಟೆ ಆಯ್ಕೆ' : '1. Pick Fresh Harvest', sub: isKn ? 'ರೈತರಿಂದ ನೇರ ಖರೀದಿ' : 'Farm-gate prices' },
        { done: hasOrder, view: 'view-buyer', title: isKn ? '2. ಆರ್ಡರ್ ಮಾಡಿ' : '2. Place Order', sub: isKn ? `${orders.length} ಆರ್ಡರ್` : `${orders.length} order(s)` },
        { done: hasPaid, view: 'view-buyer', title: isKn ? '3. UPI QR & ರಶೀದಿ' : '3. UPI QR & Receipt', sub: isKn ? '0% ಕಮಿಷನ್ ಪಾವತಿ' : 'Direct farmer UPI' },
      ];
    } else {
      steps = [
        { done: true, view: 'view-admin', title: isKn ? '1. ವೇದಿಕೆ ವಿಶ್ಲೇಷಣೆ' : '1. Platform Metrics', sub: isKn ? 'ಲೈವ್ ಅಂಕಿಅಂಶಗಳು' : 'Live usage overview' },
        { done: true, view: 'view-admin', title: isKn ? '2. ಉತ್ಪನ್ನ ಪರಿಶೀಲನೆ' : '2. Moderate Listings', sub: isKn ? 'ಗುಣಮಟ್ಟ ನಿಯಂತ್ರಣ' : 'Approve / reject produce' },
        { done: true, view: 'view-pricing', title: isKn ? '3. APMC ದರ ಪರಿಶೀಲನೆ' : '3. APMC Price Index', sub: isKn ? '150+ ಮಂಡಿಗಳು' : '150+ Karnataka mandis' },
      ];
    }
    const doneCount = steps.filter(s => s.done).length;
    box.innerHTML = `
      <div class="stepper-head">
        <div>
          <strong>${isKn ? '🚀 ತ್ವರಿತ ಪ್ರಾರಂಭ ಮಾರ್ಗದರ್ಶಿ' : '🚀 Quick Start Checklist'}</strong>
          <span class="stepper-count">${doneCount}/${steps.length} ${isKn ? 'ಪೂರ್ಣಗೊಂಡಿದೆ' : 'completed'}</span>
        </div>
        <div class="stepper-progress"><span style="width:${Math.round((doneCount / steps.length) * 100)}%"></span></div>
      </div>
      <div class="stepper-steps">
        ${steps.map(s => `
          <button type="button" class="stepper-step ${s.done ? 'done' : 'todo'}" ${s.view ? `data-step-view="${s.view}"` : ''} ${s.scroll ? `data-step-scroll="${s.scroll}"` : ''}>
            <span class="step-badge">${s.done ? '✓' : '➔'}</span>
            <span>
              <strong>${esc(s.title)}</strong>
              <small>${esc(s.sub)}</small>
            </span>
          </button>
        `).join('')}
      </div>
    `;
  } catch (e) { console.error(e); }
}

const TREND_CROPS = ['Tomato', 'Onion', 'Potato', 'Paddy', 'Ragi', 'Maize', 'Tur Dal', 'Cotton', 'Banana', 'Arecanut'];

async function loadApmcTrendChart(crop = 'Tomato', mandi = '') {
  const panel = document.querySelector('#apmc-trend-panel');
  if (!panel) return;
  window.kmActiveTrendCrop = crop || 'Tomato';
  window.kmActiveTrendMandi = mandi || '';
  const isKn = window.kmLang?.() === 'kn';
  try {
    const qs = new URLSearchParams({ crop: window.kmActiveTrendCrop });
    if (mandi) qs.set('mandi', mandi);
    const data = await call('/apmc/trends?' + qs.toString());
    panel.classList.remove('hidden');

    const series = data.series || [];
    const vals = series.map(s => Number(s.modal_price_kg || 0)).concat([Number(data.msp_kg || 0)]);
    const maxV = Math.max(...vals, 10) * 1.12;
    const minV = Math.max(0, Math.min(...vals) * 0.82);
    const span = Math.max(maxV - minV, 1);

    const W = 640, H = 190, padL = 42, padR = 24, padT = 22, padB = 30;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xAt = i => padL + (series.length > 1 ? (i * plotW) / (series.length - 1) : plotW / 2);
    const yAt = v => padT + plotH - ((v - minV) / span) * plotH;

    const pts = series.map((s, i) => ({ x: xAt(i), y: yAt(s.modal_price_kg), ...s }));
    const polyPoints = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPoints = pts.length ? `${pts[0].x.toFixed(1)},${padT + plotH} ${polyPoints} ${pts[pts.length - 1].x.toFixed(1)},${padT + plotH}` : '';
    const mspY = yAt(data.msp_kg || 0);

    const signalMap = {
      sell_peak: { cls: 'sig-peak', label: isKn ? '🟢 ಗರಿಷ್ಠ ಬೆಲೆ — ಮಾರಾಟಕ್ಕೆ ಸೂಕ್ತ' : '🟢 Peak Above MSP — Good Time to Sell' },
      fair: { cls: 'sig-fair', label: isKn ? '🟡 ಸಮತೋಲಿತ ಬೆಲೆ — ನೇರ ಮಾರಾಟ ಹೋಲಿಸಿ' : '🟡 Fair Rate — Compare Direct Sale' },
      below_msp: { cls: 'sig-low', label: isKn ? '🔴 MSP ಗಿಂತ ಕಡಿಮೆ — ಸಂಗ್ರಹಣೆ/ನೇರ ಮಾರಾಟ ಮಾಡಿ' : '🔴 Below MSP — Consider Holding / Direct Sale' },
    };
    const sig = signalMap[data.signal] || signalMap.fair;
    const advisory = isKn ? data.advisory_kn : data.advisory_en;

    panel.innerHTML = `
      <div class="trend-panel-head">
        <div>
          <span class="section-tag">${isKn ? '📈 7-ದಿನಗಳ APMC ಬೆಲೆ ಟ್ರೆಂಡ್ & MSP ಸಲಹೆಗಾರ' : '📈 7-DAY APMC PRICE TREND & SELL ADVISOR'}</span>
          <h3>${esc(data.crop)} · ${esc(data.mandi)} (${esc(data.district)})</h3>
        </div>
        <div class="trend-controls">
          <select id="trend-crop-picker" aria-label="Select crop for 7-day trend">
            ${TREND_CROPS.map(c => `<option value="${esc(c)}"${c === data.crop ? ' selected' : ''}>${esc(c)}</option>`).join('')}
            ${!TREND_CROPS.includes(data.crop) ? `<option value="${esc(data.crop)}" selected>${esc(data.crop)}</option>` : ''}
          </select>
          <span class="trend-signal-pill ${sig.cls}">${sig.label}</span>
        </div>
      </div>

      <div class="trend-kpis">
        <div><small>${isKn ? 'ಇಂದಿನ ಮಂಡಿ ದರ' : 'Today Modal Rate'}</small><strong>₹${data.current_kg}/kg</strong><span>₹${Math.round(data.current_qtl).toLocaleString()}/qtl</span></div>
        <div><small>${isKn ? 'MSP ಬೆಂಬಲ ಬೆಲೆ' : 'MSP Benchmark'}</small><strong>₹${data.msp_kg}/kg</strong><span>₹${Math.round(data.msp_qtl).toLocaleString()}/qtl</span></div>
        <div><small>${isKn ? 'MSP ವ್ಯತ್ಯಾಸ' : 'Spread vs MSP'}</small><strong>${data.current_kg >= data.msp_kg ? '+' : ''}₹${(data.current_kg - data.msp_kg).toFixed(1)}/kg</strong><span>${isKn ? '7-ದಿನದ ಅವಲೋಕನ' : '7-day window'}</span></div>
      </div>

      <div class="trend-svg-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="trend-svg" role="img" aria-label="7-day APMC price chart">
          <defs>
            <linearGradient id="kmTrendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1b5e20" stop-opacity="0.28"/>
              <stop offset="100%" stop-color="#1b5e20" stop-opacity="0.02"/>
            </linearGradient>
          </defs>
          <line x1="${padL}" y1="${mspY.toFixed(1)}" x2="${W - padR}" y2="${mspY.toFixed(1)}" stroke="#d97706" stroke-width="1.6" stroke-dasharray="5,4"/>
          <text x="${W - padR}" y="${Math.max(12, mspY - 5).toFixed(1)}" text-anchor="end" fill="#b45309" font-size="11" font-weight="700">MSP ₹${data.msp_kg}/kg</text>
          ${areaPoints ? `<polygon points="${areaPoints}" fill="url(#kmTrendFill)"/>` : ''}
          ${polyPoints ? `<polyline fill="none" stroke="#1b5e20" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}"/>` : ''}
          ${pts.map(p => `
            <g>
              <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="#fff" stroke="#1b5e20" stroke-width="2.5"/>
              <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="#143d18" font-size="11" font-weight="700">₹${p.modal_price_kg}</text>
              <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#5c6b5e" font-size="11">${esc(p.label)}</text>
            </g>
          `).join('')}
        </svg>
      </div>

      <div class="trend-advisory-bar">
        <p><strong>${isKn ? 'ಮಾರುಕಟ್ಟೆ ಸಲಹೆ:' : 'Advisory:'}</strong> ${esc(advisory)}</p>
        <button type="button" class="btn btn-outline btn-sm" data-speak-text="${esc(advisory)}">🔊 ${isKn ? 'ಕೇಳಿ' : 'Listen'}</button>
      </div>
    `;

    panel.querySelector('#trend-crop-picker')?.addEventListener('change', e => {
      loadApmcTrendChart(e.target.value, '');
    });
  } catch (e) {
    console.error('Trend chart load failed', e);
  }
}

async function loadFarmerSchemes() {
  const host = document.querySelector('#schemes-host');
  if (!host) return;
  const isKn = window.kmLang?.() === 'kn';
  try {
    const data = await call('/schemes/eligibility');
    const schemes = data.schemes || [];
    host.innerHTML = `
      <div class="schemes-summary-bar">
        <div>
          <span class="section-tag">${isKn ? '🏛️ ಕರ್ನಾಟಕ & ಕೇಂದ್ರ ರೈತ ಯೋಜನೆಗಳು' : '🏛️ KARNATAKA & CENTRAL GOVT SCHEMES'}</span>
          <h3>${isKn ? 'ನಿಮ್ಮ ಭೂಮಿ ಮತ್ತು ಬೆಳೆಗಳಿಗೆ ಅರ್ಹ ಯೋಜನೆಗಳು' : 'Personalized Subsidy & Scheme Eligibility'}</h3>
          <p>${isKn ? `ಒಟ್ಟು ವಿಸ್ತೀರ್ಣ: ${data.total_acres} ಎಕರೆ (${data.total_hectares} ಹೆಕ್ಟೇರ್) · ಜಿಲ್ಲೆಗಳು: ${data.districts?.length ? esc(data.districts.join(', ')) : 'ಸೇರಿಸಲಾಗಿಲ್ಲ'}` : `Registered Land: ${data.total_acres} acres (${data.total_hectares} ha) · Districts: ${data.districts?.length ? esc(data.districts.join(', ')) : 'Add farm to match'}`}</p>
        </div>
        <div class="schemes-benefit-box">
          <small>${isKn ? 'ಅಂದಾಜು ವಾರ್ಷಿಕ ಸಬ್ಸಿಡಿ ಮೌಲ್ಯ' : 'Est. Eligible Benefit Value'}</small>
          <strong>₹${Number(data.estimated_total_benefit_inr || 0).toLocaleString()}+</strong>
          <span>${data.eligible_count}/${schemes.length} ${isKn ? 'ಯೋಜನೆಗಳಿಗೆ ಅರ್ಹ' : 'schemes matched'}</span>
        </div>
      </div>
      <div class="schemes-grid">
        ${schemes.map(s => `
          <article class="scheme-card ${s.eligible ? 'scheme-eligible' : 'scheme-check'}">
            <div class="scheme-top">
              <span class="scheme-cat">${esc(isKn ? s.category_kn : s.category_en)}</span>
              <span class="scheme-pill ${s.eligible ? 'yes' : 'no'}">${s.eligible ? (isKn ? '✅ ಅರ್ಹ' : '✅ Eligible') : (isKn ? 'ℹ️ ಪರಿಶೀಲಿಸಿ' : 'ℹ️ Check Criteria')}</span>
            </div>
            <h4>${esc(isKn ? s.name_kn : s.name_en)}</h4>
            <div class="scheme-benefit">${esc(isKn ? s.benefit_label_kn : s.benefit_label_en)}</div>
            <p class="scheme-reason">${esc(isKn ? s.reason_kn : s.reason_en)}</p>
            <div class="scheme-docs"><strong>${isKn ? 'ಅಗತ್ಯ ದಾಖಲೆಗಳು:' : 'Required Docs:'}</strong> ${esc(isKn ? s.docs_kn : s.docs_en)}</div>
            <div class="scheme-foot">
              <button type="button" class="btn btn-outline btn-sm" data-speak-text="${esc((isKn ? s.name_kn + '. ' + s.reason_kn : s.name_en + '. ' + s.reason_en))}">🔊 ${isKn ? 'ಕೇಳಿ' : 'Listen'}</button>
              <a class="btn btn-secondary btn-sm" href="${esc(s.portal)}" target="_blank" rel="noopener noreferrer">${isKn ? 'ಪೋರ್ಟಲ್ ತೆರೆಯಿರಿ ↗' : 'Official Portal ↗'}</a>
            </div>
          </article>
        `).join('')}
      </div>
    `;
  } catch (e) {
    host.innerHTML = `<div class="notice error">${esc(e.message)}</div>`;
  }
}

function renderOrderTimeline(status, isKn) {
  if (status === 'cancelled' || status === 'rejected') {
    return `<div class="order-timeline-cancelled">${status === 'rejected' ? (isKn ? '✕ ರೈತರು ನಿರಾಕರಿಸಿದ್ದಾರೆ' : '✕ Rejected by Farmer') : (isKn ? '✕ ಆರ್ಡರ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ' : '✕ Order Cancelled')}</div>`;
  }
  const steps = [
    { key: 'pending', label: isKn ? 'ಬುಕ್' : 'Placed' },
    { key: 'accepted', label: isKn ? 'ಅಂಗೀಕೃತ' : 'Accepted' },
    { key: 'packed', label: isKn ? 'ಪ್ಯಾಕಿಂಗ್ / ರವಾನೆ' : 'Packed / Shipped' },
    { key: 'delivered', label: isKn ? 'ತಲುಪಿದೆ' : 'Delivered' },
  ];
  let idx = 0;
  if (status === 'accepted') idx = 1;
  else if (['processing', 'ready_for_pickup', 'shipped'].includes(status)) idx = 2;
  else if (status === 'delivered') idx = 3;

  return `
    <div class="order-timeline">
      ${steps.map((st, i) => `
        <div class="ot-step ${i < idx ? 'done' : i === idx ? 'current' : ''}">
          <span class="ot-dot">${i <= idx ? '✓' : i + 1}</span>
          <small>${st.label}</small>
        </div>
      `).join('')}
    </div>
  `;
}

async function openUpiModal(orderId) {
  const modal = document.querySelector('#upi-qr-modal');
  const body = document.querySelector('#upi-modal-body');
  if (!modal || !body) return;
  const isKn = window.kmLang?.() === 'kn';
  modal.classList.remove('hidden');
  body.innerHTML = `<p style="padding:20px;text-align:center">${isKn ? 'UPI QR ಲೋಡ್ ಆಗುತ್ತಿದೆ…' : 'Generating UPI QR code…'}</p>`;
  try {
    const data = await call(`/orders/${orderId}/upi-qr`);
    body.innerHTML = `
      <div class="upi-qr-card">
        <div class="upi-qr-svg">${data.qr_svg || ''}</div>
        <div class="upi-amount">₹${Number(data.amount).toLocaleString()}</div>
        <div class="upi-payee"><strong>${esc(data.farmer_name)}</strong> · <code>${esc(data.vpa)}</code></div>
        <div class="upi-status-row">
          <span class="soil-res-badge">${isKn ? 'ಸ್ಥಿತಿ:' : 'Status:'} ${esc(data.payment_status)}</span>
          ${data.provider_reference ? `<span>Ref: <code>${esc(data.provider_reference)}</code></span>` : ''}
        </div>
        <a href="${esc(data.upi_uri)}" class="btn btn-outline btn-sm" style="width:100%;justify-content:center">${isKn ? '📱 ಫೋನ್ UPI ಆಪ್‌ನಲ್ಲಿ ತೆರೆಯಿರಿ' : '📱 Open in Phone UPI App'}</a>
        ${window.kmRole === 'buyer' ? `
          <form data-form="confirm-upi" data-upi-order="${orderId}" class="upi-confirm-form">
            <label style="font-size:12px;font-weight:700">${isKn ? 'ಪಾವತಿ ಮಾಡಿದ ನಂತರ UPI / UTR ಸಂಖ್ಯೆ ನಮೂದಿಸಿ:' : 'After paying, enter your 12-digit UPI / UTR reference:'}
              <input name="reference" minlength="4" maxlength="100" placeholder="e.g. 429188371102" required>
            </label>
            <button class="btn btn-primary" style="width:100%">${isKn ? '✓ ಪಾವತಿ ದೃಢೀಕರಿಸಿ' : '✓ Submit Payment Reference'}</button>
          </form>
        ` : ''}
      </div>
    `;
  } catch (e) {
    body.innerHTML = `<div class="notice error">${esc(e.message)}</div>`;
  }
}

async function downloadOrderReceipt(orderId) {
  const isKn = window.kmLang?.() === 'kn';
  try {
    const res = await fetch(`${API}/orders/${orderId}/receipt`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw Error(err.detail || 'Receipt download failed');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `krushi_mitra_receipt_${orderId}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    note(isKn ? `ಆರ್ಡರ್ #${orderId} PDF ರಶೀದಿ ಡೌನ್‌ಲೋಡ್ ಆಗಿದೆ.` : `Order #${orderId} PDF receipt downloaded.`, 'success');
  } catch (e) {
    note(e.message, 'error');
  }
}

/* ══════════════════════════════════════════════════
   WORKSPACE INITIALIZATION
   ══════════════════════════════════════════════════ */
async function initWorkspace() {
  if (!token || workspaceLoading) return;
  workspaceLoading = true;
  try {
    const me = await call('/me');
    window.kmMe = me;
    window.kmRole = me.role;
    const activeLang = localStorage.getItem('km_lang') || me.preferred_language || 'kn';
    applyLanguage(activeLang);
    const isKn = activeLang === 'kn';
    document.querySelector('#workspace').classList.remove('hidden');

    // Keep #workspace clean — dedicated tabs hold all tools
    toolHost.innerHTML = '';

    const landExtraHost = document.querySelector('#land-extra-tools-host');
    const soilExtraHost = document.querySelector('#soil-extra-tools-host');
    const adminHost = document.querySelector('#admin-tools-host');

    if (me.role === 'farmer') {
      if (landExtraHost) {
        landExtraHost.innerHTML = [
          card(isKn ? '🌤️ ಹೊಲದ ಹವಾಮಾನ (7-ದಿನ)' : '🌤️ Farm Weather Forecast', `<form data-form="weather"><select name="farm_id" data-farm-select required><option value="">${isKn ? 'ಹೊಲ ಲೋಡ್ ಆಗುತ್ತಿದೆ…' : 'Loading saved farms…'}</option></select><button class="btn btn-secondary">${isKn ? '7-ದಿನಗಳ ಹವಾಮಾನ ಪಡೆಯಿರಿ' : 'Get 7-day forecast'}</button></form><div id="weather-result"></div>`),
          card(isKn ? '💧 ನೀರಾವರಿ ನಿಗದಿ' : '💧 Schedule Irrigation', `<form data-form="irrigation"><select name="farm_id" data-farm-select required><option value="">${isKn ? 'ಹೊಲ ಆಯ್ಕೆಮಾಡಿ' : 'Choose farm'}</option></select><input name="scheduled_for" type="datetime-local" required><select name="notes"><option value="">${isKn ? 'ನೀರಾವರಿ ಪ್ರಕಾರ (ಐಚ್ಛಿಕ)' : 'Irrigation type / note (optional)'}</option><option>Drip irrigation</option><option>Sprinkler irrigation</option><option>Channel irrigation</option><option>Check soil moisture</option></select><button class="btn btn-secondary">${isKn ? 'ನೀರಾವರಿ ನಿಗದಿಪಡಿಸಿ' : 'Schedule irrigation'}</button></form>`),
          card(isKn ? '🌿 ಗೊಬ್ಬರ ಮತ್ತು ಇನ್‌ಪುಟ್ ದಾಖಲೆ' : '🌿 Record Fertilizer & Inputs', `<form data-form="fertilizer"><select name="farm_id" data-farm-select required><option value="">${isKn ? 'ಹೊಲ ಆಯ್ಕೆಮಾಡಿ' : 'Choose farm'}</option></select><select name="product_name" required><option value="">${isKn ? 'ಗೊಬ್ಬರ ಆಯ್ಕೆಮಾಡಿ' : 'Choose input'}</option><option>Compost</option><option>Farmyard manure</option><option>Vermicompost</option><option>Urea</option><option>DAP</option><option>NPK</option><option>Potash</option><option>Other</option></select><input name="applied_on" type="date" required><div class="form-row"><input name="quantity" type="number" min="0" step="any" placeholder="${isKn ? 'ಪ್ರಮಾಣ (ಐಚ್ಛಿಕ)' : 'Quantity'}"><select name="unit"><option value="">${isKn ? 'ಘಟಕ' : 'Unit'}</option><option value="kg">Kilograms (kg)</option><option value="quintal">Quintals</option><option value="litre">Litres</option><option value="bag">Bags</option></select></div><button class="btn btn-secondary">${isKn ? 'ಗೊಬ್ಬರ ದಾಖಲಿಸಿ' : 'Record application'}</button></form><div id="field-result" style="margin-top:8px"></div>`)
        ].join('');
      }
      if (soilExtraHost) {
        soilExtraHost.innerHTML = [
          card(isKn ? '🎙️ ಕೃಷಿ ಧ್ವನಿ ಮತ್ತು ಚಾಟ್ ಸಹಾಯಕ' : '🎙️ Voice & Chat Farming Assistant', `<p>${isKn ? 'ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ ಕೃಷಿ ಪ್ರಶ್ನೆ ಕೇಳಿ.' : 'Speak or type agricultural questions in English or Kannada (ICAR/KVK knowledge base).'}</p><form data-form="chat"><select name="language"><option value="${activeLang}">${isKn ? 'ಕನ್ನಡ' : 'English'}</option><option value="${isKn ? 'en' : 'kn'}">${isKn ? 'English' : 'ಕನ್ನಡ'}</option></select><div class="voice-input-row"><input id="chat-msg-input" name="message" placeholder="${isKn ? 'ರಾಗಿ, ಟೊಮೆಟೊ, ಮಣ್ಣಿನ pH, ಹನಿ ನೀರಾವರಿ ಬಗ್ಗೆ ಕೇಳಿ…' : 'Ask about ragi, tomato, soil pH, drip irrigation…'}" required><button type="button" id="chat-voice-btn" data-voice-target="#chat-msg-input" class="voice-mic-btn" title="${isKn ? 'ಮಾತನಾಡಿ (ಕನ್ನಡ/English)' : 'Speak question'}">🎙️</button></div><button class="btn btn-secondary">${isKn ? 'ಸಲಹೆ ಕೇಳಿ' : 'Ask Assistant'}</button></form><div id="chat-result" class="chat-result-box"></div><button data-action="history" class="btn btn-outline btn-sm" style="width:100%;margin-top:10px">${isKn ? 'ಮುನ್ಸೂಚನೆ ಇತಿಹಾಸ ನೋಡಿ' : 'View Prediction History'}</button><div id="history-result" style="margin-top:8px"></div>`),
          card(isKn ? '🍃 ಎಲೆ ರೋಗ ಪರೀಕ್ಷೆ' : '🍃 Leaf Disease Screening', `<p>${isKn ? 'ಎಲೆಯ ಸ್ಪಷ್ಟ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಹಸಿರು ಆರೋಗ್ಯ ಮತ್ತು ರೋಗ ಲಕ್ಷಣ ಪರೀಕ್ಷಿಸಿ.' : 'Upload a clear leaf photo for instant visual chlorophyll screening or disease classification.'}</p><form data-form="disease"><select name="crop" data-crop-name-select data-optional-crop="true"><option value="">${isKn ? 'ಬೆಳೆ ಆಯ್ಕೆಮಾಡಿ (ಐಚ್ಛಿಕ)' : 'Choose crop (optional)'}</option></select><label class="file-label">${isKn ? 'ಎಲೆ ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ' : 'Choose leaf photo'}<input name="image" type="file" accept="image/png,image/jpeg,image/webp" required></label><button class="btn btn-secondary">${isKn ? 'ಫೋಟೋ ಪರೀಕ್ಷಿಸಿ' : 'Screen image'}</button></form><div id="disease-result"></div>`)
        ].join('');
      }
      if (adminHost) adminHost.innerHTML = '';
    } else if (me.role === 'buyer') {
      if (landExtraHost) landExtraHost.innerHTML = '';
      if (soilExtraHost) soilExtraHost.innerHTML = '';
      if (adminHost) adminHost.innerHTML = '';
    } else if (me.role === 'admin') {
      if (landExtraHost) landExtraHost.innerHTML = '';
      if (soilExtraHost) soilExtraHost.innerHTML = '';
      if (adminHost) {
        adminHost.innerHTML = [
          card('📊 Platform analytics', `<button data-action="analytics" class="btn btn-outline">Refresh analytics</button><pre id="analytics-result"></pre>`),
          card('👥 Manage users', `<form data-form="user-search"><input name="q" placeholder="Name or email"><select name="role"><option value="">All roles</option><option value="farmer">Farmer</option><option value="buyer">Buyer</option><option value="admin">Admin</option></select><button class="btn btn-secondary">Search</button></form><div id="users-result"></div>`),
          card('🛡️ Moderate listings', `<form data-form="product-search"><select name="status"><option value="">All listings</option><option value="available">Available</option><option value="pending">Pending</option><option value="rejected">Rejected</option><option value="sold_out">Sold out</option><option value="removed">Removed</option></select><button class="btn btn-secondary">Load listings</button></form><div id="admin-products"></div>`),
          card('📚 Agricultural knowledge', `<form data-form="knowledge"><input name="title" placeholder="Title" required><input name="source" placeholder="Source or link"><select name="language"><option value="en">English</option><option value="kn">Kannada</option></select><textarea name="content" placeholder="Reviewed content" required></textarea><label><input name="approved" type="checkbox"> Approve for assistant retrieval</label><button class="btn btn-secondary">Add reference</button></form><pre id="knowledge-result"></pre>`)
        ].join('');
      }
    }

    const landHost = document.querySelector('#land-tools-host');
    if (landHost && me.role === 'farmer') {
      landHost.innerHTML = `
        <form data-form="farm-crop">
          <label>${isKn ? 'ಹೊಲಕ್ಕೆ ಬೆಳೆ ನಿಯೋಜಿಸಿ' : 'Assign Crop to Field'}
            <select name="farm_id" data-farm-select required><option value="">${isKn ? 'ಹೊಲ ಆಯ್ಕೆಮಾಡಿ' : 'Choose farm'}</option></select>
          </label>
          <div class="form-row">
            <select name="crop_id" data-crop-select required><option value="">${isKn ? 'ಬೆಳೆಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ…' : 'Loading crops…'}</option></select>
            <input name="area_acres" type="number" min=".1" step="any" placeholder="${isKn ? 'ಬೆಳೆ ವಿಸ್ತೀರ್ಣ (ಎಕರೆ)' : 'Crop area (acres)'}" required>
          </div>
          <div class="form-row">
            <label>${isKn ? 'ಬಿತ್ತನೆ ದಿನಾಂಕ' : 'Sowing Date'}<input name="sowing_date" type="date"></label>
            <label>${isKn ? 'ಕೊಯ್ಲು ದಿನಾಂಕ' : 'Harvest Date'}<input name="expected_harvest_date" type="date"></label>
          </div>
          <button class="btn btn-secondary">${isKn ? 'ಹೊಲದಲ್ಲಿ ಬೆಳೆ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ' : 'Track Crop on Field'}</button>
        </form>
        <button data-action="farms" class="btn btn-outline" style="width:100%;margin-top:10px">${isKn ? 'ಉಳಿಸಿದ ಹೊಲ ಮತ್ತು ಬೆಳೆ ದಾಖಲೆ ನೋಡಿ' : 'View Saved Fields & Crops Record'}</button>
        <div id="land-records-preview" style="margin-top:12px"></div>
      `;
    }

    const financesHost = document.querySelector('#finances-tools-host');
    if (financesHost && me.role === 'farmer') {
      financesHost.innerHTML = `
        <div class="manage-grid">
          <article class="manage-card">
            <div class="card-heading"><span class="card-icon">💸</span><span class="section-tag">${isKn ? 'ಖರ್ಚು ದಾಖಲಿಸಿ' : 'LOG EXPENSE'}</span></div>
            <h3>${isKn ? 'ಹೊಲದ ಖರ್ಚು ದಾಖಲಿಸಿ' : 'Record Field Expense'}</h3>
            <form data-form="record">
              <input type="hidden" name="kind" value="expenses">
              <select name="farm_id" data-farm-select required><option value="">${isKn ? 'ಹೊಲ ಆಯ್ಕೆಮಾಡಿ' : 'Choose farm'}</option></select>
              <div class="form-row">
                <select name="category" required><option value="">${isKn ? 'ಖರ್ಚಿನ ಪ್ರಕಾರ' : 'Expense type'}</option><option>Seeds</option><option>Fertilizer</option><option>Labour</option><option>Irrigation</option><option>Equipment</option><option>Transport</option><option>Other</option></select>
                <input name="amount" type="number" min=".01" step=".01" placeholder="${isKn ? 'ಮೊತ್ತ ₹' : 'Amount ₹'}" required>
              </div>
              <input name="occurred_on" type="date">
              <button class="btn btn-secondary">${isKn ? 'ಖರ್ಚು ಉಳಿಸಿ' : 'Save Expense'}</button>
            </form>
          </article>
          <article class="manage-card">
            <div class="card-heading"><span class="card-icon">💵</span><span class="section-tag">${isKn ? 'ಆದಾಯ ದಾಖಲಿಸಿ' : 'LOG INCOME'}</span></div>
            <h3>${isKn ? 'ಫಸಲು ಆದಾಯ ದಾಖಲಿಸಿ' : 'Record Harvest Income'}</h3>
            <form data-form="record">
              <input type="hidden" name="kind" value="income">
              <select name="farm_id" data-farm-select required><option value="">${isKn ? 'ಹೊಲ ಆಯ್ಕೆಮಾಡಿ' : 'Choose farm'}</option></select>
              <div class="form-row">
                <select name="category" required><option value="">${isKn ? 'ಆದಾಯದ ಮೂಲ' : 'Income source'}</option><option>Produce sale</option><option>Harvest sale</option><option>Subsidy</option><option>Other</option></select>
                <input name="amount" type="number" min=".01" step=".01" placeholder="${isKn ? 'ಮೊತ್ತ ₹' : 'Amount ₹'}" required>
              </div>
              <input name="occurred_on" type="date">
              <button class="btn btn-secondary">${isKn ? 'ಆದಾಯ ಉಳಿಸಿ' : 'Save Income'}</button>
            </form>
          </article>
        </div>
        <div style="margin-top:16px">
          <button data-action="finances" class="btn btn-outline" style="width:100%">${isKn ? 'ಹಣಕಾಸು ವರದಿ ಮತ್ತು ನಿವ್ವಳ ಲಾಭ ನೋಡಿ ➔' : 'Generate Financial Statement & Net Margin ➔'}</button>
          <div id="finance-result-dashboard" style="margin-top:12px"></div>
        </div>
      `;
    }

    buildSidebar();
    initDashboardTabs();
    initVoiceControls();
    populateMarketplaceCategories();
    if (me.role === 'farmer' || me.role === 'admin') await populateReferenceSelects();
    if (me.role === 'farmer') {
      await loadMyListings();
      await loadFarmerSchemes();
    }
    if (me.role === 'buyer') {
      const wBox = document.querySelector('#overview-weather-box');
      if (wBox) {
        const locTxt = window.kmUserLocation ? `${esc(window.trDistrict ? trDistrict(window.kmUserLocation.district) : window.kmUserLocation.district)} · ${window.kmUserLocation.temp ?? 26}°C` : (isKn ? 'ಕರ್ನಾಟಕ ಪ್ರದೇಶ' : 'Karnataka Region');
        wBox.innerHTML = `
          <div style="display:flex;flex-direction:column;gap:10px">
            <div><strong>📍 ${locTxt}</strong></div>
            <p style="margin:0;font-size:13px;color:var(--muted)">${isKn ? 'ತಾಜಾ ಕೃಷಿ ಉತ್ಪನ್ನಗಳನ್ನು ನೇರವಾಗಿ ರೈತರಿಂದ ಖರೀದಿಸಿ ಮತ್ತು ನಿಮ್ಮ ಕಾರ್ಟ್‌ನಲ್ಲಿ ಆರ್ಡರ್‌ಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.' : 'Buy fresh harvest directly from verified farmers and track your active orders.'}</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-primary btn-sm" onclick="document.querySelector('#market')?.scrollIntoView({behavior:'smooth'})">${isKn ? '🏬 ಮಾರುಕಟ್ಟೆ ನೋಡಿ' : '🏬 Browse Marketplace'}</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="switchDashboardView('view-buyer')">${isKn ? '🛒 ನನ್ನ ಕಾರ್ಟ್ ತೆರೆಯಿರಿ' : '🛒 Open My Cart'}</button>
            </div>
          </div>
        `;
      }
      await refreshCart();
    }
    loadApmcTrendChart(window.kmActiveTrendCrop || 'Tomato', window.kmActiveTrendMandi || '');
    await renderOnboardingStepper(me);
    await loadActivity();
  } catch (e) { console.error(e); }
  finally { workspaceLoading = false; }
}

function farmerNextTransitions(status) {
  const map = {
    pending: [['accepted', 'Accept Order', 'btn-secondary'], ['rejected', 'Reject', 'btn-outline']],
    accepted: [['processing', 'Start Packing', 'btn-secondary'], ['cancelled', 'Cancel', 'btn-outline']],
    processing: [['ready_for_pickup', 'Ready for Pickup', 'btn-secondary'], ['shipped', 'Mark Shipped', 'btn-secondary']],
    ready_for_pickup: [['delivered', 'Mark Delivered', 'btn-primary']],
    shipped: [['delivered', 'Mark Delivered', 'btn-primary']]
  };
  return map[status] || [];
}

async function loadActivity() {
  const isKn = window.kmLang?.() === 'kn';
  try {
    const items = await call('/orders');
    activity.innerHTML = items.length
      ? items.map(o => `<div class="activity-item"><strong>${isKn ? 'ಆರ್ಡರ್' : 'Order'} #${o.id}</strong> · ${esc(o.status)} · ₹${o.total_amount} · <small>${esc(o.payment_status || 'unpaid')}</small><div>${(o.items || []).map(i => `${esc(i.product)} (${i.quantity} ${esc(i.unit)})`).join(', ')}</div></div>`).join('')
      : `<p style="color:var(--muted);font-size:12px">${isKn ? 'ಇನ್ನೂ ಯಾವುದೇ ಆರ್ಡರ್‌ಗಳಿಲ್ಲ.' : 'No orders yet.'}</p>`;

    // Farmer Fulfillment Box
    const ordersBox = document.querySelector('#orders-fulfillment-box');
    if (ordersBox) {
      ordersBox.innerHTML = items.length
        ? items.map(o => {
            const btns = window.kmRole === 'farmer'
              ? farmerNextTransitions(o.status).map(([st, label, cls]) => `<button type="button" class="btn ${cls} btn-sm" data-order-id="${o.id}" data-order-status="${st}">${esc(label)}</button>`).join('')
              : '';
            const payBadge = `<span class="pay-pill pay-${esc(o.payment_status || 'unpaid')}">${esc(o.payment_status || 'unpaid')}${o.payment_ref ? ` · ${esc(o.payment_ref)}` : ''}</span>`;
            return `
              <div class="order-fulfillment-item">
                <div class="order-f-head">
                  <strong>${isKn ? 'ಆರ್ಡರ್' : 'Order'} #${o.id}</strong>
                  <span class="order-status-badge status-${esc(o.status)}">${esc(o.status)}</span>
                </div>
                <div class="order-f-amount">${isKn ? 'ಒಟ್ಟು' : 'Total'}: ₹${o.total_amount} · ${esc(o.fulfillment || 'pickup')} · ${payBadge}</div>
                <div class="order-f-items">${(o.items || []).map(i => `${esc(i.product)} (${i.quantity} ${esc(i.unit)})`).join(', ')}</div>
                ${renderOrderTimeline(o.status, isKn)}
                <div class="order-f-actions">
                  ${btns}
                  <button type="button" class="btn btn-outline btn-sm" data-download-receipt="${o.id}">🧾 ${isKn ? 'PDF ರಶೀದಿ' : 'PDF Receipt'}</button>
                  <button type="button" class="btn btn-outline btn-sm" data-open-upi="${o.id}">⚡ ${isKn ? 'UPI QR' : 'UPI QR'}</button>
                </div>
              </div>
            `;
          }).join('')
        : `<p style="color:var(--muted);font-size:12px">${isKn ? 'ಇನ್ನೂ ಯಾವುದೇ ಆರ್ಡರ್‌ಗಳು ಬಂದಿಲ್ಲ. ಖರೀದಿದಾರರು ಆರ್ಡರ್ ಮಾಡಿದ ತಕ್ಷಣ ಇಲ್ಲಿ ಕಾಣುತ್ತವೆ.' : 'No orders received yet. Once buyers order your produce, they appear here.'}</p>`;
    }

    // Buyer Orders Box
    const buyerOrdersBox = document.querySelector('#buyer-orders-box');
    const ordersResult = document.querySelector('#orders-result');
    if (window.kmRole === 'buyer') {
      const buyerMarkup = items.length
        ? items.map(o => {
            const payBadge = `<span class="pay-pill pay-${esc(o.payment_status || 'unpaid')}">${esc(o.payment_status || 'unpaid')}${o.payment_ref ? ` · ${esc(o.payment_ref)}` : ''}</span>`;
            const canUpi = !['cancelled', 'rejected'].includes(o.status);
            return `
            <div class="order-fulfillment-item">
              <div class="order-f-head">
                <strong>${isKn ? 'ಆರ್ಡರ್' : 'Order'} #${o.id}</strong>
                <span class="order-status-badge status-${esc(o.status)}">${esc(o.status)}</span>
              </div>
              <div class="order-f-amount">${isKn ? 'ಒಟ್ಟು' : 'Total'}: ₹${o.total_amount} · ${esc(o.fulfillment || 'pickup')} · ${payBadge}</div>
              <div class="order-f-items">${(o.items || []).map(i => `${esc(i.product)} (${i.quantity} ${esc(i.unit)})`).join(', ')}</div>
              ${renderOrderTimeline(o.status, isKn)}
              <div class="order-f-actions">
                ${canUpi ? `<button type="button" class="btn btn-secondary btn-sm" data-open-upi="${o.id}">⚡ ${isKn ? 'UPI QR ಪಾವತಿ' : 'Pay via UPI QR'}</button>` : ''}
                <button type="button" class="btn btn-outline btn-sm" data-download-receipt="${o.id}">🧾 ${isKn ? 'PDF ರಶೀದಿ' : 'PDF Receipt'}</button>
                ${['pending', 'accepted'].includes(o.status) ? `<button type="button" class="btn btn-outline btn-sm" data-order-id="${o.id}" data-order-status="cancelled">${isKn ? 'ಆರ್ಡರ್ ರದ್ದುಗೊಳಿಸಿ' : 'Cancel Order'}</button>` : ''}
                ${o.status === 'delivered' ? `
                  <form data-form="review" data-review-order="${o.id}" class="inline-review-form">
                    <select name="rating" required><option value="5">★★★★★ (5)</option><option value="4">★★★★ (4)</option><option value="3">★★★ (3)</option><option value="2">★★ (2)</option><option value="1">★ (1)</option></select>
                    <input name="comment" placeholder="${isKn ? 'ಪ್ರತಿಕ್ರಿಯೆ (ಐಚ್ಛಿಕ)' : 'Quick feedback (optional)'}">
                    <button class="btn btn-secondary btn-sm">${isKn ? 'ರೇಟಿಂಗ್ ನೀಡಿ' : 'Rate'}</button>
                  </form>
                ` : ''}
              </div>
            </div>
          `;
          }).join('')
        : `<p style="color:var(--muted);font-size:12px">${isKn ? 'ಇನ್ನೂ ಯಾವುದೇ ಖರೀದಿಗಳಿಲ್ಲ. ಕಾರ್ಟ್‌ಗೆ ಉತ್ಪನ್ನಗಳನ್ನು ಸೇರಿಸಲು ಕೆಳಗಿನ ಮಾರುಕಟ್ಟೆಯನ್ನು ನೋಡಿ.' : 'No purchases yet. Browse the Marketplace below to add fresh produce to your cart.'}</p>`;

      if (buyerOrdersBox) buyerOrdersBox.innerHTML = buyerMarkup;
      if (ordersResult) ordersResult.innerHTML = buyerMarkup;
    }
  } catch (e) {
    activity.textContent = e.message;
  }
}

async function refreshCart() {
  const isKn = window.kmLang?.() === 'kn';
  try {
    const c = await call('/cart');
    const emptyHtml = `<p style="color:var(--muted);font-size:12px">${isKn ? 'ಕಾರ್ಟ್ ಖಾಲಿಯಾಗಿದೆ. ಕೆಳಗಿನ ಮಾರುಕಟ್ಟೆಯಿಂದ "ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ" ಒತ್ತಿರಿ.' : 'Cart is empty. Click "Add to cart" on any listing in the Marketplace below.'}</p>`;
    const cartMarkup = c.items.length
      ? c.items.map(i => `<div class="activity-item">${esc(i.name)} · ${i.quantity} ${esc(i.unit)} × ₹${i.price_per_unit} = <strong>₹${i.line_total}</strong> <button class="btn btn-outline btn-sm" data-remove="${i.product_id}" style="margin-left:6px">${isKn ? 'ತೆಗೆಯಿರಿ' : 'Remove'}</button></div>`).join('') + `<strong style="display:block;margin-top:8px;color:var(--forest)">${isKn ? 'ಒಟ್ಟು' : 'Total'}: ₹${c.total}</strong>`
      : emptyHtml;

    const cartResult = document.querySelector('#cart-result');
    if (cartResult) cartResult.innerHTML = cartMarkup;

    const buyerCartBox = document.querySelector('#buyer-cart-box');
    if (buyerCartBox) {
      buyerCartBox.innerHTML = c.items.length
        ? `${cartMarkup}
           <div class="form-row" style="margin-top:12px">
             <select id="buyer-fulfillment-select"><option value="pickup">${isKn ? '🚜 ಹೊಲ / ಕೇಂದ್ರದಿಂದ ಪಿಕಪ್ (₹0)' : '🚜 Farm / Hub Pickup (₹0)'}</option><option value="delivery">${isKn ? '🚚 ಸ್ಥಳೀಯ ಡೆಲಿವರಿ' : '🚚 Local Delivery'}</option></select>
             <button type="button" data-action="checkout" class="btn btn-primary">${isKn ? `ಆರ್ಡರ್ ಮಾಡಿ (₹${c.total})` : `Place Order (₹${c.total})`}</button>
           </div>`
        : emptyHtml;
    }
  } catch (e) {
    const cartResult = document.querySelector('#cart-result');
    if (cartResult) cartResult.textContent = e.message;
  }
}

/* ══════════════════════════════════════════════════
   GLOBAL SUBMIT & CLICK LISTENERS
   ══════════════════════════════════════════════════ */
document.addEventListener('submit', async e => {
  const form = e.target.closest('form[data-form]');
  if (!form) return;
  e.preventDefault();
  const kind = form.dataset.form, d = Object.fromEntries(new FormData(form));
  for (const [key, value] of Object.entries(d)) if (value === '') delete d[key];
  const out = (id, x) => { const el = document.querySelector(id); if (el) el.textContent = typeof x === 'string' ? x : JSON.stringify(x, null, 2); };
  try {
    if (kind === 'weather') {
      const res = await call(`/weather/${d.farm_id}`);
      const el = document.querySelector('#weather-result');
      if (el) el.innerHTML = formatWeatherResult(res);
    }
    if (kind === 'chat') {
      if (!window.kmChatId) {
        const convo = await call('/chat/conversations', { method: 'POST', body: JSON.stringify({ language: d.language }) });
        window.kmChatId = convo.id;
      }
      const res = await call(`/chat/conversations/${window.kmChatId}/messages`, { method: 'POST', body: JSON.stringify({ message: d.message }) });
      const chatBox = document.querySelector('#chat-result');
      const isKn = window.kmLang?.() === 'kn';
      if (chatBox) {
        chatBox.innerHTML = `
          <div class="chat-bubble-answer">
            <div class="chat-answer-text">${esc(res.answer).replace(/\n/g, '<br>')}</div>
            <div class="chat-answer-tools">
              <button type="button" class="btn btn-outline btn-sm" data-speak-text="${esc(res.answer)}" data-speak-lang="${esc(d.language || window.kmLang?.() || 'kn')}">🔊 ${isKn ? 'ಉತ್ತರ ಕೇಳಿ' : 'Read Aloud'}</button>
            </div>
            ${res.sources?.length ? `<div class="chat-sources-row">${res.sources.map(s => `<span class="soil-res-badge">📚 ${esc(s.title)}</span>`).join('')}</div>` : ''}
          </div>
        `;
      }
      form.elements.message.value = '';
    }
    if (kind === 'confirm-upi') {
      const orderId = form.dataset.upiOrder;
      const res = await call(`/orders/${orderId}/confirm-upi`, { method: 'POST', body: JSON.stringify({ reference: d.reference }) });
      note(window.kmLang?.() === 'kn' ? `UPI ಉಲ್ಲೇಖ ${res.provider_reference} ಸಲ್ಲಿಸಲಾಗಿದೆ.` : `UPI reference ${res.provider_reference} recorded.`, 'success');
      await openUpiModal(orderId);
      await loadActivity();
      if (window.kmMe) await renderOnboardingStepper(window.kmMe);
      return;
    }
    if (kind === 'record') {
      d.amount = Number(d.amount);
      await call('/records/' + d.kind, { method: 'POST', body: JSON.stringify(d) });
      const summary = await call('/reports/finances');
      const html = renderFinanceReport(summary);
      if (document.querySelector('#finance-result')) document.querySelector('#finance-result').innerHTML = html;
      if (document.querySelector('#finance-result-dashboard')) document.querySelector('#finance-result-dashboard').innerHTML = html;
      form.reset();
    }
    if (kind === 'farm-crop') {
      d.farm_id = Number(d.farm_id);
      d.crop_id = Number(d.crop_id);
      d.area_acres = Number(d.area_acres);
      await call('/farm-crops', { method: 'POST', body: JSON.stringify(d) });
      const [farms, crops, irr] = await Promise.all([call('/farms'), call('/farm-crops'), call('/records/irrigation')]);
      const html = renderFieldRecords(farms, crops, irr);
      if (document.querySelector('#field-result')) document.querySelector('#field-result').innerHTML = html;
      if (document.querySelector('#land-records-preview')) document.querySelector('#land-records-preview').innerHTML = html;
      if (window.kmMe) {
        renderOnboardingStepper(window.kmMe);
        if (window.kmRole === 'farmer') loadFarmerSchemes();
      }
      form.reset();
    }
    if (kind === 'irrigation') {
      await call('/records/irrigation', { method: 'POST', body: JSON.stringify(d) });
      const [farms, crops, irr] = await Promise.all([call('/farms'), call('/farm-crops'), call('/records/irrigation')]);
      const html = renderFieldRecords(farms, crops, irr);
      if (document.querySelector('#field-result')) document.querySelector('#field-result').innerHTML = html;
      if (document.querySelector('#land-records-preview')) document.querySelector('#land-records-preview').innerHTML = html;
      form.reset();
    }
    if (kind === 'fertilizer') {
      d.quantity = d.quantity ? Number(d.quantity) : null;
      const res = await call('/records/fertilizer', { method: 'POST', body: JSON.stringify(d) });
      if (document.querySelector('#field-result')) document.querySelector('#field-result').innerHTML = `<div class="notice success">Logged ${esc(res.product_name)} application on ${esc(res.applied_on)}.</div>`;
      form.reset();
    }
    if (kind === 'disease') {
      const fd = new FormData(form);
      const response = await fetch('/api/disease-predictions', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
      const result = await response.json();
      if (!response.ok) throw Error(result.detail || 'Upload failed');
      const dBox = document.querySelector('#disease-result');
      if (dBox) dBox.innerHTML = renderDiseaseResult(result);
    }
    if (kind === 'review') {
      const orderId = form.dataset.reviewOrder;
      await call(`/orders/${orderId}/reviews`, { method: 'POST', body: JSON.stringify({ rating: Number(d.rating), comment: d.comment || '' }) });
      note('Thank you! Your farmer review has been saved.', 'success');
      form.outerHTML = '<small style="color:var(--forest);font-weight:700">★ Review submitted</small>';
    }
    if (kind === 'user-search') {
      const qs = new URLSearchParams({ q: d.q || '', role: d.role || '' });
      const users = await call('/admin/users?' + qs);
      document.querySelector('#users-result').innerHTML = users.map(u => `<div class="activity-item">${esc(u.name)} · ${esc(u.email)} · ${esc(u.role)} · ${u.active ? 'active' : 'inactive'} <button data-toggle-user="${u.id}" data-active="${!u.active}">${u.active ? 'Deactivate' : 'Activate'}</button></div>`).join('');
    }
    if (kind === 'product-search') {
      const qs = new URLSearchParams({ status: d.status || '' });
      const products = await call('/admin/products?' + qs);
      document.querySelector('#admin-products').innerHTML = products.map(p => `<div class="activity-item">${esc(p.name)} · ${esc(p.status)} <button data-moderate="${p.id}" data-status="available">Approve</button><button data-moderate="${p.id}" data-status="rejected">Reject</button></div>`).join('');
    }
    if (kind === 'knowledge') {
      d.approved = new FormData(form).has('approved');
      out('#knowledge-result', await call('/admin/knowledge', { method: 'POST', body: JSON.stringify(d) }));
      form.reset();
    }
    if (!['weather', 'chat', 'review', 'confirm-upi'].includes(kind)) note('Saved successfully.', 'success');
  } catch (x) { note(x.message, 'error'); }
});

document.addEventListener('change', async e => {
  if (e.target.dataset.cropStage) {
    try {
      await call(`/farm-crops/${e.target.dataset.cropStage}`, { method: 'PATCH', body: JSON.stringify({ growth_stage: e.target.value }) });
      note('Crop growth stage updated.', 'success');
    } catch (x) { note(x.message, 'error'); }
  }
});

document.addEventListener('click', async e => {
  try {
    if (e.target.dataset.remove) { await call(`/cart/items/${e.target.dataset.remove}`, { method: 'DELETE' }); await refreshCart(); }
    if (e.target.dataset.action === 'cart') await refreshCart();
    if (e.target.dataset.action === 'checkout') {
      const fulfillment = document.querySelector('#buyer-fulfillment-select')?.value || 'pickup';
      const result = await call('/cart/checkout', { method: 'POST', body: JSON.stringify({ fulfillment }) });
      note(`Order #${result.id} placed (${result.fulfillment}).`, 'success');
      await refreshCart();
      await loadActivity();
      await loadNotifications();
    }
    if (e.target.dataset.action === 'orders') await loadActivity();
    if (e.target.dataset.orderId && e.target.dataset.orderStatus) {
      await call(`/orders/${e.target.dataset.orderId}/status`, { method: 'PATCH', body: JSON.stringify({ status: e.target.dataset.orderStatus }) });
      note(`Order #${e.target.dataset.orderId} updated to ${e.target.dataset.orderStatus}.`, 'success');
      await loadActivity();
      await loadNotifications();
    }
    if (e.target.dataset.listingStatus) {
      await call(`/my/products/${e.target.dataset.listingStatus}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.dataset.next }) });
      note(window.kmLang?.() === 'kn' ? 'ಪಟ್ಟಿ ಸ್ಥಿತಿ ನವೀಕರಿಸಲಾಗಿದೆ.' : 'Listing status updated.', 'success');
      await loadMyListings();
      if (typeof loadProducts === 'function') loadProducts();
    }
    if (e.target.dataset.deleteProduct) {
      const pid = e.target.dataset.deleteProduct;
      await call(`/my/products/${pid}`, { method: 'DELETE' });
      note(window.kmLang?.() === 'kn' ? 'ಉತ್ಪನ್ನ ಪಟ್ಟಿಯನ್ನು ಅಳಿಸಲಾಗಿದೆ.' : 'Listing deleted.', 'success');
      await loadMyListings();
      if (typeof loadProducts === 'function') loadProducts();
    }
    if (e.target.dataset.dedupeListings) {
      const ids = e.target.dataset.dedupeListings.split(',').filter(Boolean);
      e.target.disabled = true;
      for (const pid of ids) {
        await call(`/my/products/${pid}`, { method: 'DELETE' });
      }
      note(window.kmLang?.() === 'kn' ? `${ids.length} ನಕಲಿ ಪಟ್ಟಿಗಳನ್ನು ಅಳಿಸಲಾಗಿದೆ.` : `Removed ${ids.length} duplicate listings.`, 'success');
      await loadMyListings();
      if (typeof loadProducts === 'function') loadProducts();
    }
    if (e.target.dataset.completeIrrigation) {
      await call(`/records/irrigation/${e.target.dataset.completeIrrigation}`, { method: 'PATCH', body: JSON.stringify({ completed: true }) });
      note('Irrigation marked completed.', 'success');
      const [farms, crops, irr] = await Promise.all([call('/farms'), call('/farm-crops'), call('/records/irrigation')]);
      if (document.querySelector('#field-result')) document.querySelector('#field-result').innerHTML = renderFieldRecords(farms, crops, irr);
    }
    if (e.target.dataset.action === 'finances') {
      const res = await call('/reports/finances');
      const html = renderFinanceReport(res);
      if (document.querySelector('#finance-result')) document.querySelector('#finance-result').innerHTML = html;
      if (document.querySelector('#finance-result-dashboard')) document.querySelector('#finance-result-dashboard').innerHTML = html;
    }
    if (e.target.dataset.action === 'farms') {
      const [farms, crops, irr] = await Promise.all([call('/farms'), call('/farm-crops'), call('/records/irrigation')]);
      const html = renderFieldRecords(farms, crops, irr);
      if (document.querySelector('#field-result')) document.querySelector('#field-result').innerHTML = html;
      if (document.querySelector('#land-records-preview')) document.querySelector('#land-records-preview').innerHTML = html;
    }
    if (e.target.dataset.action === 'history') {
      const hist = await call('/prediction-history');
      const box = document.querySelector('#history-result') || document.querySelector('#field-result');
      if (box) {
        const count = (hist.crop?.length || 0) + (hist.disease?.length || 0);
        box.innerHTML = `<div class="notice success">Prediction records logged: ${hist.crop?.length || 0} soil advisories, ${hist.disease?.length || 0} leaf screens (${count} total).</div>`;
      }
    }
    const receiptBtn = e.target.closest('[data-download-receipt]');
    if (receiptBtn) {
      await downloadOrderReceipt(receiptBtn.dataset.downloadReceipt);
      return;
    }
    const upiBtn = e.target.closest('[data-open-upi]');
    if (upiBtn) {
      await openUpiModal(upiBtn.dataset.openUpi);
      return;
    }
    if (e.target.closest('#upi-modal-close') || e.target.id === 'upi-qr-modal') {
      document.querySelector('#upi-qr-modal')?.classList.add('hidden');
      return;
    }
    const speakBtn = e.target.closest('[data-speak-text]');
    if (speakBtn) {
      speakText(speakBtn.dataset.speakText, speakBtn.dataset.speakLang || window.kmLang?.() || 'kn');
      return;
    }
    const searchVoiceBtn = e.target.closest('#search-voice-btn');
    if (searchVoiceBtn) {
      startVoiceDictation(searchVoiceBtn, document.querySelector('#search'), () => {
        if (typeof loadProducts === 'function') loadProducts();
      });
      return;
    }
    const targetVoiceBtn = e.target.closest('[data-voice-target]');
    if (targetVoiceBtn) {
      const targetInput = document.querySelector(targetVoiceBtn.dataset.voiceTarget);
      startVoiceDictation(targetVoiceBtn, targetInput);
      return;
    }
    const stepViewBtn = e.target.closest('[data-step-view]');
    if (stepViewBtn && stepViewBtn.dataset.stepView) {
      switchDashboardView(stepViewBtn.dataset.stepView);
      return;
    }
    const stepScrollBtn = e.target.closest('[data-step-scroll]');
    if (stepScrollBtn && stepScrollBtn.dataset.stepScroll) {
      document.querySelector(stepScrollBtn.dataset.stepScroll)?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (e.target.dataset.action === 'analytics') document.querySelector('#analytics-result').textContent = JSON.stringify(await call('/admin/analytics'), null, 2);
    if (e.target.dataset.toggleUser) { await call(`/admin/users/${e.target.dataset.toggleUser}`, { method: 'PATCH', body: JSON.stringify({ active: e.target.dataset.active === 'true' }) }); e.target.textContent = 'Updated'; }
    if (e.target.dataset.moderate) { await call(`/admin/products/${e.target.dataset.moderate}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.dataset.status }) }); e.target.textContent = 'Updated'; }
  } catch (x) { note(x.message, 'error'); }
});

document.querySelector('#products')?.addEventListener('click', async e => {
  if (!e.target.dataset.addCart) return;
  try {
    await call('/cart/items', { method: 'POST', body: JSON.stringify({ product_id: Number(e.target.dataset.addCart), quantity: 1 }) });
    note('Added to cart.', 'success');
    await refreshCart();
    if (window.kmMe) await renderOnboardingStepper(window.kmMe);
  } catch (x) { note(x.message, 'error'); }
});

document.querySelector('#language')?.addEventListener('click', async () => {
  const lang = (localStorage.getItem('km_lang') || 'kn') === 'en' ? 'kn' : 'en';
  applyLanguage(lang);
  if (token) {
    try { await call('/profile', { method: 'PATCH', body: JSON.stringify({ preferred_language: lang }) }); }
    catch (e) { note(e.message); }
  }
});

window.addEventListener('km-ready', initWorkspace);
applyLanguage(localStorage.getItem('km_lang') || 'kn');
initVoiceControls();
initApmcLiveTicker();
initWorkspace();
