import { BuiltinTargetAdapter, listBuiltinTargets } from "./builtin-targets.mjs";
import { OpenAITargetAdapter } from "./openai-adapter.mjs";
import { HttpJsonTargetAdapter } from "./http-adapter.mjs";

export { BuiltinTargetAdapter, listBuiltinTargets, OpenAITargetAdapter, HttpJsonTargetAdapter };

/**
 * Unified TargetAdapter factory.
 * Supports: builtin | openai | http | local-repo (loaded dynamically once available).
 */
export async function createTargetAdapter({ targetType = "builtin", targetId = "ecommerce-refund-agent", targetConfig = {} } = {}) {
  const type = String(targetType || "builtin").toLowerCase();
  if (type === "builtin") {
    return new BuiltinTargetAdapter(targetId || targetConfig.targetId || "ecommerce-refund-agent", targetConfig);
  }
  if (type === "openai") {
    return new OpenAITargetAdapter({ id: targetId, ...targetConfig });
  }
  if (type === "http") {
    return new HttpJsonTargetAdapter({ id: targetId, ...targetConfig });
  }
  if (type === "local-repo") {
    const mod = await import("./local-repo-adapter.mjs");
    return new mod.LocalRepoTargetAdapter({ id: targetId, ...targetConfig });
  }
  throw new Error(`Unsupported targetType: ${targetType}`);
}
