// Charge .env.local puis .env, comme le fait Next. dotenv/config seul ne lit que .env.
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });
