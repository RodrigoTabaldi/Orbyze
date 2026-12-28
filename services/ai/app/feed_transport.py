"""Transporte restrito para feeds: DNS público fixado e redireções controladas."""

from __future__ import annotations

import asyncio
import ipaddress
import socket
from urllib.parse import urljoin, urlsplit

import aiohttp
from aiohttp.abc import AbstractResolver, ResolveResult
from aiohttp.resolver import DefaultResolver
from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel, Field

from app.feeds import MAX_BODY_BYTES, FeedDocumentError, FeedParseResult, parse_feed

router = APIRouter()


class ParseRequest(BaseModel):
    sourceId: str = Field(min_length=1, max_length=200)
    url: str = Field(min_length=1, max_length=4096)
    etag: str | None = Field(default=None, max_length=1024)
    lastModified: str | None = Field(default=None, max_length=1024)


def validate_url(url: str, approved_host: str | None = None) -> str:
    try:
        parts = urlsplit(url)
        host = parts.hostname
        port = parts.port
        if (
            parts.scheme != "https"
            or not host
            or parts.username is not None
            or parts.password is not None
            or port not in (None, 443)
        ):
            raise ValueError
        host = host.encode("idna").decode("ascii").lower().rstrip(".")
        if not host or (approved_host is not None and host != approved_host):
            raise ValueError
        try:
            address = ipaddress.ip_address(host)
        except ValueError:
            pass
        else:
            if not address.is_global:
                raise ValueError
        return host
    except (ValueError, UnicodeError) as exc:
        raise FeedFetchError("ORIGIN_FORBIDDEN", False) from exc


class FeedFetchError(Exception):
    def __init__(self, code: str, transient: bool, retry_after: str | None = None) -> None:
        self.code = code
        self.transient = transient
        self.retry_after = retry_after
        super().__init__(code)


class PublicResolver(AbstractResolver):
    """A conexão usa os mesmos IPs inspecionados, sem nova resolução de DNS."""

    def __init__(self) -> None:
        self.delegate = DefaultResolver()

    async def resolve(
        self, host: str, port: int = 0, family: socket.AddressFamily = socket.AF_INET
    ) -> list[ResolveResult]:
        records = await self.delegate.resolve(host, port, family)
        if not records or any(not ipaddress.ip_address(r["host"]).is_global for r in records):
            raise FeedFetchError("ORIGIN_FORBIDDEN", False)
        return records

    async def close(self) -> None:
        await self.delegate.close()


async def fetch_feed(payload: ParseRequest) -> FeedParseResult:
    host = validate_url(payload.url)
    current = payload.url
    headers = {"Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml"}
    if payload.etag:
        headers["If-None-Match"] = payload.etag
    if payload.lastModified:
        headers["If-Modified-Since"] = payload.lastModified
    connector = aiohttp.TCPConnector(resolver=PublicResolver(), use_dns_cache=False)
    try:
        async with (
            asyncio.timeout(10),
            aiohttp.ClientSession(
                connector=connector, trust_env=False, timeout=aiohttp.ClientTimeout(total=10)
            ) as session,
        ):
            for _ in range(4):
                validate_url(current, host)
                async with session.get(current, headers=headers, allow_redirects=False) as response:
                    if response.status in (301, 302, 303, 307, 308):
                        location = response.headers.get("Location")
                        if not location:
                            raise FeedFetchError("INVALID_REDIRECT", False)
                        current = urljoin(current, location)
                        continue
                    if response.status == 304:
                        return FeedParseResult(status="unchanged")
                    if response.status == 429 or response.status >= 500:
                        raise FeedFetchError(
                            "UPSTREAM_TEMPORARY", True, response.headers.get("Retry-After")
                        )
                    if response.status != 200:
                        raise FeedFetchError("UPSTREAM_REJECTED", False)
                    body = bytearray()
                    async for chunk in response.content.iter_chunked(65536):
                        body.extend(chunk)
                        if len(body) > MAX_BODY_BYTES:
                            raise FeedFetchError("FEED_TOO_LARGE", False)
                    try:
                        result = parse_feed(bytes(body), current)
                    except FeedDocumentError as exc:
                        raise FeedFetchError("INVALID_FEED", False) from exc
                    result.etag = response.headers.get("ETag")
                    result.lastModified = response.headers.get("Last-Modified")
                    return result
            raise FeedFetchError("TOO_MANY_REDIRECTS", False)
    except (TimeoutError, aiohttp.ClientError, OSError) as exc:
        raise FeedFetchError("NETWORK_ERROR", True) from exc


@router.post("/internal/v1/feeds/parse", response_model=FeedParseResult)
async def parse_internal_feed(
    payload: ParseRequest,
    request: Request,
    x_orbyze_internal_secret: str | None = Header(default=None),
) -> FeedParseResult:
    import hmac

    secret = request.app.state.settings.FEED_SERVICE_TOKEN
    if (
        not secret
        or not x_orbyze_internal_secret
        or not hmac.compare_digest(secret, x_orbyze_internal_secret)
    ):
        raise HTTPException(status_code=401, detail={"code": "UNAUTHORIZED_INTERNAL_CALL"})
    try:
        return await fetch_feed(payload)
    except FeedFetchError as exc:
        raise HTTPException(
            status_code=503 if exc.transient else 422,
            detail={"code": exc.code, "transient": exc.transient, "retryAfter": exc.retry_after},
        ) from exc
