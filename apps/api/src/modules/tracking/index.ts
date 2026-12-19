/** Public API of the tracking module: the parcel status history (MongoDB). */
export { ensureTrackingIndexes, parcelHistory, recordParcelEvent } from "./events";
export type { ChangedBy, ParcelEvent } from "./events";
