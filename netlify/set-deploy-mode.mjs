import { writeFileSync } from "node:fs";
const mode = process.env.CONTEXT;
if (!["production","deploy-preview","branch-deploy","dev"].includes(mode)) throw new Error("Unknown deployment context");
writeFileSync(new URL("./deploy-mode.mjs", import.meta.url), "export const productionDeploy = "+(mode==="production")+";\n");
