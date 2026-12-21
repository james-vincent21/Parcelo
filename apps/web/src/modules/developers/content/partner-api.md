# Parcelo Partner API

Book Parcelo riders from your own website or app. When a customer places an order on your site, your server books a delivery with Parcelo. Parcelo finds the nearest free rider, and your server hears about every step: rider assigned, collected, on the way, delivered.

- **Base URL:** `https://www.parcelo.uk/api/partner/v1`
- **Format:** JSON in, JSON out. Send `Content-Type: application/json` on `POST` requests.
- **Server to server only.** Your Client Secret is a secret. Call the API from your backend, never from a browser or a mobile app. Browsers on other sites are blocked anyway.

## 1. Getting access

The API is not open to sign-ups. Parcelo staff give access, account by account:

1. Create a **customer** account for your business at https://www.parcelo.uk/register, and verify its email.
2. Ask Parcelo for API access for that account's email. Tell them your webhook URL if you have one (see [Webhooks](#7-webhooks)).
3. Parcelo sends you **test credentials** first, to build and test against the [sandbox](#6-sandbox-test-mode). When your integration works, ask for **live credentials**.

Each set of credentials has three parts:

| Part                       | Looks like                   | Keep it secret?                                                                                                    |
| -------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Client ID**              | `pc_test_…` or `pc_live_…`   | No. It identifies your credentials and is safe to log.                                                             |
| **Client Secret**          | `pcs_test_…` or `pcs_live_…` | **Yes.** Shown only once, when Parcelo creates it. Parcelo keeps only a fingerprint of it and can't show it again. |
| **Webhook signing secret** | `whsec_…`                    | **Yes.** Used to check that webhooks really come from Parcelo.                                                     |

Every parcel you book belongs to your customer account. Live parcels also show when you log in at https://www.parcelo.uk/ship-and-track.

If a secret leaks, ask Parcelo to revoke those credentials and issue new ones. Revoked credentials stop working immediately.

## 2. Authentication

Send your Client ID and Client Secret with **every** request, as two headers:

```http
X-Client-Id: pc_live_…
X-Client-Secret: pcs_live_…
```

Or, if your HTTP library prefers it, as standard HTTP Basic auth, with the Client ID as the username and the Client Secret as the password:

```http
Authorization: Basic base64(pc_live_…:pcs_live_…)
```

Check that your credentials work:

```bash
curl https://www.parcelo.uk/api/partner/v1/me \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET"
```

```json
{ "data": { "name": "Foodli", "accountId": "6b26d56be037082c61151e6f", "mode": "test" } }
```

Every response also carries a `Parcelo-Mode: test` or `Parcelo-Mode: live` header, so you can always tell which environment answered.

### Rate limit

You can make **120 requests a minute per set of credentials**. Each response carries `RateLimit-Limit` and `RateLimit-Remaining` headers. Above the limit you get `429 TOO_MANY_REQUESTS`: wait a minute and try again.

## 3. Responses and errors

A successful response wraps its result in `data`:

```json
{ "data": { … } }
```

An error has an HTTP status and a stable `code` you can branch on. The `message` is plain English and safe to show to your staff:

```json
{
  "error": {
    "code": "POSTCODE_NOT_FOUND",
    "message": "We couldn't find \"XX1 1XX\". Check the postcode or area, e.g. \"SW1A 1AA\" or \"Gulshan 1, Dhaka\"."
  }
}
```

| Status | `code`                                              | What it means                                                                        |
| ------ | --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 400    | `INVALID_PARCEL`, `INVALID_QUOTE`, `INVALID_STATUS` | A field is missing or wrong. The message names the field, e.g. `weightGrams: …`.     |
| 400    | `BAD_JSON`                                          | The body isn't valid JSON.                                                           |
| 400    | `INVALID_MESSAGE`, `INVALID_AFTER`                  | Chat input is invalid, or `after` is not a message ID.                               |
| 401    | `CREDENTIALS_MISSING`                               | The Client ID or Client Secret wasn't sent.                                          |
| 401    | `CREDENTIALS_INVALID`                               | The Client ID or Client Secret is wrong, or the credentials were revoked.            |
| 403    | `API_ACCESS_SUSPENDED`                              | Parcelo suspended the account. Contact Parcelo.                                      |
| 403    | `TEST_MODE_ONLY`                                    | That endpoint only works with test credentials.                                      |
| 404    | `NOT_FOUND`                                         | No such parcel for these credentials.                                                |
| 409    | `CONFLICT`                                          | Too late: the rider has already collected the parcel, or it has no next step.        |
| 409    | `CHAT_CLOSED`                                       | Chat requires an assigned rider and an unfinished parcel.                            |
| 422    | `POSTCODE_NOT_FOUND`                                | Parcelo couldn't find that postcode or area.                                         |
| 422    | `TOO_FAR`                                           | Pickup and drop-off are more than 50 km apart. Same-day delivery is within one city. |
| 429    | `TOO_MANY_REQUESTS`                                 | Rate limit reached.                                                                  |
| 429    | `TOO_MANY_MESSAGES`                                 | More than 30 partner messages for this parcel in one minute.                         |
| 503    | `GEOCODER_DOWN`, `GEOCODER_BUSY`                    | Address lookup is briefly unavailable. Retry in a few seconds.                       |
| 500    | `INTERNAL`                                          | Something went wrong at Parcelo. Retry later.                                        |

Retry `429`, `503` and `500`, waiting longer each time. Don't retry other `4xx` errors: fix the request instead.

## 4. The parcel object

```json
{
  "id": "1c3b6f9e-2a7d-4e0b-9d1e-7f4a2b8c9d10",
  "trackingCode": "PCL-78BSV2",
  "externalRef": "FOODLI-1001",
  "test": false,
  "status": "ASSIGNED",
  "parcelType": "SMALL",
  "weightGrams": 800,
  "note": "Hot food, keep upright",
  "pickup": {
    "name": "Foodli Kitchen",
    "phone": "07700 900010",
    "address": "1 Strand, London",
    "postcode": "WC2N 5DN",
    "lat": 51.508,
    "lng": -0.128
  },
  "drop": {
    "name": "Sam Diner",
    "phone": "07700 900020",
    "address": "2 Shoreditch High St",
    "postcode": "E1 6AN",
    "lat": 51.5265,
    "lng": -0.0789
  },
  "distanceKm": 4.8,
  "deliveryChargePence": 0,
  "codPence": 0,
  "deliveryOtp": "1383",
  "rider": { "name": "Rob Rider", "phone": "07700 900111", "image": null },
  "trackingUrl": "https://www.parcelo.uk/track?code=PCL-78BSV2",
  "createdAt": "2026-12-20T12:00:00.000Z",
  "assignedAt": "2026-12-20T12:00:41.000Z",
  "pickedUpAt": null,
  "inTransitAt": null,
  "deliveredAt": null,
  "cancelledAt": null
}
```

| Field                             | Notes                                                                                                                                                                            |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trackingCode`                    | Parcelo's reference: `PCL-` followed by 6 characters.                                                                                                                            |
| `externalRef`                     | Your own order number, if you sent one.                                                                                                                                          |
| `test`                            | `true` for a sandbox parcel booked with test credentials. No rider is ever sent.                                                                                                 |
| `status`                          | See the statuses below.                                                                                                                                                          |
| `deliveryOtp`                     | A 4-digit **delivery code**. Give it to your customer (the receiver). The rider can't finish the delivery without it, so the parcel can't be marked delivered at the wrong door. |
| `rider`                           | `null` until a rider accepts. The rider's `phone` is shown only while the job is active.                                                                                         |
| `distanceKm`                      | Estimated road distance.                                                                                                                                                         |
| `deliveryChargePence`, `codPence` | Money is always in whole pence. `150` is £1.50.                                                                                                                                  |
| `trackingUrl`                     | A public page your customer can open to follow the delivery. It shows no phone numbers or addresses.                                                                             |
| `pickup.lat/lng`, `drop.lat/lng`  | Where Parcelo placed each address.                                                                                                                                               |
| Times                             | ISO 8601, UTC. `null` until that step happens.                                                                                                                                   |

### Statuses

A status only moves forward:

```
PENDING ──> ASSIGNED ──> PICKED_UP ──> IN_TRANSIT ──> DELIVERED
   │            │
   └──> CANCELLED <──┘
```

| `status`     | Meaning                                            | Can you cancel? |
| ------------ | -------------------------------------------------- | --------------- |
| `PENDING`    | Booked. Parcelo is finding the nearest free rider. | Yes             |
| `ASSIGNED`   | A rider accepted and is going to the pickup.       | Yes             |
| `PICKED_UP`  | The rider has collected it.                        | No              |
| `IN_TRANSIT` | On the way to the receiver.                        | No              |
| `DELIVERED`  | Delivered: the receiver gave the delivery code.    | No              |
| `CANCELLED`  | Cancelled by you or by Parcelo.                    | No              |

If no rider accepts within about 10 minutes, Parcelo staff are alerted and can assign a rider by hand. The parcel stays `PENDING` until then.

## 5. Endpoints

| Method | Path                      | What it does                                                    |
| ------ | ------------------------- | --------------------------------------------------------------- |
| `GET`  | `/me`                     | Checks your credentials and says which mode they're in.         |
| `POST` | `/quote`                  | Gets the price and distance before booking.                     |
| `POST` | `/parcels`                | Books a delivery.                                               |
| `GET`  | `/parcels`                | Lists your parcels, newest first.                               |
| `GET`  | `/parcels/{ref}`          | Gets one parcel.                                                |
| `POST` | `/parcels/{ref}/cancel`   | Cancels a parcel.                                               |
| `POST` | `/parcels/{ref}/simulate` | Test credentials only: moves a sandbox parcel to its next step. |
| `GET`  | `/parcels/{ref}/messages` | Reads the parcel's chat with its rider.                         |
| `POST` | `/parcels/{ref}/messages` | Writes to the rider as your customer or your pickup side.       |

`{ref}` is either the tracking code (`PCL-78BSV2`) or your own `externalRef` (`FOODLI-1001`).

The examples below set the two headers from environment variables:

```bash
export PARCELO_CLIENT_ID=pc_test_…        # your test Client ID
export PARCELO_CLIENT_SECRET=pcs_test_…   # your test Client Secret
```

### `POST /quote`

Gets the price and distance for a trip without booking anything.

```bash
curl -X POST https://www.parcelo.uk/api/partner/v1/quote \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{ "pickupPostcode": "WC2N 5DN", "dropPostcode": "E1 6AN", "parcelType": "SMALL" }'
```

```json
{ "data": { "distanceKm": 4.8, "deliveryChargePence": 0, "free": true } }
```

`free` is `true` while Parcelo runs free delivery.

### `POST /parcels`

Books a delivery. With live credentials, Parcelo starts looking for a rider at once.

| Field             | Type    | Required    | Rules                                                                                                                |
| ----------------- | ------- | ----------- | -------------------------------------------------------------------------------------------------------------------- |
| `externalRef`     | string  | Recommended | Your order number. 1–100 characters: letters, digits and `- _ . : # /`. Makes the request safe to retry (see below). |
| `pickup.name`     | string  | Yes         | 2–80 characters. Who hands the parcel over, e.g. your restaurant.                                                    |
| `pickup.phone`    | string  | Yes         | A phone number, e.g. `07700 900123` or `+447700900123`.                                                              |
| `pickup.address`  | string  | Yes         | 5–200 characters. Full street address.                                                                               |
| `pickup.postcode` | string  | Yes         | A UK postcode (`SW1A 1AA`) or an area (`Gulshan 1, Dhaka`). 2–80 characters.                                         |
| `drop.name`       | string  | Yes         | The receiver's name.                                                                                                 |
| `drop.phone`      | string  | Yes         | The receiver's phone. The rider may call it.                                                                         |
| `drop.address`    | string  | Yes         | Full street address, with flat or floor.                                                                             |
| `drop.postcode`   | string  | Yes         | As for `pickup.postcode`.                                                                                            |
| `parcelType`      | string  | Yes         | `DOCUMENT`, `SMALL`, `MEDIUM` or `FRAGILE`. Use `SMALL` for a normal food order.                                     |
| `weightGrams`     | integer | Yes         | 1–25000 (25 kg at most).                                                                                             |
| `note`            | string  | No          | Up to 500 characters, shown to the rider, e.g. `"Hot food, keep upright. Ring flat 4."`                              |
| `codPence`        | integer | No          | Cash for the rider to collect from the receiver, in pence. 0–50000 (£500 at most). Default 0.                        |

```bash
curl -X POST https://www.parcelo.uk/api/partner/v1/parcels \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "externalRef": "FOODLI-1001",
    "pickup": { "name": "Foodli Kitchen", "phone": "07700 900010", "address": "1 Strand, London", "postcode": "WC2N 5DN" },
    "drop":   { "name": "Sam Diner", "phone": "07700 900020", "address": "Flat 4, 2 Shoreditch High St", "postcode": "E1 6AN" },
    "parcelType": "SMALL",
    "weightGrams": 800,
    "note": "Hot food, keep upright"
  }'
```

The response is **`201 Created`** with the [parcel](#4-the-parcel-object): status `PENDING`, its `trackingCode`, `deliveryOtp` and `trackingUrl`.

#### Safe retries with `externalRef`

Parcelo books each `externalRef` once per account and mode. If you send the same `externalRef` again, for example after a timeout, nothing new is booked. The answer is **`200 OK`** with the parcel already booked. This holds even when two requests arrive at the same moment.

So when a booking request times out, send the exact same request again. Without an `externalRef`, every request books a new parcel. Test and live are separate: the same order number can exist once in each.

### `GET /parcels`

Lists your parcels, newest first. Test credentials list only sandbox parcels; live credentials only real ones.

| Query    | Notes                                                            |
| -------- | ---------------------------------------------------------------- |
| `status` | Optional. Only parcels with this status, e.g. `?status=PENDING`. |
| `limit`  | 1–100. Default 20.                                               |

```bash
curl "https://www.parcelo.uk/api/partner/v1/parcels?status=IN_TRANSIT&limit=50" \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET"
```

```json
{ "data": [ { …parcel… }, { …parcel… } ] }
```

### `GET /parcels/{ref}`

Gets one parcel, by tracking code or by your `externalRef`.

```bash
curl https://www.parcelo.uk/api/partner/v1/parcels/FOODLI-1001 \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET"
```

You only ever see your own account's parcels, in the mode of your credentials. Any other reference answers `404`.

### `POST /parcels/{ref}/cancel`

Cancels a parcel while it is `PENDING` or `ASSIGNED`. After the rider has collected it, the answer is `409 CONFLICT`.

```bash
curl -X POST https://www.parcelo.uk/api/partner/v1/parcels/FOODLI-1001/cancel \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{ "reason": "Customer cancelled the order" }'
```

`reason` is optional, up to 200 characters. The response is the parcel with status `CANCELLED`. If a rider was assigned, they are told and freed for the next job.

### `POST /parcels/{ref}/simulate`

**Test credentials only.** Moves a sandbox parcel forward as if a rider were doing the job, so you can test your webhook handling. A pretend "Test Rider" takes it.

- With no body, it moves one step: `PENDING` → `ASSIGNED` → `PICKED_UP` → `IN_TRANSIT` → `DELIVERED`.
- With `{ "status": "DELIVERED" }` (or any later step), it goes straight there, passing through each step in between. Each step sends its own webhook, in order.

```bash
curl -X POST https://www.parcelo.uk/api/partner/v1/parcels/FOODLI-1001/simulate \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{ "status": "DELIVERED" }'
```

The response is the parcel at its new status. With live credentials the answer is `403 TEST_MODE_ONLY`: live parcels move only when a real rider does.

### `GET /parcels/{ref}/messages`

Reads the parcel's rider conversation, oldest first. Use `after` with a message `id` to fetch messages added since that message. Like parcel lookups, this is limited to parcels booked by these credentials and their test/live mode.

```bash
curl "https://www.parcelo.uk/api/partner/v1/parcels/FOODLI-1001/messages?after=65f00a9c8a12345678901234" \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET"
```

```json
{
  "data": [
    {
      "id": "65f00a9c8a12345678901235",
      "trackingCode": "PCL-7F3K92",
      "externalRef": "FOODLI-1001",
      "from": "sender",
      "name": "Nani's Kitchen",
      "body": "Please call on arrival",
      "at": "2026-12-20T12:01:00.000Z"
    }
  ]
}
```

`from` is `customer` (the receiver), `sender` (the pickup side), `rider`, or `staff`. Message objects contain no internal user IDs. Up to 500 messages are returned; an `after` that isn't a message `id` answers `400 INVALID_AFTER`.

### `POST /parcels/{ref}/messages`

Sends a message into the parcel's existing rider chat. The message appears live in the rider app. `customer` identifies the receiver's side; `sender` identifies the pickup side, such as a kitchen. `name` is the display name shown to the rider.

```bash
curl -X POST https://www.parcelo.uk/api/partner/v1/parcels/FOODLI-1001/messages \
  -H "X-Client-Id: $PARCELO_CLIENT_ID" \
  -H "X-Client-Secret: $PARCELO_CLIENT_SECRET" \
  -H "Content-Type: application/json" \
  -d '{ "body": "Please call on arrival", "from": "sender", "name": "Nani\u0027s Kitchen" }'
```

| Field  | Type   | Required | Rules                                                                                                        |
| ------ | ------ | -------- | ------------------------------------------------------------------------------------------------------------ |
| `body` | string | Yes      | The message. Trimmed, then 1–1000 characters.                                                                |
| `from` | string | Yes      | `customer` (the person receiving the parcel) or `sender` (the pickup side).                                  |
| `name` | string | Yes      | 1–60 characters. Shown to the rider, e.g. `Ayesha` or `Nani's Kitchen`, with a "Customer" or "Pickup" label. |

The response is **`201 Created`** with a `data` message containing `id`, `trackingCode`, `externalRef`, `from`, `name`, `body`, and ISO `at`. A wrong field answers `400 INVALID_MESSAGE`, and the message names the field, e.g. `name: …`.

Chat is open only while a rider is assigned and the parcel is unfinished. Messages are trimmed and must contain 1–1000 characters. Each parcel allows 30 partner messages per minute. Test parcels open chat after `/simulate` assigns the Test Rider; that rider sends a canned reply so the full round trip can be tested.

## 6. Sandbox (test mode)

Test credentials (`pc_test_…` and `pcs_test_…`) work exactly like live ones, with the same endpoints, errors and webhooks, except that:

- **No rider is ever sent.** Sandbox parcels are never offered to riders and never appear on Parcelo's site, admin board or reports.
- **They are kept apart from live data.** Test credentials see only sandbox parcels, and live credentials only real ones.
- **You can move them yourself** with [`/simulate`](#post-parcelsrefsimulate), to test every status and webhook.
- Every sandbox parcel has `"test": true`, and every response has a `Parcelo-Mode: test` header.

Build and test against the sandbox. When everything works, swap in your live Client ID and Secret. Nothing else changes.

## 7. Webhooks

If your credentials have a webhook URL, Parcelo sends your server a `POST` when one of your parcels changes status or receives a rider/staff chat message. Statuses are `ASSIGNED`, `PICKED_UP`, `IN_TRANSIT`, `DELIVERED` and `CANCELLED`, including a cancel you made yourself. Partner-authored chat messages and bookings aren't sent: you already get those in the API response. For Foodli, configure `https://www.foodli.uk/api/v1/webhooks/parcelo`.

- The URL must be `https://`.
- Test and live credentials each have their own webhook URL and signing secret.
- To set or change the URL, ask Parcelo. Staff can change it without issuing new credentials.

### The request

```http
POST /webhooks/parcelo HTTP/1.1
Content-Type: application/json
User-Agent: Parcelo-Webhooks/1.0
Parcelo-Event-Id: evt_5b0f3c1e-8a52-4f0c-9d37-2c9e1a7b6f44
Parcelo-Signature: t=1766232041,v1=3f1c…e9a2
```

```json
{
  "id": "evt_5b0f3c1e-8a52-4f0c-9d37-2c9e1a7b6f44",
  "type": "parcel.status_changed",
  "createdAt": "2026-12-20T12:00:41.512Z",
  "data": {
    "previousStatus": "PENDING",
    "parcel": { …the full parcel object, with "status": "ASSIGNED" and the rider… }
  }
}
```

Rider and staff chat events use `parcel.message_created`:

```json
{
  "id": "evt_f40f1ddd-4e14-4fc1-9aca-f0a7f36b4f11",
  "type": "parcel.message_created",
  "createdAt": "2026-12-20T12:02:00.000Z",
  "data": {
    "message": {
      "id": "65f00a9c8a12345678901236",
      "trackingCode": "PCL-7F3K92",
      "externalRef": "FOODLI-1001",
      "from": "rider",
      "name": "Test Rider",
      "body": "Got it, thanks! (Automatic reply from the sandbox rider.)",
      "at": "2026-12-20T12:02:00.000Z"
    },
    "parcel": { …the full parcel object, as in parcel.status_changed… }
  }
}
```

Answer with any **2xx** status within **8 seconds**. Do the slow work after you answer, for example by putting the event in a queue.

### Retries

If your server doesn't answer, or answers with a non-2xx status, Parcelo tries again after **10 seconds, 1 minute and 5 minutes**, then gives up. So:

- **Expect duplicates.** Use `Parcelo-Event-Id` (the same as `id` in the body) to ignore an event you've already handled.
- **Expect events out of order.** Use the parcel's `status` and its times, not the order of arrival.
- **Don't rely on webhooks alone.** If an update is missing, `GET /parcels/{ref}` always returns the current state.

### Checking the signature

Every webhook is signed with your webhook signing secret (`whsec_…`), so nobody else can fake one. The header looks like this:

```
Parcelo-Signature: t=<unix seconds>,v1=<hex>
```

where `hex = HMAC-SHA256(secret, t + "." + rawBody)`.

To check it:

1. Read the **raw** request body, exactly as received. Don't parse it and re-serialise it.
2. Compute the HMAC of `t + "." + rawBody` with your signing secret.
3. Compare it with `v1` using a constant-time comparison.
4. Reject the webhook if `t` is more than 5 minutes old, so an old one can't be replayed.

**Node.js (Express)**

```js
import crypto from "node:crypto";
import express from "express";

const app = express();
const SECRET = process.env.PARCELO_WEBHOOK_SECRET; // whsec_…

// express.raw keeps the exact bytes the signature was made over.
app.post("/webhooks/parcelo", express.raw({ type: "application/json" }), (req, res) => {
  const header = req.get("parcelo-signature") ?? "";
  const t = header.match(/t=(\d+)/)?.[1];
  const v1 = header.match(/v1=([a-f0-9]+)/)?.[1];
  if (!t || !v1) return res.status(400).end();

  const expected = crypto
    .createHmac("sha256", SECRET)
    .update(`${t}.${req.body.toString("utf8")}`)
    .digest("hex");
  const valid =
    expected.length === v1.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(v1));
  const fresh = Math.abs(Date.now() / 1000 - Number(t)) < 300;
  if (!valid || !fresh) return res.status(400).end();

  const event = JSON.parse(req.body.toString("utf8"));
  res.status(200).end(); // answer first, then do the work

  // e.g. update your order: event.data.parcel.externalRef -> event.data.parcel.status
});
```

**PHP (Laravel or plain PHP)**

```php
<?php
$secret = getenv('PARCELO_WEBHOOK_SECRET'); // whsec_…
$raw = file_get_contents('php://input');
$header = $_SERVER['HTTP_PARCELO_SIGNATURE'] ?? '';

preg_match('/t=(\d+)/', $header, $t);
preg_match('/v1=([a-f0-9]+)/', $header, $v1);
if (!$t || !$v1) { http_response_code(400); exit; }

$expected = hash_hmac('sha256', $t[1] . '.' . $raw, $secret);
if (!hash_equals($expected, $v1[1]) || abs(time() - (int) $t[1]) > 300) {
    http_response_code(400);
    exit;
}

$event = json_decode($raw, true);
http_response_code(200);
// e.g. update the order: $event['data']['parcel']['externalRef'], ['status']
```

## 8. A full order flow

Here is how a site like Foodli would use the API:

1. **At checkout (optional):** call `POST /quote` to show the delivery price and distance. If it answers `TOO_FAR`, don't offer Parcelo delivery for that address.
2. **When the order is paid:** call `POST /parcels` with `externalRef` set to your order number. Save the `trackingCode`, `deliveryOtp` and `trackingUrl` on your order.
3. **Tell your customer:** show or send them the `trackingUrl` and the `deliveryOtp`, for example: "Your delivery code is 1383. Give it to the rider when your food arrives."
4. **As webhooks arrive**, update the order:
   - `ASSIGNED`: "Rider {rider.name} is on the way to the restaurant." Show their phone if you like.
   - `PICKED_UP` / `IN_TRANSIT`: "Your order is on the way."
   - `DELIVERED`: mark the order complete.
   - `CANCELLED`: refund or rebook.
5. **If the customer cancels** before the rider collects the order, call `POST /parcels/{ref}/cancel`.
6. **As a safety net**, poll `GET /parcels?status=PENDING` and the other active statuses every few minutes for orders that haven't changed in a while.

## 9. Go-live checklist

- [ ] The whole flow works in the sandbox, including every status with `/simulate`.
- [ ] Your live Client ID, Client Secret and webhook signing secret are in server-side environment variables, not in code, Git or the browser.
- [ ] Every booking sends an `externalRef`, and a timed-out booking is retried with the same body.
- [ ] Your webhook endpoint checks the signature and the timestamp, answers 2xx within 8 seconds, and ignores duplicate event IDs.
- [ ] Your customer gets the delivery code (`deliveryOtp`) and the tracking link.
- [ ] `429`, `500` and `503` are retried with a growing delay. Other `4xx` errors are logged and shown to your staff.
- [ ] Phone numbers and full addresses (with flat or floor) are sent, so the rider can find the receiver.

Questions, a lost secret, live credentials or a new webhook URL: contact Parcelo.
