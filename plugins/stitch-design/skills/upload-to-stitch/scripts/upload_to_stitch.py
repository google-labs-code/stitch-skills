#!/usr/bin/env python3
r"""Upload an image, HTML, or Markdown file to a Stitch project via BatchCreateScreens.

WHY THIS SCRIPT EXISTS:
    The AI model cannot upload files via the MCP tool directly because MCP tool
    call arguments are part of the model's *output*. The model must re-emit the
    entire base64-encoded file as generated text, but its output token limit
    (~16K tokens) is far smaller than a typical file's base64 encoding (e.g.
    a 53KB PNG becomes ~71K chars of base64). The output gets truncated
    mid-string, producing a corrupted payload that the API rejects.

    This script bypasses the model entirely — it reads the file, encodes it
    in-process, and sends the full payload directly over HTTP with no token
    limits.

SUPPORTED FILE TYPES:
    - Images: .png, .jpg, .jpeg, .webp
    - HTML: .html, .htm
    - Markdown: .md

Usage:
    python3 upload_to_stitch.py \
        --project-id <PROJECT_ID> \
        --file-path <PATH_TO_FILE> \
        [--api-url <STITCH_API_BASE_URL>] \
        [--api-key <API_KEY>] \
        [--title <SCREEN_TITLE>] \
        [--generated-by <GENERATED_BY>] \
        [--create-screen-instances]
"""

import argparse
import base64
import json
import os
import pathlib
import re
import sys
from typing import Any
import urllib.error
import urllib.parse
import urllib.request

try:
  import ssl
  import certifi
  # SKILL.md documents SSL_CERT_FILE for custom/corporate CA bundles; it
  # must win over certifi, which used to be picked unconditionally here.
  _SSL_CONTEXT = ssl.create_default_context(
      cafile=os.environ.get("SSL_CERT_FILE") or certifi.where())
except ImportError:
  _SSL_CONTEXT = None


# Maps file extensions to MIME types.
_MIME_TYPES = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".html": "text/html",
    ".htm": "text/html",
    ".md": "text/markdown",
}


def encode_file(path: pathlib.Path) -> str:
  """Read and base64-encode a file."""
  with open(path, "rb") as f:
    return base64.b64encode(f.read()).decode("utf-8")


_ALLOWED_API_HOSTS_RE = re.compile(
    r"^(?:[a-z0-9-]+\.)*stitch\.googleapis\.com$"
    r"|^[a-z0-9-]+-stitch\.sandbox\.googleapis\.com$"
)
_PROJECT_ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")


def _normalize_project_id(project_id: str) -> str:
  """Return the bare project id, stripping an optional 'projects/' prefix.

  list_projects returns resource names like 'projects/12345', but the
  BatchCreateScreens URL and parent need the bare id; passing the resource
  name through duplicated the prefix.
  """
  normalized = project_id.removeprefix("projects/")
  if not normalized:
    print("Error: --project-id must not be empty.")
    sys.exit(1)
  # The id is interpolated into the request path, so anything outside this set
  # ("/", "?", "#", "..", "%", spaces) could redirect the authenticated request
  # to a different API path or query.
  if not _PROJECT_ID_RE.fullmatch(normalized):
    print(
        f"Error: Invalid --project-id {project_id!r}: only letters, digits,"
        " '_' and '-' are allowed (optionally prefixed with 'projects/')."
    )
    sys.exit(1)
  return normalized


