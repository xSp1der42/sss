import "dotenv/config";

import { syncTracks } from "../src/lib/sync";

async function main() {
  console.log("Syncing tracks from Spotify Charts and Yandex Music…");
  const summary = await syncTracks();
  console.log(JSON.stringify(summary, null, 2));

  if (summary.spotify.failed > 0 || summary.yandex.failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
