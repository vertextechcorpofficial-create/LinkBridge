import assert from "node:assert/strict";
import test from "node:test";
import {
  appendDistanceParams,
  DEFAULT_DISTANCE,
  findNearestCity,
  matchesCompanyDistance,
  matchesJobDistance,
  parseDistanceFilter,
  resolveCompanyCity,
  resolvePostingCity,
} from "../job-distance";

const dagupan = "Dagupan City, Pangasinan";

test("resolvePostingCity resolves job_location, falls back to company location, and skips explicit remote", () => {
  assert.equal(resolvePostingCity("City of Dagupan, Pangasinan", "Cebu City", "Cebu"), dagupan);
  assert.equal(
    resolvePostingCity("Office 3, Calasiao, Pangasinan 2418, Philippines", "Cebu City", "Cebu"),
    "Calasiao, Pangasinan"
  );
  assert.equal(resolvePostingCity("", "Makati City", "Metro Manila"), "Makati City, Metro Manila");
  assert.equal(resolvePostingCity("Unit 4B Ayala Building", "Taguig City", "Metro Manila"), "Taguig City, Metro Manila");
  assert.equal(resolvePostingCity("Remote", "Dagupan City", "Pangasinan"), null);
  assert.equal(resolvePostingCity("Remote (Philippines)", "Makati City", "Metro Manila"), null);
  assert.equal(resolvePostingCity("Work from home", "Cebu City", "Cebu"), null);
  assert.equal(resolvePostingCity(null, null, null), null);
});

test("matchesJobDistance handles any, same-city, radius, remote, and unlocated postings", () => {
  assert.equal(matchesJobDistance(DEFAULT_DISTANCE, "Remote", null, null), true);
  assert.equal(matchesJobDistance(DEFAULT_DISTANCE, "", null, null), true);

  const sameCity = { referenceLocation: dagupan, range: "same-city" as const };
  assert.equal(matchesJobDistance(sameCity, "City of Dagupan, Pangasinan"), true);
  assert.equal(matchesJobDistance(sameCity, "Calasiao, Pangasinan"), false);
  assert.equal(matchesJobDistance(sameCity, "Remote", "Dagupan City", "Pangasinan"), false);

  // Dagupan City -> Anda, Pangasinan is ~46.53 km straight-line
  assert.equal(matchesJobDistance({ referenceLocation: dagupan, range: 25 }, "Anda, Pangasinan"), false);
  assert.equal(matchesJobDistance({ referenceLocation: dagupan, range: 50 }, "Anda, Pangasinan"), true);
  assert.equal(matchesJobDistance({ referenceLocation: dagupan, range: 50 }, "Remote", "Dagupan City", "Pangasinan"), false);
  assert.equal(matchesJobDistance({ referenceLocation: dagupan, range: 50 }, "", null, null), false);
});

test("findNearestCity locates nearest Philippine city and rejects out-of-range or invalid coordinates", () => {
  assert.equal(findNearestCity(16.0528, 120.3392), dagupan);
  assert.equal(findNearestCity(14.5547, 121.0244), "Makati City, Metro Manila");
  assert.equal(findNearestCity(35.6762, 139.6503), null);
  assert.equal(findNearestCity(Number.NaN, 120.3392), null);
  assert.equal(findNearestCity(16.0528, Number.POSITIVE_INFINITY), null);
});

test("appendDistanceParams and parseDistanceFilter round-trip active settings and omit any", () => {
  const anyParams = new URLSearchParams();
  appendDistanceParams(anyParams, DEFAULT_DISTANCE);
  assert.equal(anyParams.toString(), "");

  const sameCity = { referenceLocation: dagupan, range: "same-city" as const };
  const sameCityParams = new URLSearchParams();
  appendDistanceParams(sameCityParams, sameCity);
  assert.deepEqual(parseDistanceFilter(sameCityParams), sameCity);

  const radius = { referenceLocation: "Taguig City, Metro Manila", range: 25 };
  const radiusParams = new URLSearchParams();
  appendDistanceParams(radiusParams, radius);
  assert.deepEqual(parseDistanceFilter(radiusParams), radius);
});

test("resolveCompanyCity resolves city/province, falls back to address, and returns null when unresolvable", () => {
  assert.equal(resolveCompanyCity("City of Dagupan", "Pangasinan", "Cebu City, Cebu"), dagupan);
  assert.equal(
    resolveCompanyCity(null, null, "Office 3, Calasiao, Pangasinan 2418, Philippines"),
    "Calasiao, Pangasinan"
  );
  assert.equal(resolveCompanyCity("", "", "Unit 4B Unknown Tower"), null);
  assert.equal(resolveCompanyCity(null, null, null), null);
});

test("matchesCompanyDistance handles any, same-city, radius, and unlocated companies", () => {
  assert.equal(matchesCompanyDistance(DEFAULT_DISTANCE, null, null, null), true);

  const sameCity = { referenceLocation: dagupan, range: "same-city" as const };
  assert.equal(matchesCompanyDistance(sameCity, "City of Dagupan", "Pangasinan", null), true);
  assert.equal(matchesCompanyDistance(sameCity, "Calasiao", "Pangasinan", null), false);

  // Dagupan City -> Anda, Pangasinan is ~46.53 km straight-line
  assert.equal(matchesCompanyDistance({ referenceLocation: dagupan, range: 25 }, "Anda", "Pangasinan", null), false);
  assert.equal(matchesCompanyDistance({ referenceLocation: dagupan, range: 50 }, "Anda", "Pangasinan", null), true);
  assert.equal(matchesCompanyDistance({ referenceLocation: dagupan, range: 50 }, null, null, null), false);
});
