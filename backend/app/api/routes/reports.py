
from datetime import date, datetime, time, timedelta
from io import BytesIO
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Flowable,
    HRFlowable,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.core.security import require_roles
from app.database import mongo
from app.models import stages as s
from app.services.dashboard import IST


router = APIRouter(
    tags=["reports"],
    dependencies=[Depends(require_roles("owner"))],
)

FORMATS = {
    "day": "%Y-%m-%d",
    "week": "%G-W%V",
    "month": "%Y-%m",
}

NAVY = colors.HexColor("#211936")
GOLD = colors.HexColor("#E6A12B")
IVORY = colors.HexColor("#FAF7F3")
BORDER = colors.HexColor("#E8DFD7")
MUTED = colors.HexColor("#81798D")
VIOLET = colors.HexColor("#806AA7")
PALE_GOLD = colors.HexColor("#FFF0D9")
PALE_VIOLET = colors.HexColor("#F0EAF8")
PALE_ROSE = colors.HexColor("#FCEBE8")
WHITE = colors.white
DARK = colors.HexColor("#211936")


async def rows(collection: str, pipeline: list) -> list:
    return await (
        await mongo.get_db()[collection].aggregate(pipeline)
    ).to_list()


def money(paise) -> str:
    return f"Rs. {paise / 100:,.2f}"


async def build(start: date, end: date, group: str) -> list:
    window = {
        "$gte": datetime.combine(start, time.min, IST),
        "$lt": datetime.combine(end + timedelta(days=1), time.min, IST),
    }

    today = datetime.now(IST).date().isoformat()
    valid = {"status": {"$ne": s.CANCELLED}}

    async def series(collection, field, value, match):
        data = await rows(
            collection,
            [
                {"$match": {field: window, **match}},
                {
                    "$group": {
                        "_id": {
                            "$dateToString": {
                                "date": f"${field}",
                                "format": FORMATS[group],
                                "timezone": "Asia/Kolkata",
                            }
                        },
                        "n": {"$sum": value},
                    }
                },
                {"$sort": {"_id": 1}},
            ],
        )

        total = sum(r["n"] for r in data)

        return (
            [[r["_id"], money(r["n"])] for r in data]
            + [["Total", money(total)]]
        )

    orders = mongo.get_db()["orders"]
    active = {"status": {"$nin": s.CLOSED}}

    outstanding = await rows(
        "orders",
        [
            {"$match": valid},
            {
                "$group": {
                    "_id": None,
                    "n": {
                        "$sum": {
                            "$subtract": [
                                "$total_paise",
                                "$paid_paise",
                            ]
                        }
                    },
                }
            },
        ],
    )

    duration = await rows(
        "orders",
        [
            {"$match": {"ready_at": window, **valid}},
            {
                "$group": {
                    "_id": None,
                    "count": {"$sum": 1},
                    "ms": {
                        "$avg": {
                            "$subtract": [
                                "$ready_at",
                                "$created_at",
                            ]
                        }
                    },
                }
            },
        ],
    )

    stages = await rows(
        "order_items",
        [
            {"$match": active},
            {
                "$group": {
                    "_id": "$status",
                    "n": {"$sum": "$quantity"},
                }
            },
            {"$sort": {"_id": 1}},
        ],
    )

    methods = await rows(
        "payments",
        [
            {"$match": {"paid_at": window}},
            {
                "$group": {
                    "_id": "$method",
                    "n": {"$sum": "$amount_paise"},
                }
            },
        ],
    )

    workload = lambda group_: sum(
        r["n"] for r in stages if r["_id"] in group_
    )

    return [
        {
            "title": "Sales",
            "rows": await series(
                "orders",
                "created_at",
                "$total_paise",
                valid,
            ),
        },
        {
            "title": "Collections",
            "rows": await series(
                "payments",
                "paid_at",
                "$amount_paise",
                {},
            ),
        },
        {
            "title": "Collections by method",
            "rows": [
                [r["_id"], money(r["n"])]
                for r in methods
            ],
        },
        {
            "title": "Outstanding now",
            "rows": [
                [
                    "Balance",
                    money(
                        outstanding[0]["n"]
                        if outstanding
                        else 0
                    ),
                ]
            ],
        },
        {
            "title": "Garments by stage now",
            "rows": [
                [
                    r["_id"].replace("_", " ").title(),
                    r["n"],
                ]
                for r in stages
            ],
        },
        {
            "title": "Production",
            "rows": [
                ["Maggam workload", workload(s.MAGGAM)],
                ["Stitching workload", workload(s.STITCHING)],
                [
                    "Orders completed in period",
                    duration[0]["count"] if duration else 0,
                ],
                [
                    "Average days to ready",
                    round(
                        duration[0]["ms"] / 86_400_000,
                        1,
                    )
                    if duration
                    else "No data",
                ],
            ],
        },
        {
            "title": "Delivery",
            "rows": [
                [
                    "Delivered in period",
                    await orders.count_documents(
                        {"delivered_at": window}
                    ),
                ],
                [
                    "Pending",
                    await orders.count_documents(active),
                ],
                [
                    "Overdue",
                    await orders.count_documents(
                        {
                            **active,
                            "expected_delivery_date": {
                                "$lt": today
                            },
                        }
                    ),
                ],
            ],
        },
    ]


