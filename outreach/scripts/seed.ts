import { seedDemo, clearSeed } from "../src/lib/seed";

if (process.argv.includes("--clear")) {
  clearSeed();
  console.log("Demo data removed.");
} else {
  const n = seedDemo();
  console.log(`Seeded ${n} demo conversations (marked as demo; remove them from Settings or with --clear).`);
}
