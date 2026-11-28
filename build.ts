import manifest from "./src/manifest.ts";

const banner = [
   `// @description ${manifest.description}`,
   `// @version ${manifest.version}`,
   `// @author ${manifest.author}`,
].join("\n");

const result = await Bun.build({
   entrypoints: ["./src/index.ts"],
   format: "iife",
   target: "browser",
   banner,
   throw: false,
});

if (!result.success) {
   for (const log of result.logs) console.error(log);
   process.exit(1);
}

const [output] = result.outputs;
if (!output) throw new Error("bun build produced no output");
await Bun.write("client-theme.js", output);
console.log("built client-theme.js");
