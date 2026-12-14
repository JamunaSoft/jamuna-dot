# Jamuna Personal AI Assistant (Dot) 1.2.1
Dot is a self-hosted, single-owner WhatsApp assistant from JamunaSoft. It uses a local intent classifier and reviewed replies for Bengali, English and Banglish. The sample course content is specific to EEA. Adapt policy.mjs, intent.mjs and their tests before using it for a different business.

## Try it locally

Use Node.js 24. Run the following commands in a fresh checkout as a normal user.

    npm ci --ignore-scripts
    npm test
    node enhance.mjs

Open http://127.0.0.1:38751/ and choose **Explore sample inbox**. No account is needed for the demo. This launcher generates a local access key at ~/.jamuna-dot/report.key with owner-only permissions. Keep that file private.

To pair locally, stop the demo, then run the following in a private terminal.

    BRIDGE_DATA="$HOME/.jamuna-dot" npm run pair
    node enhance.mjs

After pairing, unlock the local dashboard using the same key. Check previews before considering live mode. The assistant runs independently of ChatGPT. See [Enhance hosting](ENHANCE.md) for the managed worker setup. The systemd instructions below use a separate state directory. Choose one deployment method per account.

Unofficial WhatsApp linked-device pilot for one owner. Test on a separate number. Account restrictions and disconnects remain possible. There is no bulk API, scheduled outreach, public send route, ChatGPT connection or third-party AI inference. WhatsApp receives the actual replies in live mode.

## Reply rules
Preview is the default. Only a fresh incoming direct notification after connection can schedule a reply to the same chat. Dot waits 20 seconds. A newer message supersedes the previous one. The local classifier uses a small set of Bengali, English and Banglish examples with weighted cosine similarity and fixed replies. It can misclassify. No open-ended generation. Try “আসসালামু আলাইকুম”, “EEA course list”, “52nd BCS course fee koto” and “EEA tech support link”. A recent course topic can support a short follow-up for 10 minutes. Other fees and dates need manual review.

Facts checked 14 December 2026 at https://eea.bd/ and https://eea.bd/courses/52nd-bcs-preliminary-long-batch . Price and date expire 16 December 2026 at 00:00 Dhaka. Recheck before live use. After expiry only the course URL is given.

Groups, broadcasts and history do not trigger replies. Unrecognized messages, personal or financial requests and media are left for manual review. Read and answer them in WhatsApp. No automatic approvals. Detected secrets are omitted from the report. Detection is heuristic. One response per chat per minute, 10 total per minute. An observed owner message or a case needing review pauses that chat for 15 minutes. Late sync or alternate IDs may prevent detection. Once transmission begins it cannot be recalled. Unknown outcomes are never automatically retried.

## Before live use
Use a private server with encrypted storage. Do not share session files, QR codes or report keys. Keep /var/lib/jamuna-wa out of web roots and backups. The report keeps at most 300 incoming previews in RAM for up to 24 hours from their timestamps. Restart clears previews. It does not mirror read or delete state. Session files and a SQLite ledger of hashed identifiers and expiry times persist. Expired rows are pruned on incoming events.

After pairing, verify Preview using synthetic incoming messages, group silence and human takeover. Configure the root-owned mode 0600 file /etc/jamuna-dot.env. Replace the sample IDs with both phone and LID identifiers for personal contacts before enabling live. A greeting alone cannot identify family. A correct match requires an ID present in the event.

    DOT_MODE=preview
    DOT_PRIVATE=1000000@s.whatsapp.net,123456789@lid

When authorized, set DOT_MODE=live and restart jamuna-wa. Verify a controlled inbound test and check the report. To pause immediately run sudo touch /var/lib/jamuna-wa/PAUSE. To resume remove only that marker. For full shutdown stop the service and unlink in WhatsApp. Do not run multiple instances against one account. When upgrading stop the old service first, preserve the old release and private state, replace the code and unit only and restart in preview. Roll back by restoring the previous release and unit.

## Ubuntu staging with systemd and Node 24 at /usr/bin/node
Inspect the files. Run npm ci --ignore-scripts, npm test and npm audit in an isolated release directory as an unprivileged user. Copy the reviewed release including node_modules to a fresh /opt/jamuna-wa owned by root, readable by the service user. Confirm port 38751 is free. For first install only, from the release directory as administrator run

    useradd --system --user-group --home-dir /var/lib/jamuna-wa --shell /usr/sbin/nologin jamuna-wa
    install -d -m 700 -o jamuna-wa -g jamuna-wa /var/lib/jamuna-wa
    sudo -u jamuna-wa sh -c 'umask 077; set -C; openssl rand -hex 32 > /var/lib/jamuna-wa/report.key'
    install -m 644 jamuna-wa.service /etc/systemd/system/jamuna-wa.service
    systemctl daemon-reload
    cd /opt/jamuna-wa
    sudo -u jamuna-wa /usr/bin/node main.mjs --pair

Use a private interactive terminal without recording. Scan on your phone under Linked devices. Wait for Linked, then start with systemctl enable --now jamuna-wa. Never run pairing concurrently with the service. Check systemctl is-active jamuna-wa. Verify curl -i http://127.0.0.1:38751/report returns 401. Retrieve report.key only in your private terminal. Use a local SSH tunnel for first verification. Enter the key on the dashboard, verify Connected, then send a harmless test from another account. The key grants full report access. Rotate by replacing it with a fresh 32-byte hex value as the service user and restarting.

## Optional HTTPS
After staging approval, back up the existing vhost. Use the example only on a trusted origin with no untrusted scripts or service workers. Prefer a dedicated private host or VPN. Check for path conflicts. Validate with nginx -t before reload. Confirm https://dot.example.com/personal/ works and /personal/report without a key returns 401. Do not expose the Node port. No credentials in URLs. Only the owner should enter the key. For assistant review, open the report in connected Chrome yourself and request a review. No persistent assistant access.

## Rollback
Unlink the device on the phone. Stop and disable jamuna-wa. Restore the backed-up vhost, validate and reload Nginx. Protect remaining session data until securely retired.
