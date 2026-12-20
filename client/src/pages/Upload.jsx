import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";

const getRecordCell = (record, column) => {
  const normalized = String(column).trim().toLowerCase();
  const key = normalized === "suppliername" ? "supplierName" : normalized;
  return record.data?.[key] ?? record.data?.[column] ?? "";
};

function Upload() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState(null);
  const [result, setResult] = useState(null);

  const fileInputRef = useRef(null);

    const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0] || null;

    setError("");
    setErrorDetails(null);
    setResult(null);

    if (!selectedFile) {
      setFile(null);
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
      setFile(null);
      setError("Please select a CSV file.");
      e.target.value = "";
      return;
    }

     if (selectedFile.size > 5 * 1024 * 1024) {
      setFile(null);
      setError("File size must not exceed 5 MB.");
      e.target.value = "";
      return;
    }

    setFile(selectedFile);
  };

  const handleUpload = async (e) => {
    e.preventDefault();

    if (!file) {
      setError("Please select a CSV file first.");
      return;
    }

    setLoading(true);
    setError("");
    setErrorDetails(null);
    setResult(null);

    try {
      const formData = new FormData();

      formData.append("file", file);

      const data = await apiRequest("/api/imports/upload", {
        method: "POST",
        body: formData,
      });

      setResult(data);
      setFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setError(err.message || "CSV upload failed.");

      setErrorDetails(err.data || null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-container">
      <div className="page-heading">
        <div>
          <h1>Upload CSV</h1>
          <p>Upload product records and review validation results before importing.</p>
          <p className="csv-format-hint">Required columns: sku, name, price, quantity. Optional: supplierName. Maximum file size: 5 MB.</p>
        </div>

        <Link to="/dashboard" className="back-link">
          Back to Dashboard
        </Link>
      </div>


      <section className="upload-card">
        <form onSubmit={handleUpload}>
          <label htmlFor="csvFile">Choose CSV File</label>

          <input
            ref={fileInputRef}
            id="csvFile"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            disabled={loading}
          />

          {file && (
            <p className="file-info">
              Selected file: {file.name}
            </p>
          )}

          <button type="submit" disabled={!file || loading}>
            {loading ? "Uploading..." : "Upload and Validate"}
          </button>
        </form>

        {error && (
          <div className="error-message">
            <strong>{error}</strong>

            {errorDetails?.missingColumns?.length > 0 && (
              <p>
                Missing required columns:{" "}
                {errorDetails.missingColumns.join(", ")}
              </p>
            )}

            {errorDetails?.unexpectedColumns?.length > 0 && (
              <p>
                Unsupported columns: {" "}
                {errorDetails.unexpectedColumns.join(", ")}
              </p>
            )}

            {errorDetails?.duplicateColumns?.length > 0 && (
              <p>
                Duplicate columns:{" "}
                {errorDetails.duplicateColumns.join(", ")}
              </p>
            )}
          </div>
        )}
      </section>

      {result && (
        <section className="results-section">
          <h2>Validation Results</h2>

          <p className="success-message">
            {result.message}
          </p>
          <p>
            Batch status: <strong>{result.status || "review"}</strong>. Correct or skip invalid rows in Import History, then import approved products.
          </p>

          <div className="stats-grid">
            <div className="stat-card">
              <span>Total Records</span>
              <strong>{result.totalRecords}</strong>
            </div>

            <div className="stat-card">
              <span>Valid Records</span>
              <strong>{result.totalValidRecords}</strong>
            </div>

            <div className="stat-card">
              <span>Invalid Records</span>
              <strong>{result.totalInvalidRecords}</strong>
            </div>
          </div>

          {result.importId && (
            <p className="import-id">
              <strong>Import ID:</strong> {result.importId}
            </p>
          )}

          <h3>CSV Columns</h3>
          <p>{result.columns?.join(", ")}</p>

          <h3>Valid Records</h3>

          {result.validRecords?.length > 0 ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>

                    {result.columns?.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {result.validRecords.map((record) => (
                    <tr key={record.rowNumber}>
                      <td>{record.rowNumber}</td>

                      {result.columns?.map((column) => (
                        <td key={column}>
                          {getRecordCell(record, column)}
                        </td>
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

          {result.invalidRecords?.length > 0 ? (
            result.invalidRecords.map((record) => (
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
                      <strong>{item.field}:</strong>{" "}
                      {item.message}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          ) : (
            <p className="success-message">
              No invalid records found.
            </p>
          )}

          <Link to="/history" className="action-link">
            View Import History
          </Link>
        </section>
      )}
    </main>
  );
}

export default Upload;
