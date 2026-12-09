"""Hentai Kabar Telegram administration bot (aiogram v3).

Run with BOT_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_KEY and OWNER_IDS in .env.
The service-role key must stay on the VPS and must never be committed.
"""
import asyncio
import aiohttp
import html
import logging
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path

from aiogram import Bot, Dispatcher, F, Router
from aiogram.filters import Command, CommandObject, CommandStart, BaseFilter
from aiogram.types import (
    CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup,
    KeyboardButton, Message, ReplyKeyboardMarkup,
)
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("hentaikabar.bot")

BOT_TOKEN = os.environ["BOT_TOKEN"]
SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_SERVICE_KEY = os.environ["SUPABASE_SERVICE_KEY"]
CLOUDFLARE_ACCOUNT_ID = os.getenv("CLOUDFLARE_ACCOUNT_ID", "").strip()
CLOUDFLARE_API_TOKEN = os.getenv("CLOUDFLARE_API_TOKEN", "").strip()
OWNER_IDS = {
    int(x) for x in os.getenv("OWNER_IDS", "").replace(" ", "").split(",")
    if x.isdigit()
}
if not OWNER_IDS:
    raise SystemExit("Set OWNER_IDS to at least one Telegram numeric user ID.")

sb = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
router = Router()

MENU = ReplyKeyboardMarkup(
    keyboard=[
        [KeyboardButton(text="📊 Stats"), KeyboardButton(text="💰 Pending Top-ups")],
        [KeyboardButton(text="📩 Movie Requests"), KeyboardButton(text="🎬 Content Guide")],
        [KeyboardButton(text="⚙️ Settings"), KeyboardButton(text="❔ Commands")],
    ],
    resize_keyboard=True,
)
GUIDE = (
    "<b>Publish a movie/series</b>\n"
    "Send a poster photo with caption:\n"
    "<code>Title | MOVIE or SERIES | Genre1, Genre2 | Description | 480p URL | 1080p URL | Download URL | Coin cost</code>\n\n"
    "<b>Upload a Cloudflare video</b>\n"
    "Send video captioned <code>MOVIE_UUID | 480</code> or <code>MOVIE_UUID | 1080</code>.\n"
    "Episode: <code>SERIES_UUID | EP_NO | 480</code> or <code>... | 1080</code>.\n"
    "Telegram Bot API download limit: 20 MB.\n\n"
    "<b>Add episode</b>\n"
    "<code>/addep SERIES_UUID | EP_NO | TITLE | 480P_URL | 1080P_URL | DOWNLOAD_URL | COINS</code>\n\n"
    "<b>Delete episode</b>\n<code>/delep SERIES_UUID EP_NO</code>"
)
COMMANDS = (
    "<b>Content</b>\n/list · /delmovie UUID · /addep ... · /delep UUID EP\n\n"
    "<b>Top-ups</b>\n/pending · /approve UUID · /reject UUID\n\n"
    "<b>Users</b>\n/addcoin EMAIL AMOUNT · /removecoin EMAIL AMOUNT\n"
    "/addvip EMAIL DAYS · /removevip EMAIL · /user EMAIL\n"
    "/addadmin EMAIL · /removeadmin EMAIL\n\n"
    "<b>Website</b>\n/setmarquee TEXT or off\n"
    "/setad TITLE | IMAGE_HTTPS_URL | DESTINATION_HTTPS_URL\n"
    "/setad off · /adstatus\n/settelegram CONTACT\n"
    "Video: send MOVIE_UUID | 480/1080 or SERIES_UUID | EP_NO | 480/1080\n"
    "/setpay kpay|wave INFO\n/setvipprice 7|30 PRICE\n"
    "/setcoinprice 20|50|100 PRICE · /setcheckin COINS\n\n"
    "/stats · /requests · /done_req UUID"
)


def esc(value):
    return html.escape(str(value if value is not None else ""), quote=False)


class IsOwner(BaseFilter):
    async def __call__(self, event):
        return bool(event.from_user and event.from_user.id in OWNER_IDS)


router.message.filter(IsOwner())
router.callback_query.filter(IsOwner())


async def db(fn):
    return await asyncio.to_thread(fn)


