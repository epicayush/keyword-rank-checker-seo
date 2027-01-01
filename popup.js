const $ = id => document.getElementById(id);
const store = chrome.storage.local;

async function refresh() {
  const { rows = [], status = '' } = await store.get(['rows', 'status']);
  $('status').textContent = status;
  const found = rows.filter(r => r.page).length;
  $('count').textContent = `✅ Found: ${found} | ❌ Not found: ${rows.length - found}`;
  $('list').replaceChildren(...[...rows].reverse().map(r => {
    const li = document.createElement('li');
    li.textContent = r.page ? `✅ ${r.keyword}: page ${r.page}, position ${r.position}` : `❌ ${r.keyword}: ${r.position}`;
    return li;
  }));
}

$('start').onclick = async () => {
  const typed = $('keywords').value.split(/[\n,]/).map(k => k.trim().replace(/\s+/g, ' ')).filter(Boolean);
  // Same keyword (capital or small letters) is searched only once
  const seen = new Set(), keywords = [], duplicates = [];
  for (const k of typed) {
    const key = k.toLowerCase();
    (seen.has(key) ? duplicates : keywords).push(k);
    seen.add(key);
  }
  let domain = '';
  try {
    const v = $('website').value.trim();
    domain = new URL(v.includes('://') ? v : 'https://' + v).hostname.replace(/^www\./, '');
  } catch {}
  if (!keywords.length || !domain.includes('.')) return void ($('status').textContent = 'Enter keywords and a valid website URL.');
  const country = '';
  const job = { id: 'r' + Date.now(), active: true, keywords, domain, country, pages: Number($('pages').value), index: 0, page: 0, seen: 0 };
  await store.set({ job, duplicates, status: duplicates.length ? `Starting... ${duplicates.length} duplicate keywords set aside.` : 'Starting...' });
  chrome.windows.create({ url: `https://www.google.com/search?q=${encodeURIComponent(keywords[0])}&start=0&hl=en&pws=0${country ? '&gl=' + country : ''}&rc=${job.id}` });
};
$('stop').onclick = async () => {
  const { job } = await store.get('job');
  await store.set({ job: { ...job, active: false }, status: 'Stopped.' });
};
$('clear').onclick = () => store.set({ rows: [], duplicates: [], status: '' });
$('download').onclick = async () => {
  const { rows: all = [], duplicates = [] } = await store.get(['rows', 'duplicates']);
  // A keyword checked again for the same website keeps only the latest result
  const rows = [...new Map(all.map(r => [`${r.website}|${r.keyword.toLowerCase()}`, r])).values()];
  if (!rows.length) return void ($('status').textContent = 'The report is empty.');
  const cols = { date: 'Date', website: 'Website', keyword: 'Keyword', page: 'Page', position: 'Position', onPage: 'Number on page', url: 'Ranking URL' };
  const sheet = (name, list) => ({ name, rows: [Object.values(cols), ...list.map(r => Object.keys(cols).map(k => r[k] ?? ''))] });
  const blob = makeXlsx([sheet('Found', rows.filter(r => r.page)), sheet('Not Found', rows.filter(r => !r.page)), { name: 'Duplicates', rows: [['Duplicate keyword'], ...duplicates.map(k => [k])] }]);
  const name = $('filename').value.trim().replace(/\.(xlsx|csv)$/i, '').replace(/[\\/:*?"<>|]+/g, '-') || 'rank-report';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name + '.xlsx';
  a.click();
};
chrome.storage.onChanged.addListener(refresh);
refresh();