def section_by_title(sections, title):
    return next(
        (
            section
            for section in sections
            if section["title"] == title
        ),
        {"rows": []},
    )


def parse_amount(value):
    try:
        return float(
            str(value)
            .replace("Rs.", "")
            .replace("₹", "")
            .replace(",", "")
            .strip()
        )
    except (TypeError, ValueError):
        return 0.0


def total_for(section):
    for row in section.get("rows", []):
        if str(row[0]).lower() == "total":
            return parse_amount(row[1])
    return 0.0


def make_table(data, widths, total_row=False):
    table = Table(
        data,
        colWidths=widths,
        repeatRows=1,
        hAlign="LEFT",
    )

    commands = [
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8),
        ("LEADING", (0, 0), (-1, -1), 11),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LINEBELOW", (0, 0), (-1, 0), 1.5, GOLD),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, BORDER),
    ]

    for index in range(1, len(data)):
        if index % 2 == 0:
            commands.append(
                ("BACKGROUND", (0, index), (-1, index), IVORY)
            )

    if total_row and len(data) > 1:
        commands.extend(
            [
                (
                    "BACKGROUND",
                    (0, -1),
                    (-1, -1),
                    PALE_GOLD,
                ),
                (
                    "FONTNAME",
                    (0, -1),
                    (-1, -1),
                    "Helvetica-Bold",
                ),
            ]
        )

    table.setStyle(TableStyle(commands))
    return table


