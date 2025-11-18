# Security Setup Guide

## Environment Variables Configuration

This project uses environment variables to store sensitive configuration. **NEVER commit your `.env` file to version control.**

### Initial Setup

1. **Copy the example file:**
   ```bash
   cp .env.example .env
   ```

2. **Generate a secure SECRET_KEY:**
   ```bash
   python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
   ```
   Copy the output and paste it as your `SECRET_KEY` in `.env`

3. **Set up your Telegram Bot:**
   - Message [@BotFather](https://t.me/BotFather) on Telegram
   - Create a new bot with `/newbot` command
   - Copy the bot token and paste it as `TELEGRAM_BOT_TOKEN` in `.env`
   - Message your bot, then get your chat ID from [@userinfobot](https://t.me/userinfobot)
   - Paste your chat ID as `TELEGRAM_CHAT_ID` in `.env`

4. **Configure for development:**
   - Set `DEBUG=True` only for local development
   - Update `ALLOWED_HOSTS` if needed
   - Update `CORS_ALLOWED_ORIGINS` with your frontend URLs

### Production Deployment

When deploying to production:

1. **Set `DEBUG=False`** - This is critical for security
2. **Use a strong, unique SECRET_KEY** - Never reuse the development key
3. **Update `ALLOWED_HOSTS`** - Include your production domain
4. **Regenerate Telegram bot token** - Use a production-specific bot
5. **Use HTTPS** - Ensure all traffic is encrypted
6. **Review CORS settings** - Only allow trusted frontend domains

### Security Checklist

- [ ] `.env` file is in `.gitignore`
- [ ] Strong SECRET_KEY generated (50+ random characters)
- [ ] DEBUG=False in production
- [ ] Telegram bot token is kept secret
- [ ] Database credentials are secure
- [ ] CORS only allows trusted domains
- [ ] HTTPS is enabled in production

## What's Protected

Your `.env` file contains:
- **SECRET_KEY**: Used for Django cryptographic signing
- **TELEGRAM_BOT_TOKEN**: Allows sending messages through your bot
- **TELEGRAM_CHAT_ID**: Your private chat identifier
- **Database credentials**: If using PostgreSQL
- **Redis URL**: For Celery task queue

**These values must remain private!** If accidentally exposed:
1. Regenerate the SECRET_KEY immediately
2. Revoke and regenerate the Telegram bot token via @BotFather
3. Change all database passwords
4. Review access logs for unauthorized activity

## Git Safety

The `.gitignore` file is configured to prevent committing:
- `.env` (all variants)
- Database files (`db.sqlite3`)
- Log files
- Media uploads
- Python cache files

Only `.env.example` (with placeholder values) is safe to commit.
