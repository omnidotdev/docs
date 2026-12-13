/**
 * Tests for the catalog-driven closed-beta notice.
 */

import { describe, expect, it } from "vitest";

import { closedBetaNotice } from "../catalog/closedBeta";

const catalog = [
  {
    id: "arbor",
    name: "Arbor",
    status: "coming_soon",
    websiteUrl: "https://arbor.omni.dev",
  },
  {
    id: "crystal",
    name: "Crystal",
    status: "active",
    websiteUrl: "https://crystal.omni.dev",
  },
  { id: "nowhere", name: "Nowhere", status: "coming_soon" },
];

describe("closedBetaNotice", () => {
  it("links the apply page while the product is coming soon", () => {
    expect(closedBetaNotice("arbor", catalog)).toEqual({
      name: "Arbor",
      applyUrl: "https://arbor.omni.dev/apply",
    });
  });

  it("retires once the catalog marks the product launched", () => {
    expect(closedBetaNotice("crystal", catalog)).toBeNull();
  });

  it("shows nothing for a product without a website", () => {
    expect(closedBetaNotice("nowhere", catalog)).toBeNull();
  });

  it("shows nothing for an unknown product", () => {
    expect(closedBetaNotice("missing", catalog)).toBeNull();
  });
});