async def setting(key):
    rows = await db(lambda: sb.table("site_settings").select("value").eq("key", key).limit(1).execute().data)
    return rows[0]["value"] if rows else ""


async def set_setting(key, value):
    await db(lambda: sb.table("site_settings").upsert({"key": key, "value": str(value)}).execute())


def pending_kb(rid):
    return InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text="✅ Approve", callback_data=f"ap:{rid}"),
        InlineKeyboardButton(text="❌ Reject", callback_data=f"rj:{rid}"),
    ]])


async def send_stats(m):
    async def count(table, column=None, value=None):
        def run():
            q = sb.table(table).select("*", count="exact", head=True)
            if column:
                q = q.eq(column, value)
            return q.execute().count or 0
        return await db(run)

    now = datetime.now(timezone.utc).isoformat()
    try:
        users, movies, series, eps, pending, requests, vip = await asyncio.gather(
            count("profiles"), count("movies", "content_type", "MOVIE"),
            count("movies", "content_type", "SERIES"), count("episodes"),
            count("topup_requests", "status", "PENDING"),
            count("movie_requests", "status", "PENDING"),
            db(lambda: sb.table("profiles").select("id", count="exact", head=True)
               .eq("is_vip", True).gt("vip_expires_at", now).execute().count or 0),
        )
        await m.answer(
            "📊 <b>Hentai Kabar Stats</b>\n"
            f"👥 Users: <b>{users}</b>\n🎬 Movies: <b>{movies}</b>\n"
            f"📺 Series: <b>{series}</b>\n🎞 Episodes: <b>{eps}</b>\n"
            f"👑 Active VIP: <b>{vip}</b>\n💰 Pending top-ups: <b>{pending}</b>\n"
            f"📩 Pending requests: <b>{requests}</b>", parse_mode="HTML"
        )
    except Exception as e:
        log.exception("stats failed")
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


async def send_pending(m):
    try:
        rows = await db(lambda: sb.table("topup_requests").select("*, profiles(email)")
                        .eq("status", "PENDING").order("created_at").limit(20).execute().data)
        if not rows:
            return await m.answer("✅ No pending top-ups.")
        for r in rows:
            profile = r.get("profiles") or {}
            cap = (
                f"💰 <b>{esc(r.get('package_label'))}</b> – {esc(r.get('price'))}\n"
                f"👤 {esc(profile.get('email'))}\n🆔 <code>{esc(r['id'])}</code>"
            )
            try:
                signed = await db(lambda: sb.storage.from_("receipts").create_signed_url(r["receipt_path"], 600))
                url = signed.get("signedURL") or signed.get("signed_url")
                if not url:
                    raise ValueError("Signed receipt URL was not returned")
                await m.answer_photo(url, caption=cap, parse_mode="HTML", reply_markup=pending_kb(r["id"]))
            except Exception:
                await m.answer(cap + "\n⚠️ Could not load receipt", parse_mode="HTML", reply_markup=pending_kb(r["id"]))
    except Exception as e:
        log.exception("pending topups failed")
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


async def do_approve(rid):
    return await db(lambda: sb.rpc("approve_topup", {"p_request_id": rid}).execute())


async def do_reject(rid):
    return await db(lambda: sb.rpc("reject_topup", {"p_request_id": rid}).execute())


@router.message(CommandStart())
async def start(m: Message):
    await m.answer("👑 <b>Hentai Kabar Admin Panel</b>\nChoose an action below.", parse_mode="HTML", reply_markup=MENU)


@router.message(Command("help"))
@router.message(F.text == "❔ Commands")
async def help_cmd(m: Message):
    await m.answer(COMMANDS, parse_mode="HTML")


@router.message(F.text == "🎬 Content Guide")
@router.message(Command("guide"))
async def guide_cmd(m: Message):
    await m.answer(GUIDE, parse_mode="HTML")


@router.message(F.text == "📊 Stats")
@router.message(Command("stats"))
async def stats_cmd(m: Message):
    await send_stats(m)


@router.message(F.text == "💰 Pending Top-ups")
@router.message(Command("pending"))
async def pending_cmd(m: Message):
    await send_pending(m)


