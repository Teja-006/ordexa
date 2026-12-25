
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    SimpleDocTemplate,
    HRFlowable,
)

from app.core.config import get_settings
from app.services.dashboard import IST


# Sri Vrindavan invoice palette
BROWN = colors.HexColor("#70401F")
DARK_BROWN = colors.HexColor("#4D2914")
GOLD = colors.HexColor("#B38A5D")
LIGHT_GOLD = colors.HexColor("#E8D6BF")
CREAM = colors.HexColor("#FBF5EC")
PALE = colors.HexColor("#F7EBDD")
GREEN = colors.HexColor("#E8F0D4")
GREEN_TEXT = colors.HexColor("#45631F")
BORDER = colors.HexColor("#DDC7AC")
TEXT = colors.HexColor("#29221C")
MUTED = colors.HexColor("#76685B")
WHITE = colors.white


def rs(paise: int) -> str:
    return f"Rs. {int(paise or 0) / 100:,.2f}"


def safe(value) -> str:
    return escape(str(value if value not in (None, "") else "-"))


def make_styles():
    base = getSampleStyleSheet()

    return {
        "brand": ParagraphStyle(
            "Brand",
            parent=base["Title"],
            fontName="Times-Bold",
            fontSize=25,
            leading=29,
            textColor=DARK_BROWN,
            alignment=TA_CENTER,
            spaceAfter=2,
        ),
        "tagline": ParagraphStyle(
            "Tagline",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=12,
            textColor=BROWN,
            alignment=TA_CENTER,
            tracking=2,
        ),
        "contact": ParagraphStyle(
            "Contact",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=12,
            textColor=TEXT,
            alignment=TA_CENTER,
        ),
        "banner": ParagraphStyle(
            "Banner",
            parent=base["Normal"],
            fontName="Times-Bold",
            fontSize=15,
            leading=19,
            textColor=WHITE,
            alignment=TA_CENTER,
        ),
        "section": ParagraphStyle(
            "Section",
            parent=base["Heading2"],
            fontName="Times-Bold",
            fontSize=12,
            leading=15,
            textColor=DARK_BROWN,
            spaceAfter=5,
        ),
        "label": ParagraphStyle(
            "Label",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8,
            leading=10,
            textColor=MUTED,
        ),
        "value": ParagraphStyle(
            "Value",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10,
            leading=13,
            textColor=TEXT,
        ),
        "body": ParagraphStyle(
            "Body",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=12,
            textColor=TEXT,
        ),
        "table_header": ParagraphStyle(
            "TableHeader",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=WHITE,
            alignment=TA_CENTER,
        ),
        "table_body": ParagraphStyle(
            "TableBody",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=11,
            textColor=TEXT,
        ),
        "table_right": ParagraphStyle(
            "TableRight",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8.5,
            leading=11,
            textColor=TEXT,
            alignment=TA_RIGHT,
        ),
        "total_label": ParagraphStyle(
            "TotalLabel",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=10,
            leading=13,
            textColor=DARK_BROWN,
        ),
        "total_value": ParagraphStyle(
            "TotalValue",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=11,
            leading=13,
            textColor=DARK_BROWN,
            alignment=TA_RIGHT,
        ),
        "balance_label": ParagraphStyle(
            "BalanceLabel",
            parent=base["Normal"],
            fontName="Times-Bold",
            fontSize=17,
            leading=21,
            textColor=DARK_BROWN,
        ),
        "balance_value": ParagraphStyle(
            "BalanceValue",
            parent=base["Normal"],
            fontName="Helvetica-Bold",
            fontSize=18,
            leading=22,
            textColor=DARK_BROWN,
            alignment=TA_RIGHT,
        ),
        "footer": ParagraphStyle(
            "Footer",
            parent=base["Normal"],
            fontName="Times-Italic",
            fontSize=13,
            leading=17,
            textColor=DARK_BROWN,
            alignment=TA_CENTER,
        ),
        "footer_small": ParagraphStyle(
            "FooterSmall",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=8,
            leading=12,
            textColor=BROWN,
            alignment=TA_CENTER,
        ),
    }


