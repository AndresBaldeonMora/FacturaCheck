from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

Text = Annotated[str, StringConstraints(max_length=300)]
ShortText = Annotated[str, StringConstraints(max_length=64)]
Status = Literal["valid", "issues", "unreadable"]


class Party(BaseModel):
    ruc: ShortText
    name: Text


class Line(BaseModel):
    description: Text
    quantity: float
    unit_price: float
    amount: float


class Issue(BaseModel):
    code: ShortText
    severity: Literal["error"] = "error"
    field: ShortText
    message: Annotated[str, StringConstraints(max_length=600)]


class Invoice(BaseModel):
    id: ShortText
    filename: Text
    document: ShortText | None = None
    issue_date: ShortText | None = None
    currency: ShortText | None = None
    supplier: Party | None = None
    customer: Party | None = None
    subtotal: float | None = None
    igv: float | None = None
    total: float | None = None
    lines: list[Line] = Field(default_factory=list, max_length=500)
    status: Status
    issues: list[Issue] = Field(default_factory=list, max_length=50)
    xml_excerpt: Annotated[str, StringConstraints(max_length=4000)] | None = None


class Summary(BaseModel):
    count: int
    valid: int
    issues: int
    unreadable: int
    total_amount: float | None
    currency: str | None


class Report(BaseModel):
    summary: Summary
    invoices: list[Invoice]


class Rule(BaseModel):
    code: str
    title: str
    description: str
    formula: str
    example_ok: str
    example_bad: str


class ExportIn(BaseModel):
    invoices: list[Invoice] = Field(max_length=50)
    lang: Literal["es", "en"] = "es"
