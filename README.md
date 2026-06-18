# StudyMind – AI-Powered Study Planning Platform

## Overview

StudyMind is an AI-powered study planning platform designed to help students organize their learning process, manage study schedules, track academic progress, and receive personalized assistance through an integrated AI tutor.

The application combines study management features with Large Language Model (LLM) capabilities to generate study plans, provide academic guidance, and support efficient learning workflows.

---

## Key Features

* Study schedule creation and management
* Subject-wise progress tracking
* AI-generated personalized study plans
* AI Tutor for academic assistance and concept clarification
* Smart note generation and summarization
* Progress dashboard and learning insights
* Persistent data storage using SQLite

---

## Technology Stack

### Frontend

* HTML5
* CSS3
* JavaScript

### Backend

* Python
* Flask
* Flask-CORS

### Database

* SQLite

### AI Integration

* Groq API
* Llama 3.3 70B Versatile

### Development & Deployment

* Git
* GitHub
* Render

---

## System Architecture

```text
Client (Browser)
       │
       ▼
Frontend (HTML/CSS/JavaScript)
       │
       ▼
Flask Backend
       │
       ├── SQLite Database
       │
       └── Groq LLM API
```

---

## Project Structure

```text
studymind/
├── app.py
├── requirements.txt
├── Procfile
├── templates/
├── static/
├── README.md
└── .env
```

---

## Installation

```bash
git clone <repository-url>
cd studymind

pip install -r requirements.txt

python app.py
```

The application will be available at:

```text
http://127.0.0.1:5000
```

---

## Environment Variables

Create a `.env` file in the project root directory:

```env
GROQ_API_KEY=your_groq_api_key
```

---

## Future Enhancements

* User authentication and profile management
* Cloud database integration
* Study analytics and performance prediction
* PDF export for study reports
* Adaptive learning recommendations

---

## Author

Aditya Dev Pathak

B.Tech – Computer Science & Engineering (AI & ML)

Sarala Birla University