class SalesPaymentsChart(Flowable):
    def __init__(self, sales_rows, payment_rows, width=170 * mm):
        super().__init__()
        self.width = width
        self.height = 47 * mm

        payment_map = {
            str(row[0]): parse_amount(row[1])
            for row in payment_rows
            if str(row[0]).lower() != "total"
        }

        self.data = [
            (
                str(row[0]),
                parse_amount(row[1]),
                payment_map.get(str(row[0]), 0),
            )
            for row in sales_rows
            if str(row[0]).lower() != "total"
        ]

    def draw(self):
        canvas = self.canv
        left = 12 * mm
        bottom = 9 * mm
        chart_width = self.width - 18 * mm
        chart_height = self.height - 15 * mm

        if not self.data:
            canvas.setFont("Helvetica", 9)
            canvas.setFillColor(MUTED)
            canvas.drawString(
                left,
                self.height / 2,
                "No chart data available for this period.",
            )
            return

        maximum = max(
            1,
            max(
                max(sales, payments)
                for _, sales, payments in self.data
            ),
        )

        # Grid lines and labels
        canvas.setStrokeColor(BORDER)
        canvas.setLineWidth(0.5)
        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(MUTED)

        for step in range(5):
            y = bottom + (chart_height * step / 4)
            canvas.line(left, y, left + chart_width, y)
            canvas.drawRightString(
                left - 3,
                y - 2,
                f"{maximum * step / 4 / 1000:.0f}k",
            )

        visible = self.data
        if len(visible) > 18:
            stride = (len(visible) + 17) // 18
            visible = visible[::stride]

        slot = chart_width / max(1, len(visible))
        bar_width = min(3.2 * mm, slot * 0.28)

        for index, (label, sales, payments) in enumerate(visible):
            center = left + slot * (index + 0.5)

            sales_height = chart_height * sales / maximum
            payment_height = chart_height * payments / maximum

            canvas.setFillColor(GOLD)
            canvas.roundRect(
                center - bar_width - 0.5,
                bottom,
                bar_width,
                max(1, sales_height),
                1.2,
                fill=1,
                stroke=0,
            )

            canvas.setFillColor(VIOLET)
            canvas.roundRect(
                center + 0.5,
                bottom,
                bar_width,
                max(1, payment_height),
                1.2,
                fill=1,
                stroke=0,
            )

            if index % max(1, len(visible) // 7) == 0:
                canvas.setFillColor(MUTED)
                canvas.setFont("Helvetica", 6)
                canvas.drawCentredString(
                    center,
                    bottom - 5 * mm,
                    label[-5:],
                )


def build_pdf(sections, start, end, group):
    sales = section_by_title(sections, "Sales")
    payments = section_by_title(sections, "Collections")
    methods = section_by_title(
        sections,
        "Collections by method",
    )
    outstanding = section_by_title(
        sections,
        "Outstanding now",
    )
    garments = section_by_title(
        sections,
        "Garments by stage now",
    )
    production = section_by_title(sections, "Production")
    delivery = section_by_title(sections, "Delivery")

    sales_total = total_for(sales)
    payments_total = total_for(payments)
    outstanding_total = (
        parse_amount(outstanding["rows"][0][1])
        if outstanding["rows"]
        else 0
    )

    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "BrandTitle",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=19,
        leading=22,
        textColor=NAVY,
        alignment=TA_LEFT,
        spaceAfter=2,
    )

    subtitle_style = ParagraphStyle(
        "Subtitle",
        parent=styles["Normal"],
        fontSize=8,
        leading=11,
        textColor=MUTED,
    )

    heading_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=NAVY,
        spaceBefore=5,
        spaceAfter=7,
    )

    small_style = ParagraphStyle(
        "Small",
        parent=styles["Normal"],
        fontSize=8,
        leading=10,
        textColor=MUTED,
    )

    buffer = BytesIO()

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=17 * mm,
        leftMargin=17 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title="Sri Vrindavan Business Performance Report",
        author="Ordexa",
    )

    def page_chrome(canvas, document):
        canvas.saveState()
        page_width, page_height = A4

        # Header brand line
        canvas.setFillColor(NAVY)
        canvas.rect(
            0,
            page_height - 5 * mm,
            page_width,
            5 * mm,
            fill=1,
            stroke=0,
        )

        canvas.setFillColor(GOLD)
        canvas.rect(
            0,
            page_height - 5 * mm,
            page_width * 0.32,
            1.2 * mm,
            fill=1,
            stroke=0,
        )

        # Footer
        canvas.setStrokeColor(BORDER)
        canvas.line(
            17 * mm,
            13 * mm,
            page_width - 17 * mm,
            13 * mm,
        )

        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(MUTED)
        canvas.drawString(
            17 * mm,
            8 * mm,
            "ORDEXA  ·  SRI VRINDAVAN",
        )
        canvas.drawRightString(
            page_width - 17 * mm,
            8 * mm,
            f"Page {document.page}",
        )

        canvas.restoreState()

    story = []

    # Brand header
    brand_header = Table(
        [[
            Paragraph(
                "<b>SRI VRINDAVAN</b><br/>"
                "<font size='8'>GARMENT MANAGEMENT REPORT</font>",
                ParagraphStyle(
                    "Brand",
                    fontName="Helvetica",
                    fontSize=17,
                    leading=21,
                    textColor=NAVY,
                ),
            ),
            Paragraph(
                "<b>ORDEXA</b>",
                ParagraphStyle(
                    "Ordexa",
                    fontName="Helvetica-Bold",
                    fontSize=10,
                    textColor=NAVY,
                    alignment=TA_RIGHT,
                ),
            ),
        ]],
        colWidths=[125 * mm, 45 * mm],
    )

    brand_header.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )

    story.append(brand_header)
    story.append(
        HRFlowable(
            width="100%",
            thickness=2,
            color=GOLD,
            spaceAfter=10,
        )
    )

    story.append(
        Paragraph("Business Performance Report", title_style)
    )

    group_label = {
        "day": "Daily",
        "week": "Weekly",
        "month": "Monthly",
    }.get(group, group.title())

    story.append(
        Paragraph(
            f"Period: {start.strftime('%d %b %Y')} – "
            f"{end.strftime('%d %b %Y')} "
            f"&nbsp;&nbsp; | &nbsp;&nbsp; Group: {group_label}",
            subtitle_style,
        )
    )
    story.append(Spacer(1, 5 * mm))

    # Financial summary cards
    story.append(
        Paragraph("Financial Summary", heading_style)
    )

    summary_data = [[
        Paragraph(
            f"<font color='#81798D' size='8'>TOTAL SALES</font><br/>"
            f"<font color='#211936' size='14'><b>{money(sales_total * 100)}</b></font>",
            styles["Normal"],
        ),
        Paragraph(
            f"<font color='#81798D' size='8'>PAYMENTS RECEIVED</font><br/>"
            f"<font color='#211936' size='14'><b>{money(payments_total * 100)}</b></font>",
            styles["Normal"],
        ),
        Paragraph(
            f"<font color='#81798D' size='8'>OUTSTANDING</font><br/>"
            f"<font color='#211936' size='14'><b>{money(outstanding_total * 100)}</b></font>",
            styles["Normal"],
        ),
    ]]

    summary_table = Table(
        summary_data,
        colWidths=[56 * mm, 56 * mm, 56 * mm],
    )

    summary_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, 0), PALE_GOLD),
                ("BACKGROUND", (1, 0), (1, 0), PALE_VIOLET),
                ("BACKGROUND", (2, 0), (2, 0), PALE_ROSE),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, WHITE),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
                ("TOPPADDING", (0, 0), (-1, -1), 10),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )

    story.append(summary_table)
    story.append(Spacer(1, 5 * mm))

    # Chart
    story.append(
        Paragraph(
            "Sales vs Payments Received",
            heading_style,
        )
    )
    story.append(
        SalesPaymentsChart(
            sales.get("rows", []),
            payments.get("rows", []),
        )
    )
    story.append(Spacer(1, 3 * mm))

    # Sales table
    story.append(
        Paragraph("Sales Breakdown", heading_style)
    )

    sales_table_data = [["Date", "Amount"]]
    sales_table_data.extend(sales.get("rows", []))

    story.append(
        make_table(
            sales_table_data,
            [105 * mm, 63 * mm],
            total_row=True,
        )
    )

    story.append(PageBreak())

    # Second page header
    story.append(brand_header)
    story.append(
        HRFlowable(
            width="100%",
            thickness=2,
            color=GOLD,
            spaceAfter=10,
        )
    )

    story.append(
        Paragraph("Payments & Operations", title_style)
    )
    story.append(
        Paragraph(
            f"{start.strftime('%d %b %Y')} – "
            f"{end.strftime('%d %b %Y')}",
            subtitle_style,
        )
    )
    story.append(Spacer(1, 5 * mm))

    # Payment details
    story.append(
        Paragraph("Payments Received", heading_style)
    )

    payment_data = [["Date", "Amount"]]
    payment_data.extend(payments.get("rows", []))

    story.append(
        make_table(
            payment_data,
            [105 * mm, 63 * mm],
            total_row=True,
        )
    )
    story.append(Spacer(1, 5 * mm))

    # Payment methods
    story.append(
        Paragraph("Payments by Method", heading_style)
    )

    method_data = [["Method", "Amount"]]
    method_data.extend(methods.get("rows", []))

    if len(method_data) == 1:
        method_data.append(["No payment records", "—"])

    story.append(
        make_table(
            method_data,
            [105 * mm, 63 * mm],
        )
    )
    story.append(Spacer(1, 5 * mm))

    # Garments and production
    story.append(
        Paragraph("Garments by Stage (Current)", heading_style)
    )

    garment_data = [["Stage", "Quantity"]]
    garment_data.extend(garments.get("rows", []))

    if len(garment_data) == 1:
        garment_data.append(["No garment records", "—"])

    story.append(
        make_table(
            garment_data,
            [105 * mm, 63 * mm],
        )
    )
    story.append(Spacer(1, 5 * mm))

    story.append(
        Paragraph("Production", heading_style)
    )

    production_data = [["Metric", "Value"]]
    production_data.extend(production.get("rows", []))

    if len(production_data) == 1:
        production_data.append(["No production records", "—"])

    story.append(
        make_table(
            production_data,
            [105 * mm, 63 * mm],
        )
    )
    story.append(Spacer(1, 5 * mm))

    # Delivery
    story.append(
        Paragraph("Delivery Summary", heading_style)
    )

    delivery_data = [["Delivery metric", "Count"]]
    delivery_data.extend(delivery.get("rows", []))

    if len(delivery_data) == 1:
        delivery_data.append(["No delivery records", "—"])

    story.append(
        make_table(
            delivery_data,
            [105 * mm, 63 * mm],
        )
    )

    doc.build(
        story,
        onFirstPage=page_chrome,
        onLaterPages=page_chrome,
    )

    return buffer.getvalue()


@router.get("/reports")
async def report(
    start: date = Query(alias="from"),
    end: date = Query(alias="to"),
    group: Literal["day", "week", "month"] = "day",
    format: Literal["json", "pdf"] = "json",
):
    if start > end:
        raise HTTPException(
            status_code=422,
            detail="Start date is after end date",
        )

    sections = await build(start, end, group)

    if format == "json":
        return sections

    pdf_bytes = build_pdf(
        sections,
        start,
        end,
        group,
    )

    filename = f"sri-vrindavan-report-{start}-{end}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{filename}"'
            )
        },
    )
