#!/usr/bin/env node
/**
 * Polishes all 76 products in site/src/data/catalog.json and
 * site/src/data/catalog_items.json:
 * - Crisp luxury Persian titles (no parens, emojis, trailing prices, or placeholder text)
 * - Clean descriptions (strips Telegram channel noise, URLs, repeated addresses/phones)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'site', 'src', 'data');
const CATALOG_PATH = path.join(DATA_DIR, 'catalog.json');
const ITEMS_PATH = path.join(DATA_DIR, 'catalog_items.json');

function cleanTitle(raw, category, id) {
  let t = String(raw || '')
    .replace(/[\p{Emoji}\p{Extended_Pictographic}\uFE0F\u200D]/gu, ' ')
    .replace(/\(نام مدل در کپشن نیست\)/g, '')
    .replace(/[()«»]/g, ' ')
    .replace(/(?:^|\s)\d{2,4}\s*م(?:یلیون)?(?:\s*تومان)?(?=\s|$)/g, ' ')
    .replace(/\s+م(?:\s+تومان)?$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!t || t.length < 3) {
    t = `${category || 'مبل کلاسیک'} هلن`;
  }
  return t;
}

function cleanDescription(raw, title) {
  let d = String(raw || '')
    .replace(/[\p{Emoji}\p{Extended_Pictographic}\uFE0F\u200D]/gu, ' ')
    .replace(/https?:\/\/(?:moble-helen\.(?:com|ir)|t\.me\/moble_helen)[^\s]*/gi, '')
    .replace(/🔻?قیمت درج شده🔻?/g, '')
    .replace(/برای مشاهده قیمت\s*[،,]?\s*لینک زیر را لمس کنید[^\n]*/g, '')
    .replace(/شعبه تهران\s*:[^\n]*/g, '')
    .replace(/شعبه شیراز\s*:[^\n]*/g, '')
    .replace(/تلفن\s*:?\s*09120216149[^\n]*/g, '')
    .replace(/09120216149/g, '')
    .replace(/@moble_helen[^\s]*/gi, '')
    .replace(/^[•▪▫\-–—\s]+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!d || d.length < 10) {
    d = `${title} — تولید مستقیم گروه تولیدی نمایشگاهی مبل هلن با امکان سفارشی‌سازی رنگ چوب و پارچه در نمایشگاه‌های تهران و شیراز.`;
  }
  return d;
}

function main() {
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const titleById = new Map();

  for (const p of catalog) {
    p.title = cleanTitle(p.title, p.category, p.id);
    p.model = p.title.replace(/^مبل\s+(کلاسیک|نئوکلاسیک|فرانسوی|راحتی|و غذاخوری)\s*/u, '').trim() || p.title;
    p.description = cleanDescription(p.description, p.title);
    titleById.set(p.id, p.title);

    if (Array.isArray(p.items)) {
      for (const item of p.items) {
        if (item.code.endsWith('-sofa')) {
          item.nameFa = p.title;
        } else {
          item.nameFa = cleanTitle(item.nameFa, p.category, item.code);
        }
      }
    }
  }

  fs.writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');

  if (fs.existsSync(ITEMS_PATH)) {
    const items = JSON.parse(fs.readFileSync(ITEMS_PATH, 'utf8'));
    for (const item of items) {
      if (item.code.endsWith('-sofa') && titleById.has(item.parentId)) {
        item.nameFa = titleById.get(item.parentId);
      } else {
        item.nameFa = cleanTitle(item.nameFa, item.category, item.code);
      }
    }
    fs.writeFileSync(ITEMS_PATH, JSON.stringify(items, null, 2) + '\n', 'utf8');
  }

  console.log(JSON.stringify({
    polishedProducts: catalog.length,
    sample: catalog.slice(0, 5).map((p) => ({ id: p.id, title: p.title, descLen: p.description.length })),
  }, null, 2));
}

main();
