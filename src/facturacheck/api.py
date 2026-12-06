import base64
import hashlib
import re
from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Query, Request, UploadFile
from fastapi.responses import Response
from fastapi.staticfiles import StaticFiles

from facturacheck import __version__
from facturacheck.export import build_errors_csv, build_workbook
from facturacheck.models import ExportIn, Invoice, Issue, Report, Rule
from facturacheck.rules import load_rules
from facturacheck.samples import sample_report
from facturacheck.service import analyse, clean_filename, summarise

STATIC_DIR = Path(__file__).parent / "static"
MAX_FILES = 50
MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_REQUEST_BYTES = 60 * 1024 * 1024
XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
INLINE_SCRIPT = re.compile(r"<script>(.*?)</script>", re.DOTALL)


def content_security_policy() -> str:
    page = (STATIC_DIR / "index.html").read_text(encoding="utf-8")
    hashes = [
        "'sha256-" + base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() + "'"
        for code in INLINE_SCRIPT.findall(page)
    ]
    return "; ".join(
        [
            "default-src 'self'",
            "script-src 'self' " + " ".join(hashes),
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src https://fonts.gstatic.com",
            "img-src 'self' data:",
            "connect-src 'self'",
            "object-src 'none'",
            "base-uri 'none'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ]
    )


app = FastAPI(
    title="FacturaCheck PE API",
    version=__version__,
    description="Validates Peruvian electronic invoices (UBL 2.1 XML), exports an Excel register.",
)
POLICY = content_security_policy()


@app.middleware("http")
async def protect(request: Request, call_next):
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > MAX_REQUEST_BYTES:
        return Response("Request too large", status_code=413)
    response = await call_next(request)
    response.headers["Content-Security-Policy"] = POLICY
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


def too_big(index: int, name: str) -> Invoice:
    mb = MAX_FILE_BYTES // (1024 * 1024)
    return Invoice(
        id=str(index),
        filename=clean_filename(name),
        status="unreadable",
        issues=[Issue(code="XML", field="file", message=f"El archivo supera {mb} MB.")],
    )


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "version": __version__}


@app.get("/api/samples", response_model=Report)
def samples() -> Report:
    return sample_report()


@app.get("/api/rules", response_model=list[Rule])
def rules(lang: Literal["es", "en"] = Query("es")) -> list[Rule]:
    return load_rules(lang)


@app.post("/api/validate", response_model=Report)
async def validate(files: list[UploadFile]) -> Report:
    if len(files) > MAX_FILES:
        raise HTTPException(status_code=413, detail=f"Maximum {MAX_FILES} files per request")
    batch: list[tuple[str, bytes]] = []
    oversized: dict[int, str] = {}
    for index, upload in enumerate(files, start=1):
        data = await upload.read(MAX_FILE_BYTES + 1)
        name = upload.filename or f"archivo_{index}.xml"
        if len(data) > MAX_FILE_BYTES:
            oversized[index] = name
            data = b""
        batch.append((name, data))
    report = analyse(batch, date.today())
    if not oversized:
        return report
    invoices = [
        too_big(i, oversized[i]) if i in oversized else inv
        for i, inv in enumerate(report.invoices, start=1)
    ]
    return Report(summary=summarise(invoices), invoices=invoices)


@app.post("/api/export.xlsx")
def export_xlsx(body: ExportIn) -> Response:
    headers = {"Content-Disposition": 'attachment; filename="registro-de-compras.xlsx"'}
    return Response(build_workbook(body.invoices, body.lang), media_type=XLSX_TYPE, headers=headers)


@app.post("/api/export-errors.csv")
def export_errors(body: ExportIn) -> Response:
    headers = {"Content-Disposition": 'attachment; filename="errores.csv"'}
    return Response(
        build_errors_csv(body.invoices), media_type="text/csv; charset=utf-8", headers=headers
    )


app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="ui")
