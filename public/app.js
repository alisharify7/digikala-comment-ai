const $ = id => document.getElementById(id);
const numbers = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
const number = value => numbers.format(value);
const money = value => value == null ? '—' : number(value) + ' تومان';
const persian = value => String(value).replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[digit]);
const icons = {
  chart: '<path d="M3 19V5m0 14h18M7 15l4-5 4 2 5-6"/>',
  trend: '<path d="m3 17 6-6 4 4 7-8m-6 0h6v6"/>',
  link: '<path d="m10 13 4-4m-6 6-1 1a3 3 0 1 1-4-4l4-4a3 3 0 0 1 4 0m2 0 1-1a3 3 0 1 1 4 4l-4 4a3 3 0 0 1-4 0"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  spark: '<path d="M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z"/>',
  bag: '<rect x="4" y="7" width="16" height="14" rx="3"/><path d="M8 9V7a4 4 0 0 1 8 0v2m-7 6 2 2 4-4"/>',
  message: '<path d="M20 11a7 7 0 0 1-7 7H9l-5 3 1-6a7 7 0 0 1 6-11h2a7 7 0 0 1 7 7Z"/><path d="M8 11h8m-8 3h4"/>'
};
const svg = key => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[key] + '</svg>';
document.querySelectorAll('[data-icon]').forEach(node => { node.innerHTML = svg(node.dataset.icon); });

function el(tag, className = '', value) {
  const node = document.createElement(tag);
  node.className = className;
  if (value != null) node.textContent = value;
  return node;
}

function button(label, action, className = '') {
  const node = el('button', className, label);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

async function api(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function stateLine(container, message, retry) {
  const status = el('p', retry ? 'error' : 'muted', message);
  status.setAttribute('role', 'status');
  container.replaceChildren(status);
  if (retry) container.append(button('تلاش دوباره', retry));
}

function showProduct(product) {
  const container = $('product');
  const card = el('div', 'product-card');
  card.id = 'product-card';
  const picture = el('div', 'product-image');
  if (product.image) {
    const img = el('img');
    img.src = product.image;
    img.alt = '';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => { picture.innerHTML = svg('bag'); });
    picture.append(img);
  } else {
    picture.innerHTML = svg('bag');
  }
  const info = el('div');
  const meta = el('div', 'product-meta');
  if (product.rating != null) meta.append(el('span', '', '★ ' + number(product.rating) + ' از ۵'));
  if (product.commentsCount != null) meta.append(el('span', '', number(product.commentsCount) + ' دیدگاه'));
  if (product.seller) meta.append(el('span', '', product.seller));
  info.append(el('p', 'muted', product.category), el('h3', '', product.title), meta);
  const price = el('div', 'product-price');
  price.append(el('span', 'muted', 'قیمت فعلی در دیجی‌کالا'), el('strong', '', product.price == null ? 'ناموجود' : money(product.price)));
  if (product.listPrice > product.price && product.price != null) price.append(el('del', '', money(product.listPrice)));
  const link = el('a', 'button', 'مشاهده در دیجی‌کالا ↗');
  link.href = product.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  price.append(link);
  card.append(picture, info, price);
  container.replaceChildren(card);
  if (product.offers.length) {
    const offers = el('details', 'offers');
    const best = product.offers[0];
    const summary = el('summary', '', 'فروشندگان دیجی‌کالا · از ' + money(best.price));
    const list = el('ul', 'offers-list');
    for (const offer of product.offers) {
      const row = el('li', 'offer');
      const detail = el('span', '', offer.seller);
      const specs = [offer.color, offer.warranty].filter(Boolean).join(' · ');
      if (specs) detail.append(el('div', 'muted', specs));
      row.append(detail, el('strong', '', money(offer.price)));
      list.append(row);
    }
    const match = product.offers.find(offer => offer.price < product.price &&
      offer.color && offer.color === product.color &&
      offer.warranty && offer.warranty === product.offers.find(item => item.id === product.variantId)?.warranty);
    offers.append(summary, el('p', 'muted', match
      ? 'اختلاف قیمت برای رنگ و گارانتی یکسان: ' + money(product.price - match.price)
      : 'قیمت‌ها بر اساس فروشنده، رنگ و گارانتی متفاوت‌اند.'), list);
    container.append(offers);
  }
  container.hidden = false;
  $('empty').hidden = true;
  $('workspace-status').textContent = 'دریافت‌شده از دیجی‌کالا';
}

function observations(product) {
  if (product.price == null || product.variantId == null) return [];
  const key = 'pricelens:' + product.id + ':' + product.variantId;
  const day = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format();
  const point = { day, price: product.price, seller: product.seller };
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    const points = (Array.isArray(stored) ? stored : []).filter(item => item?.day !== day && Number.isFinite(item?.price))
      .concat(point).slice(-180);
    localStorage.setItem(key, JSON.stringify(points));
    return points;
  } catch {
    return [point];
  }
}

