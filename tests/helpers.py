from dataclasses import replace

from facturacheck.samples import ANDES, SAMPLES, Sample, invoice_xml

BASE = SAMPLES[0]


def make(**changes) -> Sample:
    return replace(BASE, **changes)


def xml_bytes(sample: Sample | None = None) -> bytes:
    return invoice_xml(sample or BASE).encode("utf-8")


def tweak(xml: str, old: str, new: str) -> bytes:
    assert old in xml
    return xml.replace(old, new, 1).encode("utf-8")


SUPPLIER = ANDES
