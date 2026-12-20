import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";
import AiRowAssistant from "../components/AiRowAssistant";

const getBatchId = (item) => item._id || item.id;

function ImportHistory() {
  const [imports, setImports] = useState([]);
  const [selectedImport, setSelectedImport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [workingRowId, setWorkingRowId] = useState("");
  const [editingRowId, setEditingRowId] = useState("");
  const [editForm, setEditForm] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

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

  const viewDetails = async (id) => {
    try {
      setDetailsLoading(true);
      setError("");
      setNotice("");
      setSelectedImport(null);

      const response = await apiRequest(`/api/imports/${id}`);
      setSelectedImport(response.data);
    } catch (err) {
      setError(err.message || "Unable to load import details.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const refreshAll = async () => {
    setLoading(true);
    await loadHistory();

    if (selectedImport?._id) {
      await viewDetails(selectedImport._id);
    }
  };

  const handleEditStart = (record) => {
    setEditingRowId(record._id);
    setEditForm({
      sku: String(record.data?.sku ?? ""),
      name: String(record.data?.name ?? ""),
      price: String(record.data?.price ?? ""),
      quantity: String(record.data?.quantity ?? ""),
      supplierName: String(record.data?.supplierName ?? ""),
    });
    setError("");
    setNotice("");
  };

  const handleEditChange = (event) => {
    setEditForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleReviewAiSuggestion = (record, suggestion) => {
    const currentData = {
      sku: String(record.data?.sku ?? ""),
      name: String(record.data?.name ?? ""),
      price: String(record.data?.price ?? ""),
      quantity: String(record.data?.quantity ?? ""),
      supplierName: String(record.data?.supplierName ?? ""),
    };

    setEditForm({
      ...currentData,
      [suggestion.field]: suggestion.suggestedValue,
    });
    setEditingRowId(record._id);
    setError("");
    setNotice("AI suggestion loaded into the editor. Review it before saving.");
  };

  const handleEditSave = async (batchId, rowId) => {
    try {
      setWorkingRowId(rowId);
      setError("");
      setNotice("");

      await apiRequest(`/api/imports/${batchId}/rows/${rowId}`, {
        method: "PATCH",
        body: JSON.stringify({ data: editForm }),
      });

      setEditingRowId("");
      await viewDetails(batchId);
      await loadHistory();
      setNotice("Record updated and revalidated.");
    } catch (err) {
      setError(err.message || "Unable to update this record.");
    } finally {
      setWorkingRowId("");
    }
  };

  const handleSkip = async (batchId, rowId) => {
    try {
      setWorkingRowId(rowId);
      setError("");
      setNotice("");

      await apiRequest(`/api/imports/${batchId}/rows/${rowId}/skip`, {
        method: "PATCH",
      });

      await viewDetails(batchId);
      await loadHistory();
      setNotice("Record skipped.");
    } catch (err) {
      setError(err.message || "Unable to skip this record.");
    } finally {
      setWorkingRowId("");
    }
  };

  const handleRevalidate = async (batchId) => {
    try {
      setActionLoading(true);
      setError("");
      setNotice("");

      await apiRequest(`/api/imports/${batchId}/revalidate`, {
        method: "POST",
      });

      await viewDetails(batchId);
      await loadHistory();
      setNotice("Batch revalidated.");
    } catch (err) {
      setError(err.message || "Unable to revalidate this batch.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCommit = async (batchId) => {
    try {
      setActionLoading(true);
      setError("");
      setNotice("");

      const response = await apiRequest(`/api/imports/${batchId}/commit`, {
        method: "POST",
      });

      await viewDetails(batchId);
      await loadHistory();
      setNotice(response.message || "Import processing finished.");
    } catch (err) {
      setError(err.message || "Unable to import this batch.");
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "N/A";
    const parsedDate = new Date(date);
    return Number.isNaN(parsedDate.getTime())
      ? "Invalid date"
      : parsedDate.toLocaleString();
  };

  const getRecordCell = (record, column) => {
    const normalized = String(column).trim().toLowerCase();
    const key = normalized === "suppliername" ? "supplierName" : normalized;
    return record.data?.[key] ?? record.data?.[column] ?? "";
  };

  const renderRecordTable = (records, columns, emptyMessage) => {
    if (!records?.length) return <p>{emptyMessage}</p>;

    return (
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Row</th>
              {columns?.map((column) => (
                <th key={column}>{column}</th>
              ))}
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record._id || record.rowNumber}>
                <td>{record.rowNumber}</td>
                {columns?.map((column) => (
                  <td key={column}>{getRecordCell(record, column)}</td>
                ))}
                <td>{record.status || "Valid"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const isProductBatch = selectedImport?.recordType === "product_batch";
  const batchId = selectedImport?._id;
  const canCommit =
    isProductBatch &&
    selectedImport.invalidRows === 0 &&
    ["ready", "partially_failed"].includes(selectedImport.status);

  return (
    <main className="page-container">
      <div className="page-heading">
        <div>
          <h1>Import History</h1>
          <p>Review previous CSV uploads and manage product import batches.</p>
        </div>
        <Link to="/dashboard" className="back-link">
          Back to Dashboard
        </Link>
      </div>

      {error && <p className="error-message">{error}</p>}
      {notice && <p className="success-message">{notice}</p>}

      {loading ? (
        <p>Loading import history...</p>
      ) : imports.length === 0 ? (
        <section className="history-card">
          <h3>No imports found</h3>
          <p>Upload your first product CSV file to get started.</p>
          <Link to="/upload" className="action-link">Upload CSV</Link>
        </section>
      ) : (
        <section className="history-card">
          <div className="details-heading">
            <h2>Your Imports ({imports.length})</h2>
            <button className="refresh-button" onClick={refreshAll} disabled={loading}>
              Refresh History
            </button>
          </div>

          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>File Name</th>
                  <th>Total</th>
                  <th>Valid</th>
                  <th>Invalid</th>
                  <th>Status</th>
                  <th>Imported On</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {imports.map((item) => (
                  <tr key={getBatchId(item)}>
                    <td>{item.fileName}</td>
                    <td>{item.totalRecords ?? item.totalRows ?? 0}</td>
                    <td>{item.totalValidRecords ?? item.validRows ?? 0}</td>
                    <td>{item.totalInvalidRecords ?? item.invalidRows ?? 0}</td>
                    <td>{item.status || "Legacy"}</td>
                    <td>{formatDate(item.createdAt)}</td>
                    <td>
                      <button
                        className="view-button"
                        onClick={() => viewDetails(getBatchId(item))}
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
        </section>
      )}

      {detailsLoading && <p>Loading import details...</p>}

      {selectedImport && (
        <section className="history-card">
          <div className="details-heading">
            <h2>Import Details</h2>
            <button className="close-button" onClick={() => setSelectedImport(null)}>
              Close
            </button>
          </div>

          <p><strong>File:</strong> {selectedImport.fileName}</p>
          <p><strong>Created:</strong> {formatDate(selectedImport.createdAt)}</p>
          {isProductBatch && (
            <p><strong>Batch status:</strong> {selectedImport.status}</p>
          )}

          <div className="stats-grid">
            <div className="stat-card">
              <span>Total Records</span>
              <strong>{selectedImport.totalRecords ?? selectedImport.totalRows ?? 0}</strong>
            </div>
            <div className="stat-card">
              <span>Valid Records</span>
              <strong>{selectedImport.totalValidRecords ?? selectedImport.validRows ?? 0}</strong>
            </div>
            <div className="stat-card">
              <span>Invalid Records</span>
              <strong>{selectedImport.totalInvalidRecords ?? selectedImport.invalidRows ?? 0}</strong>
            </div>
            {isProductBatch && (
              <>
                <div className="stat-card">
                  <span>Imported Products</span>
                  <strong>{selectedImport.totalImportedRecords ?? selectedImport.importedRows ?? 0}</strong>
                </div>
                <div className="stat-card">
                  <span>Skipped Records</span>
                  <strong>{selectedImport.totalSkippedRecords ?? selectedImport.skippedRows ?? 0}</strong>
                </div>
                <div className="stat-card">
                  <span>Failed Imports</span>
                  <strong>{selectedImport.totalFailedRecords ?? selectedImport.failedRows ?? 0}</strong>
                </div>
              </>
            )}
          </div>

          {isProductBatch && (
            <div className="batch-actions">
              <button
                className="view-button"
                onClick={() => handleRevalidate(batchId)}
                disabled={actionLoading || !["review", "ready", "partially_failed"].includes(selectedImport.status)}
              >
                Revalidate Batch
              </button>
              <button
                className="refresh-button"
                onClick={() => handleCommit(batchId)}
                disabled={actionLoading || !canCommit}
              >
                {actionLoading ? "Processing..." : "Import Approved Products"}
              </button>
              {selectedImport.invalidRows > 0 && (
                <p>Correct or skip all invalid rows before importing this batch.</p>
              )}
            </div>
          )}

          <h3>Valid Records</h3>
          {isProductBatch && selectedImport.validRecords?.length ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    {selectedImport.columns?.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedImport.validRecords.map((record) => (
                    <tr key={record._id || record.rowNumber}>
                      <td>{record.rowNumber}</td>
                      {selectedImport.columns?.map((column) => (
                        <td key={column}>{getRecordCell(record, column)}</td>
                      ))}
                      <td>{record.status}</td>
                      <td>
                        {record.status === "valid" ? (
                          <button
                            className="close-button"
                            onClick={() => handleSkip(batchId, record._id)}
                            disabled={workingRowId === record._id || actionLoading}
                          >
                            {workingRowId === record._id ? "Skipping..." : "Skip"}
                          </button>
                        ) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            renderRecordTable(
              selectedImport.validRecords,
              selectedImport.columns,
              "No valid records."
            )
          )}

          <h3>Invalid Records</h3>
          {selectedImport.invalidRecords?.length ? (
            selectedImport.invalidRecords.map((record) => (
              <div className="invalid-card" key={record._id || record.rowNumber}>
                <div className="details-heading">
                  <strong>Row {record.rowNumber}</strong>
                  {isProductBatch && ["invalid", "import_failed"].includes(record.status) && (
                    <button
                      className="view-button"
                      onClick={() => handleEditStart(record)}
                      disabled={actionLoading || workingRowId === record._id}
                    >
                      Edit Record
                    </button>
                  )}
                </div>

                {editingRowId === record._id ? (
                  <div className="edit-record-grid">
                    <label>
                      SKU
                      <input name="sku" value={editForm.sku} onChange={handleEditChange} />
                    </label>
                    <label>
                      Product Name
                      <input name="name" value={editForm.name} onChange={handleEditChange} />
                    </label>
                    <label>
                      Price
                      <input name="price" type="text" inputMode="decimal" value={editForm.price} onChange={handleEditChange} />
                    </label>
                    <label>
                      Quantity
                      <input name="quantity" type="text" inputMode="numeric" value={editForm.quantity} onChange={handleEditChange} />
                    </label>
                    <label>
                      Supplier
                      <input name="supplierName" value={editForm.supplierName} onChange={handleEditChange} />
                    </label>
                    <div className="edit-actions">
                      <button
                        className="refresh-button"
                        onClick={() => handleEditSave(batchId, record._id)}
                        disabled={workingRowId === record._id}
                      >
                        {workingRowId === record._id ? "Saving..." : "Save and Revalidate"}
                      </button>
                      <button className="close-button" onClick={() => setEditingRowId("")}>
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p>
                      {Object.entries(record.data || {})
                        .map(([key, value]) => key + ": " + (value ?? ""))
                        .join(" | ")}
                    </p>
                    <ul>
                      {(record.errors || record.validationErrors || []).map((item, index) => (
                        <li key={index}>
                          <strong>{item.field}:</strong> {item.message}
                        </li>
                      ))}
                    </ul>
                    {record.importError && <p className="error-message">{record.importError}</p>}
                  </>
                )}

                {isProductBatch && (
                  <AiRowAssistant
                    batchId={batchId}
                    record={record}
                    onReviewSuggestion={(suggestion) =>
                      handleReviewAiSuggestion(record, suggestion)
                    }
                  />
                )}

                {isProductBatch && ["invalid", "import_failed"].includes(record.status) && editingRowId !== record._id && (
                  <button
                    className="close-button"
                    onClick={() => handleSkip(batchId, record._id)}
                    disabled={workingRowId === record._id || actionLoading}
                  >
                    {workingRowId === record._id ? "Skipping..." : "Skip Record"}
                  </button>
                )}
              </div>
            ))
          ) : (
            <p className="success-message">No invalid records.</p>
          )}

          {isProductBatch && (
            <>
              <h3>Skipped Records</h3>
              {renderRecordTable(
                selectedImport.skippedRecords,
                selectedImport.columns,
                "No records skipped."
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}

export default ImportHistory;