function selectControl(label, items, change) {
  const wrap = el('label', 'controls', label);
  const select = el('select');
  for (const [value, name] of items) {
    const option = el('option', '', name);
    option.value = value;
    select.append(option);
  }
  select.addEventListener('change', () => change(select.value));
  wrap.append(select);
  return wrap;
}

function drawChart(container, points) {
  container.replaceChildren();
  const priced = points.filter(point => Number.isFinite(point.price));
  if (!priced.length) return stateLine(container, 'در این بازه قیمتی ثبت نشده است.');
  const min = Math.min(...priced.map(point => point.price));
  const max = Math.max(...priced.map(point => point.price));
  const stats = el('div', 'stats');
  for (const [label, value] of [['آخرین', priced.at(-1).price], ['کمترین', min], ['بیشترین', max]]) {
    const item = el('span', '', label + ' ');
    item.append(el('strong', '', money(value)));
    stats.append(item);
  }
  const coordinates = points.map((point, index) => {
    const x = points.length === 1 ? 240 : 20 + 440 * index / (points.length - 1);
    const y = point.price == null ? null : max === min ? 84 : 145 - 124 * (point.price - min) / (max - min);
    return [x, y];
  });
  let path = '';
  let previous = false;
  for (const [x, y] of coordinates) {
    if (y != null) path += (previous ? ' L' : ' M') + x + ' ' + y;
    previous = y != null;
  }
  const chart = el('div', 'chart');
  chart.innerHTML = '<svg viewBox="0 0 480 166" aria-hidden="true"><path d="M20 21H460M20 62H460M20 104H460M20 145H460" stroke="#29394e" fill="none"/><path d="' + path + '" fill="none" stroke="#74edbd" stroke-width="2.5"/>' +
    coordinates.map(([x, y]) => y == null ? '' : '<circle cx="' + x + '" cy="' + y + '" r="2.5" fill="#74edbd"/>').join('') +
    '<line y1="13" y2="151" stroke="#c5d5e9" stroke-dasharray="3 4"/><circle class="active-dot" r="5" fill="#101a2b" stroke="#74edbd" stroke-width="2"/></svg>';
  const chartInfo = el('div', 'chart-info');
  const readout = el('div');
  readout.setAttribute('aria-live', 'polite');
  const slider = el('input');
  slider.type = 'range';
  slider.dir = 'ltr';
  slider.min = 0;
  slider.max = points.length - 1;
  slider.setAttribute('aria-label', 'انتخاب تاریخ نمودار');
  slider.hidden = points.length < 2;
  const line = chart.querySelector('line');
  const dot = chart.querySelector('.active-dot');
  function select(index) {
    const point = points[index];
    const [x, y] = coordinates[index];
    line.setAttribute('x1', x);
    line.setAttribute('x2', x);
    dot.setAttribute('display', y == null ? 'none' : 'inline');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y ?? 0);
    slider.value = index;
    const text = [persian(point.day), point.price == null ? 'قیمت در دسترس نبود' : money(point.price), point.seller, point.warranty].filter(Boolean).join(' · ');
    readout.textContent = text;
    slider.setAttribute('aria-valuetext', text);
  }
  slider.addEventListener('input', () => select(Number(slider.value)));
  chart.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') selectAt(event);
  });
  chart.addEventListener('click', selectAt);
  function selectAt(event) {
    const rect = chart.getBoundingClientRect();
    const relative = ((event.clientX - rect.left) / rect.width * 480 - 20) / 440;
    select(Math.min(points.length - 1, Math.max(0, Math.round(relative * (points.length - 1)))));
  }
  select(points.length - 1);
  chartInfo.append(readout, slider);
  container.append(stats, chart, chartInfo);
}

