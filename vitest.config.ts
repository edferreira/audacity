import { defineConfig } from "vitest/config";

// Run tests in a non-UTC time zone so time-zone bugs can't hide on a UTC machine.
process.env.TZ = "America/Sao_Paulo";

export default defineConfig({});
