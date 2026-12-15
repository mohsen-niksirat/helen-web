#!/usr/bin/env node
/**
 * Separates all furniture products in site/src/data/catalog.json into
 * individual coded items (sofa/set, table, dining, console) with unique tags,
 * writes site/src/data/catalog_items.json, and attaches `items` summary to
 * each product in catalog.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'site', 'src', 'data');
const CATALOG_PATH = path.join(DATA_DIR, 'catalog.json');
const ITEMS_PATH = path.join(DATA_DIR, 'catalog_items.json');
const BASE_URL = 'https://mohsen-niksirat.github.io/helen-web';

function toAsciiDigits(str) {
  return String(str || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function extractItemPrice(text, keywords) {
  const norm = toAsciiDigits(text).replace(/[,،\u200c]/g, '');
  for (const kw of keywords) {
    const re = new RegExp(`${kw}[^\\n]{0,40}?(\\d{2,4}(?:[./]\\d{1,2})?)\\s*(?:میلیون|م(?:\\s|$|تومان|تومن))`);
    const m = norm.match(re);
    if (m) {
      const num = parseFloat(m[1].replace('/', '.'));
      if (num >= 5 && num <= 5000) return Math.round(num * 1_000_000);
    }
  }
  return null;
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const allItems = [];

  for (const p of catalog) {
    const text = `${p.title || ''}\n${p.description || ''}`;
    const photos = Array.isArray(p.photos) ? p.photos : [];
    const mainPhoto = photos[0] || '/images/logo.jpg';

    const hasTable = /جلومبلی|جلو مبلی|عسلی/.test(text) && photos.length >= 2;
    const hasDining = /غذاخوری|ناهارخوری/.test(text) && photos.length >= 3;
    const hasConsole = /کنسول/.test(text) && photos.length >= 4;

    const productItems = [];

    const pushItem = (suffix, label, itemCategory, photoIdx, priceKeywords) => {
      const code = `${p.id}-${suffix}`;
      const refPhoto = photos[photoIdx] || mainPhoto;
      const itemPrice =
        suffix === 'sofa'
          ? (p.priceToman ?? extractItemPrice(text, priceKeywords))
          : extractItemPrice(text, priceKeywords);

      const entry = {
        code,
        parentId: p.id,
        telegramMessageId: p.telegramMessageId || null,
        nameFa: label,
        category: itemCategory,
        priceToman: itemPrice,
        refPhoto,
        refPhotoUrl: `${BASE_URL}${refPhoto}`,
        tags: [code, p.id, itemCategory, ...(p.tags || [])],
      };
      allItems.push(entry);
      productItems.push({
        code: entry.code,
        nameFa: entry.nameFa,
        priceToman: entry.priceToman,
        refPhoto: entry.refPhoto,
      });
    };

    pushItem('sofa', p.title, p.category || 'مبل کلاسیک', 0, ['مبل', 'ست', 'کاناپه', 'قیمت']);
    if (hasTable) {
      pushItem('table', `جلومبلی و عسلی ${p.model || p.title}`, 'جلومبلی و عسلی', 1, ['جلومبلی', 'جلو مبلی', 'عسلی']);
    }
    if (hasDining) {
      pushItem('dining', `میز و صندلی غذاخوری ${p.model || p.title}`, 'غذاخوری', 2, ['غذاخوری', 'ناهارخوری']);
    }
    if (hasConsole) {
      pushItem('console', `کنسول و آینه ${p.model || p.title}`, 'کنسول', 3, ['کنسول']);
    }

    p.items = productItems;
  }

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  fs.writeFileSync(ITEMS_PATH, JSON.stringify(allItems, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify({
    totalProducts: catalog.length,
    totalSeparatedItems: allItems.length,
    breakdown: {
      sofa: allItems.filter((i) => i.code.endsWith('-sofa')).length,
      table: allItems.filter((i) => i.code.endsWith('-table')).length,
      dining: allItems.filter((i) => i.code.endsWith('-dining')).length,
      console: allItems.filter((i) => i.code.endsWith('-console')).length,
    },
    sampleCodes: allItems.slice(0, 8).map((i) => i.code),
  }, null, 2));
}

main();
