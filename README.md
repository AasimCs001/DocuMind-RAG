\# DocuMind — AI Document Assistant



DocuMind is an AI-powered \*\*Retrieval-Augmented Generation (RAG)\*\* application that allows users to upload PDF documents, search their content using semantic search, and ask questions to receive AI-generated answers grounded strictly in the selected document.



The application combines \*\*React, FastAPI, PostgreSQL, pgvector, Sentence Transformers, and Google Gemini\*\* to provide secure document-based question answering.



\---



\## 🚀 Features



\* 🔐 Secure user registration and login

\* 📧 Email OTP verification

\* 🔑 JWT-based authentication

\* 📄 PDF document upload and processing

\* 🧠 Automatic document chunking

\* 🔎 Semantic similarity search

\* 🗄️ PostgreSQL + pgvector vector storage

\* 🤖 Gemini-powered document question answering

\* 📚 Source references with document name and page number

\* 👤 User-specific document access

\* 🛡️ Protected document and API endpoints

\* 🌙 Modern dark-themed responsive interface

\* ⚡ FastAPI REST API

\* 📝 Markdown-formatted AI responses



\---



\## 🧠 How It Works



DocuMind follows a Retrieval-Augmented Generation pipeline:



```text

&#x20;                PDF DOCUMENT

&#x20;                     │

&#x20;                     ▼

&#x20;              Text Extraction

&#x20;                     │

&#x20;                     ▼

&#x20;               Text Chunking

&#x20;                     │

&#x20;                     ▼

&#x20;         Sentence Transformer Model

&#x20;                     │

&#x20;                     ▼

&#x20;            Vector Embeddings

&#x20;                     │

&#x20;                     ▼

&#x20;          PostgreSQL + pgvector

&#x20;                     │

&#x20;                     │

&#x20;             USER QUESTION

&#x20;                     │

&#x20;                     ▼

&#x20;          Query Embedding/Search

&#x20;                     │

&#x20;                     ▼

&#x20;         Semantic Similarity Search

&#x20;                     │

&#x20;                     ▼

&#x20;           Relevant Document Chunks

&#x20;                     │

&#x20;                     ▼

&#x20;                 Gemini AI

&#x20;                     │

&#x20;                     ▼

&#x20;            Grounded AI Answer

&#x20;                     │

&#x20;                     ▼

&#x20;            Sources + Page Numbers

```



\### Document Processing



1\. The user uploads a PDF.

2\. The backend extracts text from the document.

3\. The extracted text is divided into smaller chunks.

4\. Each chunk is converted into a vector embedding using Sentence Transformers.

5\. The embeddings are stored in PostgreSQL using pgvector.



\### Question Answering



1\. The user selects a document and enters a question.

2\. The question is converted into an embedding.

3\. DocuMind performs semantic similarity search against the document chunks.

4\. The most relevant chunks are retrieved.

5\. The retrieved context is provided to Gemini.

6\. Gemini generates an answer using only the retrieved document context.

7\. The application displays the answer along with the source pages.



\---



\## 🛡️ Grounded AI



DocuMind is designed to minimize unsupported AI responses by restricting the Gemini prompt to the retrieved document context.



The AI is instructed to:



\* Use only the provided document context

\* Avoid external knowledge

\* Avoid inventing information

\* Answer only from the selected document

\* Clearly state when the answer cannot be found

\* Provide concise and relevant responses



This makes the system suitable for document-based question answering rather than general-purpose chatbot conversations.



\---



\## 🔐 Authentication



DocuMind includes a complete authentication workflow:



```text

Register

&#x20;  │

&#x20;  ▼

Email OTP Sent

&#x20;  │

&#x20;  ▼

Verify OTP

&#x20;  │

&#x20;  ▼

Email Verified

&#x20;  │

&#x20;  ▼

Login

&#x20;  │

&#x20;  ▼

JWT Access Token

&#x20;  │

&#x20;  ▼

Protected Application

```



\### Security Features



\* Password hashing

\* JWT access tokens

\* Email OTP verification

\* OTP expiration

\* Protected API endpoints

\* User-specific document ownership

