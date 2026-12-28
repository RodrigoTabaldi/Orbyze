"""Casos locais para a fronteira de interpretação dos feeds."""

from pathlib import Path

import pytest

from app.feeds import MAX_BODY_BYTES, FeedDocumentError, canonical_url, parse_feed

FIXTURES = Path(__file__).parent / "fixtures"


def test_rss_and_atom_preserve_identity_and_canonical_url() -> None:
    rss = parse_feed((FIXTURES / "example.rss").read_bytes(), "https://example.org/feed")
    atom = parse_feed((FIXTURES / "example.atom").read_bytes(), "https://example.org/feed")
    assert len(rss.items) == 2
    assert len(atom.items) == 1
    assert rss.items[0].url == atom.items[0].url == "https://example.org/a?id=7"
    assert rss.items[0].publishedAt is None
    assert rss.items[0].externalId == "42"
    assert atom.items[0].externalId == "urn:example:entry"


def test_tracking_removed_without_losing_identifying_query() -> None:
    assert canonical_url("https://example.org/a?p=42&utm_medium=rss#x", "") == (
        "https://example.org/a?p=42"
    )


def test_malformed_xml_and_oversized_body_rejected() -> None:
    with pytest.raises(FeedDocumentError):
        parse_feed(b"<rss><channel>", "https://example.org")
    with pytest.raises(FeedDocumentError):
        parse_feed(b"x" * (MAX_BODY_BYTES + 1), "https://example.org")


def test_xml_entities_are_forbidden() -> None:
    with pytest.raises(FeedDocumentError):
        parse_feed(b'<!DOCTYPE rss [<!ENTITY x "abc">]><rss/>', "https://example.org")
