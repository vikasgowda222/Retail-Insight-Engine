import { seedFromSampleData } from "./lib/seeder";

async function main() {
  try {
    const result = await seedFromSampleData();
    console.log("SEED COMPLETE");
    console.log(result);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

main();