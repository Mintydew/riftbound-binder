import fs from 'node:fs';
import path from 'node:path';

const PRICES_PATH = path.resolve('prices.json');
const EXISTING = fs.existsSync(PRICES_PATH)
  ? JSON.parse(fs.readFileSync(PRICES_PATH, 'utf8'))
  : { date: '', fx: null, totals: {}, day: null, week: null, p: {} };

// Today's date in YYYY-MM-DD (UTC)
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

async function run() {
  // Keep previous prices intact while rotating day/week snapshots and updating FX
  const prevP = {};
  for (const [id, arr] of Object.entries(EXISTING.p || {})) {
    prevP[id] = [arr[0] ?? null, arr[1] ?? null];
  }

  let day = EXISTING.day;
  let week = EXISTING.week;

  // Rotate snapshots if we're on a new calendar day
  if (EXISTING.date && EXISTING.date !== today && Object.keys(prevP).length > 0) {
    day = { date: EXISTING.date, p: prevP };

    if (!week || !week.date) {
      week = { date: EXISTING.date, p: prevP };
    } else {
      const daysDiff = (Date.parse(today) - Date.parse(week.date)) / 86400000;
      if (daysDiff >= 7) {
        week = { date: EXISTING.date, p: prevP };
      }
    }
  }

  const fx = await fetchAudRate();

  const updated = {
    ...EXISTING,
    date: today,
    fx,
    day,
    week,
  };

  fs.writeFileSync(PRICES_PATH, JSON.stringify(updated, null, 1) + '\n', 'utf8');
  console.log(`Updated prices.json for ${today} (AUD: ${fx?.aud ?? 'unchanged'})`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
