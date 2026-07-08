# Society Connect

A community platform for sharing jobs, skills, and rentals.

## Project Structure

```
society-connect/
├── backend/          # FastAPI (Python)
└── frontend/         # Next.js (coming soon)
```

## Getting Started (Backend)

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate it
source venv/bin/activate        # Mac/Linux
venv\Scripts\activate           # Windows

# Install dependencies
pip install -r requirements.txt

# Add your config
# Edit the .env file with your database and API credentials

# Run the server
uvicorn main:app --reload
```

## API Docs
Visit http://localhost:8000/docs once the server is running.
