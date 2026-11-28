
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.agent import run_agent


# Create FastAPI application
app = FastAPI(title="Smart AI Agent")


# Allow local and deployed React frontend to communicate
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://smart-ai-agent-wheat.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Define the format of incoming questions
class ChatRequest(BaseModel):
    message: str


# Homepage API
@app.get("/")
def home():
    return {"message": "Welcome to Smart AI Agent!"}


# Chat API
@app.post("/chat")
def chat(request: ChatRequest):
    user_message = request.message

    answer = run_agent(user_message)

    return {
        "response": answer
    }
