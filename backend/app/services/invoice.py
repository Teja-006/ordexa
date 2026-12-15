from io import BytesIO
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from app.core.config import get_settings
from app.services.dashboard import IST

def rs(paise: int) -> str:
    return f"Rs. {paise / 100:,.2f}"

def render(inv: dict, payments: list) -> bytes:
    shop, order, style = get_settings(), inv["order"], getSampleStyleSheet()
    text = lambda value, name="Normal": Paragraph(escape(str(value)), style[name])
    grid = TableStyle([("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D8C9AE")),
                       ("VALIGN", (0, 0), (-1, -1), "TOP")])
    rows = [["Particulars", "Size", "Qty", "Rate", "Amount"]]
    for i in inv["items"]:
        rows.append([text(" ".join(filter(None, [i["name"], i["colour"], i["fabric"]]))), text(i["size"]),
                     i["quantity"], rs(i["rate_paise"]), rs(i["quantity"] * i["rate_paise"])])
        if i["extra_paise"]:
            rows.append([text(f"Additional work: {i['name']}"), "", "", "", rs(i["extra_paise"])])
    paid = sum(p["amount_paise"] for p in payments)
    gst = order["total_paise"] - (order["subtotal_paise"] - order["discount_paise"])
    status = "PAID" if paid >= order["total_paise"] else "PARTIALLY PAID" if paid else "UNPAID"
    totals = [["Subtotal", rs(order["subtotal_paise"])], ["Discount", rs(order["discount_paise"])],
              [f"GST {order['gst_percent']}%", rs(gst)], ["Total", rs(order["total_paise"])]]
    totals += [[f"Paid {p['paid_at'].astimezone(IST):%d-%m-%Y} ({p['method']})", rs(p["amount_paise"])] for p in payments]
    totals += [["Balance", rs(order["total_paise"] - paid)], ["Status", status]]
    story = [text(shop.shop_name, "Title")]
    story += [text(line) for line in (shop.shop_address, shop.shop_phone,
              f"GSTIN: {shop.shop_gstin}" if shop.shop_gstin else "") if line]
    story += [Spacer(1, 12), text(f"Invoice {inv['invoice_number']}  |  {inv['issued_at'].astimezone(IST):%d-%m-%Y}  |  Order {order['order_number']}"),
              text(f"{order['customer_name']}  {order['customer_phone']}"), text(order["address"]), Spacer(1, 12),
              Table(rows, colWidths=[210, 60, 35, 85, 90], style=grid, repeatRows=1), Spacer(1, 12),
              Table(totals, colWidths=[200, 100], style=grid, hAlign="RIGHT")]
    out = BytesIO()
    SimpleDocTemplate(out, title=inv["invoice_number"]).build(story)
    return out.getvalue()