async function showHistory(product, local, signal) {
  const container = $('history-content');
  container.hidden = false;
  let history;
  let problem;
  const fallback = el('div');
  if (local.length) {
    fallback.append(el('p', 'muted', 'قیمت‌های ثبت‌شده در این مرورگر از زمان بررسی کالا'));
    const chart = el('div');
    drawChart(chart, local);
    fallback.append(chart);
  }
  if (!product.hasHistory) {
    stateLine(container, 'دیجی‌کالا برای این کالا نمودار قیمت ارائه نمی‌کند.');
    container.append(fallback);
    return;
  }
  stateLine(container, 'در حال دریافت تاریخچه…');
  try {
    history = await api('/api/history/' + product.id, { signal });
  } catch (error) {
    if (signal.aborted) return;
    problem = error.message;
  }
  if (signal.aborted) return;
  if (!history?.series.length) {
    stateLine(container, problem || 'تاریخچهٔ قیمتی برای این کالا پیدا نشد.',
      problem ? () => showHistory(product, local, signal) : undefined);
    container.append(fallback);
    return;
  }
  const legend = el('p', 'muted', 'تاریخچهٔ دیجی‌کالا · قیمت کالا بدون هزینهٔ ارسال');
  const chart = el('div');
  const initial = Math.max(0, history.series.findIndex(series => series.title === product.color));
  const picker = selectControl(history.title, history.series.map((series, index) => [index, series.title]), index => {
    drawChart(chart, history.series[index].points);
  });
  picker.querySelector('select').value = initial;
  container.replaceChildren(legend, picker, chart);
  drawChart(chart, history.series[initial].points);
  if (local.length) {
    const details = el('details', 'offers');
    details.append(el('summary', '', 'قیمت‌های ثبت‌شده در این مرورگر'), fallback);
    container.append(details);
  }
}

function showReviews(product, signal) {
  const container = $('reviews-content');
  const selected = new Map();
  const list = el('div');
  const compare = el('div');
  const sorts = [['newest', 'جدیدترین'], ['buyers', 'دیدگاه خریداران'], ['likes', 'مفیدترین']];
  let sort = 'newest';
  let request = 0;
  let visible = [];
  const picker = selectControl('ترتیب دیدگاه‌ها', sorts, value => { sort = value; load(1); });
  container.hidden = false;
  container.replaceChildren(picker, compare, list);

  function card(review, action) {
    const node = el('article', 'review');
    const head = el('header');
    head.append(el('span', '', review.name || 'کاربر دیجی‌کالا'), el('span', '', persian(review.date)));
    node.append(head);
    if (review.title) node.append(el('h4', '', review.title));
    if (review.body) node.append(el('p', '', review.body));
    for (const [items, cls, prefix] of [[review.pros, 'pro', '+ '], [review.cons, 'con', '− ']]) {
      for (const item of items) node.append(el('p', cls, prefix + item));
    }
    const meta = [review.rating && '★ ' + number(review.rating), review.buyer && 'خریدار', 'پسند ' + number(review.likes), 'شناسه ' + persian(review.id)].filter(Boolean);
    const foot = el('footer');
    foot.append(el('span', 'muted', meta.join(' · ')), action);
    node.append(foot);
    return node;
  }

  function renderSelection() {
    compare.replaceChildren();
    if (selected.size) {
      compare.append(el('p', 'muted', 'دیدگاه‌های انتخاب‌شده برای مقایسه · ' + number(selected.size) + ' از ۲'));
      const cards = el('div', 'compared');
      for (const review of selected.values()) cards.append(card(review, button('حذف', () => toggle(review))));
      compare.append(cards);
    }
    for (const [review, action] of visible) {
      const active = selected.has(review.id);
      action.textContent = active ? 'حذف از مقایسه' : 'مقایسه';
      action.disabled = !active && selected.size === 2;
      action.setAttribute('aria-pressed', active);
      action.setAttribute('aria-label', action.textContent + '، دیدگاه ' + persian(review.id));
    }
  }

  function toggle(review) {
    if (selected.has(review.id)) selected.delete(review.id);
    else if (selected.size < 2) selected.set(review.id, review);
    renderSelection();
  }

  async function load(page) {
    const current = ++request;
    visible = [];
    stateLine(list, 'در حال دریافت دیدگاه‌ها…');
    try {
      const result = await api('/api/reviews/' + product.id + '?' + new URLSearchParams({ page, sort }), { signal });
      if (signal.aborted || current !== request) return;
      if (!result.comments.length) return stateLine(list, 'دیدگاهی برای این صفحه پیدا نشد.');
      const cards = el('div', 'review-list');
      for (const review of result.comments) {
        const action = button('مقایسه', () => toggle(review));
        visible.push([review, action]);
        cards.append(card(review, action));
      }
      const controls = el('div', 'actions');
      const prev = button('صفحهٔ قبل', () => load(result.page - 1));
      const next = button('صفحهٔ بعد', () => load(result.page + 1));
      prev.disabled = result.page <= 1;
      next.disabled = result.page >= result.pages;
      controls.append(prev, el('span', 'muted', number(result.page) + ' از ' + number(result.pages)), next);
      list.replaceChildren(el('p', 'muted', number(result.total) + ' دیدگاه در دیجی‌کالا'), cards, controls);
      renderSelection();
    } catch (error) {
      if (!signal.aborted && current === request) stateLine(list, error.message, () => load(page));
    }
  }
  load(1);
}

