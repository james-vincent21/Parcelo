import { PARCEL_ERROR, type ParcelStatus } from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import type { AssignResult, StatusResult } from "../dispatch";

/** Turns a refused assignment into a clear HTTP error. */
export function assignError(result: Extract<AssignResult, { ok: false }>): HttpError {
  switch (result.reason) {
    case "PARCEL_TAKEN":
      return new HttpError(
        409,
        PARCEL_ERROR.PARCEL_TAKEN,
        "This job has gone to another rider or was cancelled.",
      );
    case "OFFER_EXPIRED":
      return new HttpError(409, PARCEL_ERROR.OFFER_EXPIRED, "This offer has run out.");
    case "RIDER_BUSY":
      return new HttpError(
        409,
        PARCEL_ERROR.RIDER_BUSY,
        "That rider is offline or already on a job.",
      );
  }
}

const CONFLICT_MESSAGE: Partial<Record<ParcelStatus, string>> = {
  CANCELLED: "This parcel was cancelled.",
  DELIVERED: "This parcel has already been delivered.",
  PICKED_UP: "The rider has already collected this parcel, so it can't be cancelled now.",
  IN_TRANSIT: "The rider has already collected this parcel, so it can't be cancelled now.",
};

/** Turns a refused status change into a clear HTTP error. */
export function statusError(result: Extract<StatusResult, { ok: false }>): HttpError {
  switch (result.reason) {
    case "NOT_FOUND":
      return HttpError.notFound("Parcel not found.");
    case "INVALID_TRANSITION":
      return new HttpError(
        409,
        PARCEL_ERROR.INVALID_TRANSITION,
        "That step isn't possible yet. Refresh to see the job.",
      );
    case "CONFLICT":
      return new HttpError(
        409,
        PARCEL_ERROR.CONFLICT,
        (result.current && CONFLICT_MESSAGE[result.current]) ??
          "Someone else just updated this parcel. Refresh to see it.",
      );
    case "WRONG_OTP":
      return new HttpError(
        422,
        PARCEL_ERROR.WRONG_OTP,
        "That delivery code isn't right. Ask the receiver again.",
      );
    case "OTP_LOCKED":
      return new HttpError(
        429,
        PARCEL_ERROR.OTP_LOCKED,
        "Too many wrong codes. Call the customer, or try again in 15 minutes.",
      );
    case "COD_NOT_COLLECTED":
      return new HttpError(
        422,
        PARCEL_ERROR.COD_NOT_COLLECTED,
        "Collect the cash on delivery before you finish.",
      );
  }
}