@router.message(F.text == "📩 Movie Requests")
@router.message(Command("requests"))
async def requests_cmd(m: Message):
    try:
        rows = await db(lambda: sb.table("movie_requests").select("*, profiles(email)")
                        .eq("status", "PENDING").order("created_at").limit(30).execute().data)
        if not rows:
            return await m.answer("✅ No pending requests.")
        for r in rows:
            profile = r.get("profiles") or {}
            msg = (
                f"🎬 <b>{esc(r.get('title'))}</b>\n{esc(r.get('note'))}\n"
                f"👤 {esc(profile.get('email'))}\n<code>/done_req {esc(r['id'])}</code>"
            )
            await m.answer(msg, parse_mode="HTML")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(F.text == "⚙️ Settings")
@router.message(Command("settings"))
async def settings_cmd(m: Message):
    keys = ["marquee_text", "banner_ad_title", "banner_ad_image", "banner_ad_url",
            "kpay_info", "wave_info", "vip7_price", "vip30_price",
            "coin20_price", "coin50_price", "coin100_price", "checkin_coins"]
    try:
        rows = await db(lambda: sb.table("site_settings").select("key,value").in_("key", keys).execute().data)
        vals = {x["key"]: x["value"] for x in rows}
        lines = ["⚙️ <b>Website Settings</b>"]
        for key in keys:
            value = vals.get(key, "") or "(not set)"
            if key in ("banner_ad_image", "banner_ad_url") and len(value) > 55:
                value = value[:52] + "..."
            lines.append(f"<code>{key}</code>: {esc(value)}")
        await m.answer("\n".join(lines), parse_mode="HTML")
        await m.answer(COMMANDS, parse_mode="HTML")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


# Photo publishing: title | type | genres | description | 480 | 1080 | download | coins
@router.message(F.photo)
async def publish_photo(m: Message):
    caption = (m.caption or "").strip()
    parts = [x.strip() for x in caption.split("|")]
    if len(parts) != 8:
        return await m.answer("❌ Caption needs 8 fields. Use /guide for the exact format.")
    title, content_type, genre, description, u480, u1080, download_url, cost = parts
    content_type = content_type.upper()
    if not title or content_type not in ("MOVIE", "SERIES") or not cost.isdigit():
        return await m.answer("❌ Invalid title, type, or coin cost.")
    if any(x and not x.startswith("https://") for x in (u480, u1080, download_url)):
        return await m.answer("❌ Video and download URLs must use https://")
    try:
        photo = m.photo[-1]
        file = await m.bot.get_file(photo.file_id)
        data = await m.bot.download_file(file.file_path)
        path = f"{uuid.uuid4()}.jpg"
        await db(lambda: sb.storage.from_("posters").upload(path, data.getvalue(), {"content-type": "image/jpeg", "upsert": "false"}))
        poster = sb.storage.from_("posters").get_public_url(path)
        row = {
            "title": title, "content_type": content_type, "genre": genre,
            "description": description, "poster_url": poster,
            "url_480p": u480 or None, "url_1080p": u1080 or None,
            "download_url": download_url or None, "coin_cost": int(cost),
        }
        res = await db(lambda: sb.table("movies").insert(row).execute())
        await m.answer(f"✅ Published <b>{esc(title)}</b>\nID: <code>{esc(res.data[0]['id'])}</code>", parse_mode="HTML")
    except Exception as e:
        log.exception("publish failed")
        await m.answer(f"❌ Publish failed: {esc(e)}", parse_mode="HTML")


async def upload_stream_video(file_bytes: bytes, filename: str, mime_type: str = "video/mp4"):
    if not CLOUDFLARE_ACCOUNT_ID or not CLOUDFLARE_API_TOKEN:
        raise RuntimeError("Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in bot .env first.")
    api = f"https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/stream"
    headers = {"Authorization": f"Bearer {CLOUDFLARE_API_TOKEN}"}
    async with aiohttp.ClientSession() as session:
        async with session.post(api + "/direct_upload", headers=headers, json={
            "maxDurationSeconds": 7200, "requireSignedURLs": True,
            "allowedOrigins": ["hentaikabar.vercel.app", "hentaikabar-git-feature-cloudflare-streaming-mrblank199.vercel.app"],
        }) as response:
            payload = await response.json()
            if response.status >= 300 or not payload.get("success"):
                raise RuntimeError("Cloudflare could not create upload URL.")
        upload = payload["result"]
        form = aiohttp.FormData()
        form.add_field("file", file_bytes, filename=filename, content_type=mime_type or "video/mp4")
        async with session.post(upload["uploadURL"], data=form) as response:
            if response.status >= 300:
                raise RuntimeError(f"Cloudflare video upload failed ({response.status}).")
    return "cfstream:" + upload["uid"]


