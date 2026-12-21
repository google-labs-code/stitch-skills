#!/bin/bash
# Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

URL=$1
OUTPUT=$2
if [ -z "$URL" ] || [ -z "$OUTPUT" ]; then
  echo "Usage: $0 <url> <output_path>"
  exit 1
fi
case "$URL" in
  https://*) ;;
  *)
    echo "❌ Error: URL must use https://"
    exit 1
    ;;
esac

IS_STITCH_DOWNLOAD=0
CURL_EXTRA=(-L)
case "$URL" in
  https://stitch.googleapis.com/v1/*:download | \
  https://stitch.googleapis.com/v1/*:download\?* | \
  https://staging-stitch.sandbox.googleapis.com/v1/*:download | \
  https://staging-stitch.sandbox.googleapis.com/v1/*:download\?*)
    IS_STITCH_DOWNLOAD=1
    if [ -z "${STITCH_API_KEY:-}" ]; then
      echo "❌ Error: Stitch DownloadFile URLs require authentication. Use the Stitch MCP download_file tool, or set STITCH_API_KEY."
      exit 1
    fi
    # Do not follow redirects when sending X-Goog-Api-Key so the key cannot be forwarded cross-host.
    CURL_EXTRA=(-H "X-Goog-Api-Key: $STITCH_API_KEY")
    ;;
esac

mkdir -p -- "$(dirname -- "$OUTPUT")" || exit 1
if [ -d "$OUTPUT" ]; then
  echo "Error: Output path is a directory."
  exit 1
fi
TEMP_DIR=$(mktemp -d "$(dirname -- "$OUTPUT")/.stitch-download.XXXXXX") || exit 1
TEMP_OUTPUT="$TEMP_DIR/asset"
trap 'rm -f -- "$TEMP_OUTPUT"; rmdir -- "$TEMP_DIR"' EXIT
echo "Initiating high-reliability fetch for Stitch asset..."
if ! curl -f -sS --connect-timeout 10 --compressed --proto '=https' --proto-redir '=https' "${CURL_EXTRA[@]}" -o "$TEMP_OUTPUT" -- "$URL"; then
  echo "❌ Error: Failed to retrieve content. Check credentials, TLS/SNI, or URL expiration."
  exit 1
fi

if [ "$IS_STITCH_DOWNLOAD" -eq 1 ]; then
  if command -v node >/dev/null 2>&1; then
    if ! node -e '
const fs = require("fs");
const p = process.argv[1];
const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
if (typeof parsed.dataString !== "string") {
  throw new Error("Missing dataString in Stitch DownloadFile response");
}
if (parsed.imageMetadata) {
  fs.writeFileSync(p, Buffer.from(parsed.dataString, "base64"));
} else {
  fs.writeFileSync(p, parsed.dataString, "utf8");
}
' "$TEMP_OUTPUT"; then
      echo "❌ Error: Failed to unwrap Stitch DownloadFile JSON payload."
      exit 1
    fi
  elif command -v python3 >/dev/null 2>&1; then
    if ! python3 -c '
import base64, json, sys
p = sys.argv[1]
with open(p, "r", encoding="utf-8") as f:
    parsed = json.load(f)
ds = parsed.get("dataString")
if not isinstance(ds, str):
    raise ValueError("Missing dataString in Stitch DownloadFile response")
if parsed.get("imageMetadata"):
    with open(p, "wb") as f:
        f.write(base64.b64decode(ds))
else:
    with open(p, "w", encoding="utf-8") as f:
        f.write(ds)
' "$TEMP_OUTPUT"; then
      echo "❌ Error: Failed to unwrap Stitch DownloadFile JSON payload."
      exit 1
    fi
  else
    echo "❌ Error: node or python3 is required to unwrap Stitch DownloadFile JSON."
    exit 1
  fi
fi

mv -f -- "$TEMP_OUTPUT" "$OUTPUT" || exit 1

echo "✅ Successfully retrieved asset at: $OUTPUT"
exit 0
