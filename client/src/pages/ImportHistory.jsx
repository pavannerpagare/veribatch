import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";

function ImportHistory() {
  const [imports, setImports] = useState([]);
  const [selectedImport, setSelectedImport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    try {
      const response = await apiRequest("/api/imports/me");

      setImports(Array.isArray(response.data) ? response.data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load import history.");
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
          setError(err.message || "Unable to load import history.");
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
    loadHistory();
  };

  const viewDetails = async (id) => {
    try {
      setDetailsLoading(true);
      setError("");
      setSelectedImport(null);

      const response = await apiRequest(`/api/imports/${id}`);

      setSelectedImport(response.data);
    } catch (err) {
      setError(err.message || "Unable to load import details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "N/A";

    const parsedDate = new Date(date);

    return Number.isNaN(parsedDate.getTime())
      ? "Invalid date"
      : parsedDate.toLocaleString();
  };

  return (
    <main className="page-container">
      <div className="page-heading">
        <div>
          <h1>Import History</h1>
          <p>View your previous CSV imports.</p>
        </div>

        <Link to="/dashboard" className="back-link">
          Back to Dashboard
        </Link>
      </div>

      {error && <p className="error-message">{error}</p>}

      {loading ? (
        <p>Loading import history...</p>
      ) : imports.length === 0 ? (
        <section className="history-card">
          <h3>No imports found</h3>
          <p>Upload your first CSV file to get started.</p>
          <Link to="/upload" className="action-link">
            Upload CSV
          </Link>
        </section>
      ) : (
        <section className="history-card">
          <h2>Your Imports ({imports.length})</h2>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>File Name</th>
                  <th>Total Records</th>
                  <th>Valid</th>
                  <th>Invalid</th>
                  <th>Imported On</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {imports.map((item) => (
                  <tr key={item._id}>
                    <td>{item.fileName}</td>
                    <td>{item.totalRecords}</td>
                    <td>{item.totalValidRecords}</td>
                    <td>{item.totalInvalidRecords}</td>
                    <td>{formatDate(item.createdAt)}</td>
                    <td>
                      <button
                        className="view-button"
                        onClick={() => viewDetails(item._id)}
                        disabled={detailsLoading}
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            className="refresh-button"
            onClick={handleRefresh}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh History"}
          </button>
        </section>
      )}

      {detailsLoading && <p>Loading import details...</p>}

      {selectedImport && (
        <section className="history-card">
          <div className="details-heading">
            <h2>Import Details</h2>

            <button
              className="close-button"
              onClick={() => setSelectedImport(null)}
            >
              Close
            </button>
          </div>

          <p>
            <strong>File:</strong> {selectedImport.fileName}
          </p>

          <p>
            <strong>Imported:</strong> {formatDate(selectedImport.createdAt)}
          </p>

          <div className="stats-grid">
            <div className="stat-card">
              <span>Total Records</span>
              <strong>{selectedImport.totalRecords}</strong>
            </div>

            <div className="stat-card">
              <span>Valid Records</span>
              <strong>{selectedImport.totalValidRecords}</strong>
            </div>

            <div className="stat-card">
              <span>Invalid Records</span>
              <strong>{selectedImport.totalInvalidRecords}</strong>
            </div>
          </div>

          <h3>Valid Records</h3>

          {selectedImport.validRecords?.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    {selectedImport.columns?.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {selectedImport.validRecords.map((record) => (
                    <tr key={record.rowNumber}>
                      <td>{record.rowNumber}</td>
                      {selectedImport.columns?.map((column) => (
                        <td key={column}>{record.data?.[column] ?? ""}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No valid records found.</p>
          )}

          <h3>Invalid Records</h3>

          {selectedImport.invalidRecords?.length > 0 ? (
            selectedImport.invalidRecords.map((record) => (
              <div className="invalid-card" key={record.rowNumber}>
                <strong>Row {record.rowNumber}</strong>

                <p>
                  {Object.entries(record.data || {})
                    .map(([key, value]) => `${key}: ${value}`)
                    .join(" | ")}
                </p>

                <ul>
                  {record.errors?.map((item, index) => (
                    <li key={index}>
                      <strong>{item.field}:</strong> {item.message}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          ) : (
            <p className="success-message">No invalid records found.</p>
          )}
        </section>
      )}
    </main>
  );
}

export default ImportHistory;
