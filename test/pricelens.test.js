import assert from 'node:assert/strict';
import { test } from 'node:test';
import { productId, normalizeHistory, normalizeProduct, fetchSection, fetchTopReviews } from '../digikala.js';

test('extracts IDs only from Digikala product links', () => {
  assert.equal(productId(' https://www.digikala.com/product/dkp-20135132/گوشی/?a=1 '), '20135132');
  assert.equal(productId('https://digikala.com/product/dkp-۲۰۱۳۵۱۳۲'), '20135132');
  assert.equal(productId('https://www.digikala.com.evil.example/product/dkp-1/'), null);
  assert.equal(productId('https://www.digikala.com/product/dkp-1-extra/'), null);
});

test('maps current and list prices from rials and retains available offers', () => {
  const available = { id: 12, status: 'marketable', seller: { title: 'فروشنده' }, price: { selling_price: 125005, rrp_price: 150000 } };
  const result = normalizeProduct({ product: { id: 8, title_fa: 'کالا', rating: { rate: 90 }, default_variant: available, variants: [
    { ...available, id: 13, status: 'out_of_stock' }, available
  ] } }, '8');
  assert.equal(result.price, 12500.5);
  assert.equal(result.rating, 4.5);
  assert.deepEqual(result.offers.map(offer => offer.price), [12500.5]);
});

test('preserves actual history dates, out-of-stock gaps, and chronological order', () => {
  const result = normalizeHistory({ price_chart: [{ title: 'سبز', history: [
    { day: '1405/09/02', selling_price: 970, is_marketable: true },
    { day: '1405/08/30', selling_price: 900, is_marketable: false },
    { day: '1405/08/29', selling_price: 1000, is_marketable: true }
  ] }] });
  assert.deepEqual(result.series[0].points.map(point => [point.day, point.price]), [
    ['1405/08/29', 100], ['1405/08/30', null], ['1405/09/02', 97]
  ]);
});

test('passes review pagination and handles Digikala rate limits', async () => {
  const reviews = await fetchSection('20135132', 'reviews', { page: 2, sort: 'likes' }, async url => {
    assert.equal(url, 'https://api.digikala.com/v1/product/20135132/comments/?page=2&sort=likes');
    return Response.json({ data: { pager: { current_page: 2, total_pages: 3, total_items: 45 },
      comments: [{ id: 10, body: 'نظر اصلی', rate: 4, is_buyer: true }] } });
  });
  assert.equal(reviews.comments[0].body, 'نظر اصلی');
  assert.equal(reviews.page, 2);
  assert.equal(reviews.pages, 3);
  const empty = await fetchSection('11204779', 'reviews', {}, async () => Response.json({ data: { pager: { current_page: 1, total_pages: 0, total_items: 0 } } }));
  assert.deepEqual(empty.comments, []);
  await assert.rejects(fetchSection('20135132', 'history', {}, async () => new Response('', { status: 429 })), { status: 429 });
});

test('collects up to 5 review pages and keeps earlier pages when a later one fails', async () => {
  const requested = [];
  const page = (n, pages) => Response.json({ data: { pager: { current_page: n, total_pages: pages, total_items: 999 },
    comments: [{ id: n, body: 'p' + n }] } });
  const reviews = await fetchTopReviews('20135132', 5, async url => {
    const n = Number(new URL(url).searchParams.get('page'));
    requested.push(n);
    return page(n, 94);
  });
  assert.deepEqual(requested, [1, 2, 3, 4, 5]);
  assert.deepEqual(reviews.map(r => r.id), [1, 2, 3, 4, 5]);
  const partial = await fetchTopReviews('20135132', 5, async url => {
    const n = Number(new URL(url).searchParams.get('page'));
    return n === 3 ? new Response('', { status: 429 }) : page(n, 94);
  });
  assert.deepEqual(partial.map(r => r.id), [1, 2]);
});
