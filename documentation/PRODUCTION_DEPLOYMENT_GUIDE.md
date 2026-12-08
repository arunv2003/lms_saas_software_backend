# Multi-Tenant LMS SaaS Production Deployment & Operations Guide

This guide details the complete production setup, security configuration, Linux VPS deployment, database resilience, and disaster recovery procedures for the Multi-Tenant LMS SaaS platform.

---

## 1. System Architecture Overview

```mermaid
flowchart TD
    Client([Web Client / Mobile Browser]) -->|HTTPS / WSS| Nginx[Nginx Reverse Proxy: SSL, Gzip, Rate Limiting]
    
    subgraph Frontend Delivery
        Nginx -->|Static HTML/CSS/JS| DistDir[/var/www/lms-saas/frontend/dist]
        Nginx -->|Static Media & PDFs| UploadsDir[/var/www/lms-saas/backend/uploads]
    end

    subgraph Linux VPS PM2 Cluster
        Nginx -->|HTTP REST: /api/*| AppCluster[PM2 Cluster: Node.js / Express Workers]
        Nginx -->|WebSocket: /socket.io/*| SocketEngine[Socket.IO Real-time Engine]
    end

    subgraph Persistence & External Integrations
        AppCluster -->|Replica Set Connection| MongoCluster[(MongoDB Replica Set)]
        AppCluster -->|Signatures & Webhooks| Razorpay[Razorpay Payment Gateway]
        AppCluster -->|SMTP TLS| MailService[SMTP Mail Server: SendGrid / SES]
        AppCluster -->|REST SMS| SMSService[Twilio SMS Gateway]
    end
```

---

## 2. Server Prerequisites (Ubuntu 22.04 / 24.04 LTS)

Minimum Recommended VPS Specs:
- **CPU**: 2+ vCPU Cores
- **RAM**: 4GB+ RAM (2GB minimum with swap)
- **Disk**: 40GB+ NVMe SSD
- **OS**: Ubuntu 22.04 LTS or Ubuntu 24.04 LTS

### Step 1: Base System Hardening & Dependencies
```bash
# Update repositories and install core tools
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw fail2ban certbot python3-certbot-nginx

# Configure UFW Firewall
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP (Let's Encrypt renewal)
sudo ufw allow 443/tcp   # HTTPS / WSS
sudo ufw enable
```

### Step 2: Install Node.js 22 LTS & PM2
```bash
# Install Node.js 22
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Install PM2 Process Manager globally
sudo npm install -g pm2
```

### Step 3: Install MongoDB 7.0 Community Edition (or use MongoDB Atlas)
```bash
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | \
   sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor

echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | \
   sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list

sudo apt update && sudo apt install -y mongodb-org mongodb-org-tools
sudo systemctl enable --now mongod
```

---

## 3. Project Deployment & Build Steps

```bash
# Create application root directory
sudo mkdir -p /var/www/lms-saas
sudo chown -R $USER:$USER /var/www/lms-saas

# Clone repository
git clone <your-git-repo-url> /var/www/lms-saas
cd /var/www/lms-saas

# 1. Install & Build Backend
cd /var/www/lms-saas/backend
npm ci
npm run build

# 2. Install & Build Frontend
cd /var/www/lms-saas/frontend
npm ci
npm run build
```

---

## 4. Production Environment Configuration

Copy the production template into the backend:
```bash
cp /var/www/lms-saas/backend/.env.production.example /var/www/lms-saas/backend/.env
chmod 600 /var/www/lms-saas/backend/.env
```

Ensure the following keys are populated with live secrets:
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: generate with `openssl rand -base64 64`
- `MONGO_URI`: production MongoDB URI with replica set and auth
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`: live gateway keys
- `COOKIE_DOMAIN`: `.yourdomain.com` for cross-subdomain authentication cookies
- `COOKIE_SECURE`: `true`

---

## 5. PM2 Cluster Management

Start the cluster using the bundled `ecosystem.config.cjs`:
```bash
cd /var/www/lms-saas/backend
pm2 start ecosystem.config.cjs --env production

# Save PM2 process list and configure auto-start on server boot
pm2 save
pm2 startup
```

### Zero-Downtime Rolling Update:
```bash
# Pull new release
git pull origin main