@router.message(F.video)
async def publish_cloudflare_video(m: Message):
    parts = [x.strip() for x in (m.caption or "").split("|")]
    if len(parts) not in (2, 3):
        return await m.answer("Caption: MOVIE_UUID | 480/1080 or SERIES_UUID | EP_NO | 480/1080")
    video = m.video
    if video.file_size and video.file_size > 20 * 1024 * 1024:
        return await m.answer("❌ Telegram Bot API download limit is 20 MB. Use Website Admin upload for this file.")
    try:
        if len(parts) == 2:
            target_id, quality = parts
            if quality not in ("480", "1080"): return await m.answer("Quality must be 480 or 1080.")
            row = await db(lambda: sb.table("movies").select("id").eq("id", target_id).maybe_single().execute().data)
            if not row: return await m.answer("❌ Movie/series not found.")
            table, row_id = "movies", target_id
        else:
            series_id, episode_no, quality = parts
            if not episode_no.isdigit() or quality not in ("480", "1080"):
                return await m.answer("Episode format: SERIES_UUID | EP_NO | 480/1080")
            row = await db(lambda: sb.table("episodes").select("id").eq("series_id", series_id)
                           .eq("episode_number", int(episode_no)).maybe_single().execute().data)
            if not row: return await m.answer("❌ Episode not found. Add the episode first with /addep.")
            table, row_id = "episodes", row["id"]
        status = await m.answer("⏳ Downloading from Telegram and uploading to Cloudflare…")
        telegram_file = await m.bot.get_file(video.file_id)
        downloaded = await m.bot.download_file(telegram_file.file_path)
        stream_ref = await upload_stream_video(downloaded.getvalue(), video.file_name or "video.mp4", video.mime_type or "video/mp4")
        column = "url_480p" if quality == "480" else "url_1080p"
        await db(lambda: sb.table(table).update({column: stream_ref}).eq("id", row_id).execute())
        watch_url = (
            f"https://hentaikabar.vercel.app/watch/{series_id}?ep={row_id}"
            if len(parts) == 3 else f"https://hentaikabar.vercel.app/watch/{row_id}"
        )
        await status.edit_text(
            f"✅ {quality}p video uploaded and linked to the website.\\n"
            "⏳ Cloudflare is processing the video; the player will become available automatically.\\n"
            f'🔗 <a href="{watch_url}">Open on Hentai Kabar</a>',
            parse_mode="HTML",
            disable_web_page_preview=True,
        )
    except Exception as e:
        log.exception("Cloudflare Telegram upload failed")
        await m.answer(f"❌ Upload failed: {esc(e)}", parse_mode="HTML")


