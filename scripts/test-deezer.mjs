const samples = [
  ["Blinding Lights", "The Weeknd"],
  ["As It Was", "Harry Styles"],
  ["Shape of You", "Ed Sheeran"],
  ["Sweater Weather", "The Neighbourhood"],
  ["Die With A Smile", "Lady Gaga"],
  ["Sunflower", "Post Malone"],
  ["Believer", "Imagine Dragons"],
  ["Bad Guy", "Billie Eilish"],
  ["Senorita", "Shawn Mendes"],
  ["Levitating", "Dua Lipa"],
  ["Тополиный пух", "Иванушки International"],
  ["Сансара", "Баста"],
];

function clean(value) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9а-яё]+/gi, "");
}

for (const [title, artist] of samples) {
  const q = `track:"${title}" artist:"${artist}"`;
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=3`;
  const response = await fetch(url);
  const data = await response.json().catch(() => null);
  const items = data?.data ?? [];
  const best = items[0];
  const exact = items.find(
    (item) =>
      clean(item.title ?? "") === clean(title) &&
      clean(item.artist?.name ?? "").includes(clean(artist)),
  );
  console.log(
    response.status,
    title,
    "=>",
    best
      ? `${best.artist?.name} — ${best.title} | exact=${Boolean(exact)} | ${best.album?.cover_xl ?? best.album?.cover_big}`
      : JSON.stringify(data).slice(0, 160),
  );
}