# Rebuild
cd /var/www/lms-saas/backend && npm ci && npm run build
cd /var/www/lms-saas/frontend && npm ci && npm run build

# Reload PM2 workers one-by-one without dropping active requests
pm2 reload lms-saas-backend
```

---

## 6. Nginx & SSL Configuration

1. Copy the Nginx configuration:
```bash
sudo cp /var/www/lms-saas/backend/documentation/nginx.conf /etc/nginx/sites-available/lms-saas.conf
sudo ln -s /etc/nginx/sites-available/lms-saas.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
```

2. Issue Wildcard / Multi-Domain SSL Certificate with Certbot:
```bash
sudo certbot --nginx -d yourdomain.com -d *.yourdomain.com
```

3. Validate configuration and restart Nginx:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

---

## 7. Security Hardening Checklist

| Security Layer | Implementation Detail | Status |
| :--- | :--- | :--- |
| **Transport Layer** | HTTPS TLS 1.3 enforced, HSTS preload, HTTP->HTTPS redirect | Configured in `nginx.conf` |
| **WebSockets** | WSS secure upgrade, JWT handshake verification, Tenant check | Configured in `socket.service.ts` |
| **HTTP Headers** | Helmet CSP, X-Frame-Options SAMEORIGIN, nosniff, XSS Protection | Configured in `app.ts` |
| **CORS** | Strict domain origin whitelist, credentials support | Configured in `app.ts` |
| **Auth Cookies** | `HttpOnly`, `SameSite=Strict`, `Secure=true`, domain scoping | Configured in `auth.controller.ts` |
| **Rate Limiting** | General API (100 req/min), Auth (20 req/15min), Password reset (5 req/30min) | Enforced via `express-rate-limit` |
| **File Uploads** | File extension whitelist, 100MB limit, basename sanitization | Enforced in `upload.ts` |
| **Payments** | HMAC-SHA256 signature verification, Idempotent transaction states | Tested & verified in `payment.service.ts` |
| **Assessment Security** | Correct answers stripped from client payloads, server deadline clamping | Tested & verified in `assessment.service.ts` |
| **Tenant Isolation** | Server derived `instituteId`, DB compound indexes, cross-tenant block | Verified in `requireTenant` & tests |

---

## 8. Health Monitoring & Diagnostics

- **Health Check Endpoint**:
  ```bash
  curl -I https://yourdomain.com/api/health
  # Response: HTTP/2 200 OK
  # Body: {"status":"UP","timestamp":"...","service":"LMS Multi-Tenant SaaS Backend"}
  ```
- **PM2 Process Health**:
  ```bash
  pm2 status
  pm2 monit
  ```
- **PM2 Logs**:
  ```bash
  pm2 logs lms-saas-backend --lines 100
  ```

---

## 9. Automated Database Backups & Disaster Recovery

### Configure Daily Cron Backup:
```bash
chmod +x /var/www/lms-saas/backend/documentation/backup.sh
chmod +x /var/www/lms-saas/backend/documentation/restore.sh

# Open crontab
crontab -e

# Run every night at 2:00 AM UTC
0 2 * * * /var/www/lms-saas/backend/documentation/backup.sh >> /var/log/lms_backup.log 2>&1
```

### Point-in-Time Restore:
```bash
/var/www/lms-saas/backend/documentation/restore.sh /var/backups/mongodb/lms-saas/lms_backup_YYYYMMDD_HHMMSS.gz
```

---

## 10. Rollback Procedure

In the event of a breaking change or critical production issue:
1. **Revert Application Code**:
   ```bash
   cd /var/www/lms-saas
   git checkout <previous_stable_commit_hash>
   cd backend && npm run build
   cd ../frontend && npm run build
   pm2 reload lms-saas-backend
   ```
2. **Revert Database (if migrations ran)**:
   ```bash
   /var/www/lms-saas/backend/documentation/restore.sh /var/backups/mongodb/lms-saas/<pre_deployment_backup>.gz
   ```
3. **Verify Health**:
   ```bash
   curl -s https://yourdomain.com/api/health | grep '"status":"UP"'
   ```
