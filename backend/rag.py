import os
from pathlib import Path

from pypdf import PdfReader
from sentence_transformers import SentenceTransformer
from sqlalchemy.orm import Session

from models import Document, DocumentChunk


# ============================================================
# CONFIGURATION
# ============================================================

EMBEDDING_MODEL_NAME = os.getenv(
    "EMBEDDING_MODEL",
    "all-MiniLM-L6-v2"
)

UPLOAD_DIR = Path(
    os.getenv("UPLOAD_DIR", "uploads")
)

# Chunk settings
CHUNK_SIZE = 800
CHUNK_OVERLAP = 120

# Retrieval settings
DEFAULT_SEARCH_LIMIT = 5
MAX_SEARCH_LIMIT = 20

# Minimum similarity used only when there are many candidates
MIN_SIMILARITY = 0.20


_embedding_model = None


# ============================================================
# EMBEDDING MODEL
# ============================================================

def get_embedding_model():
    """
    Load the embedding model only once.

    This prevents the model from being loaded repeatedly
    for every search request.
    """

    global _embedding_model

    if _embedding_model is None:

        print(
            f"Loading embedding model: "
            f"{EMBEDDING_MODEL_NAME}"
        )

        _embedding_model = SentenceTransformer(
            EMBEDDING_MODEL_NAME
        )

        print(
            "Embedding model loaded successfully."
        )

    return _embedding_model


# ============================================================
# PDF TEXT EXTRACTION
# ============================================================

def extract_pdf_pages(file_path: str):
    """
    Extract text from every PDF page.

    Returns:
        [
            {
                "page_number": 1,
                "text": "..."
            },
            ...
        ]
    """

    reader = PdfReader(
        file_path
    )

    pages = []

    for page_number, page in enumerate(
        reader.pages,
        start=1
    ):

        text = page.extract_text() or ""

        text = text.strip()

        if text:

            pages.append({
                "page_number": page_number,
                "text": text
            })

    return pages


# ============================================================
# TEXT CHUNKING
# ============================================================

def split_text(text: str):
    """
    Split text into overlapping chunks.

    Chunking is performed character-wise while preserving
    overlap so information near chunk boundaries is not lost.
    """

    # Normalize whitespace

    text = " ".join(
        text.split()
    )

    if not text:

        return []

    chunks = []

    start = 0
    text_length = len(text)

    while start < text_length:

        end = min(
            start + CHUNK_SIZE,
            text_length
        )

        chunk = text[
            start:end
        ].strip()

        if chunk:

            chunks.append(
                chunk
            )

        if end >= text_length:

            break

        start = (
            end - CHUNK_OVERLAP
        )

    return chunks


# ============================================================
# CREATE EMBEDDINGS
# ============================================================

def create_embeddings(texts):
    """
    Convert text strings into normalized embeddings.
    """

    if not texts:

        return []

    model = get_embedding_model()

    embeddings = model.encode(
        texts,
        normalize_embeddings=True,
        show_progress_bar=False
    )

    return embeddings.tolist()


# ============================================================
# INGEST PDF
# ============================================================

def ingest_pdf(
    db: Session,
    file_path: str,
    original_filename: str,
    user_id: int
):
    """
    Extract PDF text, create chunks, generate embeddings,
    and store everything in PostgreSQL + pgvector.

    The document is associated with the authenticated user.
    """

    # --------------------------------------------------------
    # Extract PDF pages
    # --------------------------------------------------------

    pages = extract_pdf_pages(
        file_path
    )

    if not pages:

        raise ValueError(
            "No extractable text was found in the PDF."
        )

    # --------------------------------------------------------
    # Create document
    # --------------------------------------------------------

    document = Document(
        filename=original_filename,
        file_path=str(file_path),
        user_id=user_id
    )

    db.add(
        document
    )

    # Get generated document ID

    db.flush()

    # --------------------------------------------------------
    # Create chunks
    # --------------------------------------------------------

    chunk_records = []

    for page in pages:

        page_chunks = split_text(
            page["text"]
        )

        for chunk_index, content in enumerate(
            page_chunks
        ):

            chunk_records.append({
                "document_id": document.id,
                "chunk_index": chunk_index,
                "content": content,
                "page_number": page["page_number"]
            })

    if not chunk_records:

        db.rollback()

        raise ValueError(
            "No text chunks could be created from the PDF."
        )

    # --------------------------------------------------------
    # Generate embeddings
    # --------------------------------------------------------

    texts = [
        record["content"]
        for record in chunk_records
    ]

    embeddings = create_embeddings(
        texts
    )

    # --------------------------------------------------------
    # Store chunks
    # --------------------------------------------------------

    for record, embedding in zip(
        chunk_records,
        embeddings
    ):

        db_chunk = DocumentChunk(
            document_id=record["document_id"],
            chunk_index=record["chunk_index"],
            content=record["content"],
            page_number=record["page_number"],
            embedding=embedding
        )

        db.add(
            db_chunk
        )

    # --------------------------------------------------------
    # Commit everything
    # --------------------------------------------------------

    db.commit()

    db.refresh(
        document
    )

    return {
        "document_id": document.id,
        "filename": document.filename,
        "pages": len(pages),
        "chunks": len(chunk_records),
        "user_id": document.user_id
    }


