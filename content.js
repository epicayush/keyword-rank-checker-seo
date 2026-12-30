const store = chrome.storage.local;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clean = h => h.replace(/^www\./, '').toLowerCase();

async function run() {
  const { job } = await store.get('job');
  if (!job?.active) return;
  if (location.pathname.startsWith('/sorry')) {
    if (location.href.includes(job.id)) await store.set({ status: 'CAPTCHA aaya hai. Us tab mein khud solve kijiye, kaam aage badhega.' });
    return;
  }
  if (new URLSearchParams(location.search).get('rc') !== job.id) return;

  const keyword = job.keywords[job.index];
  await store.set({ status: `${job.index + 1}/${job.keywords.length}: "${keyword}" - page ${job.page + 1}` });
  await sleep(1000);

  // Sirf organic results (ads nahi)
  const links = [...new Set([...document.querySelectorAll('#search a h3')]
    .map(h => h.closest('a'))
    .filter(a => a && !a.closest('#tads, #tadsb, #bottomads, [data-text-ad], .related-question-pair'))
    .map(a => a.href))];
  const hit = links.findIndex(u => {
    const host = clean(new URL(u).hostname);
    return host === job.domain || host.endsWith('.' + job.domain);
  });

  const now = (await store.get('job')).job;
  if (!now?.active || now.id !== job.id) return;

  let row;
  if (hit >= 0) row = { keyword, page: job.page + 1, position: job.seen + hit + 1, onPage: hit + 1, url: links[hit] };
  else if (links.length && job.page < (job.pages || 5) - 1) { job.seen += links.length; job.page++; }
  else row = { keyword, page: '', position: links.length || job.seen ? `Nahi mili (${job.page + 1} page dekhe)` : 'Results nahi padh paya', onPage: '', url: '' };

  if (row) {
    const { rows = [] } = await store.get('rows');
    await store.set({ rows: [...rows, { ...row, website: job.domain, country: job.country, date: new Date().toLocaleDateString('en-GB') }] });
    job.index++; job.page = 0; job.seen = 0;
  }
  if (job.index >= job.keywords.length) {
    await store.set({ job: { ...job, active: false }, status: 'Ho gaya. Report download kijiye.' });
    return;
  }
  await sleep(2000 + Math.random() * 2000);
  const latest = (await store.get('job')).job;
  if (!latest?.active || latest.id !== job.id) return;
  await store.set({ job });
  location.href = searchUrl(job);
}

function searchUrl(job) {
  return `https://www.google.com/search?q=${encodeURIComponent(job.keywords[job.index])}&start=${job.page * 10}&hl=en&pws=0${job.country ? '&gl=' + job.country : ''}&rc=${job.id}`;
}
run().catch(e => store.set({ status: 'Error: ' + e.message }));
