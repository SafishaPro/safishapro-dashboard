import("./.output/server/index.mjs").catch((error) => {
  console.error("Failed to start the Clean Match dashboard:", error);
  process.exit(1);
});