@router.message(Command("addep"))
async def add_episode(m: Message, command: CommandObject):
    parts = [x.strip() for x in (command.args or "").split("|")]
    if len(parts) != 7 or not parts[1].isdigit() or not parts[6].isdigit():
        return await m.answer("Usage: /addep SERIES_UUID | EP_NO | TITLE | 480P | 1080P | DOWNLOAD | COINS")
    sid, num, title, u480, u1080, dl, coins = parts
    if any(x and not x.startswith("https://") for x in (u480, u1080, dl)):
        return await m.answer("❌ URLs must use https://")
    try:
        series = await db(lambda: sb.table("movies").select("id,content_type").eq("id", sid).maybe_single().execute().data)
        if not series or series.get("content_type") != "SERIES":
            return await m.answer("❌ Series not found.")
        await db(lambda: sb.table("episodes").insert({
            "series_id": sid, "episode_number": int(num), "title": title,
            "url_480p": u480 or None, "url_1080p": u1080 or None,
            "download_url": dl or None, "coin_cost": int(coins),
        }).execute())
        await m.answer(f"✅ Episode {num} added.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("list"))
async def list_movies(m: Message):
    try:
        rows = await db(lambda: sb.table("movies").select("id,title,content_type,created_at")
                        .order("created_at", desc=True).limit(20).execute().data)
        if not rows:
            return await m.answer("No movies or series yet.")
        for r in rows:
            await m.answer(
                f"🎬 <b>{esc(r['title'])}</b> ({esc(r['content_type'])})\n"
                f"<code>{esc(r['id'])}</code>\n/delmovie {esc(r['id'])}",
                parse_mode="HTML",
            )
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("delmovie"))
async def delete_movie(m: Message, command: CommandObject):
    mid = (command.args or "").strip()
    if not mid:
        return await m.answer("Usage: /delmovie <movie_or_series_uuid>")
    try:
        res = await db(lambda: sb.table("movies").delete().eq("id", mid).execute())
        await m.answer("🗑️ Deleted." if res.data else "Not found.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("delep"))
async def delete_episode(m: Message, command: CommandObject):
    args = (command.args or "").split()
    if len(args) != 2 or not args[1].isdigit():
        return await m.answer("Usage: /delep <series_id> <ep_num>")
    try:
        res = await db(lambda: sb.table("episodes").delete().eq("series_id", args[0])
                       .eq("episode_number", int(args[1])).execute())
        await m.answer("🗑️ Deleted." if res.data else "Not found.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.callback_query(F.data.startswith(("ap:", "rj:")))
async def topup_callback(c: CallbackQuery):
    action, rid = c.data.split(":", 1)
    try:
        await (do_approve(rid) if action == "ap" else do_reject(rid))
    except Exception as e:
        return await c.answer(str(e)[:180], show_alert=True)
    await c.answer("Done")
    label = "✅ APPROVED" if action == "ap" else "❌ REJECTED"
    try:
        await c.message.edit_caption(caption=(c.message.caption or "") + f"\n\n<b>{label}</b>",
                                     parse_mode="HTML", reply_markup=None)
    except Exception:
        await c.message.edit_text((c.message.text or "") + f"\n\n{label}", reply_markup=None)


@router.message(Command("approve"))
async def approve_cmd(m: Message, command: CommandObject):
    rid = (command.args or "").strip()
    if not rid:
        return await m.answer("Usage: /approve <topup_uuid>")
    try:
        await do_approve(rid)
        await m.answer("✅ Approved.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("reject"))
async def reject_cmd(m: Message, command: CommandObject):
    rid = (command.args or "").strip()
    if not rid:
        return await m.answer("Usage: /reject <topup_uuid>")
    try:
        await do_reject(rid)
        await m.answer("❌ Rejected.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("addcoin"))
async def add_coin(m: Message, command: CommandObject):
    args = (command.args or "").split()
    if len(args) != 2 or not re.fullmatch(r"\d+", args[1]) or int(args[1]) < 1:
        return await m.answer("Usage: /addcoin <email> <positive_amount>")
    try:
        balance = await db(lambda: sb.rpc("admin_adjust_coins", {
            "p_email": args[0].lower(), "p_amount": int(args[1])
        }).execute().data)
        await m.answer(f"🪙 Balance for <b>{esc(args[0])}</b>: <b>{balance}</b>", parse_mode="HTML")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("removecoin"))
async def remove_coin(m: Message, command: CommandObject):
    args = (command.args or "").split()
    if len(args) != 2 or not args[1].isdigit() or int(args[1]) < 1:
        return await m.answer("Usage: /removecoin <email> <positive_amount>")
    try:
        balance = await db(lambda: sb.rpc("admin_adjust_coins", {
            "p_email": args[0].lower(), "p_amount": -int(args[1])
        }).execute().data)
        await m.answer(
            f"✅ Removed coins from <b>{esc(args[0])}</b>. New balance: <b>{balance}</b>",
            parse_mode="HTML",
        )
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("addvip"))
async def add_vip(m: Message, command: CommandObject):
    args = (command.args or "").split()
    if len(args) != 2 or not args[1].isdigit() or not 1 <= int(args[1]) <= 3650:
        return await m.answer("Usage: /addvip <email> <days 1-3650>")
    try:
        expiry = await db(lambda: sb.rpc("admin_add_vip_days", {
            "p_email": args[0].lower(), "p_days": int(args[1])
        }).execute().data)
        await m.answer(f"👑 VIP for <b>{esc(args[0])}</b> until <b>{esc(str(expiry)[:10])}</b>", parse_mode="HTML")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("removevip"))
async def remove_vip(m: Message, command: CommandObject):
    email = (command.args or "").strip().lower()
    if not email:
        return await m.answer("Usage: /removevip <email>")
    try:
        res = await db(lambda: sb.table("profiles").update({
            "is_vip": False, "vip_expires_at": None
        }).ilike("email", email).execute())
        await m.answer("User not found." if not res.data else f"🚫 VIP removed for <b>{esc(email)}</b>.", parse_mode="HTML")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("addadmin"))
