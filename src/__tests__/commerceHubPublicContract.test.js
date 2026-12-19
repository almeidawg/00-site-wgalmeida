import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { describe, it } from 'vitest';


import { isPublicStoreConfigured, loadPublicOffers, normalizePublicOffer, publicStoreConfig } from '../api/publicCommerceOffers.js';

const org = 'bbbbbbbb-bbbb-4444-8888-cccccccccccc';
const id = 'aaaaaaaa-bbbb-4444-8888-cccccccccccc';
const ref = 'abcdefghijklmnopqrst';
const env = {
  VITE_WG_STORE_OFFERS_ENABLED: 'true',
  VITE_WG_STORE_PUBLIC_SUPABASE_URL: 'https://' + ref + '.supabase.co',
  VITE_WG_STORE_PUBLIC_ANON_KEY: 'sb_publishable_synthetic_only',
  VITE_WG_STORE_PUBLIC_ORG_ID: org,
  VITE_WG_STORE_APPROVED_PARTNER_HOSTS: 'partner.example',
  VITE_WG_STORE_APPROVED_IMAGE_HOSTS: 'images.example',
};
const row = {
  id, org_id: org, mode: 'affiliate', sku: 'SYNTHETIC', title: 'Produto sintético',
  currency: 'BRL', countries: ['BR'], price_minor: 12550, category: 'Iluminação',
  supplier_name: 'Parceiro', offer_url: 'https://partner.example/item', image_url: 'https://images.example/item.jpg',
};

const jsonResponse = rows => new Response(JSON.stringify(rows), {headers:{'content-type':'application/json'}});

