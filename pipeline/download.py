"""Download the state's spreadsheet and make sure it really is one."""
import http.client
import logging
import time
import urllib.error
import urllib.request
from pathlib import Path

from . import PipelineError

PAGE_URL = "https://www.oregon.gov/odhs/providers-partners/idd/Pages/residential-services-providers.aspx"
FILE_URL = "https://www.oregon.gov/odhs/providers-partners/idd/Documents/vacancy-report.xlsx"

ATTEMPTS = 3
SMALLEST_FILE = 10_000  # bytes. The real file is about 190,000.
XLSX_START = b"PK\x03\x04"  # every .xlsx file starts with these bytes; an error page doesn't

log = logging.getLogger(__name__)


def download(destination: Path, url: str = FILE_URL, wait: float = 5) -> None:
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; oregon-open-beds)"})
    for attempt in range(1, ATTEMPTS + 1):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                content = response.read()
            break
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, ConnectionError) as error:
            log.warning("Download attempt %d of %d failed: %s", attempt, ATTEMPTS, error)
            if attempt == ATTEMPTS:
                raise PipelineError(f"Couldn't download the state's file: {error}") from error
            time.sleep(wait * attempt)

    if not content.startswith(XLSX_START) or len(content) < SMALLEST_FILE:
        raise PipelineError(f"The download isn't a full Excel file ({len(content):,} bytes). "
                            "The state's site may have sent an error page.")
    destination.write_bytes(content)
    log.info("Downloaded %s bytes from %s", f"{len(content):,}", url)