# ============================================================
# REMOVE DUPLICATE RESULTS
# ============================================================

def remove_duplicate_results(results):
    """
    Remove duplicate or almost-identical chunks.

    This is useful because overlapping chunks can sometimes
    return essentially the same information.
    """

    unique_results = []

    seen_text = set()

    for result in results:

        content = (
            result["content"]
            .strip()
            .lower()
        )

        # Exact duplicate

        if content in seen_text:

            continue

        seen_text.add(
            content
        )

        unique_results.append(
            result
        )

    return unique_results


# ============================================================
# VECTOR SIMILARITY SEARCH
# ============================================================

def search_similar_chunks(
    db: Session,
    query: str,
    document_id: int = None,
    limit: int = DEFAULT_SEARCH_LIMIT
):
    """
    Semantic vector search using PostgreSQL + pgvector.

    If document_id is provided, retrieval is restricted to
    that document only.

    Returns results ordered by cosine similarity.
    """

    if not query or not query.strip():

        return []

    # --------------------------------------------------------
    # Sanitize limit
    # --------------------------------------------------------

    limit = max(
        1,
        min(
            limit,
            MAX_SEARCH_LIMIT
        )
    )

    # --------------------------------------------------------
    # Create query embedding
    # --------------------------------------------------------

    model = get_embedding_model()

    query_embedding = model.encode(
        query.strip(),
        normalize_embeddings=True
    ).tolist()

    # --------------------------------------------------------
    # Cosine distance
    # --------------------------------------------------------

    distance = (
        DocumentChunk.embedding
        .cosine_distance(
            query_embedding
        )
        .label("distance")
    )

    # --------------------------------------------------------
    # Retrieve more candidates than requested.
    #
    # This improves recall. We filter/deduplicate afterward.
    # --------------------------------------------------------

    candidate_limit = min(
        max(
            limit * 4,
            10
        ),
        MAX_SEARCH_LIMIT
    )

    query_builder = (
        db.query(
            DocumentChunk,
            Document.filename,
            distance
        )
        .join(
            Document,
            Document.id == DocumentChunk.document_id
        )
    )

    # --------------------------------------------------------
    # Search only selected document when document_id exists
    # --------------------------------------------------------

    if document_id is not None:

        query_builder = query_builder.filter(
            DocumentChunk.document_id == document_id
        )

    # --------------------------------------------------------
    # Execute vector search
    # --------------------------------------------------------

    rows = (
        query_builder
        .order_by(
            distance
        )
        .limit(
            candidate_limit
        )
        .all()
    )

    if not rows:

        return []

    # --------------------------------------------------------
    # Convert results
    # --------------------------------------------------------

    results = []

    for chunk, filename, distance_value in rows:

        similarity = (
            1.0 - float(distance_value)
        )

        results.append({
            "chunk_id": chunk.id,
            "document_id": chunk.document_id,
            "filename": filename,
            "content": chunk.content,
            "page_number": chunk.page_number,
            "similarity": similarity
        })

    # --------------------------------------------------------
    # Remove duplicate chunks
    # --------------------------------------------------------

    results = remove_duplicate_results(
        results
    )

    if not results:

        return []

    # --------------------------------------------------------
    # Adaptive filtering
    # --------------------------------------------------------

    best_similarity = (
        results[0]["similarity"]
    )

    if best_similarity >= 0.55:

        filtered = [
            result
            for result in results
            if result["similarity"] >= max(
                MIN_SIMILARITY,
                best_similarity - 0.30
            )
        ]

    else:

        # For weaker embedding matches, keep the best
        # available results.

        filtered = results

    # --------------------------------------------------------
    # Final limit
    # --------------------------------------------------------

    return filtered[:limit]