\* Authentication dependency for protected routes

\* Environment variables for sensitive credentials



\---



\## 🛠️ Tech Stack



\### Frontend



\* React

\* Vite

\* JavaScript

\* CSS

\* React Markdown

\* Lucide React



\### Backend



\* Python

\* FastAPI

\* SQLAlchemy

\* Pydantic

\* Uvicorn



\### AI / RAG



\* Google Gemini

\* Sentence Transformers

\* Text Embeddings

\* Semantic Search

\* Retrieval-Augmented Generation



\### Database



\* PostgreSQL

\* pgvector



\### Authentication



\* JWT

\* Password Hashing

\* Email OTP Verification



\### Document Processing



\* PyPDF



\---



\## 📂 Project Structure



```text

DocuMind-RAG/

│

├── backend/

│   ├── main.py

│   ├── auth.py

│   ├── database.py

│   ├── models.py

│   ├── rag.py

│   ├── schemas.py

│   ├── email\_service.py

│   ├── create\_tables.py

│   ├── test\_db.py

│   ├── requirements.txt

│   └── ...

│

├── frontend/

│   ├── src/

│   │   ├── App.jsx

│   │   ├── Auth.jsx

│   │   ├── api.js

│   │   ├── App.css

│   │   ├── Auth.css

│   │   ├── index.css

│   │   └── main.jsx

│   │

│   ├── public/

│   ├── package.json

│   ├── package-lock.json

│   └── vite.config.js

│

├── .gitignore

└── README.md

```



\---



\## ⚙️ Installation



\### 1. Clone the Repository



```bash

git clone https://github.com/AasimCs001/DocuMind-RAG.git

cd DocuMind-RAG

```



\---



\# 🔧 Backend Setup



\### 2. Create a Virtual Environment



```bash

cd backend



python -m venv venv

```



\### 3. Activate the Virtual Environment



Windows:



```bash

venv\\Scripts\\activate

```



\### 4. Install Dependencies



```bash

pip install -r requirements.txt

```



\### 5. Configure Environment Variables



Create a `.env` file inside the `backend` directory.



```env

DATABASE\_URL=your\_postgresql\_connection\_string



GEMINI\_API\_KEY=your\_gemini\_api\_key



UPLOAD\_DIR=uploads

```



Add your email configuration required by `email\_service.py`.



Example:



```env

EMAIL\_HOST=your\_smtp\_host

EMAIL\_PORT=587

EMAIL\_USERNAME=your\_email

EMAIL\_PASSWORD=your\_email\_password

```



> Never commit your real `.env` file or API keys to GitHub.



\### 6. Start the Backend



```bash

uvicorn main:app --reload

```



The API will run at:



```text

http://127.0.0.1:8000

```



FastAPI documentation:



```text

http://127.0.0.1:8000/docs

```



\---



\# 🎨 Frontend Setup



\### 7. Install Frontend Dependencies



Open another terminal:



```bash

cd frontend

npm install

```



\### 8. Start the Frontend



```bash

npm run dev

```



The Vite development server will provide a local URL such as:



```text

http://localhost:5173

```



Open that URL in your browser.



\---



\## 🗄️ Database



DocuMind uses \*\*PostgreSQL with pgvector\*\* to store document information and vector embeddings.



The database stores:



\* User accounts

\* Email OTP records

\* Uploaded documents

\* Document chunks

\* Vector embeddings



The vector database enables semantic similarity search rather than simple keyword matching.



\---



\## 🔌 API Endpoints



\### Authentication



| Method | Endpoint           | Description                    |

| ------ | ------------------ | ------------------------------ |

| POST   | `/auth/register`   | Register a new user            |

| POST   | `/auth/verify-otp` | Verify email OTP               |

| POST   | `/auth/resend-otp` | Resend verification OTP        |

| POST   | `/auth/login`      | Authenticate user              |

| GET    | `/auth/me`         | Get current authenticated user |



\### Documents



| Method | Endpoint     | Description            |

| ------ | ------------ | ---------------------- |

| POST   | `/upload`    | Upload and index a PDF |

| GET    | `/documents` | Get user's documents   |



