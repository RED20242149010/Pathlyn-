
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Register.css";

const API_BASE_URL = "http://127.0.0.1:8000";

function Register() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [loading, setLoading] = useState(false);

  // ================================================
  // DISPLAY MESSAGE
  // ================================================

  const showMessage = (text, type = "error") => {
    setMessage(text);
    setMessageType(type);
  };

  // ================================================
  // REGISTER NEW USER
  // ================================================

  const handleRegister = async (event) => {
    event.preventDefault();

    setMessage("");
    setMessageType("");

    const cleanUsername = username.trim();

    // Validate required fields
    if (!cleanUsername || !password || !confirmPassword) {
      showMessage("Please fill in all fields.");
      return;
    }

    // Validate username
    if (cleanUsername.length < 3) {
      showMessage("Username must contain at least 3 characters.");
      return;
    }

    // Validate password
    if (password.length < 6) {
      showMessage("Password must be at least 6 characters.");
      return;
    }

    // Confirm password
    if (password !== confirmPassword) {
      showMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      // ============================================
      // STEP 1: REGISTER USER
      // ============================================

      const registerResponse = await fetch(
        `${API_BASE_URL}/api/register/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            username: cleanUsername,
            password: password,
            confirm_password: confirmPassword,
          }),
        }
      );

      const registerData = await registerResponse.json();

      console.log("REGISTER RESPONSE:", registerData);

      if (!registerResponse.ok || !registerData.success) {
        showMessage(
          registerData.message ||
            registerData.error ||
            "Registration failed. Please try again."
        );
        return;
      }

      // ============================================
      // STEP 2: LOGIN AFTER REGISTRATION
      // ============================================

      const loginResponse = await fetch(
        `${API_BASE_URL}/api/login/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            username: cleanUsername,
            password: password,
          }),
        }
      );

      const loginData = await loginResponse.json();

      console.log("LOGIN RESPONSE:", loginData);

      if (!loginResponse.ok || !loginData.success) {
        showMessage(
          "Account created successfully! Please sign in with your new account.",
          "success"
        );

        setTimeout(() => {
          navigate("/login", { replace: true });
        }, 1200);

        return;
      }

      // ============================================
      // STEP 3: SAVE LOGIN INFORMATION
      // ============================================

      const registeredUsername =
        loginData.username ||
        registerData.username ||
        cleanUsername;

      localStorage.setItem(
        "saferoute_username",
        registeredUsername
      );

      localStorage.setItem(
        "saferoute_role",
        loginData.role || registerData.role || "General User"
      );

      localStorage.setItem("saferoute_logged_in", "true");

      // ============================================
      // STEP 4: SUCCESS MESSAGE
      // ============================================

      showMessage(
        "Account created successfully! Redirecting to dashboard...",
        "success"
      );

      // ============================================
      // STEP 5: REDIRECT TO DASHBOARD
      // ============================================

      setTimeout(() => {
        navigate("/", { replace: true });
      }, 1000);

    } catch (error) {
      console.error("REGISTRATION ERROR:", error);

      showMessage(
        "Cannot connect to the Django server. Please make sure your backend is running."
      );

    } finally {
      setLoading(false);
    }
  };

  // ================================================
  // GO TO LOGIN PAGE
  // ================================================

  const handleLogin = () => {
    navigate("/login");
  };

  // ================================================
  // REGISTRATION UI
  // ================================================

  return (
    <div className="register-page">
      <div className="register-card">

        <div className="register-header">
          <h1>PATHLYN</h1>
          <p>Create Your Account</p>
        </div>

        <form onSubmit={handleRegister}>

          {/* USERNAME */}
          <div className="form-group">
            <label htmlFor="register-username">
              Username
            </label>

            <input
              id="register-username"
              type="text"
              placeholder="Enter username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              minLength={3}
              required
              disabled={loading}
            />
          </div>

          {/* PASSWORD */}
          <div className="form-group">
            <label htmlFor="register-password">
              Password
            </label>

            <input
              id="register-password"
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={6}
              required
              disabled={loading}
            />
          </div>

          {/* CONFIRM PASSWORD */}
          <div className="form-group">
            <label htmlFor="register-confirm-password">
              Confirm Password
            </label>

            <input
              id="register-confirm-password"
              type="password"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              autoComplete="new-password"
              minLength={6}
              required
              disabled={loading}
            />
          </div>

          {/* SUCCESS / ERROR MESSAGE */}
          {message && (
            <div
              className={`register-message ${messageType}`}
              role="alert"
              aria-live="polite"
            >
              {message}
            </div>
          )}

          {/* REGISTER BUTTON */}
          <button
            type="submit"
            className="register-button"
            disabled={loading}
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>

          {/* LOGIN LINK */}
          <div className="login-link">
            <span>Already have an account?</span>

            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
            >
              Sign In
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}

export default Register;
