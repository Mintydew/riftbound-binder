import fs from 'node:fs';
import path from 'node:path';

const PRICES_PATH = path.resolve('prices.json');
const IMAGES_PATH = path.resolve('images.json');
const TCGCSV_CATEGORY = 89; // Riftbound: League of Legends TCG

const EXISTING = fs.existsSync(PRICES_PATH)
  ? JSON.parse(fs.readFileSync(PRICES_PATH, 'utf8'))
  : { date: '', fx: null, totals: {}, day: null, week: null, p: {} };

const today = new Date().toISOString().slice(0, 10);

async function fetchAudRate() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const aud = Number(data?.rates?.AUD);
    if (aud > 1.1 && aud < 2.2) {
      return { aud: Number(aud.toFixed(4)), date: today };
    }
  } catch (err) {
    console.warn('Could not fetch AUD rate, keeping previous:', err.message);
  }
  return EXISTING.fx;
}

function hiRes(url) {
  if (!url) return null;
  return url; // Keep fast default TCGplayer size in images.json
}

async function fetchTcgcsvImages() {
  const images = {};
  const gRes = await fetch(`https://tcgcsv.com/tcgplayer/${TCGCSV_CATEGORY}/groups`);
  if (!gRes.ok) throw new Error(`TCGCSV groups HTTP ${gRes.status}`);
  const groups = (await gRes.json()).results || [];

  for (const g of groups) {
    const pRes = await fetch(`https://tcgcsv.com/tcgplayer/${TCGCSV_CATEGORY}/${g.groupId}/products`);
    if (!pRes.ok) continue;
    const products = (await pRes.json()).results || [];

    for (const prod of products) {
      const img = hiRes(prod.imageUrl);
      if (!img) continue;

      // Key by productId (matches TCGplayer ID if present)
      if (prod.productId) images[String(prod.productId)] = img;

      // Key by card number from extendedData (e.g. RAD-043, OGN-038)
      const numField = (prod.extendedData || []).find((f) => f.name === 'Number');
      if (numField?.value) {
        images[numField.value.trim().toUpperCase()] = img;
      }
    }
  }
  return images;
}

async function run() {
  // 1. Rotate daily/weekly price snapshots and refresh AUD rate
  const prevP = {};
  for (const [id, arr] of Object.entries(EXISTING.p || {})) {
    prevP[id] = [arr[0] ?? null, arr[1] ?? null];
  }

  let day = EXISTING.day;
  let week = EXISTING.week;

  if (EXISTING.date && EXISTING.date !== today && Object.keys(prevP).length > 0) {
    day = { date: EXISTING.date, p: prevP };
    if (!week || !week.date || (Date.parse(today) - Date.parse(week.date)) / 86400000 >= 7) {
      week = { date: EXISTING.date, p: prevP };
    }
  }

  const fx = await fetchAudRate();
  fs.writeFileSync(PRICES_PATH, JSON.stringify({ ...EXISTING, date: today, fx, day, week }, null, 1) + '\n', 'utf8');
  console.log(`Updated prices.json for ${today} (AUD: ${fx?.aud ?? 'unchanged'})`);

  // 2. Build images.json from TCGCSV
  try {
    const images = await fetchTcgcsvImages();
    fs.writeFileSync(IMAGES_PATH, JSON.stringify(images), 'utf8');
    console.log(`Saved ${Object.keys(images).length} entries to images.json`);
  } catch (err) {
    console.warn('Could not update images.json:', err.message);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
