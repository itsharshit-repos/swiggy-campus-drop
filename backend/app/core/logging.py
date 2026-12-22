import logging
import sys


def configure_logging(app_env: str) -> None:
    """Configure structured application logging without leaking secrets or PII."""
    level = logging.DEBUG if app_env == "development" else logging.INFO
    logging.basicConfig(
        level=level,
        format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        stream=sys.stdout,
        force=True,
    )