async def add_admin(m: Message, command: CommandObject):
    email = (command.args or "").strip().lower()
    if not email:
        return await m.answer("Usage: /addadmin <email>")
    try:
        res = await db(lambda: sb.table("profiles").update({"is_admin": True}).ilike("email", email).execute())
        await m.answer("User not found." if not res.data else f"🛠️ <b>{esc(email)}</b> is now ADMIN.", parse_mode="HTML")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("removeadmin"))
async def remove_admin(m: Message, command: CommandObject):
    email = (command.args or "").strip().lower()
    if not email:
        return await m.answer("Usage: /removeadmin <email>")
    try:
        res = await db(lambda: sb.table("profiles").update({"is_admin": False}).ilike("email", email).execute())
        await m.answer("User not found." if not res.data else f"✅ Admin role removed from <b>{esc(email)}</b>.", parse_mode="HTML")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("user"))
async def user_info(m: Message, command: CommandObject):
    email = (command.args or "").strip().lower()
    if not email:
        return await m.answer("Usage: /user <email>")
    try:
        p = await db(lambda: sb.table("profiles")
                     .select("id,email,coins,is_vip,vip_expires_at,is_admin,last_checkin_date")
                     .ilike("email", email).maybe_single().execute().data)
        if not p:
            return await m.answer("User not found.")
        exp = p.get("vip_expires_at")
        active = bool(p.get("is_vip") and exp and datetime.fromisoformat(exp.replace("Z", "+00:00")) > datetime.now(timezone.utc))
        await m.answer(
            f"👤 <b>{esc(p.get('email'))}</b>\n🪙 Coins: <b>{p.get('coins', 0)}</b>\n"
            f"👑 VIP: <b>{'ACTIVE until ' + exp[:10] if active else 'No / expired'}</b>\n"
            f"🛠 Admin: <b>{bool(p.get('is_admin'))}</b>\n"
            f"📅 Last check-in: {esc(p.get('last_checkin_date'))}",
            parse_mode="HTML",
        )
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("done_req"))
async def done_request(m: Message, command: CommandObject):
    rid = (command.args or "").strip()
    if not rid:
        return await m.answer("Usage: /done_req <request_uuid>")
    try:
        res = await db(lambda: sb.table("movie_requests").update({"status": "COMPLETED"})
                       .eq("id", rid).eq("status", "PENDING").execute())
        await m.answer("✅ Marked COMPLETED." if res.data else "Not found or already processed.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("setmarquee"))
async def set_marquee(m: Message, command: CommandObject):
    value = (command.args or "").strip()
    if not value:
        return await m.answer("Usage: /setmarquee <text> or /setmarquee off")
    try:
        await set_setting("marquee_text", "" if value.lower() == "off" else value)
        await m.answer("✅ Marquee updated.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("setad"))
async def set_ad(m: Message, command: CommandObject):
    raw = (command.args or "").strip()
    if not raw:
        return await m.answer(
            "Usage: /setad <title> | <https_image_url> | <https_destination_url>\n"
            "Or /setad off"
        )
    try:
        if raw.lower() == "off":
            await db(lambda: sb.table("site_settings").upsert([
                {"key": "banner_ad_title", "value": ""},
                {"key": "banner_ad_image", "value": ""},
                {"key": "banner_ad_url", "value": ""},
                {"key": "popup_ad_url", "value": ""},
            ]).execute())
            return await m.answer("✅ Banner ad disabled for Free members.")
        parts = [x.strip() for x in raw.split("|")]
        if len(parts) != 3 or not parts[0]:
            return await m.answer("❌ Use: /setad Title | HTTPS_IMAGE_URL | HTTPS_DESTINATION_URL")
        title, image, target = parts
        if not image.lower().startswith("https://"):
            return await m.answer("❌ Banner image URL must start with https://")
        if target and not target.lower().startswith("https://"):
            return await m.answer("❌ Destination URL must start with https://")
        await db(lambda: sb.table("site_settings").upsert([
            {"key": "banner_ad_title", "value": title},
            {"key": "banner_ad_image", "value": image},
            {"key": "banner_ad_url", "value": target},
            {"key": "popup_ad_url", "value": ""},
        ]).execute())
        await m.answer("✅ First-party banner updated. Free members see it; active VIP members do not.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("adstatus"))
async def ad_status(m: Message):
    try:
        vals = await db(lambda: sb.table("site_settings").select("key,value")
                        .in_("key", ["banner_ad_title", "banner_ad_image", "banner_ad_url"]).execute().data)
        d = {x["key"]: x["value"] for x in vals}
        await m.answer(
            "📢 <b>Banner status</b>\n"
            f"Title: {esc(d.get('banner_ad_title') or '(empty)')}\n"
            f"Image: {esc('SET' if d.get('banner_ad_image') else 'EMPTY')}\n"
            f"Destination: {esc('SET' if d.get('banner_ad_url') else 'EMPTY')}",
            parse_mode="HTML",
        )
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("settelegram"))
async def set_telegram(m: Message, command: CommandObject):
    value = (command.args or "").strip()
    if not value:
        return await m.answer("Usage: /settelegram <@channel_or_https_url> or /settelegram off")
    if value.lower() != "off" and not (value.startswith("@") or value.startswith("https://")):
        return await m.answer("❌ Use a Telegram @username or HTTPS link.")
    try:
        await set_setting("telegram_contact", "" if value.lower() == "off" else value)
        await m.answer("✅ Telegram contact updated.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("setpay"))
async def set_pay(m: Message, command: CommandObject):
    args = (command.args or "").split(maxsplit=1)
    if len(args) != 2 or args[0].lower() not in ("kpay", "wave"):
        return await m.answer("Usage: /setpay <kpay|wave> <payment_info>")
    try:
        await set_setting(f"{args[0].lower()}_info", args[1].strip())
        await m.answer(f"✅ {args[0].upper()} info updated.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("setvipprice"))
async def set_vip_price(m: Message, command: CommandObject):
    args = (command.args or "").split(maxsplit=1)
    if len(args) != 2 or args[0] not in ("7", "30"):
        return await m.answer("Usage: /setvipprice <7|30> <price>")
    try:
        await set_setting(f"vip{args[0]}_price", args[1].strip())
        await m.answer("✅ VIP price updated.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("setcoinprice"))
async def set_coin_price(m: Message, command: CommandObject):
    args = (command.args or "").split(maxsplit=1)
    if len(args) != 2 or args[0] not in ("20", "50", "100"):
        return await m.answer("Usage: /setcoinprice <20|50|100> <price>")
    try:
        await set_setting(f"coin{args[0]}_price", args[1].strip())
        await m.answer("✅ Coin package price updated.")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


@router.message(Command("setcheckin"))
async def set_checkin(m: Message, command: CommandObject):
    value = (command.args or "").strip()
    if not value.isdigit() or not 1 <= int(value) <= 1000:
        return await m.answer("Usage: /setcheckin <coins 1-1000>")
    try:
        await set_setting("checkin_coins", value)
        await m.answer(f"✅ Daily check-in reward is now {value} coin(s).")
    except Exception as e:
        await m.answer(f"❌ {esc(e)}", parse_mode="HTML")


async def main():
    bot = Bot(BOT_TOKEN)
    dp = Dispatcher()
    dp.include_router(router)
    log.info("Hentai Kabar admin bot started; owners=%s", sorted(OWNER_IDS))
    try:
        await dp.start_polling(bot)
    finally:
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
