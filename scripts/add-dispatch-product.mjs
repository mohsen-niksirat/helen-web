#!/usr/bin/env node
/**
 * Upserts a furniture product received via GitHub repository_dispatch
 * (`new-furniture-post`) into site/src/data/catalog.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CATALOG_PATH = path.resolve(__dirname, '..', 'site', 'src', 'data', 'catalog.json');

function inferCategory(text = '') {
  const t = String(text).replace(/\s+/g, ' ');
  if (t.includes('غذاخوری') || t.includes('ناهارخوری')) return 'مبل و غذاخوری';
  if (t.includes('نئوکلاسیک')) return 'مبل نئوکلاسیک';
  if (t.includes('فرانسوی') || t.includes('کویین') || t.includes('کوئین')) return 'مبل فرانسوی';
  if (t.includes('راحتی') || t.includes('چستر') || t.includes('ال پازلی') || t.includes('پازلی') || t.includes('کاناپه')) return 'مبل راحتی';
  return 'مبل کلاسیک';
}

function main() {
  const raw = process.env.PAYLOAD_JSON || '{}';
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (err) {
    console.error('Invalid PAYLOAD_JSON:', err.message);
    process.exit(1);
  }

  const telegramMessageId = payload.telegramMessageId ? Number(payload.telegramMessageId) : null;
  const id = String(payload.id || (telegramMessageId ? `tg-${telegramMessageId}` : `tg-${Date.now()}`)).trim();
  const title = String(payload.title || payload.nameFa || `مدل مبلمان هلن #${telegramMessageId || id}`).trim();
  const description = String(payload.description || title).trim();
  const category = String(payload.category || inferCategory(`${title} ${description}`)).trim();
  const priceToman = payload.priceToman !== undefined && payload.priceToman !== null && !Number.isNaN(Number(payload.priceToman))
    ? Number(payload.priceToman)
    : null;

  const catalog = fs.existsSync(CATALOG_PATH)
    ? JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'))
    : [];

  const idx = catalog.findIndex((p) => p.id === id || (telegramMessageId && p.telegramMessageId === telegramMessageId));
  const existing = idx >= 0 ? catalog[idx] : null;

  const nextItem = {
    id,
    telegramMessageId: telegramMessageId || existing?.telegramMessageId || null,
    postedAt: payload.postedAt || existing?.postedAt || new Date().toISOString(),
    title,
    category,
    model: title.replace(/^مبل\s+(کلاسیک|نئوکلاسیک|فرانسوی|راحتی|و غذاخوری)\s*/u, '').trim() || title,
    description,
    tags: Array.isArray(payload.tags) && payload.tags.length ? payload.tags : [category.replace('مبل ', '')],
    photos: Array.isArray(payload.photos) && payload.photos.length ? payload.photos : (existing?.photos || []),
    inStock: payload.inStock !== undefined ? Boolean(payload.inStock) : true,
    status: 'published',
    priceToman,
  };

  if (idx >= 0) {
    catalog[idx] = nextItem;
    console.log('Updated existing product:', id);
  } else {
    catalog.unshift(nextItem);
    console.log('Added new product:', id);
  }

  catalog.sort((a, b) => String(b.postedAt || '').localeCompare(String(a.postedAt || '')));
  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  console.log('Catalog saved. Total products:', catalog.length);
}

main();
