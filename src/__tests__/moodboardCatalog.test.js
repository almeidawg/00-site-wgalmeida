import { describe, expect, it, vi } from 'vitest';
import { assetSection, classifyOffer, filterCatalog, offerToAsset, readMoodboardCatalog } from '../services/moodboardCatalog.js';
import { normalizePublicOffer, publicStoreConfig } from '../api/publicCommerceOffers.js';

const config = publicStoreConfig({
  VITE_WG_STORE_OFFERS_ENABLED:'true',
  VITE_WG_STORE_PUBLIC_SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',
  VITE_WG_STORE_PUBLIC_ANON_KEY:'sb_publishable_synthetic_only',
  VITE_WG_STORE_PUBLIC_ORG_ID:'bbbbbbbb-bbbb-4444-8888-cccccccccccc',
  VITE_WG_STORE_APPROVED_PARTNER_HOSTS:'partner.example',
  VITE_WG_STORE_APPROVED_IMAGE_HOSTS:'images.example',
});
const row = { id:'aaaaaaaa-bbbb-4444-8888-cccccccccccc', org_id:config.org, mode:'affiliate', sku:'SYNTHETIC', title:'Piso vinílico Carvalho',
  currency:'BRL', countries:['BR'], price_minor:12550, category:'Pisos vinílicos', supplier_name:'Mercado Livre',
  offer_url:'https://partner.example/item', image_url:'https://images.example/item.jpg' };
const offer = overrides => normalizePublicOffer({...row,...overrides}, config);

describe('Moodboard consumes approved WG Store offers only', () => {
  it('classifies finish by explicit category and supplier; accent-insensitive search', () => {
    const item = classifyOffer(offer(), 'finishes');
    expect(item).toMatchObject({provider:'mercado-livre', category:'pisos', priceMinor:12550, offerUrl:row.offer_url, url:row.image_url});
    expect(filterCatalog([offer()], {mode:'finishes', query:'vinilico carvalho', provider:'mercado-livre',category:'pisos'})).toHaveLength(1);
    expect(classifyOffer(offer(), 'decor')).toBeNull();
  });
  it('does not classify unknown marketplace categories from product title', () => {
    expect(classifyOffer(offer({category:'Eletrônicos',title:'Piso vinílico'}), 'finishes')).toBeNull();
    expect(classifyOffer(offer({category:'Geral'}), 'finishes')).toBeNull();
  });
  it('isolates Westwing in decor and Leroy in finishes; accepts approved direct supplier affiliate projection', () => {
    expect(classifyOffer(offer({supplier_name:'Westwing'}), 'finishes')).toBeNull();
    expect(classifyOffer(offer({supplier_name:'Westwing', category:'Poltronas'}), 'decor').provider).toBe('westwing');
    expect(classifyOffer(offer({supplier_name:'Leroy Merlin', category:'Poltronas'}), 'decor')).toBeNull();
    expect(classifyOffer(offer({supplier_name:'Fornecedor homologado',category:'Rodapés'}), 'finishes').provider).toBe('partners');
  });
  it('rejects invalid tenant, mode, currency, countries, image and link', () => {
    for (const change of [{org_id:'other'},{mode:'direct'},{currency:'USD'},{countries:['US']},{image_url:'https://evil.example/x'},{offer_url:'https://evil.example/x'},{price_minor:-1}])
      expect(classifyOffer(offer(change),'finishes')).toBeNull();
  });
  it('retains image and offer identity separately, never persists a current price or offer URL', () => {
    const item = classifyOffer(offer({price_minor:null}), 'finishes');
    expect(item.price).toBeNull();
    const asset = offerToAsset(item);
    expect(asset).toMatchObject({offerId:row.id,sku:'SYNTHETIC',url:row.image_url,priceMinor:null});
    expect(asset).not.toHaveProperty('offerUrl');
    expect(asset).not.toHaveProperty('price');
  });
  it('classifies selected catalog assets by their category, never by a legacy source or count', () => {
    expect(assetSection(offerToAsset(classifyOffer(offer(), 'finishes')))).toBe('finishes');
    expect(assetSection(offerToAsset(classifyOffer(offer({supplier_name:'Westwing',category:'Poltronas'}), 'decor')))).toBe('decor');
    expect(assetSection({source:'shopping',id:'auto-legacy'})).toBe('assets');
    expect(assetSection({kind:'wg-store-offer',category:'unknown'})).toBe('assets');
  });
  it('does not call upstream when disabled; no fallback when upstream fails', async () => {
    const load = vi.fn().mockRejectedValue(new Error('private'));
    expect(await readMoodboardCatalog({configured:()=>false,load})).toEqual({status:'unconfigured',products:[]});
    expect(load).not.toHaveBeenCalled();
    expect(await readMoodboardCatalog({configured:()=>true,load})).toEqual({status:'unavailable',products:[]});
  });
  it('classifies construction materials and kitchen items by declared category (WG Store 18/12/2026)', () => {
    expect(classifyOffer(offer({category:'Conduítes', title:'Conduite corrugado 3/4'}), 'finishes')).toMatchObject({category:'eletrica'});
    expect(classifyOffer(offer({category:'Caixinhas 4x2', title:'Caixa de luz 4x2'}), 'finishes')).toMatchObject({category:'eletrica'});
    expect(classifyOffer(offer({category:'Impermeabilizantes', title:'Manta liquida'}), 'finishes')).toMatchObject({category:'impermeabilizacao'});
    expect(classifyOffer(offer({category:'Panelas', title:'Panela Le Creuset'}), 'decor')).toMatchObject({category:'cozinha'});
    expect(classifyOffer(offer({category:'Panelas'}), 'finishes')).toBeNull();
    expect(classifyOffer(offer({category:'Brinquedos'}), 'decor')).toBeNull();
  });
  it('returns the canonical projection without fabricating an empty catalogue', async () => {
    expect(await readMoodboardCatalog({configured:()=>true,load:async()=>[offer()]})).toEqual({status:'ready',products:[offer()]});
  });
});
