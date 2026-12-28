"""Segurança básica do transporte e autenticação entre serviços."""

import aiohttp
import pytest
from fastapi.testclient import TestClient

from app.factory import create_app
from app.feed_transport import FeedFetchError, validate_url


@pytest.mark.parametrize(
    "url",
    [
        "http://example.org/feed",
        "https://127.0.0.1/feed",
        "https://[::1]/feed",
        "https://169.254.169.254/feed",
        "https://user:pass@example.org/feed",
        "https://example.org:444/feed",
    ],
)
def test_forbidden_origin(url: str) -> None:
    with pytest.raises(FeedFetchError):
        validate_url(url)


def test_redirect_host_cannot_change() -> None:
    with pytest.raises(FeedFetchError):
        validate_url("https://other.example/feed", "example.org")


def test_endpoint_requires_secret() -> None:
    client = TestClient(create_app(raw_env={}))
    result = client.post(
        "/internal/v1/feeds/parse",
        json={
            "sourceId": "s1",
            "url": "https://example.org/feed.xml",
        },
    )
    assert result.status_code == 401


def test_authenticated_private_origin_refused() -> None:
    token = "x" * 32
    client = TestClient(create_app(raw_env={"FEED_SERVICE_TOKEN": token}))
    result = client.post(
        "/internal/v1/feeds/parse",
        headers={
            "X-Orbyze-Internal-Secret": token,
        },
        json={"sourceId": "s1", "url": "https://127.0.0.1/feed"},
    )
    assert result.status_code == 422
    assert result.json()["detail"]["code"] == "ORIGIN_FORBIDDEN"


def test_conditional_response_304(monkeypatch: pytest.MonkeyPatch) -> None:
    import asyncio
    from typing import Any

    import app.feed_transport as transport

    class Response:
        status = 304
        headers: dict[str, str] = {}

        async def __aenter__(self) -> "Response":
            return self

        async def __aexit__(self, *args: object) -> None:
            pass

    class Session:
        def __init__(self, **kwargs: Any) -> None:
            self.connector = kwargs["connector"]

        async def __aenter__(self) -> "Session":
            return self

        async def __aexit__(self, *args: object) -> None:
            await self.connector.close()

        def get(self, url: str, **kwargs: Any) -> Response:
            assert kwargs["allow_redirects"] is False
            assert kwargs["headers"]["If-None-Match"] == '"v1"'
            return Response()

    monkeypatch.setattr(aiohttp, "ClientSession", Session)
    result = asyncio.run(
        transport.fetch_feed(
            transport.ParseRequest(
                sourceId="s1",
                url="https://example.org/feed",
                etag='"v1"',
            )
        )
    )
    assert result.status == "unchanged"
    assert not result.items


def test_timeout_is_transient(monkeypatch: pytest.MonkeyPatch) -> None:
    import asyncio
    from typing import Any

    import app.feed_transport as transport

    class Session:
        def __init__(self, **kwargs: Any) -> None:
            self.connector = kwargs["connector"]

        async def __aenter__(self) -> "Session":
            return self

        async def __aexit__(self, *args: object) -> None:
            await self.connector.close()

        def get(self, url: str, **kwargs: Any) -> None:
            raise TimeoutError

    monkeypatch.setattr(aiohttp, "ClientSession", Session)
    with pytest.raises(transport.FeedFetchError) as exc:
        asyncio.run(
            transport.fetch_feed(
                transport.ParseRequest(
                    sourceId="s1",
                    url="https://example.org/feed",
                )
            )
        )
    assert exc.value.transient
