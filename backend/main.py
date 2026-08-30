import os
import uuid
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv

from fastapi import (
    Depends,
    FastAPI,
    File,
    HTTPException,
    UploadFile,
    status
)

from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles

from google import genai

from pydantic import BaseModel, Field, EmailStr

from sqlalchemy.orm import Session

from database import Base, engine, get_db

from models import (
    User,
    Document,
    EmailOTP
)

from rag import (
    ingest_pdf,
    search_similar_chunks
)

from auth import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token
)

from email_service import send_otp_email


# ============================================================
# ENVIRONMENT
# ============================================================

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    print("WARNING: GEMINI_API_KEY is not configured.")


# ============================================================
# GEMINI CLIENT
# ============================================================

gemini_client = None

if GEMINI_API_KEY:

    gemini_client = genai.Client(
        api_key=GEMINI_API_KEY
    )

    print("Gemini client initialized successfully.")


# ============================================================
# DATABASE
# ============================================================

Base.metadata.create_all(
    bind=engine
)


# ============================================================
# APPLICATION
# ============================================================

app = FastAPI(
    title="RAG Document Assistant API",
    version="2.0.0",
    description=(
        "Secure RAG Document Assistant with "
        "email OTP authentication."
    )
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# ============================================================
# DIRECTORIES
# ============================================================

UPLOAD_DIR = Path(
    os.getenv(
        "UPLOAD_DIR",
        "uploads"
    )
)

UPLOAD_DIR.mkdir(
    parents=True,
    exist_ok=True
)


# ============================================================
# STATIC FILES
# ============================================================

app.mount(
    "/uploads",
    StaticFiles(
        directory=str(UPLOAD_DIR)
    ),
    name="uploads"
)


# ============================================================
# JWT SECURITY
# ============================================================

security = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(
        security
    ),
    db: Session = Depends(get_db)
):

    token = credentials.credentials

    payload = decode_access_token(token)

    if not payload:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )

    user_id = payload.get("sub")

    if not user_id:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )

    try:

        user_id = int(user_id)

    except (TypeError, ValueError):

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token."
        )

    user = (
        db.query(User)
        .filter(
            User.id == user_id
        )
        .first()
    )

    if not user:

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found."
        )

    return user


# ============================================================
# REQUEST SCHEMAS
# ============================================================

class RegisterRequest(BaseModel):

    email: EmailStr

    password: str = Field(
        ...,
        min_length=8,
        max_length=128
    )


class VerifyOTPRequest(BaseModel):

    email: EmailStr

    otp: str = Field(
        ...,
        min_length=6,
        max_length=6
    )


class ResendOTPRequest(BaseModel):

    email: EmailStr


class LoginRequest(BaseModel):

    email: EmailStr

    password: str = Field(
        ...,
        min_length=1,
        max_length=128
    )


class SearchRequest(BaseModel):

    query: str = Field(
        ...,
        min_length=1,
        max_length=1000
    )

    limit: int = Field(
        default=5,
        ge=1,
        le=20
    )


class AskRequest(BaseModel):

    query: str = Field(
        ...,
        min_length=1,
        max_length=1000
    )

    document_id: int = Field(
        ...,
        gt=0
    )

    limit: int = Field(
        default=5,
        ge=1,
        le=10
    )


# ============================================================
# OTP HELPERS
# ============================================================

OTP_EXPIRY_MINUTES = 10


def generate_otp():

    return str(
        secrets.randbelow(900000) + 100000
    )


def create_otp_record(
    db: Session,
    email: str
):

    otp = generate_otp()

    otp_hash = hash_password(
        otp
    )

    expires_at = (
        datetime.now(timezone.utc)
        + timedelta(
            minutes=OTP_EXPIRY_MINUTES
        )
    )

    (
        db.query(EmailOTP)
        .filter(
            EmailOTP.email == email
        )
        .delete(
            synchronize_session=False
        )
    )

    otp_record = EmailOTP(
        email=email,
        otp_hash=otp_hash,
        expires_at=expires_at
    )

    db.add(
        otp_record
    )

    db.commit()

    return otp


