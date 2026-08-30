import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";

import {
  Upload,
  FileText,
  CheckCircle2,
  X,
  Send,
  Copy,
  Check,
  Sparkles,
  Database,
  Search,
  ShieldCheck,
  ChevronDown,
  Loader2,
  AlertCircle,
  FileSearch,
  LogOut,
} from "lucide-react";

import Auth from "./Auth";
import "./App.css";

const API_URL = "http://127.0.0.1:8000";

function App() {
  // ============================================================
  // AUTHENTICATION
  // ============================================================

  const [isAuthenticated, setIsAuthenticated] = useState(
    !!localStorage.getItem("access_token")
  );

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  // ============================================================
  // DOCUMENT STATE
  // ============================================================

  const [file, setFile] = useState(null);
  const [document, setDocument] = useState(null);
  const [documents, setDocuments] = useState([]);

  const [uploading, setUploading] = useState(false);
  const [loadingDocuments, setLoadingDocuments] = useState(false);

  // ============================================================
  // QUESTION / ANSWER
  // ============================================================

  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState([]);

  const [asking, setAsking] = useState(false);
  const [copied, setCopied] = useState(false);

  // ============================================================
  // UI
  // ============================================================

  const [error, setError] = useState("");
  const [showDocuments, setShowDocuments] = useState(false);

  const exampleQuestions = [
    "What are the main topics covered in this document?",
    "Summarize the important points.",
    "Explain the key concepts in simple terms.",
  ];

  // ============================================================
  // AUTHENTICATED FETCH
  // ============================================================

  const authenticatedFetch = async (url, options = {}) => {
    const token = localStorage.getItem("access_token");

    const headers = {
      ...(options.headers || {}),
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    // Token expired / invalid
    if (response.status === 401) {
      localStorage.removeItem("access_token");
      localStorage.removeItem("user");

      setIsAuthenticated(false);
      setCurrentUser(null);

      throw new Error(
        "Your session has expired. Please login again."
      );
    }

    return response;
  };

  // ============================================================
  // LOGIN SUCCESS
  // ============================================================

  const handleLogin = (data) => {
    if (data?.access_token) {
      localStorage.setItem(
        "access_token",
        data.access_token
      );
    }

    if (data?.user) {
      localStorage.setItem(
        "user",
        JSON.stringify(data.user)
      );

      setCurrentUser(data.user);
    }

    setIsAuthenticated(true);
  };

  // ============================================================
  // LOGOUT
  // ============================================================

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");

    setIsAuthenticated(false);
    setCurrentUser(null);

    setDocument(null);
    setDocuments([]);
    setFile(null);
    setQuestion("");
    setAnswer("");
    setSources([]);
    setError("");
  };

  // ============================================================
  // LOAD DOCUMENTS
  // ============================================================

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    loadDocuments();
  }, [isAuthenticated]);

  const loadDocuments = async () => {
    setLoadingDocuments(true);

    try {
      const response = await authenticatedFetch(
        `${API_URL}/documents`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Could not load documents."
        );
      }

      setDocuments(data || []);

      if (data && data.length > 0) {
        setDocument((currentDocument) => {
          if (currentDocument) {
            const stillExists = data.some(
              (doc) => doc.id === currentDocument.id
            );

            if (stillExists) {
              return currentDocument;
            }
          }

          return data[0];
        });
      } else {
        setDocument(null);
      }
    } catch (err) {
      console.error(err);

      if (
        err.message !==
        "Your session has expired. Please login again."
      ) {
        setError(
          err.message || "Could not load documents."
        );
      }
    } finally {
      setLoadingDocuments(false);
    }
  };

  // ============================================================
  // FILE SELECTION
  // ============================================================

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) {
      return;
    }

    if (
      selectedFile.type !== "application/pdf" &&
      !selectedFile.name
        .toLowerCase()
        .endsWith(".pdf")
    ) {
      setError("Please select a PDF file.");
      return;
    }

    setFile(selectedFile);
    setError("");
    setAnswer("");
    setSources([]);
  };

  // ============================================================
  // UPLOAD
  // ============================================================

  const uploadDocument = async () => {
    if (!file) {
      setError("Please select a PDF file first.");
      return;
    }

    setUploading(true);
    setError("");
    setAnswer("");
    setSources([]);

    const formData = new FormData();

    formData.append("file", file);

    try {
      const response = await authenticatedFetch(
        `${API_URL}/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Upload failed."
        );
      }

      const uploadedDocument = {
        id: data.document.document_id,
        filename: data.document.filename,
        file_path:
          data.document.file_path || "",
        uploaded_at:
          new Date().toISOString(),
        pages: data.document.pages,
        chunks: data.document.chunks,
      };

      setDocument(uploadedDocument);

      setDocuments((previous) => [
        uploadedDocument,
        ...previous.filter(
          (doc) => doc.id !== uploadedDocument.id
        ),
      ]);

      setFile(null);
      setError("");
    } catch (err) {
      console.error(err);

      setError(
        err.message ||
          "Could not upload the document."
      );
    } finally {
      setUploading(false);
    }
  };

  // ============================================================
  // SELECT DOCUMENT
  // ============================================================

  const selectDocument = (selectedDocument) => {
    setDocument(selectedDocument);

    setAnswer("");
    setSources([]);
    setQuestion("");
    setError("");

    setShowDocuments(false);
  };

  // ============================================================
  // REMOVE SELECTED FILE
  // ============================================================

  const removeFile = () => {
    setFile(null);
    setError("");
  };

  // ============================================================
  // ASK QUESTION
  // ============================================================

  const askQuestion = async () => {
    if (!document) {
      setError(
        "Please upload or select a document first."
      );
      return;
    }

    if (!question.trim()) {
      setError("Please enter a question.");
      return;
    }

    setAsking(true);
    setError("");
    setAnswer("");
    setSources([]);

    try {
      const response = await authenticatedFetch(
        `${API_URL}/ask`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: question.trim(),
            document_id: document.id,
            limit: 5,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Could not generate an answer."
        );
      }

      setAnswer(
        data.answer ||
          "No answer was returned."
      );

      setSources(data.sources || []);
    } catch (err) {
      console.error(err);

      setError(
        err.message ||
          "Could not get an answer."
      );
    } finally {
      setAsking(false);
    }
  };

  // ============================================================
  // KEYBOARD
  // ============================================================

  const handleKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      askQuestion();
    }
  };

  // ============================================================
  // COPY ANSWER
  // ============================================================

  const copyAnswer = async () => {
    if (!answer) {
      return;
    }

    try {
      await navigator.clipboard.writeText(
        answer
      );

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setError(
        "Could not copy the answer."
      );
    }
  };

  // ============================================================
  // FORMAT FILE SIZE
  // ============================================================

  const formatFileSize = (bytes) => {
    if (!bytes) {
      return "";
    }

    const mb =
      bytes / (1024 * 1024);

    return `${mb.toFixed(2)} MB`;
  };

  // ============================================================
  // SHOW LOGIN / REGISTER
  // ============================================================

  if (!isAuthenticated) {
    return (
      <Auth
        onLogin={handleLogin}
      />
    );
  }

  // ============================================================
  // MAIN DOCUMIND APPLICATION
  // ============================================================

  return (
    <div className="app">

      {/* ======================================================
          NAVBAR
      ====================================================== */}

      <header className="navbar">

        <div className="brand">

          <div className="brand-icon">
            <Sparkles size={20} />
          </div>

          <div>
            <h1>DocuMind</h1>

            <span>
              AI Document Assistant
            </span>
          </div>

        </div>

        <div className="navbar-right">

          {currentUser && (
            <div className="user-email">
              {currentUser.email}
            </div>
          )}

          <div className="api-status">
            <span className="status-dot"></span>
            API Connected
          </div>

          <button
            className="logout-button"
            onClick={handleLogout}
            title="Logout"
          >
            <LogOut size={16} />
            Logout
          </button>

        </div>

      </header>

      {/* ======================================================
          MAIN
      ====================================================== */}

      <main className="container">

        {/* ====================================================
            HERO
        ==================================================== */}

        <section className="hero">

          <div className="hero-badge">
            <Sparkles size={15} />
            AI-Powered Document Intelligence
          </div>

          <h2>
            Ask questions.
            <br />

            <span>
              Get answers from your documents.
            </span>
          </h2>

          <p>
            Upload a PDF and let DocuMind understand,
            search and answer questions using the
            information inside your document.
          </p>

        </section>

        {/* ====================================================
            WORKSPACE
        ==================================================== */}

        <section className="workspace">

          {/* ==================================================
              UPLOAD CARD
          ================================================== */}

          <div className="card upload-card">

            <div className="card-heading">

              <div>

                <span className="eyebrow">
                  STEP 01
                </span>

                <h3>
                  Upload a document
                </h3>

              </div>

              <div className="step-number">
                01
              </div>

            </div>

            {!file ? (

              <label className="drop-zone">

                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleFileChange}
                />

                <div className="drop-icon">
                  <Upload size={25} />
                </div>

                <strong>
                  Drop your PDF here
                </strong>

                <span>
                  or click to browse from your computer
                </span>

                <small>
                  PDF files only
                </small>

              </label>

            ) : (

              <div className="selected-file">

                <div className="file-icon">
                  <FileText size={23} />
                </div>

                <div className="file-info">

                  <strong>
                    {file.name}
                  </strong>

                  <span>
                    {formatFileSize(file.size)}
                  </span>

                </div>

                <button
                  className="icon-button"
                  onClick={removeFile}
                  title="Remove file"
                >
                  <X size={18} />
                </button>

              </div>

            )}

            <button
              className="primary-button"
              onClick={uploadDocument}
              disabled={
                !file || uploading
              }
            >

              {uploading ? (
                <>
                  <Loader2
                    size={18}
                    className="spin"
                  />

                  Indexing document...
                </>
              ) : (
                <>
                  Index document
                  <span>→</span>
                </>
              )}

            </button>

            {document && !file && (

              <div className="document-ready">

                <div className="ready-icon">
                  <CheckCircle2 size={17} />
                </div>

                <div>

                  <strong>
                    Document ready
                  </strong>

                  <span>
                    You can now ask questions
                    about this PDF.
                  </span>

                </div>

              </div>

            )}

          </div>

          {/* ==================================================
              ASK CARD
          ================================================== */}

          <div className="card ask-card">

            <div className="card-heading">

              <div>

                <span className="eyebrow">
                  STEP 02
                </span>

                <h3>
                  Ask your document
                </h3>

              </div>

              <div className="step-number">
                02
              </div>

            </div>

            {/* DOCUMENT SELECTOR */}

            <div className="document-selector">

              <div className="selected-document">

                <FileText size={18} />

                <div>

                  <span>
                    Document selected
                  </span>

                  <strong>
                    {document
                      ? document.filename
                      : "No document selected"}
                  </strong>

                </div>

              </div>

              <button
                className="change-document"
                onClick={() =>
                  setShowDocuments(
                    !showDocuments
                  )
                }
              >

                Change

                <ChevronDown
                  size={16}
                  className={
                    showDocuments
                      ? "rotate"
                      : ""
                  }
                />

              </button>

            </div>

            {/* DOCUMENT LIST */}

            {showDocuments && (

              <div className="document-list">

                {loadingDocuments ? (

                  <div className="document-loading">

                    <Loader2
                      size={18}
                      className="spin"
                    />

                    Loading documents...

                  </div>

                ) : documents.length === 0 ? (

                  <div className="empty-documents">
                    No documents uploaded yet.
                  </div>

                ) : (

                  documents.map(
                    (doc) => (

                      <button
                        className={`document-option ${
                          document?.id === doc.id
                            ? "active"
                            : ""
                        }`}
                        key={doc.id}
                        onClick={() =>
                          selectDocument(doc)
                        }
                      >

                        <FileText size={18} />

                        <span>
                          {doc.filename}
                        </span>

                        {document?.id === doc.id && (
                          <Check size={16} />
                        )}

                      </button>

                    )
                  )

                )}

              </div>

            )}

            {/* QUESTION BOX */}

            <div className="question-box">

              <textarea
                value={question}
                onChange={(event) =>
                  setQuestion(
                    event.target.value
                  )
                }
                onKeyDown={handleKeyDown}
                placeholder={
                  document
                    ? "What would you like to know about this document?"
                    : "Upload a document to start asking questions..."
                }
                rows={5}
                disabled={
                  !document || asking
                }
              />

              <div className="question-footer">

                <span>
                  Enter to ask&nbsp; • &nbsp;
                  Shift + Enter for new line
                </span>

                <button
                  className="ask-button"
                  onClick={askQuestion}
                  disabled={
                    !document ||
                    !question.trim() ||
                    asking
                  }
                >

                  {asking ? (
                    <>
                      <Loader2
                        size={17}
                        className="spin"
                      />

                      Thinking...
                    </>
                  ) : (
                    <>
                      Ask AI
                      <Send size={16} />
                    </>
                  )}

                </button>

              </div>

            </div>

            {/* EXAMPLE QUESTIONS */}

            {document &&
              !answer &&
              !asking && (

                <div className="examples">

                  <span>
                    Try asking
                  </span>

                  <div className="example-list">

                    {exampleQuestions.map(
                      (example) => (

                        <button
                          key={example}
                          onClick={() =>
                            setQuestion(
                              example
                            )
                          }
                        >
                          {example}
                        </button>

                      )
                    )}

                  </div>

                </div>

              )}

          </div>

        </section>

        {/* ====================================================
            ERROR
        ==================================================== */}

        {error && (

          <div className="error-message">

            <AlertCircle size={19} />

            <span>
              {error}
            </span>

            <button
              onClick={() =>
                setError("")
              }
            >
              <X size={16} />
            </button>

          </div>

        )}

        {/* ====================================================
            AI ANSWER
        ==================================================== */}

        {(answer || asking) && (

          <section className="answer-section">

            <div className="answer-header">

              <div>

                <span className="eyebrow">
                  AI RESPONSE
                </span>

                <h3>
                  Here's what I found
                </h3>

              </div>

              <div className="answer-actions">

                <div className="gemini-badge">
                  <Sparkles size={15} />
                  Gemini AI
                </div>

                {answer && (

                  <button
                    className="copy-button"
                    onClick={copyAnswer}
                  >

                    {copied ? (
                      <>
                        <Check size={16} />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy size={16} />
                        Copy answer
                      </>
                    )}

                  </button>

                )}

              </div>

            </div>

            {/* ANSWER */}

            {asking ? (

              <div className="loading-answer">

                <div className="loading-icon">
                  <Sparkles size={22} />
                </div>

                <div>

                  <strong>
                    Reading your document...
                  </strong>

                  <p>
                    Searching the most relevant
                    sections and generating an answer.
                  </p>

                </div>

              </div>

            ) : (

              <div className="answer-content">

                <ReactMarkdown>
                  {answer}
                </ReactMarkdown>

              </div>

            )}

            {/* ==================================================
                SOURCES
            ================================================== */}

            {!asking &&
              sources.length > 0 && (

                <div className="sources">

                  <div className="sources-heading">

                    <div>

                      <FileSearch size={18} />

                      <strong>
                        Sources used
                      </strong>

                    </div>

                    <span>
                      {sources.length} relevant chunks
                    </span>

                  </div>

                  <div className="source-grid">

                    {sources.map(
                      (source, index) => {

                        const similarity =
                          Number(
                            source.similarity || 0
                          );

                        let relevance =
                          "Related";

                        if (
                          similarity >= 0.65
                        ) {
                          relevance =
                            "Highly relevant";
                        } else if (
                          similarity >= 0.4
                        ) {
                          relevance =
                            "Relevant";
                        }

                        return (

                          <div
                            className="source-card"
                            key={`${source.chunk_id}-${index}`}
                          >

                            <div className="source-top">

                              <span className="source-number">
                                {String(
                                  index + 1
                                ).padStart(2, "0")}
                              </span>

                              <span className="relevance">
                                {relevance}
                              </span>

                            </div>

                            <div className="source-file">

                              <FileText size={18} />

                              <strong>
                                {source.filename}
                              </strong>

                            </div>

                            <div className="source-bottom">

                              <span>
                                Page{" "}
                                {source.page_number}
                              </span>

                              <span>
                                {(
                                  similarity * 100
                                ).toFixed(0)}
                                % relevance
                              </span>

                            </div>

                          </div>

                        );
                      }
                    )}

                  </div>

                </div>

              )}

          </section>

        )}

        {/* ====================================================
            FEATURES
        ==================================================== */}

        <section className="features">

          <div className="feature">

            <div className="feature-icon">
              <Search size={21} />
            </div>

            <div>

              <strong>
                Semantic Search
              </strong>

              <span>
                Find meaning, not just keywords
              </span>

            </div>

          </div>

          <div className="feature">

            <div className="feature-icon">
              <Database size={21} />
            </div>

            <div>

              <strong>
                Vector Database
              </strong>

              <span>
                PostgreSQL + pgvector
              </span>

            </div>

          </div>

          <div className="feature">

            <div className="feature-icon">
              <ShieldCheck size={21} />
            </div>

            <div>

              <strong>
                Grounded AI
              </strong>

              <span>
                Answers based on your document
              </span>

            </div>

          </div>

        </section>

      </main>

      {/* ======================================================
          FOOTER
      ====================================================== */}

      <footer>

        <div>

          <strong>
            DocuMind
          </strong>

          <span>
            AI Document Assistant
          </span>

        </div>

        <span>
          RAG • PostgreSQL • pgvector • Gemini
        </span>

      </footer>

    </div>
  );
}

export default App;