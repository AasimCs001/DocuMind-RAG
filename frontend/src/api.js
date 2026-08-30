const API_URL = "http://127.0.0.1:8000";

// ============================================================
// GENERIC REQUEST HELPER
// ============================================================

const apiRequest = async (
  endpoint,
  options = {}
) => {
  const token = localStorage.getItem("access_token");

  const headers = {
    ...(options.headers || {}),
  };

  // Add JWT automatically
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Add JSON content type when sending JSON
  if (
    options.body &&
    !(options.body instanceof FormData)
  ) {
    headers["Content-Type"] =
      "application/json";
  }

  const response = await fetch(
    `${API_URL}${endpoint}`,
    {
      ...options,
      headers,
    }
  );

  let data;

  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    throw new Error(
      data.detail ||
        data.message ||
        "Something went wrong."
    );
  }

  return data;
};

// ============================================================
// AUTH
// ============================================================

export const registerUser = async ({
  email,
  password,
}) => {
  return apiRequest(
    "/auth/register",
    {
      method: "POST",
      body: JSON.stringify({
        email,
        password,
      }),
    }
  );
};


export const verifyOTP = async ({
  email,
  otp,
}) => {
  return apiRequest(
    "/auth/verify-otp",
    {
      method: "POST",
      body: JSON.stringify({
        email,
        otp,
      }),
    }
  );
};


export const resendOTP = async ({
  email,
}) => {
  return apiRequest(
    "/auth/resend-otp",
    {
      method: "POST",
      body: JSON.stringify({
        email,
      }),
    }
  );
};


export const loginUser = async ({
  email,
  password,
}) => {
  return apiRequest(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({
        email,
        password,
      }),
    }
  );
};


// ============================================================
// CURRENT USER
// ============================================================

export const getCurrentUser = async () => {
  return apiRequest(
    "/auth/me",
    {
      method: "GET",
    }
  );
};


// ============================================================
// LOGOUT
// ============================================================

export const logoutUser = () => {
  localStorage.removeItem(
    "access_token"
  );

  localStorage.removeItem(
    "user"
  );
};


// ============================================================
// DOCUMENTS
// ============================================================

export const getDocuments = async () => {
  return apiRequest(
    "/documents",
    {
      method: "GET",
    }
  );
};


// ============================================================
// UPLOAD PDF
// ============================================================

export const uploadDocument = async (
  file
) => {
  const formData = new FormData();

  formData.append(
    "file",
    file
  );

  return apiRequest(
    "/upload",
    {
      method: "POST",
      body: formData,
    }
  );
};


// ============================================================
// SEARCH
// ============================================================

export const searchDocuments = async ({
  query,
  limit = 5,
}) => {
  return apiRequest(
    "/search",
    {
      method: "POST",
      body: JSON.stringify({
        query,
        limit,
      }),
    }
  );
};


// ============================================================
// ASK AI
// ============================================================

export const askQuestion = async ({
  query,
  document_id,
  limit = 5,
}) => {
  return apiRequest(
    "/ask",
    {
      method: "POST",
      body: JSON.stringify({
        query,
        document_id,
        limit,
      }),
    }
  );
};


// ============================================================
// HEALTH CHECK
// ============================================================

export const checkHealth = async () => {
  const response = await fetch(
    `${API_URL}/health`
  );

  if (!response.ok) {
    throw new Error(
      "Backend is not reachable."
    );
  }

  return response.json();
};


// ============================================================
// EXPORT API URL
// ============================================================

export { API_URL };