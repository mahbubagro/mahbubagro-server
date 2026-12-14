import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";

const port = Number(process.env.PORT) || 5000;

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 characters");
  }
  await connectDatabase();
  app.listen(port, () => console.log(`Mahbub Agro API listening on port ${port}`));
} catch (error) {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
}
