const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

async function testToken() {
  for (const url of [
    "https://open.spotify.com/get_access_token?reason=transport&productType=web_player",
    "https://open.spotify.com/get_access_token?reason=transport&productType=embed",
  ]) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": UA, accept: "application/json" },
      });
      const text = await response.text();
      console.log("TOKEN", url, response.status, text.slice(0, 300).replace(/\s+/g, " "));
      if (!response.ok) continue;
      const data = JSON.parse(text);
      const token = data.accessToken;
      if (!token) continue;
      const tracks = await fetch(
        "https://api.spotify.com/v1/tracks?ids=0VjIjW4GlUZAMYd2vXMi3b,4Dvkj6JhhA12EX05fT7y2e",
        { headers: { authorization: `Bearer ${token}`, "user-agent": UA } },
      );
      console.log("API", tracks.status, (await tracks.text()).slice(0, 400).replace(/\s+/g, " "));
    } catch (error) {
      console.log("TOKEN ERR", url, error.message);
    }
  }
}

async function testEmbed() {
  const ids = ["0VjIjW4GlUZAMYd2vXMi3b", "4Dvkj6JhhA12EX05fT7y2e", "7qiZfU4dY1lWllzX7mPBI3"];
  for (const id of ids) {
    const url = `https://open.spotify.com/embed/track/${id}`;
    const response = await fetch(url, {
      headers: { "user-agent": UA, "accept-language": "en-US,en;q=0.9" },
      signal: AbortSignal.timeout(20000),
    });
    const html = response.ok ? await response.text() : "";
    const og = html.match(/property="og:image" content="([^"]+)"/);
    const img = html.match(/https:\/\/i\.scdn\.co\/image\/[a-zA-Z0-9]+/);
    console.log("EMBED", id, response.status, html.length, og?.[1] ?? img?.[0] ?? "no-image");
  }
}

async function testItunes() {
  const ids = [];
  for (let i = 0; i < 40; i += 1) ids.push(i);
  let ok = 0;
  let failed = 0;
  const statuses = {};
  async function worker() {
    while (ids.length) {
      const i = ids.shift();
      try {
        const url = `https://itunes.apple.com/search?term=${encodeURIComponent(`test ${i}`)}&entity=song&limit=1`;
        const response = await fetch(url, { headers: { "user-agent": UA } });
        statuses[response.status] = (statuses[response.status] ?? 0) + 1;
        if (response.ok) ok += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: 5 }, () => worker()));
  console.log("ITUNES", { ok, failed, statuses });
}

await testToken();
await testEmbed();
await testItunes();