\### RAG



| Method | Endpoint  | Description                              |

| ------ | --------- | ---------------------------------------- |

| POST   | `/search` | Perform semantic document search         |

| POST   | `/ask`    | Ask a question about a selected document |



\### System



| Method | Endpoint  | Description  |

| ------ | --------- | ------------ |

| GET    | `/`       | API status   |

| GET    | `/health` | Health check |



\---



\## 🔎 Semantic Search



Unlike traditional keyword-based search, DocuMind uses vector embeddings to identify content based on \*\*meaning and semantic similarity\*\*.



For example, a document may contain:



> "Machine learning models can identify patterns in large datasets."



A user could ask:



```text

How can computers find patterns in data?

```



Even though the exact words may not appear in the document, semantic search can identify the relevant content.



\---



\## 🤖 AI Question Answering



DocuMind retrieves the most relevant document chunks before sending information to Gemini.



The general process is:



```text

User Question

&#x20;     ↓

Embedding Generation

&#x20;     ↓

Vector Similarity Search

&#x20;     ↓

Top Relevant Chunks

&#x20;     ↓

Context Construction

&#x20;     ↓

Gemini

&#x20;     ↓

Final Answer

```



This approach reduces the need to send the entire document to the AI model and keeps responses focused on the relevant information.



\---



\## 📚 Source References



Each AI response can include the retrieved sources used to generate the answer.



The interface displays:



\* Source number

\* Document filename

\* Page number

\* Relevance score



This provides transparency into where the answer originated.



\---



\## 🎨 User Interface



DocuMind includes a modern document assistant interface with:



\* Dark-themed design

\* Authentication screens

\* OTP verification interface

\* PDF upload area

\* Document selector

\* Question input

\* AI response section

\* Source cards

\* Loading states

\* Error handling

\* Responsive layout



\---



\## 📸 Screenshots



Add screenshots of your application here after capturing them.



\### Login



```text

Add login screenshot here

```



\### Document Dashboard



```text

Add dashboard screenshot here

```



\### AI Answer



```text

Add AI response screenshot here

```



\### Source References



```text

Add sources screenshot here

```



\---



\## 🔒 Environment Variables



Sensitive configuration is stored using environment variables.



The following values should \*\*never be committed to GitHub\*\*:



```text

GEMINI\_API\_KEY

DATABASE\_URL

EMAIL\_PASSWORD

SMTP credentials

JWT secrets

```



The project's `.gitignore` prevents sensitive and generated files from being uploaded.



\---



\## 🧪 Testing



Before using the application, verify the complete workflow:



```text

✓ Backend starts successfully

✓ PostgreSQL connection works

✓ pgvector is available

✓ User registration works

✓ OTP email is received

✓ Email verification works

✓ Login works

✓ JWT authentication works

✓ PDF upload works

✓ PDF indexing works

✓ Document appears in dashboard

✓ Semantic search works

✓ Question answering works

✓ Source references are displayed

```



\---



\## 🚀 Future Improvements



Potential improvements include:



\* 📄 Support for DOCX and TXT files

\* 💬 Conversation history

\* ⚡ Streaming AI responses

\* 🗑️ Document deletion

\* ✏️ Document management

\* 🔍 Improved retrieval and reranking

\* 📑 Better document citations

\* ☁️ Cloud deployment

\* 📱 Improved mobile responsiveness

\* 📊 Usage analytics

\* 👥 Multi-user collaboration

\* 🧠 Advanced RAG evaluation



\---



\## 🎯 Project Highlights



DocuMind demonstrates practical implementation of:



\* Full-stack application development

\* Retrieval-Augmented Generation

\* Vector databases

\* Semantic search

\* Large Language Model integration

\* REST API development

\* Secure authentication

\* Email OTP verification

\* PostgreSQL database design

\* AI-powered document processing

\* Modern React UI development



\---



\## 👨‍💻 Author



\*\*Aasim Hanchanal\*\*



B.Tech Computer Science \& Engineering (AI \& ML)



GitHub:

https://github.com/AasimCs001



\---



\## 📄 License



This project is intended for educational and portfolio purposes.