# ============================================================
# ROOT
# ============================================================

@app.get("/")
def root():

    return {
        "message": "RAG Document Assistant API is running",
        "status": "ok",
        "authentication": "enabled"
    }


# ============================================================
# HEALTH
# ============================================================

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "gemini": (
            "configured"
            if gemini_client
            else "not configured"
        )
    }


# ============================================================
# REGISTER
# ============================================================

@app.post("/auth/register")
def register(
    request: RegisterRequest,
    db: Session = Depends(get_db)
):

    email = request.email.lower().strip()

    existing_user = (
        db.query(User)
        .filter(
            User.email == email
        )
        .first()
    )

    if existing_user:

        if existing_user.is_verified:

            raise HTTPException(
                status_code=400,
                detail=(
                    "An account with this email "
                    "already exists."
                )
            )

        existing_user.password_hash = hash_password(
            request.password
        )

        db.commit()

        try:

            otp = create_otp_record(
                db=db,
                email=email
            )

            send_otp_email(
                recipient_email=email,
                otp=otp
            )

        except Exception as e:

            db.rollback()

            raise HTTPException(
                status_code=500,
                detail=(
                    "Failed to send verification email: "
                    f"{str(e)}"
                )
            )

        return {
            "message": (
                "Account already exists but is not "
                "verified. A new OTP has been sent "
                "to your email."
            )
        }

    user = User(
        email=email,
        password_hash=hash_password(
            request.password
        ),
        is_verified=False
    )

    db.add(user)

    db.commit()

    db.refresh(user)

    try:

        otp = create_otp_record(
            db=db,
            email=email
        )

        send_otp_email(
            recipient_email=email,
            otp=otp
        )

    except Exception as e:

        db.delete(user)

        db.commit()

        raise HTTPException(
            status_code=500,
            detail=(
                "Failed to send verification email: "
                f"{str(e)}"
            )
        )

    return {
        "message": (
            "Registration successful. "
            "A verification OTP has been sent "
            "to your email."
        )
    }


# ============================================================
# VERIFY EMAIL OTP
# ============================================================

@app.post("/auth/verify-otp")
def verify_otp(
    request: VerifyOTPRequest,
    db: Session = Depends(get_db)
):

    email = request.email.lower().strip()

    if not request.otp.isdigit():

        raise HTTPException(
            status_code=400,
            detail="OTP must contain only numbers."
        )

    otp_record = (
        db.query(EmailOTP)
        .filter(
            EmailOTP.email == email
        )
        .order_by(
            EmailOTP.created_at.desc()
        )
        .first()
    )

    if not otp_record:

        raise HTTPException(
            status_code=400,
            detail=(
                "OTP not found. "
                "Please request a new OTP."
            )
        )

    now = datetime.now(
        timezone.utc
    )

    expires_at = otp_record.expires_at

    if expires_at.tzinfo is None:

        expires_at = expires_at.replace(
            tzinfo=timezone.utc
        )

    if now > expires_at:

        db.delete(
            otp_record
        )

        db.commit()

        raise HTTPException(
            status_code=400,
            detail=(
                "OTP has expired. "
                "Please request a new OTP."
            )
        )

    if not verify_password(
        request.otp,
        otp_record.otp_hash
    ):

        raise HTTPException(
            status_code=400,
            detail="Invalid OTP."
        )

    user = (
        db.query(User)
        .filter(
            User.email == email
        )
        .first()
    )

    if not user:

        raise HTTPException(
            status_code=404,
            detail="User account not found."
        )

    user.is_verified = True

    db.delete(
        otp_record
    )

    db.commit()

    return {
        "message": "Email verified successfully.",
        "verified": True
    }


# ============================================================
# RESEND OTP
# ============================================================

