import { describe, expect, it } from "vitest";
import { warningLabel } from "@/server/providers/imd";
import { MANDI_RESOURCE_ID } from "@/server/providers/datagovin";
import { gibsTileUrl, GIBS_LAYERS } from "@/data/gibs";

describe("IMD provider helpers", () => {
  it("labels warning codes", () => {
    expect(warningLabel("2")).toBe("Heavy rain");
    expect(warningLabel("9")).toBe("Heat wave");
    expect(warningLabel("99")).toBe("Code 99");
  });
});

describe("data.gov.in provider", () => {
  it("uses the documented mandi resource id", () => {
    expect(MANDI_RESOURCE_ID).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("GIBS catalogue integrity", () => {
  it("every layer has a unique id and a valid tile matrix level", () => {
    const ids = new Set(GIBS_LAYERS.map((l) => l.id));
    expect(ids.size).toBe(GIBS_LAYERS.length);
    for (const l of GIBS_LAYERS) {
      expect(l.maxZoom).toBeGreaterThanOrEqual(6);
      expect(l.maxZoom).toBeLessThanOrEqual(13);
      expect(["jpg", "jpeg", "png"]).toContain(l.ext);
    }
  });
  it("builds static and dated tile URLs", () => {
    const stat = GIBS_LAYERS.find((l) => l.time === "static")!;
    expect(gibsTileUrl(stat)).toContain("/default/GoogleMapsCompatible_Level");
    const daily = GIBS_LAYERS.find((l) => l.time === "daily")!;
    expect(gibsTileUrl(daily, "2025-01-15")).toContain("/2025-01-15/");
  });
});