def render(inv: dict, payments: list) -> bytes:
    shop = get_settings()
    order = inv["order"]
    styles = make_styles()

    out = BytesIO()

    doc = SimpleDocTemplate(
        out,
        pagesize=A4,
        rightMargin=13 * mm,
        leftMargin=13 * mm,
        topMargin=12 * mm,
        bottomMargin=15 * mm,
        title=inv["invoice_number"],
        author=shop.shop_name,
    )

    def p(value, style="body"):
        return Paragraph(safe(value), styles[style])

    story = []

    # Header
    story.append(Spacer(1, 5 * mm))
    story.append(p(shop.shop_name.upper(), "brand"))
    story.append(Spacer(1, 2 * mm))
    story.append(p("T A I L O R I N G  &  D E S I G N  S T U D I O", "tagline"))
    story.append(Spacer(1, 4 * mm))

    contact = [
        value for value in [
            shop.shop_address,
            shop.shop_phone,
            f"GSTIN: {shop.shop_gstin}" if shop.shop_gstin else None,
        ] if value
    ]

    story.append(p("  |  ".join(contact), "contact"))
    story.append(Spacer(1, 5 * mm))
    story.append(HRFlowable(width="100%", thickness=1, color=GOLD))
    story.append(Spacer(1, 4 * mm))

    banner = Table(
        [[p("TAX INVOICE", "banner")]],
        colWidths=[doc.width * 0.42],
        hAlign="CENTER",
    )
    banner.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), BROWN),
        ("BOX", (0, 0), (-1, -1), 0.8, DARK_BROWN),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
    ]))
    story.append(banner)
    story.append(Spacer(1, 6 * mm))

    # Invoice metadata
    issued = inv["issued_at"].astimezone(IST)
    meta = [
        [
            p("INVOICE NUMBER", "label"),
            p("ORDER NUMBER", "label"),
            p("INVOICE DATE", "label"),
            p("PAYMENT STATUS", "label"),
        ],
        [
            p(inv["invoice_number"], "value"),
            p(order["order_number"], "value"),
            p(issued.strftime("%d %b %Y"), "value"),
            p(
                "PAID" if sum(x["amount_paise"] for x in payments) >= order["total_paise"]
                else "PARTIALLY PAID" if sum(x["amount_paise"] for x in payments)
                else "UNPAID",
                "value",
            ),
        ],
    ]

    meta_table = Table(
        meta,
        colWidths=[
            doc.width * 0.25,
            doc.width * 0.25,
            doc.width * 0.25,
            doc.width * 0.25,
        ],
    )
    meta_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBEFORE", (1, 0), (-1, -1), 0.6, LIGHT_GOLD),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 5 * mm))

    # Customer information
    customer = Table(
        [[
            [
                p("CUSTOMER DETAILS", "section"),
                p(order["customer_name"], "value"),
                p(order["customer_phone"], "body"),
            ],
            [
                p("ADDRESS", "section"),
                p(order.get("address", "-"), "body"),
            ],
        ]],
        colWidths=[doc.width * 0.53, doc.width * 0.47],
    )
    customer.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CREAM),
        ("BOX", (0, 0), (-1, -1), 0.8, BORDER),
        ("LINEBEFORE", (1, 0), (1, 0), 0.8, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
    ]))
    story.append(customer)
    story.append(Spacer(1, 6 * mm))

    # Items
    header = [
        p("S.No", "table_header"),
        p("Particulars", "table_header"),
        p("Size", "table_header"),
        p("Qty", "table_header"),
        p("Rate", "table_header"),
        p("Amount", "table_header"),
    ]

    rows = [header]

    for index, item in enumerate(inv["items"], start=1):
        name = " ".join(
            str(value) for value in [
                item.get("name", ""),
                item.get("colour", ""),
                item.get("fabric", ""),
            ] if value
        )

        rows.append([
            p(index, "table_body"),
            p(name, "table_body"),
            p(item.get("size", "-"), "table_body"),
            p(item.get("quantity", 0), "table_body"),
            p(rs(item.get("rate_paise", 0)), "table_right"),
            p(rs(item.get("quantity", 0) * item.get("rate_paise", 0)), "table_right"),
        ])

        if item.get("extra_paise", 0):
            rows.append([
                "",
                p(f"Additional work: {item.get('name', '')}", "table_body"),
                "",
                "",
                "",
                p(rs(item["extra_paise"]), "table_right"),
            ])

    item_table = Table(
        rows,
        colWidths=[
            doc.width * 0.07,
            doc.width * 0.36,
            doc.width * 0.11,
            doc.width * 0.08,
            doc.width * 0.18,
            doc.width * 0.20,
        ],
        repeatRows=1,
    )
    item_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BROWN),
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("BACKGROUND", (0, 1), (-1, -1), CREAM),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("ALIGN", (0, 0), (0, -1), "CENTER"),
        ("ALIGN", (2, 1), (3, -1), "CENTER"),
        ("ALIGN", (4, 1), (-1, -1), "RIGHT"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(item_table)
    story.append(Spacer(1, 7 * mm))

    # Totals and payment history
    paid = sum(x["amount_paise"] for x in payments)
    total = order["total_paise"]
    balance = max(0, total - paid)
    gst = total - (order["subtotal_paise"] - order["discount_paise"])

    status = "PAID" if paid >= total else "PARTIALLY PAID" if paid else "UNPAID"

    totals_rows = [
        [p("Subtotal", "body"), p(rs(order["subtotal_paise"]), "table_right")],
        [p("Discount", "body"), p(rs(order["discount_paise"]), "table_right")],
        [p(f"GST ({order['gst_percent']}%)", "body"), p(rs(gst), "table_right")],
        [p("TOTAL", "total_label"), p(rs(total), "total_value")],
        [p("Amount Paid", "body"), p(rs(paid), "table_right")],
    ]

    totals_table = Table(
        totals_rows,
        colWidths=[doc.width * 0.30, doc.width * 0.20],
    )
    totals_table.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.5, BORDER),
        ("BACKGROUND", (0, 3), (-1, 3), PALE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))

    payment_rows = [
        [p("PAYMENT DETAILS", "section"), ""],
    ]

    if payments:
        for payment in payments:
            paid_at = payment["paid_at"].astimezone(IST)
            payment_rows.append([
                p(paid_at.strftime("%d %b %Y"), "body"),
                p(payment["method"], "body"),
            ])
            payment_rows.append([
                p("Amount", "label"),
                p(rs(payment["amount_paise"]), "body"),
            ])
    else:
        payment_rows.append([p("No payments recorded", "body"), ""])

    payment_table = Table(
        payment_rows,
        colWidths=[doc.width * 0.25, doc.width * 0.25],
    )
    payment_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CREAM),
        ("BOX", (0, 0), (-1, -1), 0.8, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("SPAN", (0, 0), (1, 0)),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))

    bottom = Table(
        [[payment_table, totals_table]],
        colWidths=[doc.width * 0.50, doc.width * 0.50],
    )
    bottom.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 3),
        ("RIGHTPADDING", (0, 0), (-1, -1), 3),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(bottom)
    story.append(Spacer(1, 6 * mm))

    # Balance due
    balance_table = Table(
        [[p("BALANCE DUE", "balance_label"), p(rs(balance), "balance_value")]],
        colWidths=[doc.width * 0.48, doc.width * 0.52],
    )
    balance_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PALE),
        ("BOX", (0, 0), (-1, -1), 1, LIGHT_GOLD),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
    ]))
    story.append(balance_table)
    story.append(Spacer(1, 7 * mm))

    story.append(HRFlowable(width="35%", thickness=0.8, color=GOLD, hAlign="CENTER"))
    story.append(Spacer(1, 3 * mm))
    story.append(Paragraph(
        "Thank you for choosing Sri Vrindavan.",
        styles["footer"],
    ))
    story.append(Spacer(1, 2 * mm))
    story.append(Paragraph(
        "S T I T C H I N G   |   A L T E R A T I O N   |   C U S T O M   D E S I G N S",
        styles["footer_small"],
    ))

    def draw_page(canvas, document):
        canvas.saveState()
        width, height = A4

        canvas.setStrokeColor(GOLD)
        canvas.setLineWidth(0.8)
        canvas.rect(
            7 * mm,
            7 * mm,
            width - 14 * mm,
            height - 14 * mm,
        )

        canvas.setStrokeColor(LIGHT_GOLD)
        canvas.setLineWidth(0.4)
        canvas.rect(
            9 * mm,
            9 * mm,
            width - 18 * mm,
            height - 18 * mm,
        )

        canvas.restoreState()

    doc.build(story, onFirstPage=draw_page, onLaterPages=draw_page)
    return out.getvalue()
