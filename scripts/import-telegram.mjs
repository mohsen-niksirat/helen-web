#!/usr/bin/env node
/**
 * Reusable Telegram Desktop HTML/JSON Export Importer for Mobel Helen
 * Usage: node scripts/import-telegram.mjs "C:\path\to\ChatExport_YYYY-MM-DD"
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SITE_DIR = path.join(ROOT, 'site');
const OUT_IMG_DIR = path.join(SITE_DIR, 'public', 'images', 'products');
const OUT_CATALOG = path.join(SITE_DIR, 'src', 'data', 'catalog.json');

const exportDir = process.argv[2] || 'C:\\Users\\MOHSEN\\Downloads\\Telegram Desktop\\ChatExport_2026-12-09';

const FURNITURE_KEYWORDS = [
  'مبل', 'مبلمان', 'کاناپه', 'ست ', 'ست‌', 'ناهارخوری', 'غذاخوری',
  'جلومبلی', 'جلو مبلی', 'عسلی', 'تخت', 'کنسول', 'سرویس خواب',
  'چستر', 'کویین', 'کوئین', 'فرانسوی', 'کلاسیک', 'نئوکلاسیک',
  'راحتی', 'مدل ', 'سلطنتی', 'استیل', 'پازلی', 'لاوست', 'میز ',
  'صندلی', 'ویترین', 'بوفه', 'تکنفره', 'تک نفره', '۹ نفره', '۷ نفره', '۸ نفره', '9 نفره', '7 نفره', '8 نفره'
];

const NON_FURNITURE_PATTERNS = [
  /کانال تلگرام.*راه اندازی/,
  /دستمال توالت/,
  /رنگ دیوار و رنگ فرش/,
  /اگه فضای خونه کوچیکه/,
  /تبریک|عیدتان|نوروز|یلدا|تسلیت|شهادت|ولادت|جمعه مبارک/,
  /ساعت کاری|تعطیل می‌باشد|تعطیل است|اطلاعیه/,
  /آدرس جدید|لوکیشن|استخدام|همکار نیازمندیم/,
  /اعتماد شما|سرمایه اصلی ماست/,
  /شرایط خرید|فروش اقساطی|به صورت اقساط/,
  /چیدمان در منزل مشتری|تحویل به مشتری|ارسال به منزل|رضایت مشتری|مبارکشان/
];

function toAsciiDigits(str) {
  return str
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

function decodeHtml(str) {
  return str
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&laquo;/g, '«')
    .replace(/&raquo;/g, '»');
}

function parseTelegramDate(titleStr) {
  if (!titleStr) return null;
  const ascii = toAsciiDigits(titleStr);
  const m = ascii.match(/(\d{2})\.(\d{2})\.(\d{4})\s+(\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const [, dd, mm, yyyy, hh, mi, ss] = m;
  return new Date(`${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}+03:30`);
}

function extractPriceToman(rawText) {
  if (!rawText) return null;
  const text = toAsciiDigits(rawText).replace(/[,،\u200c]/g, '');

  // Pattern 1: e.g. "385 میلیون" or "385/5 میلیون" or "345م" or "312م تومان"
  const milMatch = text.match(/(\d{2,4}(?:[./]\d{1,2})?)\s*(?:میلیون|م(?:\s|$|تومان|تومن|لیون))/);
  if (milMatch) {
    const num = parseFloat(milMatch[1].replace('/', '.'));
    if (num >= 10 && num <= 5000) return Math.round(num * 1_000_000);
  }

  // Pattern 2: full Toman number like 385000000 تومان
  const fullMatch = text.match(/(\d{8,10})\s*(?:تومان|تومن)/);
  if (fullMatch) {
    const num = parseInt(fullMatch[1], 10);
    if (num >= 10_000_000 && num <= 5_000_000_000) return num;
  }

  return null;
}

function inferCategory(text) {
  const t = text.replace(/\s+/g, ' ');
  if (t.includes('غذاخوری') || t.includes('ناهارخوری')) return 'مبل و غذاخوری';
  if (t.includes('نئوکلاسیک')) return 'مبل نئوکلاسیک';
  if (t.includes('فرانسوی') || t.includes('کویین') || t.includes('کوئین')) return 'مبل فرانسوی';
  if (t.includes('راحتی') || t.includes('چستر') || t.includes('ال پازلی') || t.includes('پازلی') || t.includes('کاناپه')) return 'مبل راحتی';
  return 'مبل کلاسیک';
}

function extractTitle(text, fallbackId) {
  const lines = text
    .split('\n')
    .map((l) => l
      .replace(/^[\p{Emoji}\p{Extended_Pictographic}\uFE0F\u200D•▪▫\s\-–—]+/gu, '')
      .replace(/^\(\s*([^()]+)\s*\)$/, '$1')
      .replace(/\s+/g, ' ')
      .trim()
    )
    .filter((l) => l.length >= 3 && !l.startsWith('@') && !l.startsWith('#') && !l.startsWith('http'));

  for (const line of lines) {
    if (line.length <= 75) return line;
    return line.slice(0, 72).trim() + '…';
  }
  return `مدل مبلمان هلن #${fallbackId}`;
}

function isFurniturePost(text) {
  if (!text || text.trim().length < 6) return false;
  for (const pat of NON_FURNITURE_PATTERNS) {
    if (pat.test(text)) return false;
  }
  const hasKeyword = FURNITURE_KEYWORDS.some((kw) => text.includes(kw));
  if (!hasKeyword) return false;
  // Skip long general decor articles/tips without model/price/order cues
  if (text.length > 500 && !/(قیمت|میلیون|تومان|مدل|سفارش|نفره|چوب|پارچه|ست)/.test(text)) {
    return false;
  }
  return true;
}

function parseMessagesHtml(dir) {
  const htmlFiles = fs.readdirSync(dir)
    .filter((f) => /^messages\d*\.html$/i.test(f))
    .sort((a, b) => {
      const na = parseInt((a.match(/\d+/) || ['0'])[0], 10);
      const nb = parseInt((b.match(/\d+/) || ['0'])[0], 10);
      return na - nb;
    });

  const messages = [];
  for (const file of htmlFiles) {
    const html = fs.readFileSync(path.join(dir, file), 'utf8');
    const blocks = html.split(/(?=<div class="message )/g).slice(1);
    for (const block of blocks) {
      if (!block.includes('message default')) continue;
      const idMatch = block.match(/id="message(\d+)"/);
      if (!idMatch) continue;
      const id = Number(idMatch[1]);
      const joined = block.includes('joined');
      const dateMatch = block.match(/class="pull_right date details" title="([^"]+)"/);
      const date = parseTelegramDate(dateMatch ? dateMatch[1] : null);

      // Photos only — skip videos/animations
      const photoMatch = block.match(/<a class="photo_wrap[^"]*" href="(photos\/[^"]+)"/);
      const photo = photoMatch ? photoMatch[1] : null;

      const textMatch = block.match(/<div class="text">([\s\S]*?)<\/div>/);
      const text = textMatch
        ? decodeHtml(textMatch[1].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).trim()
        : '';

      messages.push({ id, joined, date, photo, text });
    }
  }
  return messages;
}

function groupIntoPosts(messages) {
  const groups = [];
  let current = null;

  for (const msg of messages) {
    const isSameAlbum =
      current &&
      msg.photo &&
      current.photos.length > 0 &&
      (
        msg.joined ||
        (msg.date && current.lastDate && Math.abs(msg.date - current.lastDate) <= 120_000 && (!msg.text || !current.text))
      );

    if (isSameAlbum) {
      current.photos.push(msg.photo);
      if (msg.text) current.text = current.text ? `${current.text}\n${msg.text}` : msg.text;
      if (msg.date) current.lastDate = msg.date;
    } else {
      if (current) groups.push(current);
      current = {
        firstId: msg.id,
        date: msg.date,
        lastDate: msg.date,
        photos: msg.photo ? [msg.photo] : [],
        text: msg.text || '',
      };
    }
  }
  if (current) groups.push(current);
  return groups;
}

function run() {
  if (!fs.existsSync(exportDir)) {
    console.error('Export directory not found:', exportDir);
    process.exit(1);
  }

  const messages = parseMessagesHtml(exportDir);
  const groups = groupIntoPosts(messages);

  fs.mkdirSync(OUT_IMG_DIR, { recursive: true });
  // Clean old tg-* images before importing fresh
  for (const f of fs.readdirSync(OUT_IMG_DIR)) {
    if (f.startsWith('tg-')) fs.unlinkSync(path.join(OUT_IMG_DIR, f));
  }

  const products = [];
  let copiedPhotos = 0;

  for (const g of groups) {
    if (g.photos.length === 0) continue;
    if (!isFurniturePost(g.text)) continue;

    const id = `tg-${g.firstId}`;
    const localPhotos = [];
    for (let i = 0; i < Math.min(8, g.photos.length); i++) {
      const srcPath = path.join(exportDir, g.photos[i]);
      if (!fs.existsSync(srcPath)) continue;
      const ext = path.extname(srcPath) || '.jpg';
      const destName = `${id}-${i + 1}${ext}`;
      fs.copyFileSync(srcPath, path.join(OUT_IMG_DIR, destName));
      localPhotos.push(`/images/products/${destName}`);
      copiedPhotos++;
    }
    if (localPhotos.length === 0) continue;

    const title = extractTitle(g.text, g.firstId);
    const category = inferCategory(g.text);
    const priceToman = extractPriceToman(g.text);

    products.push({
      id,
      telegramMessageId: g.firstId,
      postedAt: g.date ? g.date.toISOString() : new Date().toISOString(),
      title,
      category,
      model: title.replace(/^مبل\s+(کلاسیک|نئوکلاسیک|فرانسوی|راحتی|و غذاخوری)\s*/u, '').trim() || title,
      description: g.text,
      tags: [category.replace('مبل ', '')],
      photos: localPhotos,
      inStock: true,
      status: 'published',
      priceToman,
    });
  }

  // Sort newest first
  products.sort((a, b) => b.postedAt.localeCompare(a.postedAt));

  fs.writeFileSync(OUT_CATALOG, JSON.stringify(products, null, 2), 'utf8');
  console.log(JSON.stringify({
    totalMessagesScanned: messages.length,
    totalGroupedPosts: groups.length,
    importedProducts: products.length,
    withPrice: products.filter((p) => p.priceToman !== null).length,
    inquiryOnly: products.filter((p) => p.priceToman === null).length,
    copiedPhotos,
    sampleTitles: products.slice(0, 8).map((p) => ({ id: p.id, title: p.title, category: p.category, priceToman: p.priceToman, photos: p.photos.length })),
  }, null, 2));
}

run();