@app.post("/auth/resend-otp")
def resend_otp(
    request: ResendOTPRequest,
    db: Session = Depends(get_db)
):

    email = request.email.lower().strip()

    user = (
        db.query(User)
        .filter(
            User.email == email
        )
        .first()
    )

    if not user:

        raise HTTPException(
            status_code=404,
            detail="No account found with this email."
        )

    if user.is_verified:

        raise HTTPException(
            status_code=400,
            detail="This email is already verified."
        )

    try:

        otp = create_otp_record(
            db=db,
            email=email
        )

        send_otp_email(
            recipient_email=email,
            otp=otp
        )

    except Exception as e:

        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=(
                f"Failed to send OTP: {str(e)}"
            )
        )

    return {
        "message": "A new OTP has been sent to your email."
    }


# ============================================================
# LOGIN
# ============================================================

@app.post("/auth/login")
def login(
    request: LoginRequest,
    db: Session = Depends(get_db)
):

    email = request.email.lower().strip()

    user = (
        db.query(User)
        .filter(
            User.email == email
        )
        .first()
    )

    if not user:

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    if not verify_password(
        request.password,
        user.password_hash
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password."
        )

    if not user.is_verified:

        raise HTTPException(
            status_code=403,
            detail=(
                "Email is not verified. "
                "Please verify your email using the OTP."
            )
        )

    access_token = create_access_token(
        data={
            "sub": str(user.id),
            "email": user.email
        }
    )

    return {
        "message": "Login successful.",
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "is_verified": user.is_verified
        }
    }


# ============================================================
# CURRENT USER
# ============================================================

@app.get("/auth/me")
def get_me(
    current_user: User = Depends(
        get_current_user
    )
):

    return {
        "id": current_user.id,
        "email": current_user.email,
        "is_verified": current_user.is_verified,
        "created_at": current_user.created_at
    }


# ============================================================
# UPLOAD PDF
# ============================================================

@app.post("/upload")
async def upload_pdf(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    if not file.filename:

        raise HTTPException(
            status_code=400,
            detail="No filename provided."
        )

    extension = Path(
        file.filename
    ).suffix.lower()

    if extension != ".pdf":

        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported."
        )

    safe_filename = (
        f"{uuid.uuid4().hex}{extension}"
    )

    file_path = (
        UPLOAD_DIR / safe_filename
    )

    try:

        contents = await file.read()

        if not contents:

            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty."
            )

        file_path.write_bytes(
            contents
        )

        # IMPORTANT:
        # Assign the PDF directly to the
        # authenticated user.

        result = ingest_pdf(
            db=db,
            file_path=str(file_path),
            original_filename=file.filename,
            user_id=current_user.id
        )

        return {
            "message": (
                "PDF uploaded and indexed successfully."
            ),
            "document": result
        }

    except HTTPException:

        if file_path.exists():
            file_path.unlink()

        raise

    except Exception as e:

        db.rollback()

        if file_path.exists():
            file_path.unlink()

        raise HTTPException(
            status_code=500,
            detail=(
                f"Failed to process PDF: {str(e)}"
            )
        )


# ============================================================
# GET DOCUMENTS
# ============================================================

@app.get("/documents")
def get_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    documents = (
        db.query(Document)
        .filter(
            Document.user_id == current_user.id
        )
        .order_by(
            Document.uploaded_at.desc()
        )
        .all()
    )

    return [
        {
            "id": document.id,
            "filename": document.filename,
            "file_path": document.file_path,
            "uploaded_at": document.uploaded_at
        }
        for document in documents
    ]


# ============================================================
# SEMANTIC SEARCH
# ============================================================

