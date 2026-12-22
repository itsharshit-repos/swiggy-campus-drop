from urllib.parse import urlparse

from app.core.config import settings

ALLOWED_MCP_HOST = "mcp.swiggy.com"
ALLOWED_FOOD_ENDPOINT = "https://mcp.swiggy.com/food"

# Prototype mode: strictly read-only discovery tools; all cart/order/payment tools are blocked.
READ_ONLY_FOOD_TOOLS: frozenset[str] = frozenset(
    {
        "search_restaurants",
        "get_restaurant_menu",
    }
)


class McpSecurityError(Exception):
    """Raised when an MCP endpoint or tool call violates prototype security policy."""


def validate_mcp_endpoint(url: str) -> str:
    """Reject non-HTTPS URLs or any host outside the allowlisted Swiggy MCP endpoint."""
    parsed = urlparse(url.strip())
    if parsed.scheme != "https" or parsed.hostname != ALLOWED_MCP_HOST:
        raise McpSecurityError(
            f"Blocked non-allowlisted MCP endpoint: '{url}'. "
            f"Only '{ALLOWED_FOOD_ENDPOINT}' is permitted."
        )
    if parsed.path.rstrip("/") != "/food":
        raise McpSecurityError(
            f"Blocked unexpected MCP path '{parsed.path}'. Expected '/food'."
        )
    return ALLOWED_FOOD_ENDPOINT


def assert_tool_allowed(tool_name: str) -> None:
    """Enforce read-only tool allowlist; never allow autonomous write or ordering tools."""
    if not settings.swiggy_mcp_enabled:
        raise McpSecurityError(
            "Swiggy Food MCP integration is disabled in prototype mode "
            "(SWIGGY_MCP_ENABLED=false). Using synthetic seed catalog."
        )

    normalized = tool_name.strip()
    if normalized not in READ_ONLY_FOOD_TOOLS:
        raise McpSecurityError(
            f"Tool '{normalized}' is not in the read-only allowlist. "
            "Cart mutation, order placement, and payment tools are disabled."
        )


def sanitize_untrusted_catalog_text(raw_text: str, max_length: int = 240) -> str:
    """Strip control characters and bound length for untrusted external menu/restaurant text."""
    cleaned = "".join(ch if ch.isprintable() else " " for ch in raw_text)
    collapsed = " ".join(cleaned.split())
    return collapsed[:max_length]