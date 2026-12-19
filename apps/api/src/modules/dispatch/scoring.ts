/**
 * Who gets a job, and how far to look. Pure functions, no I/O.
 *
 * Nearest-only would starve people in two ways:
 *
 * 1. Rider starvation: the rider parked at the busy corner gets every job;
 *    one two streets away waits all day and quits. So riders are ranked by a
 *    score that rewards waiting (ageing), not by distance alone:
 *
 *      score = distance_km - (minutes waiting since last job x weight)
 *
 *    Lowest score wins. With a weight of 0.1, ten minutes of waiting is worth
 *    one kilometre. The bonus stops growing at an hour, so a rider who has
 *    waited all day still can't beat someone next door by miles.
 *
 * 2. Parcel starvation: a parcel at the edge of town with nobody within the
 *    first radius would wait forever. So the search radius grows with the
 *    parcel's age, and after a while Parcelo is alerted. It never grows past
 *    the area staff set (see area.ts): riders across town never see the job.
 */
export const IDLE_WEIGHT_KM_PER_MINUTE = 0.1;
export const IDLE_BONUS_CAP_MINUTES = 60;

export function riderScore(distanceKm: number, idleMinutes: number): number {
  const waited = Math.min(Math.max(idleMinutes, 0), IDLE_BONUS_CAP_MINUTES);
  return distanceKm - waited * IDLE_WEIGHT_KM_PER_MINUTE;
}

/** How far to look, by how long the parcel has been waiting. */
export const RADIUS_STEPS = [
  { afterMinutes: 0, radiusKm: 3 },
  { afterMinutes: 2, radiusKm: 5 },
  { afterMinutes: 5, radiusKm: 10 },
] as const;

/** Waiting this long without a rider alerts Parcelo and the customer. */
export const NO_RIDER_ALERT_MINUTES = 10;

export function searchRadiusKm(waitingMinutes: number, maxRadiusKm = Infinity): number {
  let radius: number = RADIUS_STEPS[0].radiusKm;
  for (const step of RADIUS_STEPS) {
    if (waitingMinutes >= step.afterMinutes) radius = step.radiusKm;
  }
  return Math.min(radius, maxRadiusKm);
}

/**
 * A rider who let an offer for this parcel run out can be asked again after
 * this long (their phone may have been in a pocket). One who declined it
 * isn't asked about the same parcel again.
 */
export const REOFFER_AFTER_MINUTES = 2;

export type Candidate = { riderId: string; distanceKm: number; idleMinutes: number };

/** Candidates best first. Ties go to the nearer rider. */
export function rankCandidates(candidates: Candidate[]): (Candidate & { score: number })[] {
  return candidates
    .map((candidate) => ({
      ...candidate,
      score: riderScore(candidate.distanceKm, candidate.idleMinutes),
    }))
    .sort((a, b) => a.score - b.score || a.distanceKm - b.distanceKm);
}
