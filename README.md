# Hentai Kabar – Movie & Series Streaming (Vite + React + Tailwind + Supabase)

Mobile-first Asian OTT UI with 480p free / 1080p VIP, coins, secure downloads, admin dashboard and a Telegram admin bot.

## 1. Supabase setup
1. Create a project at https://supabase.com.
2. **SQL Editor → New query**, paste all of `supabase/schema.sql`, click **Run**. It is idempotent, so you can re-run it after updates.
3. **Authentication → Providers → Email**: turn **OFF** "Confirm email" so new users can log in immediately.
4. **Project Settings → API**: copy the *Project URL*, the *anon* key and the *service_role* key (service_role is for the bot only).

## 2. Make owners admins (multiple allowed)
Have each owner sign up on the site first, then run in the SQL Editor:
```sql
update public.profiles set is_admin = true
where email in ('owner1@example.com', 'owner2@example.com');
```
Admins see the Admin icon on mobile and can open `/admin`.

## 3. Run the frontend locally
```bash
cp .env.example .env     # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```
Production build: `npm run build` (output in `dist/`).

## 4. Deploy to Vercel
1. Push the project to GitHub.
2. Vercel → **Add New Project** → import the repo (Framework: Vite).
3. Add Environment Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` only.
4. Deploy. `vercel.json` already rewrites all routes to `index.html`.

## 5. Site settings
Open `/admin` → **Site & Ad Settings** to configure the marquee, first-party sponsor banner title/image/destination, Telegram contact, and KPay/Wave information. The banner is shown to Free members and hidden for active VIP members. It uses an HTTPS image URL and does not require third-party pop-up scripts or VPN-only ad networks. The Telegram bot writes the same `banner_ad_title`, `banner_ad_image`, and `banner_ad_url` keys.

## 6. Telegram admin bot on a Linux VPS (systemd)
```bash
cd /opt && git clone <your-repo> streamflix && cd streamflix/bot
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env && nano .env     # BOT_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_KEY, OWNER_IDS=111,222
python website_publisher.py           # test, then Ctrl+C
```
Create `/etc/systemd/system/streamflix-bot.service`:
```ini
[Unit]
Description=Hentai Kabar Telegram Admin Bot
After=network-online.target

[Service]
WorkingDirectory=/opt/streamflix/bot
ExecStart=/opt/streamflix/bot/venv/bin/python website_publisher.py
Restart=always
RestartSec=5
User=www-data

[Install]
WantedBy=multi-user.target
```
```bash
sudo chown -R www-data /opt/streamflix/bot
sudo systemctl daemon-reload
sudo systemctl enable --now streamflix-bot
sudo journalctl -u streamflix-bot -f
```

### Bot commands
| Command | Purpose |
|---|---|
| `/start` | Control panel with buttons |
| Photo + caption | `Title \| MOVIE/SERIES \| Genres \| Description \| 480p \| 1080p \| download \| coin_cost` |
| `/addep <series_id> \| <ep> \| <title> \| <480p> \| <1080p> \| <coins>` | Add episode |
| `/list`, `/delmovie <id>`, `/delep <series_id> <ep>` | Manage content |
| `/pending`, `/approve <id>`, `/reject <id>` | Top-ups (inline buttons too) |
| `/addcoin <email> <n>`, `/addvip <email> <days>`, `/user <email>` | Users |
| `/requests`, `/done_req <id>`, `/stats` | Requests and stats |
| `/setmarquee <text\|off>` | Set announcement text |
| `/setad TITLE | IMAGE_URL | DESTINATION_URL`, `/setad off`, `/adstatus` | First-party sponsor banner for Free members; hidden for VIP |
| `/setpay <kpay\|wave> <info>`, `/setvipprice`, `/setcoinprice`, `/setcheckin` | Payment, package prices, and daily reward |

## Database migrations

Apply migrations in timestamp order. The access-control migration removes old permissive policies and grants; the top-up migration validates package values and serializes daily check-ins. Do not rerun the original schema file on a live database as a substitute for migrations.

## Security notes
- The frontend only uses the anon key. `service_role` lives only in `bot/.env`.
- Browsing uses the views `public_movies` and `public_episodes`, which hide `url_1080p` and `download_url`. Base tables are admin-only through RLS.
- Coins, VIP and admin flags can't be written by the client (no UPDATE privilege on `profiles`). All changes go through `SECURITY DEFINER` RPCs that use `FOR UPDATE` row locks.
- Receipts are in a private bucket and are viewed only through signed URLs.
- Active VIP means `is_vip = true` and `vip_expires_at > now()`. Expired VIPs behave as free users on both client and server.