describe('Commerce Hub — public affiliate contract', () => {
  it('accepts synthetic approved publishable configuration', () => {
    assert.equal(isPublicStoreConfigured(env), true);
  });
  it('fails closed when disabled or incomplete', () => {
    assert.equal(isPublicStoreConfigured({}), false);
    assert.equal(isPublicStoreConfigured({ ...env, VITE_WG_STORE_OFFERS_ENABLED: 'false' }), false);
    for (const name of Object.keys(env).filter(k => k !== 'VITE_WG_STORE_APPROVED_IMAGE_HOSTS')) {
      assert.equal(isPublicStoreConfigured({ ...env, [name]: undefined }), false, name);
    }
  });
  it('rejects dangerous URLs and missing/invalid org', () => {
    for (const url of ['http://'+ref+'.supabase.co','https://localhost','https://a.localhost','https://127.0.0.1','https://[::1]','https://a.local.','https://a.internal','https://'+ref+'.supabase.co:444','https://'+ref+'.supabase.co/a','https://'+ref+'.supabase.co?x=y','https://'+ref+'.supabase.co#x','https://user:pass@'+ref+'.supabase.co','https://'+ref+'.supabase.co.evil.example']) {
      assert.equal(isPublicStoreConfigured({ ...env, VITE_WG_STORE_PUBLIC_SUPABASE_URL: url }), false, url);
    }
    assert.equal(isPublicStoreConfigured({ ...env, VITE_WG_STORE_PUBLIC_ORG_ID: 'invalid' }), false);
  });
  it('rejects privileged and malformed keys, accepts only matching anon JWT shape', () => {
    const jwt = claims => ['eyJhbGciOiJIUzI1NiJ9', Buffer.from(JSON.stringify(claims)).toString('base64url'), 'synthetic'].join('.');
    for (const key of [['sb','secret','synthetic'].join('_'), 'opaque', jwt({role:'service_role',ref}), jwt({role:'anon',ref:'wrong'}), 'a.b.c']) {
      assert.equal(isPublicStoreConfigured({ ...env, VITE_WG_STORE_PUBLIC_ANON_KEY: key }), false);
    }
    assert.equal(isPublicStoreConfigured({ ...env, VITE_WG_STORE_PUBLIC_ANON_KEY: jwt({role:'anon',ref}) }), true);
  });
  it('maps only allowlisted fields, no checkout or fabricated inventory', () => {
    const product = normalizePublicOffer({ ...row, commission_minor: 200, internal_cost: 100, private_note: 'private' }, publicStoreConfig(env));
    assert.equal(product.purchasable, false);
    assert.equal(product.variants[0].inventory_quantity, 0);
    assert.equal(product.external_link, row.offer_url);
    assert.equal(product.price_in_cents, 12550);
    for (const key of ['commission_minor','internal_cost','private_note']) assert.equal(Object.hasOwn(product, key), false);
  });
  it('rejects other tenants, direct sale, wrong markets, malformed identity, invalid prices', () => {
    for (const fields of [{org_id:'different'},{mode:'direct'},{mode:'dropshipping'},{currency:'USD'},{countries:['US']},{id:'invalid'},{sku:''},{title:''},{price_minor:-1},{price_minor:0.5},{price_minor:Infinity}]) {
      assert.equal(normalizePublicOffer({ ...row, ...fields }, publicStoreConfig(env)), null);
    }
    const unpriced = normalizePublicOffer({ ...row, price_minor:null }, publicStoreConfig(env));
    assert.equal(unpriced.price_in_cents, null);
    assert.equal(unpriced.variants[0].price_formatted, 'Consulte o parceiro');
  });
  it('allows only exact approved partner and image hosts', () => {
    for (const url of ['javascript:alert(1)','http://partner.example/item','https://partner.example.evil.example','https://user:pass@partner.example/item','https://127.0.0.1','https://[::1]','https://partner.example:444/item']) {
      assert.equal(normalizePublicOffer({ ...row, offer_url:url }, publicStoreConfig(env)), null);
    }
    assert.equal(normalizePublicOffer({ ...row, image_url:'https://unapproved.example/a' }, publicStoreConfig(env)).image, null);
  });
  it('makes no network request if not configured', async () => {
    const fetcher = () => { throw new Error('unexpected request'); };
    assert.deepEqual(await loadPublicOffers({ env:{}, fetcher }), []);
    assert.deepEqual(await loadPublicOffers({ env, fetcher, id:'invalid' }), []);
  });
  it('loads a list of ids with one filtered GET and rejects bad or oversized lists', async () => {
    let query;
    const fetcher = async url => { query = new URL(url).searchParams; return jsonResponse([row]); };
    const offers = await loadPublicOffers({ env, fetcher, ids:[id] });
    assert.equal(query.get('id'), 'in.(' + id + ')');
    assert.equal(query.get('limit'), '1');
    assert.deepEqual(offers.map(o => o.id), [id]);
    const never = () => { throw new Error('unexpected request'); };
    assert.deepEqual(await loadPublicOffers({ env, fetcher:never, ids:[] }), []);
    assert.deepEqual(await loadPublicOffers({ env, fetcher:never, ids:['x'] }), []);
    assert.deepEqual(await loadPublicOffers({ env, fetcher:never, ids:Array.from({length:25},(_,i)=>'aaaaaaaa-bbbb-4444-8888-'+String(100000000000+i)) }), []);
  });
  it('makes only one allowlisted public GET with no credentials or redirect', async () => {
    let calls = 0;
    const fetcher = async (url, options) => {
      calls++;
      const parsed = new URL(url);
      assert.equal(parsed.origin, 'https://' + ref + '.supabase.co');
      assert.equal(parsed.pathname, '/rest/v1/wg_store_public_offers');
      assert.equal(parsed.searchParams.get('org_id'), 'eq.'+org);
      assert.equal(parsed.searchParams.get('mode'), 'eq.affiliate');
      assert.ok(!parsed.searchParams.get('select').includes('*'));
      assert.equal(options.method, 'GET');
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'error');
      return jsonResponse([row,{ ...row, org_id:'wrong' }]);
    };
    const result = await loadPublicOffers({ env, fetcher });
    assert.equal(calls, 1);
    assert.equal(result.length, 1);
  });
  it('rejects malformed responses and duplicates with no fallback', async () => {
    for (const response of [{ok:false},jsonResponse({unexpected:true}),jsonResponse([row,row])]) {
      let calls = 0;
      await assert.rejects(loadPublicOffers({ env, fetcher:async()=>{calls++;return response;} }), /temporariamente indisponível/);
      assert.equal(calls, 1);
    }
  });
  it('rejects duplicate canonical UUIDs even when their case differs', async () => {
    await assert.rejects(loadPublicOffers({
      env, fetcher: async () => jsonResponse([row, { ...row, id: id.toUpperCase() }]),
    }), /temporariamente indisponível/);
  });
  it('canonicalizes UUID identity throughout the product and variant projection', () => {
    const product = normalizePublicOffer({ ...row, id: id.toUpperCase() }, publicStoreConfig(env));
    assert.equal(product.id, id);
    assert.equal(product.collections[0].product_id, id);
    assert.equal(product.variants[0].id, 'offer-' + id);
  });
  it('uses canonical UUIDs for detail lookup and exact response matching', async () => {
    const result = await loadPublicOffers({
      env, id: id.toUpperCase(), fetcher: async url => {
        assert.equal(new URL(url).searchParams.get('id'), 'eq.' + id);
        return jsonResponse([{ ...row, id: id.toUpperCase() }]);
      },
    });
    assert.equal(result.length, 1);
    assert.equal(result[0].id, id);
  });
  it('rejects mismatched detail and duplicate detail rows', async () => {
    const other = 'dddddddd-dddd-4444-8888-cccccccccccc';
    assert.deepEqual(await loadPublicOffers({ env, id:other, fetcher:async()=>jsonResponse([row]) }), []);
    await assert.rejects(loadPublicOffers({ env, id, fetcher:async()=>jsonResponse([row,row]) }));
  });
  it('fails closed with null and non-object configuration', () => {
    for (const invalid of [null, false, 123, 'invalid']) assert.equal(isPublicStoreConfigured(invalid), false);
  });
  it('rejects ambiguous URLs with a backslash or control character', () => {
    const slash = String.fromCharCode(92);
    const ctrl = String.fromCharCode(0);
    for (const value of ['https://partner.example' + slash + 'item', 'https://partner.example/' + ctrl + 'item']) {
      assert.equal(normalizePublicOffer({ ...row, offer_url: value }, publicStoreConfig(env)), null);
    }
  });
  it('aborts slow requests without retrying or exposing provider messages', async () => {
    let calls = 0;
    let observed;
    await assert.rejects(loadPublicOffers({
      env, timeoutMs: 5,
      fetcher: async (_, options) => {
        calls++;
        observed = options.signal;
        return new Promise((resolve, reject) => {
          observed.addEventListener('abort', () => reject(new Error('private provider error')), { once: true });
        });
      },
    }), { message: 'Catálogo público temporariamente indisponível.' });
    assert.equal(calls, 1);
    assert.equal(observed.aborted, true);
  });
  it('enforces the deadline even when the transport ignores abort', async () => {
    let calls = 0;
    let signal;
    let transportResolved = false;
    await assert.rejects(loadPublicOffers({
      env, timeoutMs: 5,
      fetcher: async (_, options) => {
        calls++;
        signal = options.signal;
        return new Promise(resolve => setTimeout(() => { transportResolved = true; resolve(jsonResponse([row])); }, 250));
      },
    }), { message: 'Catálogo público temporariamente indisponível.' });
    assert.equal(calls, 1);
    assert.equal(signal.aborted, true);
    assert.equal(transportResolved, false);
  });
  it('rejects oversized declared or streamed JSON before using its rows', async () => {
    const valid = new TextEncoder().encode(JSON.stringify([row]));
    const large = new Uint8Array(16 * 1024 * 1024 + 1);
    large.fill(32); // oversized but syntactically valid JSON
    large.set(valid, large.length - valid.length);
    let reads = 0;
    const declared = new Response(new ReadableStream({
      pull(controller) { reads++; controller.enqueue(valid); controller.close(); },
    }), {headers:{'content-length': String(large.length)}});
    const actual = new Response(new ReadableStream({
      start(controller) { controller.enqueue(large); controller.close(); },
    }));
    for (const response of [declared, actual]) {
      await assert.rejects(loadPublicOffers({env,fetcher:async()=>response}), /temporariamente indisponível/);
    }
    assert.ok(reads <= 1);
  });
  it('cancels a stalled body at the same deadline and accepts split UTF-8', async () => {
    let cancelled = false;
    const stall = new Response(new ReadableStream({ cancel() { cancelled = true; } }));
    await assert.rejects(loadPublicOffers({env, timeoutMs:10, fetcher:async()=>stall}), /temporariamente indisponível/);
    assert.equal(cancelled, true);
    const bytes = new TextEncoder().encode(JSON.stringify([row]));
    const split = bytes.findIndex(value => value > 127) + 1;
    const response = new Response(new ReadableStream({start(controller) {
      controller.enqueue(bytes.subarray(0, split));
      controller.enqueue(bytes.subarray(split));
      controller.close();
    }}));
    const offers = await loadPublicOffers({env,fetcher:async()=>response});
    assert.equal(offers[0].title,row.title);
  });
  it('does not accept a valid response without a bounded readable body', async () => {
    await assert.rejects(loadPublicOffers({env,fetcher:async()=>({ok:true,json:async()=>[row]})}), /temporariamente indisponível/);
  });
  it('does not expose internal provider error details', async () => {
    await assert.rejects(loadPublicOffers({
      env, fetcher: async () => { throw new Error('synthetic internal provider details'); },
    }), { message: 'Catálogo público temporariamente indisponível.' });
  });

});