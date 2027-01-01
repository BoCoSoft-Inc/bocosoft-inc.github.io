// A morning card in the browser. The link's "#" part says when, how warm and
// whether the sender was there; it stays here and is never sent anywhere.
(() => {
  const M = window.MORNING, root = document.documentElement;
  const [iso, sky] = root.dataset.card.split('-');
  const place = M.places[iso], [top, low, far, near] = M.paint[sky].map(c => '#' + c);
  const bits = location.hash.slice(1).split(',');
  const at = /^\d{10}$/.test(bits[0]) ? Number(bits[0]) : null;
  const celsius = /^-?\d{1,2}$/.test(bits[1] || '') ? Number(bits[1]) : null;
  const gold = bits[2] === 'g';

  const wanted = (navigator.languages || [navigator.language || 'en']);
  const lang = wanted.map(l => {
    if (/^zh/i.test(l)) return /hant|tw|hk|mo/i.test(l) ? 'zh-Hant' : 'zh-Hans';
    if (/^pt/i.test(l)) return /br|^pt$/i.test(l) ? 'pt-BR' : 'pt-PT';
    return l.slice(0, 2).toLowerCase();
  }).find(l => M.text[l]) || 'en';
  const T = M.text[lang];
  let country = place.city;
  try { country = new Intl.DisplayNames([lang], { type: 'region' }).of(iso); } catch {}
  const title = T.title.replace('%@', country);
  // Keep the reader's own region, so 12 or 24 hours and °F or °C are theirs.
  const locale = wanted.find(l => l.toLowerCase().startsWith(lang.slice(0, 2))) || lang;
  const show = o => at ? new Intl.DateTimeFormat(locale, { timeZone: place.zone, ...o }).format(at * 1000) : '';
  const time = show({ timeStyle: 'short' }), date = show({ dateStyle: 'long' });
  const fahrenheit = /-(US|BS|BZ|KY|LR|PW|FM|MH)$/i.test(locale);
  const degrees = celsius === null ? '' : ', ' + (fahrenheit ? Math.round(celsius * 9 / 5 + 32) : celsius) + '°';

  const link = 'worldnewspapers://morning?id=' + iso + '-' + sky + (at ? '&at=' + at : '')
    + (celsius === null ? '' : '&c=' + celsius) + (gold ? '&g=1' : '');
  // Safari's own banner opens the card in the app when it is installed.
  const banner = document.createElement('meta');
  banner.name = 'apple-itunes-app';
  banner.content = 'app-id=313147645' + (at ? ', app-argument=' + link : '');
  document.head.append(banner);

  addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id);
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = title;
    document.body.style.background = `linear-gradient(${top}, ${low} 70%) fixed`;
    const light = ['rain', 'snow', 'storm'].includes(sky);
    $('top').style.color = light ? '#fff' : '#1d1b18';
    document.querySelector('.country').textContent = country;
    $('time').textContent = time;
    $('label').textContent = T[sky];
    $('date').textContent = date;
    $('heading').textContent = title;
    $('from').textContent = gold ? T.there : T.friend;
    for (const [name, value] of [[T.table, place.table], [T.sky, T[sky] + degrees + ' · ' + place.city],
                                 [T.when, [date, time].filter(Boolean).join(', ')]]) {
      if (!value) continue;
      const row = document.createElement('span'), small = document.createElement('small');
      small.textContent = name;
      row.append(small, value);
      $('facts').append(row);
    }
    $('tap').textContent = T.tap;
    $('about').textContent = T.about;
    $('about').hidden = gold;
    $('get').textContent = T.get;
    $('add').textContent = T.add;
    $('add').href = link;
    $('add').hidden = !at;
    const card = $('card');
    card.classList.toggle('gold', gold);
    card.setAttribute('aria-label', title + '. ' + T.turn);

    // The picture.
    $('pic').style.background = `linear-gradient(${top}, ${low} 62%)`;
    for (const [id, color] of [['far', far], ['near', near]]) {
      const h = place[id], x = i => i * 100 / (h.length - 1);
      let d = `M0 ${h[0] * 100}`;
      for (let i = 1; i < h.length; i++) {
        const m = (x(i) + x(i - 1)) / 2;
        d += place.round ? `C${m} ${h[i - 1] * 100} ${m} ${h[i] * 100} ${x(i)} ${h[i] * 100}` : `L${x(i)} ${h[i] * 100}`;
      }
      const path = $(id).firstElementChild;
      path.setAttribute('d', d + 'V100H0Z');
      path.style.fill = color;
    }
    $('table').querySelector('img').src = '/morning/art/' + iso + '.webp';
    const steam = $('steam'), [rx, ry, rw] = place.rim;
    steam.style.cssText = `left:${(rx - rw / 2) * 100}%;width:${rw * 100}%;bottom:${(1 - ry) * 100}%`;
    steam.style.display = place.steams ? '' : 'none';

    // In the hand: a tap turns it, a drag or a mouse tilts it.
    let turned = false, held = null;
    const pose = (x, y) => {
      if (calm) return;
      card.style.transform = `rotateX(${-y * 10}deg) rotateY(${x * 14 + (turned ? 180 : 0)}deg)`;
      const s = turned ? 0 : 1;
      $('table').style.transform = `translate(${x * 16 * s}px,${y * 7 * s}px)`;
      $('far').style.transform = `translate(${-x * 12 * s}px,${-y * 4 * s}px)`;
      $('near').style.transform = `translate(${-x * 7 * s}px,${-y * 2 * s}px)`;
    };
    const clamp = v => Math.max(-1, Math.min(1, v));
    card.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, far: 0 }; });
    addEventListener('pointermove', e => {
      if (!held) return;
      const x = e.clientX - held.x, y = e.clientY - held.y;
      held.far = Math.max(held.far, Math.hypot(x, y));
      if (held.far > 8) { card.classList.add('held'); pose(clamp(x / 140), clamp(y / 180)); }
    });
    let dragged = false;
    const release = () => { dragged = !!held && held.far > 8; held = null; card.classList.remove('held'); pose(0, 0); };
    addEventListener('pointerup', release);
    addEventListener('pointercancel', release);
    card.addEventListener('click', () => {
      if (dragged) { dragged = false; return; }
      turned = !turned;
      card.classList.toggle('turned', turned);
      label();
      pose(0, 0);
    });
    // A screen reader hears the side that is showing.
    const label = () => {
      if (turned) card.setAttribute('aria-label', $('back').innerText.replace(/\s*\n+\s*/g, '. '));
      else card.setAttribute('aria-label', [title, T[sky], date].filter(Boolean).join(', ') + '. ' + T.turn);
    };
    label();

    // The weather, as in the app: every drop's place comes from the time.
    const canvas = $('weather'), g = canvas.getContext('2d');
    const seed = (i, salt) => { const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };
    const draw = t => {
      const w = canvas.clientWidth, h = canvas.clientHeight, q = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * q)) { canvas.width = Math.round(w * q); canvas.height = Math.round(h * q); }
      g.setTransform(q, 0, 0, q, 0, 0);
      g.clearRect(0, 0, w, h);
      if (sky === 'rain' || sky === 'storm') {
        g.strokeStyle = '#ffffff80'; g.lineWidth = 1.2; g.beginPath();
        for (let i = 0; i < (sky === 'storm' ? 90 : 60); i++) {
          const z = .45 + .55 * seed(i, 1), f = (seed(i, 2) + t * z * .9) % 1;
          const y = f * (h + 40) - 20, x = seed(i, 3) * (w + 50) - f * 46 * z;
          g.moveTo(x, y); g.lineTo(x - 2.4 * z, y + 15 * z);
        }
        g.stroke();
      } else if (sky === 'snow') {
        g.fillStyle = '#ffffffe6';
        for (let i = 0; i < 55; i++) {
          const z = .4 + .6 * seed(i, 1), f = (seed(i, 2) + t * z * .07) % 1;
          g.beginPath();
          g.arc(seed(i, 3) * w + Math.sin(t * .5 + i) * 9 * z, f * (h + 12) - 6, 2.6 * z, 0, 7);
          g.fill();
        }
      } else if (sky === 'fog' || sky === 'cloud') {
        const fog = sky === 'fog', n = fog ? 5 : 3, c = fog ? '245,245,245' : '255,255,255';
        for (let i = 0; i < n; i++) {
          const x = w * (.5 + .3 * Math.sin(t / 9 + i * 2)), y = h * ((fog ? .28 : .1) + .12 * i), r = w * .65;
          g.save(); g.translate(x, y); g.scale(1, .123 * h / w);
          const s = g.createRadialGradient(0, 0, 0, 0, 0, r);
          s.addColorStop(0, `rgba(${c},${fog ? .6 : .5})`); s.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = s; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
        }
      }
    };
    const loop = ms => { if (!document.hidden) draw(ms / 1000); requestAnimationFrame(loop); };
    if (calm) { draw(7.3); addEventListener('resize', () => draw(7.3)); } else if (sky === 'clear') draw(0); else requestAnimationFrame(loop);
  });
})();
