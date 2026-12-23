# 🌱 Krushi Mitra

**An AI-powered smart farming assistant and digital agriculture platform.**

Krushi Mitra is a PostgreSQL-backed web application built with FastAPI. It brings farmer tools, buyer marketplace workflows, administrative management, weather information, and optional AI-assisted farming support into one platform.

> **Project status:** Local development project. No public deployment is claimed.

## ✨ Features

### 👩‍🌾 Farmer workspace
- Farmer registration, authentication, and profile preferences
- Multiple farm profiles and crop tracking
- Soil report storage and farm activity records
- Irrigation and fertilizer schedules
- Harvest, income, and expense records
- Weather forecast and advisory history
- Crop recommendation and disease-prediction history

### 🛒 Marketplace
- Farmer produce listings with image uploads
- Buyer marketplace search and cart management
- Stock-aware checkout and order status progression
- Notifications, reviews, and order history

### 🤖 AI and assistance
- Farming assistant with approved-resource retrieval
- Optional OpenAI-compatible chat provider
- English/Kannada request-language selection
- Optional crop recommendation and plant-disease model training workflows

**Note:** Crop and disease predictions require trained models and evaluation metadata. No pre-trained model or third-party dataset is bundled. AI chat requires a configured provider and API key.

### 🛡️ Admin workspace
- Account verification and activation
- Product moderation and agricultural knowledge review
- Announcements, model registry, and audit log
- Analytics and CSV exports

## 🧰 Tech stack

| Layer | Technologies |
|---|---|
| Backend | Python, FastAPI |
| Database | PostgreSQL, SQLAlchemy |
| Migrations | Alembic |
| Authentication | JWT sessions, Argon2 password hashing, role checks |
| Frontend | HTML, CSS, JavaScript |
| Integrations | Open-Meteo; optional OpenAI-compatible API |
| API documentation | FastAPI / OpenAPI |

## 🚀 Run locally

### Prerequisites
- Python 3.11+
- PostgreSQL 15+

Create the database:

```sql
CREATE DATABASE krushi_mitra;
```

### Setup (Windows PowerShell)

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env` with your local PostgreSQL connection and strong secret values. Never commit `.env`.

Initialize the database:

```powershell
alembic upgrade head
python -m app.seed_admin
python -m scripts.seed_crop_catalog
```

Start the application:

```powershell
uvicorn app.main:app --reload --port 8011
```

- Web application: http://127.0.0.1:8011/
- Interactive API documentation: http://127.0.0.1:8011/docs

## 🌾 Optional model training

Install optional AI dependencies:

```powershell
pip install -r requirements-ai.txt
```

For crop recommendations, provide a licensed CSV with columns `N,P,K,temperature,humidity,ph,rainfall,label`:

```powershell
python scripts/train_crop_model.py dataset/crop_recommendation.csv
```

For disease classification, provide a licensed image dataset arranged in class-named folders:

```powershell
python scripts/train_disease_model.py dataset/PlantVillage
```

The scripts create model files and validation metadata in `trained_models/`. Review model quality and dataset relevance before using predictions.

## 🔌 API areas

The API includes authentication, farms, farm crops, records, soil reports, crop recommendations, disease predictions, weather, chat, products, cart, orders, notifications, and administration.

Authenticated routes use:

```http
Authorization: Bearer <access_token>
```

See `/docs` for request schemas and available endpoints.

## 🔐 Security and production notes

- Keep `.env`, API keys, passwords, local databases, and user uploads out of Git.
- Use HTTPS, strong secrets, database backups, rate limits, and upload scanning before production.
- Weather information uses Open-Meteo.
- AI chat is optional and needs an OpenAI-compatible provider and API key.
- Payments, delivery booking, verified market-price data, SMS/email delivery, field maps, and a complete reviewed Kannada UI translation are not represented as active integrations.

## 👩‍💻 Author

**Raghavikasini A**  
AI & Data Science Undergraduate | Python & Backend Development

---

<p align="center">Built to explore how technology can support smarter and more accessible farming. 🌱</p>
