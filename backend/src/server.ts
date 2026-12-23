import http, { type Server } from "http";
import app from "./app.js";

const PORT = process.env.PORT || 3000;

async function main(): Promise<void> {
  const server: Server = http.createServer(app);

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, () => {
      server.off("error", reject);
      console.log(`Server is running on port ${PORT}`);
      resolve();
    });
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
