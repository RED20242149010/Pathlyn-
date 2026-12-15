
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import "./AdminPanel.css";

const API_BASE_URL = "http://localhost:8000";

const DAMAGE_TYPES = [
  "Pothole",
  "Crack",
  "Surface Damage",
  "Waterlogging",
  "Broken Road",
  "Other",
];

const SEVERITIES = ["Low", "Moderate", "High", "Critical"];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function getIssueColor(severity) {
  switch (severity) {
    case "Critical":
    case "High":
      return "red";

    case "Moderate":
      return "orange";

    default:
      return "cyan";
  }
}

function getConfidence(report) {
  const confidence = report.analysis_report?.confidence;

  if (typeof confidence === "number") {
    return `${confidence}%`;
  }

  if (typeof confidence === "string") {
    const numericConfidence = Number(confidence);

    if (
      confidence.trim() !== "" &&
      Number.isFinite(numericConfidence)
    ) {
      return `${numericConfidence}%`;
    }

    return confidence;
  }

  return "—";
}

function getDisplayIssue(report) {
  return `${report.severity || "Unknown"} ${
    report.damage_type || "Road Damage"
  }`;
}

// ==========================================
// REPORT TABLE
// ==========================================

function ReportTable({
  reports,
  loading,
  section,
  onAction,
  actionLoading,
}) {
  const isPending = section === "pending";
  const isReview = section === "review";

  if (loading) {
    return (
      <div className="admin-empty-state">
        Loading reports...
      </div>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="admin-empty-state">
        No reports in this section.
      </div>
    );
  }

  return (
    <div className="admin-table-wrapper">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Location Context</th>
            <th>Detected Issue</th>
            <th>AI Confidence</th>
            <th>Status</th>

            {(isPending || isReview) && (
              <th>Action</th>
            )}
          </tr>
        </thead>

        <tbody>
          {reports.map((report) => (
            <tr key={report.id}>
              <td className="admin-location-cell">
                {report.location ||
                  report.location_name ||
                  "Unknown"}
              </td>

              <td>
                <span
                  className={`admin-issue ${getIssueColor(
                    report.severity
                  )}`}
                >
                  {getDisplayIssue(report)}
                </span>
              </td>

              <td className="admin-confidence">
                {getConfidence(report)}
              </td>

              <td>
                <span
                  className={`admin-status-badge ${
                    report.status
                      ?.toLowerCase()
                      .replace(/\s+/g, "-") || "unknown"
                  }`}
                >
                  {report.status || "Unknown"}
                </span>
              </td>

              {(isPending || isReview) && (
                <td>
                  <div className="admin-action-buttons">

                    {/* PENDING ACTIONS */}
                    {isPending && (
                      <>
                        <button
                          type="button"
                          className="admin-approve-button"
                          onClick={() =>
                            onAction(report.id, "approve")
                          }
                          disabled={actionLoading !== null}
                        >
                          {actionLoading ===
                          `${report.id}-approve`
                            ? "..."
                            : "Approve"}
                        </button>

                        <button
                          type="button"
                          className="admin-dismiss-button"
                          onClick={() =>
                            onAction(report.id, "dismiss")
                          }
                          disabled={actionLoading !== null}
                        >
                          {actionLoading ===
                          `${report.id}-dismiss`
                            ? "..."
                            : "Dismiss"}
                        </button>
                      </>
                    )}

                    {/* UNDER REVIEW ACTIONS */}
                    {isReview && (
                      <>
                        <button
                          type="button"
                          className="admin-resolve-button"
                          onClick={() =>
                            onAction(report.id, "resolve")
                          }
                          disabled={actionLoading !== null}
                        >
                          {actionLoading ===
                          `${report.id}-resolve`
                            ? "..."
                            : "Resolve"}
                        </button>

                        <button
                          type="button"
                          className="admin-dismiss-button"
                          onClick={() =>
                            onAction(report.id, "dismiss")
                          }
                          disabled={actionLoading !== null}
                        >
                          {actionLoading ===
                          `${report.id}-dismiss`
                            ? "..."
                            : "Dismiss"}
                        </button>
                      </>
                    )}

                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ==========================================
// ADMIN PANEL
// ==========================================

function AdminPanel() {
  const navigate = useNavigate();

  // Report data
  const [reports, setReports] = useState([]);

  // Summary data
  const [summary, setSummary] = useState({
    registered_users: 0,
    pending_reports: 0,
    active_hotspots: 0,
  });

  // Locations
  const [locations, setLocations] = useState([]);

  // Add report form
  const [showForm, setShowForm] = useState(false);

  const [newLocationId, setNewLocationId] = useState("");
  const [newIssue, setNewIssue] = useState("Pothole");
  const [newSeverity, setNewSeverity] = useState("Moderate");
  const [newDescription, setNewDescription] = useState("");
  const [newConfidence, setNewConfidence] = useState("80");

  // Loading states
  const [loading, setLoading] = useState(true);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  // Notifications
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Active report tab
  const [activeTab, setActiveTab] = useState("pending");

  // ==========================================
  // GET CSRF TOKEN
  // ==========================================

  const getCsrfToken = async () => {
    const response = await fetch(
      `${API_BASE_URL}/api/csrf/`,
      {
        method: "GET",
        credentials: "include",
      }
    );

    const data = await response.json();

    if (!response.ok || !data.csrfToken) {
      throw new Error(
        data.message || "Unable to obtain CSRF token."
      );
    }

    return data.csrfToken;
  };

  // ==========================================
  // LOAD ADMIN DATA
  // ==========================================

  const loadAdminData = async () => {
    try {
      setError("");

      const response = await fetch(
        `${API_BASE_URL}/api/road-damage/admin/overview/`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        throw new Error(
          "Please log in to access the Admin Panel."
        );
      }

      if (response.status === 403) {
        throw new Error(
          "Access denied. Your account must have staff or superuser permissions."
        );
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to load admin dashboard."
        );
      }

      setSummary(
        data.summary || {
          registered_users: 0,
          pending_reports: 0,
          active_hotspots: 0,
        }
      );

      setReports(data.reports || []);
      setLocations(data.locations || []);

      if (data.locations?.length > 0) {
        setNewLocationId((previous) => {
          const stillAvailable = data.locations.some(
            (location) =>
              String(location.id) === String(previous)
          );

          return stillAvailable
            ? previous
            : String(data.locations[0].id);
        });
      } else {
        setNewLocationId("");
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // VERIFY ADMIN PERMISSIONS
  // ==========================================

  useEffect(() => {
    let isMounted = true;

    const verifyAdminAccess = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/me/`,
          {
            method: "GET",
            credentials: "include",
          }
        );

        const data = await response.json();

        const isAdmin =
          response.ok &&
          data.authenticated === true &&
          (data.is_staff === true ||
            data.is_superuser === true);

        if (!isMounted) return;

        if (!isAdmin) {
          setAccessDenied(true);
          setLoading(false);
          return;
        }

        await loadAdminData();
      } catch (err) {
        if (!isMounted) return;

        setAccessDenied(true);
        setLoading(false);
      } finally {
        if (isMounted) {
          setCheckingAccess(false);
        }
      }
    };

    verifyAdminAccess();

    return () => {
      isMounted = false;
    };
  }, []);

  // ==========================================
  // DIVIDE REPORTS BY STATUS
  // ==========================================

  const pendingReports = useMemo(
    () =>
      reports.filter(
        (report) => report.status === "Pending"
      ),
    [reports]
  );

  const reviewReports = useMemo(
    () =>
      reports.filter(
        (report) => report.status === "Under Review"
      ),
    [reports]
  );

  const completedReports = useMemo(
    () =>
      reports.filter(
        (report) =>
          report.status === "Resolved" ||
          report.status === "Dismissed"
      ),
    [reports]
  );

  // ==========================================
  // APPROVE, DISMISS, OR RESOLVE REPORT
  // ==========================================

  const handleReportAction = async (id, action) => {
    try {
      setActionLoading(`${id}-${action}`);
      setError("");
      setSuccess("");

      const csrfToken = await getCsrfToken();

      const response = await fetch(
        `${API_BASE_URL}/api/road-damage/admin/reports/${id}/action/`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: JSON.stringify({ action }),
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      if (response.status === 403) {
        throw new Error(
          "You do not have permission to manage reports."
        );
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            `Unable to ${action} this report.`
        );
      }

      setSuccess(
        data.message || "Report updated successfully."
      );

      await loadAdminData();
    } catch (err) {
      setError(
        err.message || "Unable to update report."
      );
    } finally {
      setActionLoading(null);
    }
  };

  // ==========================================
  // ADD A NEW REPORT
  // ==========================================

  const handleAddEntry = async (event) => {
    event.preventDefault();

    if (!newLocationId) {
      setError("Please select a road location.");
      return;
    }

    const confidence = Number(newConfidence);

    if (
      !Number.isInteger(confidence) ||
      confidence < 0 ||
      confidence > 100
    ) {
      setError(
        "Confidence must be between 0 and 100."
      );
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const csrfToken = await getCsrfToken();

      const response = await fetch(
        `${API_BASE_URL}/api/road-damage/admin/reports/create/`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: JSON.stringify({
            location_id: Number(newLocationId),
            damage_type: newIssue,
            severity: newSeverity,
            description: newDescription,
            confidence,
          }),
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        throw new Error(
          "Your session has expired. Please log in again."
        );
      }

      if (response.status === 403) {
        throw new Error(
          "You do not have permission to create reports."
        );
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Unable to create the report."
        );
      }

      setSuccess(
        data.message || "New report created successfully."
      );

      setNewIssue("Pothole");
      setNewSeverity("Moderate");
      setNewDescription("");
      setNewConfidence("80");

      setShowForm(false);
      setActiveTab("pending");

      await loadAdminData();
    } catch (err) {
      setError(
        err.message || "Unable to create report."
      );
    } finally {
      setSaving(false);
    }
  };

  // ==========================================
  // CLOSE FORM
  // ==========================================

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setError("");
  };

  // ==========================================
  // REPORT TABS
  // ==========================================

  const tabs = [
    {
      id: "pending",
      label: "Pending Reports",
      count: pendingReports.length,
    },
    {
      id: "review",
      label: "Under Review",
      count: reviewReports.length,
    },
    {
      id: "completed",
      label: "Resolved / Dismissed",
      count: completedReports.length,
    },
  ];

  // ==========================================
  // ACCESS CHECK SCREEN
  // ==========================================

  if (checkingAccess) {
    return (
      <div className="admin-page">
        <Navbar />

        <main className="admin-main">
          <div className="admin-empty-state">
            Verifying administrator permissions...
          </div>
        </main>
      </div>
    );
  }

  // ==========================================
  // ACCESS DENIED SCREEN
  // ==========================================

  if (accessDenied) {
    return (
      <div className="admin-page">
        <Navbar />

        <main className="admin-main">
          <div className="admin-empty-state">
            <h2>Access Denied</h2>

            <p>
              You do not have permission to access
              the Admin Panel.
            </p>

            <button
              type="button"
              onClick={() => navigate("/")}
            >
              Back to Dashboard
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ==========================================
  // MAIN ADMIN PANEL
  // ==========================================

  return (
    <div className="admin-page">
      <Navbar />

      <main className="admin-main">

        {/* NOTIFICATIONS */}

        {error && (
          <div
            className="admin-notification admin-error-message"
            role="alert"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            className="admin-notification admin-success-message"
            role="status"
          >
            {success}
          </div>
        )}

        {/* SUMMARY CARDS */}

        <section className="admin-stats-grid">

          <div className="admin-stat-card">
            <span className="admin-stat-label">
              REGISTERED USERS
            </span>

            <strong className="admin-stat-number">
              {loading
                ? "..."
                : Number(
                    summary.registered_users || 0
                  ).toLocaleString()}
            </strong>

            <span className="admin-stat-note green">
              Total registered accounts
            </span>
          </div>

          <div className="admin-stat-card">
            <span className="admin-stat-label">
              PENDING DAMAGE REPORTS
            </span>

            <strong className="admin-stat-number orange-text">
              {loading
                ? "..."
                : summary.pending_reports}
            </strong>

            <span className="admin-stat-note orange-text">
              Needs authority verification
            </span>
          </div>

          <div className="admin-stat-card">
            <span className="admin-stat-label">
              ACTIVE HOTSPOTS
            </span>

            <strong className="admin-stat-number red-text">
              {loading
                ? "..."
                : summary.active_hotspots}
            </strong>

            <span className="admin-stat-note red-text">
              Active road locations
            </span>
          </div>

        </section>

        {/* MAIN CONTENT */}

        <section className="admin-content-grid">

          <div className="admin-panel-card approval-panel">

            <div className="admin-panel-heading">
              <h2>Road Damage Report Management</h2>

              <button
                type="button"
                className="admin-add-button"
                onClick={() => {
                  setError("");
                  setSuccess("");
                  setShowForm(true);
                }}
                disabled={
                  locations.length === 0 || loading
                }
                title={
                  locations.length === 0
                    ? "No active road locations available"
                    : "Add a new report"
                }
              >
                Add New Entry
              </button>
            </div>

            {/* REPORT TABS */}

            <div className="admin-report-tabs">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`admin-report-tab ${
                    activeTab === tab.id ? "active" : ""
                  }`}
                  onClick={() =>
                    setActiveTab(tab.id)
                  }
                >
                  {tab.label}

                  <span className="admin-tab-count">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {/* PENDING REPORTS */}

            {activeTab === "pending" && (
              <ReportTable
                reports={pendingReports}
                loading={loading}
                section="pending"
                onAction={handleReportAction}
                actionLoading={actionLoading}
              />
            )}

            {/* UNDER REVIEW REPORTS */}

            {activeTab === "review" && (
              <ReportTable
                reports={reviewReports}
                loading={loading}
                section="review"
                onAction={handleReportAction}
                actionLoading={actionLoading}
              />
            )}

            {/* COMPLETED REPORTS */}

            {activeTab === "completed" && (
              <ReportTable
                reports={completedReports}
                loading={loading}
                section="completed"
                onAction={handleReportAction}
                actionLoading={actionLoading}
              />
            )}

          </div>

          {/* ADMIN INFORMATION */}

          <aside className="admin-panel-card online-admins-panel">

            <h2>Admin Panel Information</h2>

            <div className="online-admin-row">
              <span className="online-admin-avatar cyan-avatar"></span>

              <strong>Database Connection</strong>

              <span className="admin-online-status">
                Connected
              </span>
            </div>

            <div className="online-admin-row">
              <span className="online-admin-avatar orange-avatar"></span>

              <strong>Report Management</strong>

              <span className="admin-online-status">
                Active
              </span>
            </div>

            <p className="admin-info-note">
              Admin actions are protected by Django
              staff permissions.
            </p>

            <p className="admin-info-note">
              Reports are grouped by their current
              database status.
            </p>

          </aside>

        </section>
      </main>

      {/* ======================================
          ADD NEW ENTRY MODAL
      ====================================== */}

      {showForm && (
        <div
          className="admin-modal-overlay"
          onClick={closeForm}
        >
          <div
            className="admin-modal"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <div className="admin-modal-heading">
              <h2>Add Pavement Assessment</h2>

              <button
                type="button"
                className="admin-modal-close"
                onClick={closeForm}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddEntry}>

              <label htmlFor="report-location">
                Location Context
              </label>

              <select
                id="report-location"
                value={newLocationId}
                onChange={(event) =>
                  setNewLocationId(event.target.value)
                }
                required
              >
                <option value="">
                  Select a road location
                </option>

                {locations.map((location) => (
                  <option
                    key={location.id}
                    value={location.id}
                  >
                    {location.name}
                    {location.area
                      ? ` - ${location.area}`
                      : ""}
                  </option>
                ))}
              </select>

              <label htmlFor="report-issue">
                Detected Issue
              </label>

              <select
                id="report-issue"
                value={newIssue}
                onChange={(event) =>
                  setNewIssue(event.target.value)
                }
                required
              >
                {DAMAGE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <label htmlFor="report-severity">
                Severity Level
              </label>

              <select
                id="report-severity"
                value={newSeverity}
                onChange={(event) =>
                  setNewSeverity(event.target.value)
                }
                required
              >
                {SEVERITIES.map((severity) => (
                  <option
                    key={severity}
                    value={severity}
                  >
                    {severity}
                  </option>
                ))}
              </select>

              <label htmlFor="report-description">
                Description
              </label>

              <textarea
                id="report-description"
                placeholder="Describe the road damage..."
                value={newDescription}
                onChange={(event) =>
                  setNewDescription(event.target.value)
                }
                rows="3"
              />

              <label htmlFor="report-confidence">
                Assessment Confidence (%)
              </label>

              <input
                id="report-confidence"
                type="number"
                min="0"
                max="100"
                step="1"
                value={newConfidence}
                onChange={(event) =>
                  setNewConfidence(event.target.value)
                }
                required
              />

              <div className="admin-modal-actions">

                <button
                  type="button"
                  className="admin-cancel-button"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-add-button"
                  disabled={
                    saving || locations.length === 0
                  }
                >
                  {saving ? "Saving..." : "Add Entry"}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPanel;
