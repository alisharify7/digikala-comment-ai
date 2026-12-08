const origin = 'https://api.digikala.com';
const array = value => Array.isArray(value) ? value : [];
const toman = rial => typeof rial === 'number' && rial > 0 ? rial / 10 : null;
const ascii = value => value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15));
export const validId = id => /^[1-9]\d{0,11}$/.test(id ?? '');

export function productId(value) {
  try {
    const url = new URL(value.trim());
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
        !['digikala.com', 'www.digikala.com'].includes(url.hostname)) return null;
    const id = ascii(decodeURIComponent(url.pathname)).match(/^\/product\/dkp-([1-9]\d{0,11})(?:\/|$)/)?.[1];
    return id ?? null;
  } catch {
    return null;
  }
}

export function normalizeProduct(data, id) {
  const product = data.product;
  if (String(product?.id) !== id || !product.title_fa) throw new Error('Invalid product response');
  const current = product.default_variant;
  const variants = new Map(array(product.variants).concat(current ?? []).filter(Boolean).map(variant => [variant.id, variant]));
  const offers = [...variants.values()]
    .filter(variant => variant.status === 'marketable' && toman(variant.price?.selling_price) && variant.seller?.title)
    .map(variant => ({
      id: variant.id,
      seller: variant.seller.title,
      color: variant.color?.title ?? '',
      warranty: variant.warranty?.title_fa ?? '',
      price: toman(variant.price.selling_price)
    }))
    .sort((a, b) => a.price - b.price);
  return {
    id,
    title: product.title_fa,
    category: product.category?.title_fa ?? product.category?.title ?? '',
    image: product.images?.main?.url?.[0] ?? '',
    url: 'https://www.digikala.com/product/dkp-' + id + '/',
    price: toman(current?.price?.selling_price),
    listPrice: toman(current?.price?.rrp_price),
    seller: current?.seller?.title ?? '',
    variantId: current?.id ?? null,
    color: current?.color?.title ?? '',
    rating: product.rating?.rate > 0 ? product.rating.rate / 20 : null,
    ratingCount: product.rating?.count ?? 0,
    commentsCount: product.comments_count ?? null,
    hasHistory: product.has_price_chart !== false,
    offers
  };
}

export function normalizeHistory(data) {
  if (!Array.isArray(data.price_chart)) throw new Error('Invalid history response');
  return {
    title: data.chart_selection_title || 'گزینهٔ کالا',
    series: data.price_chart.map((series, index) => ({
      id: series.id ?? index,
      title: series.title || 'گزینهٔ ' + (index + 1),
      points: array(series.history).flatMap(point => {
        if (typeof point.day !== 'string') return [];
        const date = ascii(point.day).match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
        const key = date ? date.slice(1).map(part => part.padStart(2, '0')).join('') : '';
        return [{ day: point.day, key, price: point.is_marketable === false ? null : toman(point.selling_price),
          seller: typeof point.seller === 'string' ? point.seller : '',
          warranty: typeof point.product_warranty === 'string' ? point.product_warranty : '' }];
      }).sort((a, b) => a.key.localeCompare(b.key))
    })).filter(series => series.points.some(point => point.price !== null))
  };
}

function normalizeReviews(data) {
  // Digikala omits `comments` entirely for products with no reviews.
  const comments = data.comments ?? (data.pager?.total_items === 0 ? [] : null);
  if (!Array.isArray(comments)) throw new Error('Invalid reviews response');
  return {
    page: data.pager?.current_page ?? 1,
    pages: Math.min(100, data.pager?.total_pages ?? 1),
    total: data.pager?.total_items ?? comments.length,
    comments: comments.map(comment => ({
      id: comment.id,
      title: comment.title ?? '',
      body: comment.body ?? '',
      name: comment.is_anonymous ? '' : comment.user_name ?? '',
      date: comment.created_at ?? '',
      rating: comment.rate >= 1 && comment.rate <= 5 ? Number(comment.rate) : null,
      buyer: comment.is_buyer === true,
      likes: comment.reactions?.likes ?? 0,
      pros: array(comment.advantages).filter(item => typeof item === 'string'),
      cons: array(comment.disadvantages).filter(item => typeof item === 'string')
    }))
  };
}

export async function fetchSection(id, section, { page = 1, sort = 'newest' } = {}, fetcher = fetch) {
  if (!validId(id)) throw new Error('Invalid product ID');
  const paths = {
    product: '/product/v1/products/' + id + '/',
    history: '/v1/product/' + id + '/price-chart/',
    reviews: '/v1/product/' + id + '/comments/?' + new URLSearchParams({ page, sort })
  };
  const response = await fetcher(origin + paths[section], {
    signal: AbortSignal.timeout(11000),
    redirect: 'error',
    headers: { Accept: 'application/json', 'Accept-Language': 'fa-IR,fa;q=0.9', 'x-web-client': 'desktop', 'x-web-client-id': 'web' }
  });
  if (!response.ok) throw Object.assign(new Error('Digikala request failed'), { status: response.status });
  const result = await response.json();
  if (!result.data) throw new Error('Missing Digikala data');
  if (section === 'product') return normalizeProduct(result.data, id);
  if (section === 'history') return normalizeHistory(result.data);
  return normalizeReviews(result.data);
}

// Collects the most helpful reviews across the first `maxPages` pages (20 per page).
// Later pages are best-effort: a failure (e.g. a 429) keeps the reviews already collected.
export async function fetchTopReviews(id, maxPages = 5, fetcher = fetch) {
  const first = await fetchSection(id, 'reviews', { sort: 'likes' }, fetcher);
  const comments = [...first.comments];
  for (let page = 2; page <= Math.min(maxPages, first.pages); page++) {
    try {
      comments.push(...(await fetchSection(id, 'reviews', { page, sort: 'likes' }, fetcher)).comments);
    } catch {
      break;
    }
  }
  return comments;
}
