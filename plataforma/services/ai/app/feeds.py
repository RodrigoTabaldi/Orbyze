"""Normalização de metadados de RSS e Atom, sem realizar requisições de rede."""

from __future__ import annotations

from datetime import UTC, datetime
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit
from xml.etree import ElementTree

import feedparser  # type: ignore[import-untyped]
from pydantic import BaseModel, Field

MAX_BODY_BYTES = 2 * 1024 * 1024
MAX_ITEMS = 100
_TRACKING = {"fbclid", "gclid", "dclid", "msclkid", "mc_cid", "mc_eid"}


class FeedDocumentError(ValueError):
    """Documento de feed inválido ou acima do limite."""


class FeedItem(BaseModel):
    externalId: str = Field(min_length=1, max_length=2048)
    title: str = Field(min_length=1, max_length=500)
    url: str = Field(min_length=1, max_length=4096)
    publishedAt: datetime | None = None


class FeedParseResult(BaseModel):
    status: str = "changed"
    etag: str | None = None
    lastModified: str | None = None
    items: list[FeedItem] = Field(default_factory=list)
    rejected: int = 0


def canonical_url(value: str, base: str) -> str:
    """Remove fragmentos e parâmetros conhecidos de rastreamento, mantendo os demais."""
    parts = urlsplit(urljoin(base, value))
    if parts.scheme.lower() not in {"http", "https"} or not parts.hostname:
        raise ValueError("URL de item inválida")
    if parts.username is not None or parts.password is not None:
        raise ValueError("URL de item contém credenciais")
    # A biblioteca valida também portas inválidas ao acessar a propriedade.
    port = parts.port
    host = parts.hostname.lower()
    if ":" in host:
        host = f"[{host}]"
    if port is not None and (parts.scheme.lower(), port) not in {("https", 443), ("http", 80)}:
        host = f"{host}:{port}"
    query = urlencode(
        [
            (k, v)
            for k, v in parse_qsl(parts.query, keep_blank_values=True)
            if not k.lower().startswith("utm_") and k.lower() not in _TRACKING
        ],
        doseq=True,
    )
    return urlunsplit((parts.scheme.lower(), host, parts.path or "/", query, ""))


def parse_feed(body: bytes, source_url: str) -> FeedParseResult:
    """Interpreta bytes já obtidos por transporte autorizado; nunca publica artigos."""
    if len(body) > MAX_BODY_BYTES:
        raise FeedDocumentError("Feed excede 2 MB")
    # Não permitir entidades ou DTDs, mesmo que o parser subjacente aceite alguma variante.
    try:
        xml_text = body.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise FeedDocumentError("Feed deve usar UTF-8") from exc
    if "<!DOCTYPE" in xml_text.upper() or "<!ENTITY" in xml_text.upper():
        raise FeedDocumentError("DTD e entidades não são permitidas")
    try:
        root = ElementTree.fromstring(xml_text)
    except ElementTree.ParseError as exc:
        raise FeedDocumentError("XML inválido") from exc
    if root.tag not in {
        "rss",
        "{http://www.w3.org/2005/Atom}feed",
        "{http://purl.org/rss/1.0/}RDF",
    }:
        raise FeedDocumentError("Documento não é RSS ou Atom")
    parsed = feedparser.parse(body)
    if parsed.bozo:
        raise FeedDocumentError("Feed inválido")
    result = FeedParseResult()
    for entry in parsed.entries[:MAX_ITEMS]:
        try:
            title = " ".join(str(entry.get("title", "")).split())[:500]
            url = canonical_url(str(entry.get("link", "")), source_url)
            external_id = str(entry.get("id") or url).strip()
            if not title or not entry.get("link"):
                raise ValueError("Item sem título ou link")
            date = entry.get("published_parsed") or entry.get("updated_parsed")
            published = datetime(*date[:6]).replace(tzinfo=UTC) if date else None
            result.items.append(
                FeedItem(externalId=external_id, title=title, url=url, publishedAt=published)
            )
        except (ValueError, TypeError, OverflowError):
            result.rejected += 1
    return result
