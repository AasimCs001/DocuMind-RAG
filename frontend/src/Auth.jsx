import { useState } from "react";
import {
  Mail,
  Lock,
  Sparkles,
  ArrowRight,
  Loader2,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
} from "lucide-react";

import {
  registerUser,
  verifyOTP,
  resendOTP,
  loginUser,
} from "./api";

import "./Auth.css";

function Auth({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [step, setStep] = useState("form");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ============================================================
  // RESET
  // ============================================================

  const resetMessages = () => {
    setError("");
    setMessage("");
  };

  // ============================================================
  // LOGIN
  // ============================================================

  const handleLogin = async (event) => {
    event.preventDefault();

    resetMessages();

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const data = await loginUser({
        email: email.trim(),
        password,
      });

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
      }

      onLogin(data);
    } catch (err) {
      setError(
        err?.message ||
          "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // REGISTER
  // ============================================================

  const handleRegister = async (event) => {
    event.preventDefault();

    resetMessages();

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    if (password.length < 8) {
      setError(
        "Password must contain at least 8 characters."
      );
      return;
    }

    setLoading(true);

    try {
      const data = await registerUser({
        email: email.trim(),
        password,
      });

      setMessage(
        data?.message ||
          "Verification OTP has been sent to your email."
      );

      setStep("otp");
    } catch (err) {
      setError(
        err?.message ||
          "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // VERIFY OTP
  // ============================================================

  const handleVerifyOTP = async (event) => {
    event.preventDefault();

    resetMessages();

    if (!otp || otp.length !== 6) {
      setError("Please enter the 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const data = await verifyOTP({
        email: email.trim(),
        otp,
      });

      setMessage(
        data?.message ||
          "Email verified successfully."
      );

      setTimeout(() => {
        setMode("login");
        setStep("form");
        setOtp("");
        setPassword("");
        setMessage(
          "Email verified. You can now sign in."
        );
      }, 700);
    } catch (err) {
      setError(
        err?.message ||
          "Invalid or expired OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // RESEND OTP
  // ============================================================

  const handleResendOTP = async () => {
    resetMessages();
    setLoading(true);

    try {
      const data = await resendOTP({
        email: email.trim(),
      });

      setMessage(
        data?.message ||
          "A new OTP has been sent."
      );
    } catch (err) {
      setError(
        err?.message ||
          "Could not resend OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // SWITCH MODE
  // ============================================================

  const switchMode = () => {
    resetMessages();

    setMode(
      mode === "login"
        ? "register"
        : "login"
    );

    setStep("form");
    setPassword("");
    setOtp("");
  };

  // ============================================================
  // OTP SCREEN
  // ============================================================

  if (step === "otp") {
    return (
      <div className="auth-page">

        <div className="auth-background">
          <div className="orb orb-one"></div>
          <div className="orb orb-two"></div>
          <div className="grid-overlay"></div>
        </div>

        <div className="auth-card">

          <div className="auth-brand">
            <div className="auth-logo">
              <Sparkles size={21} />
            </div>

            <div>
              <strong>DocuMind</strong>
              <span>AI Document Assistant</span>
            </div>
          </div>

          <div className="otp-icon">
            <ShieldCheck size={28} />
          </div>

          <div className="auth-heading">
            <h1>Verify your email</h1>

            <p>
              We've sent a 6-digit verification code
              to
              <strong> {email}</strong>
            </p>
          </div>

          <form
            className="auth-form"
            onSubmit={handleVerifyOTP}
          >

            <div className="input-group">

              <label>
                Verification code
              </label>

              <div className="input-wrapper">

                <ShieldCheck size={18} />

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={otp}
                  onChange={(event) =>
                    setOtp(
                      event.target.value
                        .replace(/\D/g, "")
                    )
                  }
                  autoFocus
                />

              </div>

            </div>

            {error && (
              <div className="auth-error">
                {error}
              </div>
            )}

            {message && (
              <div className="auth-success">
                <CheckCircle2 size={16} />
                {message}
              </div>
            )}

            <button
              type="submit"
              className="auth-button"
              disabled={loading}
            >

              {loading ? (
                <>
                  <Loader2
                    size={18}
                    className="spin"
                  />
                  Verifying...
                </>
              ) : (
                <>
                  Verify email
                  <ArrowRight size={18} />
                </>
              )}

            </button>

          </form>

          <div className="otp-actions">

            <span>
              Didn't receive the code?
            </span>

            <button
              type="button"
              onClick={handleResendOTP}
              disabled={loading}
            >
              Resend OTP
            </button>

          </div>

          <button
            className="back-button"
            onClick={() => {
              setStep("form");
              resetMessages();
            }}
          >
            ← Back to registration
          </button>

        </div>

        <div className="auth-footer">
          <span>
            RAG-powered document intelligence
          </span>

          <span>
            PostgreSQL • pgvector • Gemini
          </span>
        </div>

      </div>
    );
  }

  // ============================================================
  // LOGIN / REGISTER SCREEN
  // ============================================================

  const isLogin = mode === "login";

  return (
    <div className="auth-page">

      <div className="auth-background">
        <div className="orb orb-one"></div>
        <div className="orb orb-two"></div>
        <div className="grid-overlay"></div>
      </div>

      <div className="auth-layout">

        {/* ====================================================
            LEFT SIDE
        ==================================================== */}

        <div className="auth-intro">

          <div className="auth-brand large">

            <div className="auth-logo">
              <Sparkles size={23} />
            </div>

            <div>
              <strong>DocuMind</strong>
              <span>AI Document Assistant</span>
            </div>

          </div>

          <div className="intro-content">

            <div className="intro-badge">
              <Sparkles size={15} />
              AI-Powered Document Intelligence
            </div>

            <h1>
              Your documents.
              <br />
              <span>Your answers.</span>
            </h1>

            <p>
              Upload your PDFs, ask questions,
              and get intelligent answers grounded
              entirely in your documents.
            </p>

          </div>

          <div className="intro-features">

            <div>
              <div className="mini-icon">
                <ShieldCheck size={17} />
              </div>

              <span>
                Secure authentication
              </span>
            </div>

            <div>
              <div className="mini-icon">
                <Sparkles size={17} />
              </div>

              <span>
                Gemini-powered answers
              </span>
            </div>

            <div>
              <div className="mini-icon">
                <Mail size={17} />
              </div>

              <span>
                Email verification
              </span>
            </div>

          </div>

        </div>

        {/* ====================================================
            AUTH CARD
        ==================================================== */}

        <div className="auth-card">

          <div className="mobile-brand auth-brand">

            <div className="auth-logo">
              <Sparkles size={21} />
            </div>

            <div>
              <strong>DocuMind</strong>
              <span>AI Document Assistant</span>
            </div>

          </div>

          <div className="auth-heading">

            <div className="form-label">
              {isLogin
                ? "WELCOME BACK"
                : "GET STARTED"}
            </div>

            <h2>
              {isLogin
                ? "Sign in to DocuMind"
                : "Create your account"}
            </h2>

            <p>
              {isLogin
                ? "Continue working with your documents."
                : "Create an account to start using DocuMind."}
            </p>

          </div>

          <form
            className="auth-form"
            onSubmit={
              isLogin
                ? handleLogin
                : handleRegister
            }
          >

            {/* EMAIL */}

            <div className="input-group">

              <label>
                Email address
              </label>

              <div className="input-wrapper">

                <Mail size={18} />

                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) =>
                    setEmail(event.target.value)
                  }
                  autoComplete="email"
                />

              </div>

            </div>

            {/* PASSWORD */}

            <div className="input-group">

              <div className="label-row">

                <label>
                  Password
                </label>

                {isLogin && (
                  <span>
                    Minimum 8 characters
                  </span>
                )}

              </div>

              <div className="input-wrapper">

                <Lock size={18} />

                <input
                  type={
                    showPassword
                      ? "text"
                      : "password"
                  }
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) =>
                    setPassword(
                      event.target.value
                    )
                  }
                  autoComplete={
                    isLogin
                      ? "current-password"
                      : "new-password"
                  }
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowPassword(
                      !showPassword
                    )
                  }
                >
                  {showPassword ? (
                    <EyeOff size={17} />
                  ) : (
                    <Eye size={17} />
                  )}
                </button>

              </div>

            </div>

            {/* ERROR */}

            {error && (
              <div className="auth-error">
                <span>{error}</span>
              </div>
            )}

            {/* SUCCESS */}

            {message && (
              <div className="auth-success">
                <CheckCircle2 size={16} />
                <span>{message}</span>
              </div>
            )}

            {/* SUBMIT */}

            <button
              type="submit"
              className="auth-button"
              disabled={loading}
            >

              {loading ? (
                <>
                  <Loader2
                    size={18}
                    className="spin"
                  />

                  {isLogin
                    ? "Signing in..."
                    : "Creating account..."}
                </>
              ) : (
                <>
                  {isLogin
                    ? "Sign in"
                    : "Create account"}

                  <ArrowRight size={18} />
                </>
              )}

            </button>

          </form>

          {/* SWITCH */}

          <div className="auth-switch">

            <span>
              {isLogin
                ? "Don't have an account?"
                : "Already have an account?"}
            </span>

            <button
              type="button"
              onClick={switchMode}
            >
              {isLogin
                ? "Create account"
                : "Sign in"}
            </button>

          </div>

          {/* SECURITY */}

          <div className="security-note">

            <ShieldCheck size={16} />

            <span>
              Your account is protected with
              secure password hashing and JWT
              authentication.
            </span>

          </div>

        </div>

      </div>

      <div className="auth-footer">

        <span>
          DocuMind • AI Document Assistant
        </span>

        <span>
          RAG • PostgreSQL • pgvector • Gemini
        </span>

      </div>

    </div>
  );
}

export default Auth;