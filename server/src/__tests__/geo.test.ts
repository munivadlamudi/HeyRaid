import { describe, expect, it } from "vitest";
import { calculateFare, estimateDurationMin, haversineKm, interpolate } from "../lib/geo.js";

describe("haversineKm", () => {
  it("returns 0 for identical points", () => {
    expect(haversineKm({ lat: 37.7749, lng: -122.4194 }, { lat: 37.7749, lng: -122.4194 })).toBeCloseTo(0, 5);
  });

  it("computes a known distance between SF and LA within 1% tolerance", () => {
    const sf = { lat: 37.7749, lng: -122.4194 };
    const la = { lat: 34.0522, lng: -118.2437 };
    const dist = haversineKm(sf, la);
    // Real-world great-circle distance is ~559km
    expect(dist).toBeGreaterThan(550);
    expect(dist).toBeLessThan(570);
  });
});

describe("estimateDurationMin", () => {
  it("scales linearly with distance", () => {
    expect(estimateDurationMin(0)).toBe(0);
    expect(estimateDurationMin(30)).toBeCloseTo(60, 5);
  });
});

describe("calculateFare", () => {
  it("enforces the minimum fare for very short trips", () => {
    expect(calculateFare(0.1, 1)).toBe(5);
  });

  it("scales with distance and duration above the minimum", () => {
    const fare = calculateFare(10, 20);
    // base 2.5 + 10*1.25 + 20*0.25 = 2.5 + 12.5 + 5 = 20
    expect(fare).toBe(20);
  });
});

describe("interpolate", () => {
  const from = { lat: 0, lng: 0 };
  const to = { lat: 10, lng: 20 };

  it("returns the start point at frac=0", () => {
    expect(interpolate(from, to, 0)).toEqual(from);
  });

  it("returns the end point at frac=1", () => {
    expect(interpolate(from, to, 1)).toEqual(to);
  });

  it("returns the midpoint at frac=0.5", () => {
    expect(interpolate(from, to, 0.5)).toEqual({ lat: 5, lng: 10 });
  });

  it("clamps fractions outside [0,1]", () => {
    expect(interpolate(from, to, 1.5)).toEqual(to);
    expect(interpolate(from, to, -0.5)).toEqual(from);
  });
});
