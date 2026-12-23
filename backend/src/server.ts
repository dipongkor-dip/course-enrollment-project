import http, { type Server } from "http";
import app from "./app.js";
import config from "./app/config";
import { ensureSuperAdmin } from "./app/utils/ensureSuperAdmin";

const PORT = config.PORT || 3000;

async function main(): Promise<void> {
  await ensureSuperAdmin();

  const server: Server = http.createServer(app);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);

    server.listen(PORT, () => {
      server.off("error", reject);
      console.log(`✅ Server is running on port ${PORT}`);
      resolve();
    });
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
