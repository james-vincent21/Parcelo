/** Public API of the dispatch module: who gets which parcel, and job steps. */
export { kickDispatch, startDispatcher, stopDispatcher, dispatchOnce } from "./dispatcher";
export { afterStatusChange, changedBy } from "./effects";
export {
  LOCATION_FRESH_SECONDS,
  clearLocation,
  riderLocations,
  riderPoints,
  setFixedLocation,
  ensureLocationIndexes,
  nearbyRiders,
  saveLocation,
} from "./locations";
export { riderScore, searchRadiusKm } from "./scoring";
export {
  assignRider,
  createOffer,
  declineOffer,
  expireOffers,
  expireOnlineRiders,
  goOffline,
  goOnline,
  riderState,
  settleCod,
  updateParcelStatus,
} from "./transitions";
export type { RiderLocation } from "./locations";
export type { Actor, AssignResult, StatusResult, StatusTarget } from "./transitions";
export { dispatchAreaSchema, getDispatchArea, setDispatchArea } from "./area";
