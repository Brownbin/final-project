# Stellafolk: local Cloudflare verification

These steps run on this computer only. They do not create or deploy a Cloudflare project and do not use the running 4175 SQLite database or an existing Cloudflare database.

## Combined Worker preview

From the repository root in PowerShell, with project dependencies installed:

~~~powershell
$wr = 'node_modules/wrangler/bin/wrangler.js'
$cfg = 'wrangler.worker-local.jsonc'
$scratch = Join-Path ([IO.Path]::GetTempPath()) ('stella-cf-' + [Guid]::NewGuid().ToString('N'))

node scripts/build-pages.mjs --worker
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }

foreach ($sql in @(
  'cloudflare/schema.sql',
  'cloudflare/daily-challenge-migration.sql',
  'cloudflare/flight-ranks-migration.sql'
) ) {
  node $wr d1 execute DB --config $cfg --local --persist-to $scratch --file $sql
  if ($LASTEXITCODE -ne 0) { throw "Local D1 failed: $sql" }
}

node $wr dev --config $cfg --local --persist-to $scratch --port 8791
~~~

Keep that window running. In another terminal:

~~~powershell
node tests/cloudflare-site-smoke.mjs http://127.0.0.1:8791
~~~

Open http://127.0.0.1:8791/?enter=1#games to try the Lobby. Register disposable accounts only. In separate browser profiles use the same room code to verify both ships join, ready and agree on the result. The flight mode selector and solo route must remain distinct; the solo result opens the time leaderboard. Verify Daily Challenge with a disposable account and as a guest. No sign-in is needed for the read-only smoke check.

## Limits of this check

The local emulator verifies routing, the asset bundle, database bindings and browser behavior. It does not verify reachability from different real networks. A public test deployment is a separate operation. Existing project domains and database bindings are not modified by these steps.

The production Stellafolk Pages deployment routes flight PK to a separate Worker via a service binding; Durable Object classes are not provisioned directly inside a Pages project. These local-only Wrangler configurations and dummy database IDs are not production configuration.


## Native Pages + private PK service (also local)

Run node scripts/build-pages.mjs to produce the Pages asset bundle. Use an isolated scratch checkout (copy the source files, functions, cloudflare modules, dependencies and dist as needed). Copy wrangler.pages-parity-local.jsonc into that checkout as wrangler.jsonc; the Pages CLI uses that literal filename for local development.

1. In a separate terminal, run the private service with Wrangler dev, using wrangler.flight-pk-service-local.jsonc, --local, loopback port 8795 and a fresh --persist-to directory.
2. In the scratch checkout initialize a separate local D1 with the same three SQL files above. Start Wrangler Pages dev for dist on loopback port 8796, using the directory that holds this scratch D1 for --persist-to. Check that the startup output says the local FLIGHT_PK binding is connected.
3. Check /ring-transit/, /ring-transit/solo, /api/ring-transit/leaderboard and the /ring-transit/api/duel room flow. Do not use the existing deployed Pages configuration or its database during this check.
