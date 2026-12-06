const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const urls = [
  "https://open.spotify.com/get_access_token?reason=transport&productType=web_player",
  "https://open.spotify.com/oembed?url=https%3A%2F%2Fopen.spotify.com%2Ftrack%2F0VjIjW4GlUZAMYd2vXMi3b",
];
for (const url of urls) {
  try {
    const response = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
    const text = await response.text();
    console.log(url.slice(0, 60), response.status, text.slice(0, 250).replace(/\s+/g, " "));
    if (url.includes("get_access_token") && response.ok) {
      const token = JSON.parse(text).accessToken;
      const api = await fetch(
        "https://api.spotify.com/v1/tracks?ids=0VjIjW4GlUZAMYd2vXMi3b,4Dvkj6JhhA12EX05fT7y2e,7qiZfU4dY1lWllzX7mPBI3",
        { headers: { authorization: `Bearer ${token}`, "user-agent": UA } },
      );
      const data = await api.json().catch(() => null);
      console.log("API", api.status, data?.tracks?.map((t) => `${t.name} | ${t.album?.images?.[0]?.url}`).slice(0, 3));
    }
  } catch (error) {
    console.log("ERR", url.slice(0, 60), error.message);
  }
}
