const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function testRate(rate, count) {
  const interval = 1000 / rate;
  let nextAt = 0;
  let ok = 0;
  let failed = 0;
  const statuses = {};
  let index = 0;
  const started = Date.now();

  async function throttle() {
    const now = Date.now();
    const wait = Math.max(0, nextAt - now);
    nextAt = Math.max(now, nextAt) + interval;
    if (wait > 0) await sleep(wait);
  }

  async function worker() {
    while (index < count) {
      index += 1;
      await throttle();
      try {
        const response = await fetch(
          `https://api.music.yandex.net/search?text=${encodeURIComponent(`probe ${rate} ${index}`)}&type=artist&page=0&no-correct=1`,
          { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(20000) },
        );
        statuses[response.status] = (statuses[response.status] ?? 0) + 1;
        if (response.ok) ok += 1;
        else failed += 1;
        await response.text();
      } catch {
        failed += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: 4 }, () => worker()));
  console.log({ rate, count, ok, failed, statuses, ms: Date.now() - started });
}

await testRate(8, 120);
await sleep(2000);
await testRate(10, 120);
