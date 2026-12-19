import { describe, expect, it } from "vitest";
import { likeliestPlace, normalisePostcode, postcodeArea } from "../src/modules/parcels";
import { readingTime } from "../src/modules/riders";

describe("places anywhere", () => {
  it("tidies UK postcodes and leaves other places alone", () => {
    expect(normalisePostcode("sw1a2aa")).toBe("SW1A 2AA");
    expect(normalisePostcode(" E1  6AN ")).toBe("E1 6AN");
    expect(normalisePostcode("Gulshan 1, Dhaka")).toBeNull();
    expect(normalisePostcode("10115")).toBeNull();
  });

  it("shows only the area, never the full address", () => {
    expect(postcodeArea("SW1A 2AA")).toBe("SW1A");
    expect(postcodeArea("sw1a2aa")).toBe("SW1A");
    expect(postcodeArea("Gulshan 1, Dhaka")).toBe("Gulshan 1");
    expect(postcodeArea("Mirpur 10, Dhaka, Bangladesh")).toBe("Mirpur 10");
    expect(postcodeArea("Brooklyn")).toBe("Brooklyn");
    expect(postcodeArea("A".repeat(50))).toHaveLength(30);
  });

  it("reads an ambiguous postcode as the one near our riders", () => {
    // What OpenStreetMap answers for "1230", best text match first.
    const candidates = [
      { postcode: "1230", lat: 46.1383, lng: 14.6012 }, // Slovenia
      { postcode: "1230", lat: -34.622, lng: -58.415 }, // Buenos Aires
      { postcode: "1230", lat: 23.8605, lng: 90.4039 }, // Uttara, Dhaka
      { postcode: "1230", lat: 48.1432, lng: 16.2932 }, // Vienna
    ];
    const riderInUttara = { lat: 23.869, lng: 90.429 };
    expect(likeliestPlace(candidates, [riderInUttara]).lat).toBe(23.8605);
    expect(likeliestPlace(candidates, [{ lat: 48.2, lng: 16.37 }]).lat).toBe(48.1432);
    // Nothing to compare with: the best text match.
    expect(likeliestPlace(candidates, []).lat).toBe(46.1383);
    // One parcel booked in the wrong country doesn't outvote the riders.
    const oddParcel = { lat: -34.622, lng: -58.415 };
    const area = [{ ...riderInUttara, weight: 3 }, oddParcel];
    expect(likeliestPlace(candidates, area).lat).toBe(23.8605);
    // Far from everything: the closest one.
    expect(likeliestPlace(candidates, [{ lat: 27.7, lng: 85.3 }]).lat).toBe(23.8605);
  });
});

describe("rider phone clocks", () => {
  const now = Date.UTC(2026, 11, 19, 16, 0);
  it("keeps the device time when it's about right", () => {
    expect(readingTime(now - 3_000, now).getTime()).toBe(now - 3_000);
  });
  it("uses the server time when the phone's clock is years off", () => {
    expect(readingTime(Date.UTC(1995, 11, 19), now).getTime()).toBe(now);
    expect(readingTime(now + 3_600_000, now).getTime()).toBe(now);
  });
});
