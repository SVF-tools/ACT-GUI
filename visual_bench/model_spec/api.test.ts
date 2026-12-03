import { afterEach, describe, expect, it, vi } from "vitest";
import { batchModel } from "./api";

afterEach(() => vi.unstubAllGlobals());

describe("tensor batch API", () => {
  it("posts the requested size and returns the selected model snapshot", async () => {
    const model = { model_id: "torch-batch", params: { batch: 4 } };
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify(model), { status: 201 }));
    vi.stubGlobal("fetch", request);
    expect(await batchModel({ id: "torch-original", size: 4 })).toEqual(model);
    expect(request).toHaveBeenCalledWith("/api/models/torch-original/batch", expect.objectContaining({
      method: "POST", body: JSON.stringify({ size: 4 }),
    }));
  });

  it("preserves the full ACT validation message for rejected requests", async () => {
    const message = "ACT rejected the solver tier: supported tiers are dual_alpha_eta.";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { code: "invalid_options", message },
    }), { status: 422 })));
    await expect(batchModel({ id: "a", size: 4 })).rejects.toThrow(message);
  });
});
