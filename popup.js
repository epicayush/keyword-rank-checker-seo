const $ = id => document.getElementById(id);
const store = chrome.storage.local;

async function refresh() {
  const { rows = [], status = '' } = await store.get(['rows', 'status']);
  $('status').textContent = status;
  const found = rows.filter(r => r.page).length;
  $('count').textContent = `✅ Mile: ${found} | ❌ Nahi mile: ${rows.length - found}`;
  $('list').replaceChildren(...[...rows].reverse().map(r => {
    const li = document.createElement('li');
    li.textContent = r.page ? `✅ ${r.keyword}: page ${r.page}, position ${r.position}` : `❌ ${r.keyword}: ${r.position}`;
    return li;
  }));
}

$('start').onclick = async () => {
  const keywords = $('keywords').value.split(/[\n,]/).map(k => k.trim()).filter(Boolean);
  let domain = '';
  try {
    const v = $('website').value.trim();
    domain = new URL(v.includes('://') ? v : 'https://' + v).hostname.replace(/^www\./, '');
  } catch {}
  if (!keywords.length || !domain.includes('.')) return void ($('status').textContent = 'Keyword aur sahi website URL daaliye.');
  const country = $('country').value.trim().toLowerCase();
  const job = { id: 'r' + Date.now(), active: true, keywords, domain, country, pages: Number($('pages').value), index: 0, page: 0, seen: 0 };
  await store.set({ job, status: 'Shuru ho raha hai.' });
  chrome.windows.create({ url: `https://www.google.com/search?q=${encodeURIComponent(keywords[0])}&start=0&hl=en&pws=0${country ? '&gl=' + country : ''}&rc=${job.id}` });
};
$('stop').onclick = async () => {
  const { job } = await store.get('job');
  await store.set({ job: { ...job, active: false }, status: 'Rok diya.' });
};
$('clear').onclick = () => store.set({ rows: [], status: '' });
$('download').onclick = async () => {
  const { rows = [] } = await store.get('rows');
  if (!rows.length) return void ($('status').textContent = 'Abhi report khaali hai.');
  const cols = { date: 'Date', website: 'Website', country: 'Country', keyword: 'Keyword', page: 'Page', position: 'Position', onPage: 'Page par number', url: 'Ranking URL' };
  const cell = v => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = '\t' + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const csv = [Object.values(cols).map(cell), ...rows.map(r => Object.keys(cols).map(k => cell(r[k])))].map(r => r.join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.download = 'rank-report.csv';
  a.click();
};
chrome.storage.onChanged.addListener(refresh);
refresh();