def _normalize_api_url(api_url: str) -> str:
  """Validate and normalize the Stitch API base URL.

  Enforces https:// and an expected Stitch API host so X-Goog-Api-Key cannot
  be sent over cleartext HTTP or to an arbitrary server, and strips a trailing
  '/mcp', '/mcp/v1', or '/mcp/v2' segment when an MCP endpoint URL (e.g.
  https://stitch.googleapis.com/mcp/v2) is supplied.
  """
  parsed = urllib.parse.urlsplit(api_url.strip())
  if parsed.scheme.lower() != "https":
    print(f"Error: Invalid --api-url {api_url!r}: must use https://.")
    sys.exit(1)
  if parsed.username or parsed.password:
    print("Error: Invalid --api-url: must not contain credentials.")
    sys.exit(1)
  hostname = (parsed.hostname or "").lower()
  if not _ALLOWED_API_HOSTS_RE.fullmatch(hostname):
    print(
        f"Error: Invalid --api-url host '{hostname}': not an allowed Stitch API"
        " host (expected stitch.googleapis.com)."
    )
    sys.exit(1)
  if parsed.query or parsed.fragment:
    print(
        "Error: Invalid --api-url: must not include query parameters or"
        " fragments."
    )
    sys.exit(1)
  clean_path = parsed.path.rstrip("/")
  if clean_path in ("/mcp", "/mcp/v1", "/mcp/v2"):
    clean_path = ""
  elif clean_path:
    print(
        f"Error: Invalid --api-url: unexpected path '{parsed.path}'"
        " (expected base URL or '/mcp', '/mcp/v1', '/mcp/v2')."
    )
    sys.exit(1)
  try:
    port = f":{parsed.port}" if parsed.port else ""
  except ValueError:
    print(f"Error: Invalid --api-url: invalid port in '{api_url}'.")
    sys.exit(1)
  return f"https://{hostname}{port}"


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
  """Refuse redirects.

  urllib's default redirect handling re-sends the original request headers,
  including X-Goog-Api-Key, to whatever host the Location header names.
  The Stitch API does not redirect batchCreate, so any redirect is treated
  as an error instead of forwarding the credential.
  """

  def redirect_request(self, req, fp, code, msg, headers, newurl):
    raise urllib.error.HTTPError(
        req.full_url,
        code,
        f"Refusing to follow redirect to {newurl} (would forward API key)",
        headers,
        fp,
    )


def _safe_urlopen(req, timeout=120, context=None):
  """urlopen equivalent that never follows redirects."""
  handlers = [_NoRedirectHandler()]
  if context is not None:
    handlers.append(urllib.request.HTTPSHandler(context=context))
  return urllib.request.build_opener(*handlers).open(req, timeout=timeout)


def call_batch_create_screens(
    api_url: str,
    api_key: str,
    project_id: str,
    requests: list[dict[str, Any]],
    create_screen_instances: bool = False,
    urlopen: Any = _safe_urlopen,
) -> dict[str, Any]:
  """Call BatchCreateScreens REST API directly.

  Endpoint: POST /v1/{parent=projects/*}/screens:batchCreate

  Args:
    api_url: Base URL of the Stitch API (e.g. https://stitch.googleapis.com).
    api_key: API key for authentication.
    project_id: The Stitch project ID.
    requests: List of CreateScreenRequest dicts, each containing a screen.
    create_screen_instances: Whether to create screen instances for display.
    urlopen: The urlopen function to use (for testing).

  Returns:
    Parsed JSON response dict.
  """
  project_id = _normalize_project_id(project_id)
  base_api_url = _normalize_api_url(api_url)
  url = f"{base_api_url}/v1/projects/{project_id}/screens:batchCreate"

  payload = {
      "parent": f"projects/{project_id}",
      "requests": requests,
      "createScreenInstances": create_screen_instances,
  }

  data = json.dumps(payload).encode("utf-8")
  req = urllib.request.Request(
      url,
      data=data,
      headers={
          "Content-Type": "application/json",
          "X-Goog-Api-Key": api_key,
      },
      method="POST",
  )

  try:
    print("Calling urlopen...")
    urlopen_kwargs = {"timeout": 120}
    if _SSL_CONTEXT is not None:
      urlopen_kwargs["context"] = _SSL_CONTEXT
    with urlopen(req, **urlopen_kwargs) as resp:
      print(f"urlopen returned. Status: {resp.getcode()}")
      body = resp.read().decode("utf-8", errors="replace")
      print(f"Response status: {resp.getcode()}")
      print(f"Response body (first 1000 chars): {body[:1000]}")
      if not body:
        print("Error: Empty response body")
        sys.exit(1)
      try:
        return json.loads(body)
      except json.JSONDecodeError:
        print("Error: Response was not valid JSON")
        sys.exit(1)
  except urllib.error.HTTPError as e:
    error_body = e.read().decode("utf-8", errors="replace")
    print(f"HTTP Error {e.code}: {e.reason}")
    print(f"Response: {error_body}")
    sys.exit(1)
  except urllib.error.URLError as e:
    print(f"URL Error: {e.reason}")
    sys.exit(1)