@app.post("/search")
def search_documents(
    request: SearchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    query = request.query.strip()

    if not query:

        raise HTTPException(
            status_code=400,
            detail="Search query cannot be empty."
        )

    limit = max(
        1,
        min(request.limit, 20)
    )

    try:

        results = search_similar_chunks(
            db=db,
            query=query,
            limit=limit
        )

        # Only return the current user's documents.

        user_document_ids = {
            document.id
            for document in (
                db.query(Document)
                .filter(
                    Document.user_id == current_user.id
                )
                .all()
            )
        }

        results = [
            result
            for result in results
            if result["document_id"]
            in user_document_ids
        ]

        return {
            "query": query,
            "results": results
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=(
                f"Search failed: {str(e)}"
            )
        )


# ============================================================
# BUILD GEMINI CONTEXT
# ============================================================

def build_context(results):

    context_parts = []

    for index, result in enumerate(
        results,
        start=1
    ):

        context_parts.append(
            f"""
SOURCE {index}
Document: {result["filename"]}
Page: {result["page_number"]}

CONTENT:
{result["content"]}
""".strip()
        )

    return "\n\n".join(
        context_parts
    )


# ============================================================
# ASK AI
# ============================================================

@app.post("/ask")
def ask_question(
    request: AskRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    query = request.query.strip()

    if not query:

        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty."
        )

    if gemini_client is None:

        raise HTTPException(
            status_code=500,
            detail=(
                "GEMINI_API_KEY is not configured. "
                "Add your Gemini API key to the .env file."
            )
        )

    # IMPORTANT:
    # Verify that this document belongs to
    # the currently authenticated user.

    document = (
        db.query(Document)
        .filter(
            Document.id == request.document_id,
            Document.user_id == current_user.id
        )
        .first()
    )

    if not document:

        raise HTTPException(
            status_code=404,
            detail=(
                "Selected document was not found "
                "or does not belong to your account."
            )
        )

    try:

        results = search_similar_chunks(
            db=db,
            query=query,
            document_id=request.document_id,
            limit=request.limit
        )

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=(
                f"Document search failed: {str(e)}"
            )
        )

    if not results:

        return {
            "query": query,
            "answer": (
                "I couldn't find relevant information "
                "in the selected document to answer "
                "this question."
            ),
            "sources": []
        }

    context = build_context(
        results
    )

    prompt = f"""
You are DocuMind, an AI document assistant.

Your job is to answer the user's question using ONLY
the information contained in the provided document context.

STRICT RULES:

1. Use only the provided document context.
2. Do not use outside knowledge.
3. Do not invent facts.
4. Do not combine information from documents that are
   not part of the selected document.
5. If the context does not contain enough information,
   say clearly:
   "The answer was not found in the selected document."
6. Answer the actual question directly.
7. Do not talk about embeddings, vector databases,
   similarity scores, retrieval, or internal RAG processes.
8. Do not mention SOURCE 1, SOURCE 2, etc.
9. Use clean formatting.
10. Do not use unnecessary markdown symbols.
11. Do not wrap the entire answer in quotation marks.
12. Prefer short paragraphs and bullet points when useful.
13. If the user asks for an explanation, explain using
    the document's information.
14. If the user asks for a definition, give the definition
    from the document context.
15. If the user asks for a list, provide a clear list.
16. If the user asks for steps, provide numbered steps.

SELECTED DOCUMENT:
{document.filename}

DOCUMENT CONTEXT:
{context}

USER QUESTION:
{query}

Now answer the user's question based strictly on the
selected document context.
"""

    try:

        response = gemini_client.models.generate_content(
            model="gemini-3.6-flash",
            contents=prompt
        )

        answer = (
            response.text.strip()
            if response.text
            else "The AI did not return an answer."
        )

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=(
                f"AI answer generation failed: {str(e)}"
            )
        )

    sources = []

    for result in results:

        sources.append({
            "chunk_id": result["chunk_id"],
            "document_id": result["document_id"],
            "filename": result["filename"],
            "page_number": result["page_number"],
            "similarity": round(
                float(result["similarity"]),
                4
            )
        })

    return {
        "query": query,
        "answer": answer,
        "sources": sources
    }