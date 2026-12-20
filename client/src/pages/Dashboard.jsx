import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";

function Dashboard() {
  const navigate = useNavigate();

  const [imports, setImports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  const loadDashboard = useCallback(async () => {
    try {
      const response = await apiRequest("/api/imports/me");

      setImports(Array.isArray(response.data) ? response.data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;

    apiRequest("/api/imports/me")
      .then((response) => {
        if (!ignore) {
          setImports(Array.isArray(response.data) ? response.data : []);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err.message || "Unable to load dashboard data.");
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  const handleRefresh = () => {
    setLoading(true);
    setError("");
    loadDashboard();
  };

  const totalRecords = imports.reduce(
    (total, item) => total + item.totalRecords,
    0,
  );

  const totalValid = imports.reduce(
    (total, item) => total + item.totalValidRecords,
    0,
  );

  const totalInvalid = imports.reduce(
    (total, item) => total + item.totalInvalidRecords,
    0,
  );

  const formatDate = (date) => {
    if (!date) return "N/A";
    return new Date(date).toLocaleString();
  };

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <h2>VeriBatch</h2>
        <button onClick={handleLogout}>Logout</button>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-welcome">
          <div>
            <h1>Welcome to VeriBatch</h1>
            <p>Smart Data Validation and Bulk Import Platform</p>
          </div>

          <button
            className="refresh-button"
            onClick={handleRefresh}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error && <p className="error-message">{error}</p>}

        <h2>Import Overview</h2>

        {loading ? (
          <p>Loading dashboard...</p>
        ) : (
          <>
            <div className="dashboard-stats">
              <div className="dashboard-stat-card">
                <span>Total Imports</span>
                <strong>{imports.length}</strong>
              </div>

              <div className="dashboard-stat-card">
                <span>Total Records</span>
                <strong>{totalRecords}</strong>
              </div>

              <div className="dashboard-stat-card valid-stat">
                <span>Valid Records</span>
                <strong>{totalValid}</strong>
              </div>

              <div className="dashboard-stat-card invalid-stat">
                <span>Invalid Records</span>
                <strong>{totalInvalid}</strong>
              </div>
            </div>

            <div className="dashboard-actions">
              <div className="dashboard-card">
                <h3>CSV Data Import</h3>
                <p>Upload CSV files and validate your records.</p>
                <Link to="/upload" className="action-link">
                  Upload CSV
                </Link>
              </div>

              <div className="dashboard-card">
                <h3>Import History</h3>
                <p>View your previous imports and validation results.</p>
                <Link to="/history" className="action-link">
                  View Import History
                </Link>
              </div>

              <div className="dashboard-card">
                <h3>Product Catalog</h3>
                <p>Browse products successfully imported into your account.</p>
                <Link to="/products" className="action-link">
                  Manage Products
                </Link>
              </div>
            </div>

            <section className="recent-imports">
              <h2>Recent Imports</h2>

              {imports.length === 0 ? (
                <p>No imports yet. Upload your first CSV file.</p>
              ) : (
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>File Name</th>
                        <th>Total Records</th>
                        <th>Valid</th>
                        <th>Invalid</th>
                        <th>Imported On</th>
                      </tr>
                    </thead>

                    <tbody>
                      {imports.slice(0, 5).map((item) => (
                        <tr key={item._id}>
                          <td>{item.fileName}</td>
                          <td>{item.totalRecords}</td>
                          <td>{item.totalValidRecords}</td>
                          <td>{item.totalInvalidRecords}</td>
                          <td>{formatDate(item.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <Link to="/history" className="action-link">
                View All Imports
              </Link>
            </section>
          </>
        )}
      </section>
    </main>
  );
}

export default Dashboard;