def build_screen_request(
    mime_type: str,
    b64_data: str,
    title: str | None = None,
    generated_by: str | None = None,
) -> dict[str, Any]:
  """Build a CreateScreenRequest dict from a file.

  For images, the file is set as the screenshot.
  For HTML, the file is set as the html_code.

  Args:
    mime_type: The MIME type of the file.
    b64_data: Base64-encoded file content.
    title: Optional title for the screen.
    generated_by: Optional value for the generatedBy field (HTML/markdown only).

  Returns:
    A CreateScreenRequest-shaped dict.
  """
  file_obj = {
      "fileContentBase64": b64_data,
      "mimeType": mime_type,
  }

  if mime_type in ("text/html", "text/markdown"):
    screen = {
        "htmlCode": file_obj,
        "screenType": "DOCUMENT",
        "isCreatedByClient": True,
    }
    if not generated_by:
      if mime_type == "text/markdown":
        generated_by = "UserUploadedDesignMd"
      elif mime_type == "text/html":
        generated_by = "UserUploadedHtml"
    if generated_by:
      screen["generatedBy"] = generated_by
  else:
    screen = {
        "screenshot": file_obj,
        "screenType": "IMAGE",
        "isCreatedByClient": True,
    }

  if title:
    screen["title"] = title

  return {"screen": screen}


def parse_args():
  """Parse command-line arguments."""
  parser = argparse.ArgumentParser(
      description="Upload a file to a Stitch project via BatchCreateScreens."
  )
  parser.add_argument("--project-id", required=True, help="Stitch project ID")
  parser.add_argument(
      "--file-path",
      required=True,
      type=pathlib.Path,
      help=(
          "Path to the file to upload. Supported types:"
          f" {', '.join(sorted(_MIME_TYPES.keys()))}"
      ),
  )
  parser.add_argument(
      "--api-url",
      default="https://stitch.googleapis.com",
      help="Stitch API base URL. Defaults to https://stitch.googleapis.com.",
  )
  parser.add_argument(
      "--api-key",
      required=True,
      help="API key for the Stitch API.",
  )
  parser.add_argument(
      "--title",
      default=None,
      help="Optional title for the created screen",
  )
  parser.add_argument(
      "--generated-by",
      default=None,
      help=(
          "Value for the generatedBy field in the screen proto"
          " (HTML/markdown uploads only)."
      ),
  )
  parser.add_argument(
      "--create-screen-instances",
      dest="create_screen_instances",
      action="store_true",
      default=True,
      help=(
          "Create screen instances for display in the canvas. Defaults to True."
      ),
  )
  parser.add_argument(
      "--no-create-screen-instances",
      dest="create_screen_instances",
      action="store_false",
      help="Do not create screen instances.",
  )
  return parser.parse_args()


def main():
  args = parse_args()

  # Validate the destination before reading the file or sending the key.
  normalized_api_url = _normalize_api_url(args.api_url)
  normalized_project_id = _normalize_project_id(args.project_id)

  file_path = args.file_path
  file_suffix = file_path.suffix.lower()
  mime_type = _MIME_TYPES.get(file_suffix)

  if mime_type is None:
    print(
        f"Error: Unsupported file type '{file_suffix}'. Supported types:"
        f" {', '.join(sorted(_MIME_TYPES.keys()))}"
    )
    sys.exit(1)

  if not file_path.exists():
    print(f"Error: File not found: {file_path}")
    sys.exit(1)

  if not file_path.is_file():
    print(f"Error: Not a file: {file_path}")
    sys.exit(1)

  if args.generated_by and mime_type not in ("text/html", "text/markdown"):
    print("Warning: --generated-by is ignored for image uploads.")

  print(f"File:      {file_path}")
  print(f"MIME type: {mime_type}")

  b64_data = encode_file(file_path)
  print(f"Base64:    {len(b64_data)} chars")

  screen_request = build_screen_request(
      mime_type, b64_data, title=args.title, generated_by=args.generated_by,
  )

  print(f"\nUploading to project: {normalized_project_id}")
  print(f"API URL:   {normalized_api_url}")

  result = call_batch_create_screens(
      api_url=normalized_api_url,
      api_key=args.api_key,
      project_id=normalized_project_id,
      requests=[screen_request],
      create_screen_instances=args.create_screen_instances,
  )

  print("\nResponse:")
  print(json.dumps(result, indent=2))


if __name__ == "__main__":
  main()
