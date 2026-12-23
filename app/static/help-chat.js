(() => {
  const panel = document.querySelector('#help-chat-panel');
  const toggle = document.querySelector('#help-chat-toggle');
  const close = document.querySelector('#help-chat-close');
  const form = document.querySelector('#help-chat-form');
  const input = document.querySelector('#help-chat-input');
  const messages = document.querySelector('#help-chat-messages');
  if (!panel || !toggle || !form || !messages) return;

  const faqs = [
    { keys: ['forgot password', 'reset password', 'change password', 'password'], en: 'The sign-in page does not currently have password reset. Contact your Krushi Mitra administrator for help, and never share your password in this chat.', kn: 'ಲಾಗಿನ್ ಪುಟದಲ್ಲಿ ಈಗ ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವ ಆಯ್ಕೆ ಇಲ್ಲ. ಸಹಾಯಕ್ಕಾಗಿ Krushi Mitra ನಿರ್ವಾಹಕರನ್ನು ಸಂಪರ್ಕಿಸಿ. ನಿಮ್ಮ ಪಾಸ್‌ವರ್ಡ್ ಅನ್ನು ಈ ಚಾಟ್‌ನಲ್ಲಿ ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.' },
    { keys: ['register', 'sign up', 'create account', 'new account', 'account'], en: 'On the home page, enter your name, email and password, choose Farmer or Buyer, then select “Create account”. To return later, use the same email and password with “Sign in”.', kn: 'ಮುಖಪುಟದಲ್ಲಿ ಹೆಸರು, ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ, Farmer ಅಥವಾ Buyer ಆಯ್ಕೆಮಾಡಿ, ನಂತರ “Create account” ಒತ್ತಿರಿ. ನಂತರ ಅದೇ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್ ಬಳಸಿ ಲಾಗಿನ್ ಆಗಿ.' },
    { keys: ['farm', 'district', 'acre', 'gps', 'field'], en: 'Sign in with a Farmer account. In “Add a farm”, enter a name, choose the district, add the area in acres, and optionally add GPS coordinates. Press “Save farm”; it will then appear in farm selectors.', kn: 'Farmer ಖಾತೆಗೆ ಲಾಗಿನ್ ಆಗಿ. “Add a farm” ನಲ್ಲಿ ಹೆಸರು, ಜಿಲ್ಲೆ ಮತ್ತು ಎಕರೆಗಳಲ್ಲಿ ವಿಸ್ತೀರ್ಣ ನಮೂದಿಸಿ. ಬೇಕಿದ್ದರೆ GPS ಸ್ಥಳವನ್ನೂ ಸೇರಿಸಿ. “Save farm” ಒತ್ತಿದ ಬಳಿಕ ಅದು ಆಯ್ಕೆಪಟ್ಟಿಗಳಲ್ಲಿ ಕಾಣುತ್ತದೆ.' },
    { keys: ['listing', 'list produce', 'sell', 'publish', 'photo', 'image'], en: 'First save a farm. In “List produce for sale”, select that farm and the crop, fill in quantity, unit and price, optionally add a photo, then press “Publish listing”. Your listing appears in the marketplace.', kn: 'ಮೊದಲು farm ಉಳಿಸಿ. “List produce for sale” ನಲ್ಲಿ farm ಮತ್ತು ಬೆಳೆ ಆಯ್ಕೆಮಾಡಿ, ಪ್ರಮಾಣ, ಘಟಕ ಮತ್ತು ಬೆಲೆ ತುಂಬಿ, ಬೇಕಿದ್ದರೆ ಫೋಟೋ ಸೇರಿಸಿ, ನಂತರ “Publish listing” ಒತ್ತಿರಿ. ನಿಮ್ಮ ಪಟ್ಟಿ ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಕಾಣುತ್ತದೆ.' },
    { keys: ['market', 'search produce', 'buyer', 'cart', 'checkout', 'order'], en: 'Browse the Marketplace and filter by crop, district or price. Buyers can sign in, add available produce to the cart and place an order. Online payment processing is not configured in this version.', kn: 'Marketplace ನಲ್ಲಿ ಬೆಳೆ, ಜಿಲ್ಲೆ ಅಥವಾ ಬೆಲೆ ಆಧರಿಸಿ ಹುಡುಕಿ. Buyer ಆಗಿ ಲಾಗಿನ್ ಮಾಡಿ ಲಭ್ಯವಿರುವ ಉತ್ಪನ್ನವನ್ನು ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ ಆರ್ಡರ್ ಮಾಡಬಹುದು. ಈ ಆವೃತ್ತಿಯಲ್ಲಿ ಆನ್‌ಲೈನ್ ಪಾವತಿ ವ್ಯವಸ್ಥೆ ಹೊಂದಿಸಲಾಗಿಲ್ಲ.' },
    { keys: ['save', 'saved', 'database', 'data', 'persist'], en: 'Farm, listing, crop schedule, finance and order forms save through the app API to the database configured in your .env file. Keep the server and PostgreSQL running. If a save fails, read the notice shown on the page and check the server log.', kn: 'Farm, listing, ಬೆಳೆ ವೇಳಾಪಟ್ಟಿ, ಹಣಕಾಸು ಮತ್ತು ಆರ್ಡರ್ ವಿವರಗಳು .env ನಲ್ಲಿ ಹೊಂದಿಸಿದ database ಗೆ API ಮೂಲಕ ಉಳಿಯುತ್ತವೆ. ಸರ್ವರ್ ಮತ್ತು PostgreSQL ಚಾಲನೆಯಲ್ಲಿರಲಿ. ಉಳಿಸುವಲ್ಲಿ ದೋಷವಾದರೆ ಪುಟದ ಸಂದೇಶ ಮತ್ತು ಸರ್ವರ್ ಲಾಗ್ ಪರಿಶೀಲಿಸಿ.' },
    { keys: ['weather', 'forecast', 'rain'], en: 'Farmers can open “Farm weather” in the workspace and choose a saved farm. GPS coordinates on the farm improve local forecast results.', kn: 'Farmer ಗಳು workspace ನ “Farm weather” ನಲ್ಲಿ ಉಳಿಸಿದ farm ಆಯ್ಕೆಮಾಡಬಹುದು. Farm ಗೆ GPS ಸ್ಥಳ ಸೇರಿಸಿದರೆ ಸ್ಥಳೀಯ ಹವಾಮಾನ ಮಾಹಿತಿ ಉತ್ತಮವಾಗುತ್ತದೆ.' },
    { keys: ['crop recommendation', 'crop estimate', 'soil', 'nitrogen', 'phosphorus', 'potassium'], en: 'Use “Soil-based crop estimate” and enter the soil and weather values. A trained crop model must be installed for a model result; recommendations are estimates, not guarantees.', kn: '“Soil-based crop estimate” ನಲ್ಲಿ ಮಣ್ಣು ಮತ್ತು ಹವಾಮಾನ ಮೌಲ್ಯಗಳನ್ನು ನಮೂದಿಸಿ. ಫಲಿತಾಂಶಕ್ಕೆ ತರಬೇತಿ ಪಡೆದ crop model ಅಗತ್ಯ. ಇದು ಅಂದಾಜು ಮಾತ್ರ, ಖಾತರಿ ಅಲ್ಲ.' },
    { keys: ['irrigation', 'fertilizer', 'schedule', 'expense', 'income', 'finance', 'record'], en: 'Farmers can use “Crop and field schedule” to track crops, irrigation and fertilizer, and “Farm finances” to record income and expenses. Submit each form to save the record.', kn: 'Farmer ಗಳು “Crop and field schedule” ನಲ್ಲಿ ಬೆಳೆ, ನೀರಾವರಿ ಮತ್ತು ಗೊಬ್ಬರ ದಾಖಲಿಸಬಹುದು. “Farm finances” ನಲ್ಲಿ ಆದಾಯ ಮತ್ತು ಖರ್ಚು ದಾಖಲಿಸಿ. ಉಳಿಸಲು ಪ್ರತಿ ಫಾರ್ಮ್ ಸಲ್ಲಿಸಿ.' },
    { keys: ['language', 'kannada', 'ಕನ್ನಡ'], en: 'Use the language button in the top navigation to switch between English and Kannada.', kn: 'ಮೇಲಿನ navigation ನಲ್ಲಿರುವ ಭಾಷಾ ಬಟನ್ ಬಳಸಿ English ಮತ್ತು ಕನ್ನಡ ನಡುವೆ ಬದಲಾಯಿಸಿ.' },
    { keys: ['disease', 'leaf', 'plant photo'], en: 'Farmers can open “Disease screening” and upload a clear leaf photo. A prediction is shown only when a trained, evaluated disease model is installed.', kn: 'Farmer ಗಳು “Disease screening” ನಲ್ಲಿ ಸ್ಪಷ್ಟ ಎಲೆಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಬಹುದು. ತರಬೇತಿ ಮತ್ತು ಮೌಲ್ಯಮಾಪನಗೊಂಡ disease model ಇದ್ದಾಗ ಮಾತ್ರ ಫಲಿತಾಂಶ ಸಿಗುತ್ತದೆ.' },
    { keys: ['farmer', 'buyer', 'role', 'difference'], en: 'Farmers can manage farms, records and produce listings. Buyers can browse the marketplace, manage a cart and place orders. Choose the matching role when creating your account.', kn: 'Farmers farm, ದಾಖಲೆ ಮತ್ತು ಉತ್ಪನ್ನ ಪಟ್ಟಿಗಳನ್ನು ನಿರ್ವಹಿಸಬಹುದು. Buyers ಮಾರುಕಟ್ಟೆ ವೀಕ್ಷಿಸಿ, ಕಾರ್ಟ್ ನಿರ್ವಹಿಸಿ ಮತ್ತು ಆರ್ಡರ್ ಮಾಡಬಹುದು. ಖಾತೆ ಸೃಷ್ಟಿಸುವಾಗ ಸರಿಯಾದ ಪಾತ್ರ ಆಯ್ಕೆಮಾಡಿ.' },
    { keys: ['apmc', 'mandi', 'ticker', 'live price', 'margin', 'agmarknet', 'msp'], en: 'The live Karnataka APMC ticker at the top of the page tracks 150+ taluk mandis across 31 districts synced with daily wholesale arrivals. Click "150+ Mandis" or open the "APMC Mandis & Margins" dashboard tab to compare mandi prices against your direct selling margin.', kn: 'ಪುಟದ ಮೇಲ್ಭಾಗದಲ್ಲಿರುವ Karnataka APMC ಲೈವ್ ಟಿಕ್ಕರ್ 31 ಜಿಲ್ಲೆಗಳ 150+ ತಾಲೂಕು ಮಂಡಿಗಳ ದೈನಂದಿನ ಬೆಲೆಗಳನ್ನು ತೋರಿಸುತ್ತದೆ. ನೇರ ಮಾರಾಟದ ಲಾಭಾಂಶ ಲೆಕ್ಕಹಾಕಲು "APMC Mandis & Margins" ಟ್ಯಾಬ್ ತೆರೆಯಿರಿ.' },
    { keys: ['navigate', 'sidebar', 'where', 'find'], en: 'After signing in, use the dashboard tabs or left “Navigate” sidebar to switch between Overview, My Land, AI Soil Advisor, APMC Mandis & Margins, Produce Orders, Farm Finances and Things to Come.', kn: 'ಲಾಗಿನ್ ಆದ ಬಳಿಕ ಎಡಭಾಗದ “Navigate” ಪಟ್ಟಿಯಿಂದ Overview, farm tools, APMC Mandis, Marketplace ಮತ್ತು Recent activity ಗೆ ಹೋಗಿ.' }
  ];
  const lang = () => localStorage.getItem('km_lang') === 'en' ? 'en' : 'kn';
  const say = (text, who) => {
    const bubble = document.createElement('div');
    bubble.className = `help-chat-message ${who}`;
    bubble.textContent = text;
    messages.append(bubble);
    messages.scrollTop = messages.scrollHeight;
  };
  const findAnswer = (question) => {
    const q = question.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const faq = faqs.map(item => ({ item, score: item.keys.reduce((total, key) => total + (q.includes(key) ? key.length : 0), 0) })).sort((a, b) => b.score - a.score)[0];
    if (faq?.score) return faq.item[lang()];
    return lang() === 'kn'
      ? 'ಈ ಆಪ್ ಸಹಾಯಕವು ಖಾತೆ, farm, ಉತ್ಪನ್ನ ಪಟ್ಟಿ, ಮಾರುಕಟ್ಟೆ, ಆರ್ಡರ್, ಹವಾಮಾನ ಮತ್ತು ದಾಖಲೆಗಳ ಬಗ್ಗೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ. ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಸ್ವಲ್ಪ ವಿವರವಾಗಿ ಕೇಳಿ.'
      : 'I can help with accounts, farms, produce listings, the marketplace, orders, weather and saved records. Try asking about one of those app features.';
  };
  const ask = question => { const q = question.trim(); if (!q) return; say(q, 'user'); say(findAnswer(q), 'bot'); };

  say(lang() === 'kn'
    ? 'ನಮಸ್ಕಾರ! Krushi Mitra ಆಪ್ ಬಳಸುವ ಬಗ್ಗೆ ಕೇಳಿ. ಉದಾಹರಣೆಗೆ: “ನನ್ನ farm ಅನ್ನು ಹೇಗೆ ಉಳಿಸಲಿ?”'
    : 'Hi! Ask me how to use Krushi Mitra. For example: “How do I save a farm?”', 'bot');
  toggle.addEventListener('click', () => {
    const opening = panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !opening);
    toggle.setAttribute('aria-expanded', String(opening));
    if (opening) input.focus();
  });
  close?.addEventListener('click', () => { panel.classList.add('hidden'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); });
  form.addEventListener('submit', event => { event.preventDefault(); ask(input.value); input.value = ''; input.focus(); });
  panel.querySelectorAll('[data-help-question]').forEach(button => button.addEventListener('click', () => ask(button.dataset.helpQuestion)));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.classList.contains('hidden')) { panel.classList.add('hidden'); toggle.setAttribute('aria-expanded', 'false'); } });
})();

