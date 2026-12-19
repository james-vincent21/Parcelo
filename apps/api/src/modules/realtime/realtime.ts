import type { Server as HttpServer } from "node:http";
import { fromNodeHeaders } from "better-auth/node";
import { Server, type Socket } from "socket.io";
import { SOCKET_EVENTS, type UserRole } from "@parcelo/shared";
import { env } from "../../config/env";
import { logger } from "../../lib/logger";
import { prisma } from "../../lib/prisma";
import { auth, onAuthActivity } from "../auth";

/**
 * Socket.IO: the server pushes changes the moment they happen, so riders see
 * offers at once and customers see status and chat live. It only pushes:
 * every change still goes through the REST API and Postgres.
 *
 * Rooms:
 * - user:<id>    everything for one person (offers, their parcels' status)
 * - parcel:<id>  one parcel's chat, for its customer, its rider and staff
 * - admins       staff dashboards
 */
type SocketUser = { id: string; role: UserRole; name: string };

let io: Server | null = null;

const userRoom = (id: string) => `user:${id}`;
const parcelRoom = (id: string) => `parcel:${id}`;
const ADMINS = "admins";

/** The people allowed in a parcel's room: its customer, its rider, staff. */
export async function canFollowParcel(user: SocketUser, parcelId: string): Promise<boolean> {
  if (user.role === "admin") return true;
  if (!/^[0-9a-f-]{36}$/i.test(parcelId)) return false;
  const parcel = await prisma.parcel.findUnique({
    where: { id: parcelId },
    select: { customerId: true, riderId: true },
  });
  return !!parcel && (parcel.customerId === user.id || parcel.riderId === user.id);
}

export function attachRealtime(server: HttpServer): Server {
  io = new Server(server, {
    path: "/socket.io",
    cors: { origin: env.WEB_ORIGIN, credentials: true },
    serveClient: false,
  });

  // Same session cookie as the REST API: no session, no socket.
  io.use(async (socket, next) => {
    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(socket.request.headers),
      });
      if (!session) return next(new Error("UNAUTHORIZED"));
      socket.data.user = {
        id: session.user.id,
        role: (session.user.role ?? "customer") as UserRole,
        name: session.user.name,
      } satisfies SocketUser;
      next();
    } catch (error) {
      next(error as Error);
    }
  });

  io.on("connection", (socket: Socket) => {
    const user = socket.data.user as SocketUser;
    void socket.join(userRoom(user.id));
    if (user.role === "admin") void socket.join(ADMINS);

    socket.on(
      SOCKET_EVENTS.PARCEL_JOIN,
      async (parcelId: unknown, ack?: (r: { ok: boolean }) => void) => {
        const ok =
          typeof parcelId === "string" &&
          (await canFollowParcel(user, parcelId).catch(() => false));
        if (ok) void socket.join(parcelRoom(parcelId as string));
        ack?.({ ok });
      },
    );
    socket.on(SOCKET_EVENTS.PARCEL_LEAVE, (parcelId: unknown) => {
      if (typeof parcelId === "string") void socket.leave(parcelRoom(parcelId));
    });
  });

  // Sign-ups, sign-ins and sign-outs show on the admin board at once.
  onAuthActivity(() => nudgeAdmins());

  logger.info("Socket.IO ready on /socket.io");
  return io;
}

/** Drops every socket so the HTTP server can close (it waits for open ones). */
export async function closeRealtime(): Promise<void> {
  io?.disconnectSockets(true);
  io = null;
}

/* Pushes. Each is a no-op before attachRealtime (scripts, tests). */

export function emitToUser(userId: string, event: string, payload: unknown = {}): void {
  io?.to(userRoom(userId)).emit(event, payload);
}

export function emitToParcel(parcelId: string, event: string, payload: unknown): void {
  io?.to(parcelRoom(parcelId)).emit(event, payload);
}

export function emitToAdmins(event: string, payload: unknown = {}): void {
  io?.to(ADMINS).emit(event, payload);
}

const nudges = new Map<string, { last: number; timer: NodeJS.Timeout | null }>();

/**
 * "Something on the board changed": staff dashboards fetch again. A burst
 * folds into one push, at most one per `minGapMs` for each `kind` (rider GPS
 * moves every few seconds, so it gets its own, slower lane).
 */
export function nudgeAdmins(kind = "board", minGapMs = 1_000): void {
  const lane = nudges.get(kind) ?? { last: 0, timer: null };
  nudges.set(kind, lane);
  if (lane.timer) return;
  const wait = Math.max(0, lane.last + minGapMs - Date.now());
  lane.timer = setTimeout(() => {
    lane.timer = null;
    lane.last = Date.now();
    emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
  }, wait);
  lane.timer.unref();
}