function showAdvice(product, signal) {
  const container = $('ai-content');
  container.hidden = false;
  const log = el('div', 'chat-log');
  log.setAttribute('role', 'log');
  const status = el('p', 'muted');
  status.setAttribute('role', 'status');
  const summary = button('جمع‌بندی و توصیهٔ خرید', () => ask(''), 'primary');
  const form = el('form', 'chat-form');
  const input = el('input');
  input.required = true;
  input.maxLength = 700;
  input.placeholder = 'دربارهٔ این محصول سؤال بپرس…';
  input.setAttribute('aria-label', 'سؤال دربارهٔ محصول');
  const send = el('button', '', 'ارسال');
  form.append(input, send);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const question = input.value.trim();
    if (question) ask(question);
  });
  container.replaceChildren(summary, form, status, log);

  async function ask(question) {
    send.disabled = summary.disabled = true;
    status.className = 'muted';
    status.textContent = 'در حال تحلیل دیدگاه‌های دیجی‌کالا…';
    try {
      const result = await api('/api/advice/' + product.id, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }), signal
      });
      if (signal.aborted) return;
      if (question) {
        log.append(el('article', 'question', question));
        if (input.value.trim() === question) input.value = '';
      }
      log.append(el('article', '', result.answer));
      status.textContent = 'بر اساس ' + number(result.sample) + ' دیدگاهِ مفیدترین (تا ۵ صفحهٔ اول)';
    } catch (error) {
      if (!signal.aborted) {
        status.className = 'error';
        status.textContent = error.message;
      }
    } finally {
      send.disabled = summary.disabled = false;
    }
  }
}

let activeProduct;
$('lookup-form').addEventListener('submit', async event => {
  event.preventDefault();
  const url = $('product-url');
  const form = event.currentTarget;
  const submit = form.querySelector('button');
  const status = $('lookup-status');
  const value = url.value.trim();
  if (!value) {
    status.className = 'form-status error';
    status.textContent = 'لینک محصول را وارد کنید.';
    return;
  }
  submit.disabled = true;
  status.className = 'form-status';
  status.textContent = 'در حال دریافت اطلاعات محصول…';
  try {
    const product = await api('/api/product?' + new URLSearchParams({ url: value }));
    activeProduct?.abort();
    activeProduct = new AbortController();
    const { signal } = activeProduct;
    showProduct(product);
    showHistory(product, observations(product), signal);
    showReviews(product, signal);
    showAdvice(product, signal);
    status.textContent = 'اطلاعات محصول دریافت شد.';
  } catch (error) {
    status.className = 'form-status error';
    status.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});
