"""Branded transactional HTML and plain-text email templates for CLOTHES Atelier."""

from __future__ import annotations

from typing import Optional, Tuple

from django.utils.html import escape


def render_transactional_email(
    *,
    subject: str,
    message: str,
    order_id: Optional[str] = None,
) -> Tuple[str, str]:
    """
    Render (plain_text_body, html_body) for CLOTHES Refined Atelier transactional emails.
    All dynamic values are strictly HTML-escaped to prevent injection.
    """
    clean_subject = (subject or "Notification from CLOTHES Atelier").strip()
    clean_message = (message or "").strip()

    order_line_text = f"\nOrder Reference: {order_id}\n" if order_id else ""
    text_body = (
        f"CLOTHES — Refined Atelier (Phnom Penh)\n"
        f"{'=' * 42}\n\n"
        f"{clean_subject}\n"
        f"{order_line_text}\n"
        f"{clean_message}\n\n"
        f"---\n"
        f"CLOTHES Apparel Co. · Phnom Penh, Cambodia\n"
        f"Need help? Reply to support@clothes.ec\n"
    )

    escaped_subject = escape(clean_subject)
    escaped_message = escape(clean_message).replace("\n", "<br/>")
    order_badge_html = (
        f'<p style="margin:0 0 16px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;'
        f'color:#6B655D;font-family:monospace;">Order Reference: {escape(str(order_id))}</p>'
        if order_id
        else ""
    )

    html_body = (
        '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/>'
        f"<title>{escaped_subject}</title></head>"
        '<body style="margin:0;padding:24px;background-color:#F7F5F0;color:#1C1917;'
        'font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;">'
        '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
        'style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E5DFD5;">'
        '<tr><td style="padding:28px 32px;border-bottom:1px solid #E5DFD5;background:#1C1917;color:#F7F5F0;">'
        '<div style="font-size:20px;letter-spacing:0.22em;font-weight:600;">CLOTHES</div>'
        '<div style="font-size:11px;letter-spacing:0.14em;color:#C8BFA8;margin-top:4px;">'
        "REFINED ATELIER · PHNOM PENH</div></td></tr>"
        '<tr><td style="padding:32px;">'
        f'<h1 style="margin:0 0 12px;font-size:20px;font-weight:600;color:#1C1917;">{escaped_subject}</h1>'
        f"{order_badge_html}"
        f'<p style="margin:0;font-size:15px;line-height:1.65;color:#292524;">{escaped_message}</p>'
        "</td></tr>"
        '<tr><td style="padding:20px 32px;border-top:1px solid #E5DFD5;font-size:12px;color:#78716C;">'
        "CLOTHES Apparel Co. · Phnom Penh, Cambodia · Transactional Notification"
        "</td></tr></table></body></html>"
    )
    return text_body, html_body
