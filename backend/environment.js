import { fileURLToPath } from "node:url";

// Local development only. Render supplies its own environment variables.
if (process.env.NODE_ENV !== "production" && process.loadEnvFile) {
  try {
    process.loadEnvFile(fileURLToPath(new URL("./.env", import.meta.url)));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
