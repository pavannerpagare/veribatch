import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";

function Products() {
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalProducts: 0,
    totalPages: 0,
  });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [editingProduct, setEditingProduct] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let ignore = false;

    apiRequest(
      `/api/products?page=${pagination.page}&limit=${pagination.limit}&search=${encodeURIComponent(search)}`
    )
      .then((response) => {
        if (!ignore) {
          setProducts(Array.isArray(response.data) ? response.data : []);
          setPagination((current) => ({
            ...current,
            ...(response.pagination || {}),
          }));
          setError("");
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(err.message || "Unable to load products.");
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
  }, [pagination.page, pagination.limit, search]);

  const handleSearch = (event) => {
    event.preventDefault();
    const nextSearch = searchInput.trim();

    if (nextSearch !== search || pagination.page !== 1) {
      setLoading(true);
      setPagination((current) => ({ ...current, page: 1 }));
      setSearch(nextSearch);
    }
  };

  const handleDelete = async (productId) => {
    const confirmed = window.confirm("Delete this product from your catalog?");
    if (!confirmed) return;

    try {
      setDeletingId(productId);
      setError("");
      setNotice("");

      await apiRequest(`/api/products/${productId}`, {
        method: "DELETE",
      });

      setProducts((current) =>
        current.filter((product) => product._id !== productId)
      );
      setPagination((current) => ({
        ...current,
        totalProducts: Math.max(current.totalProducts - 1, 0),
      }));
      setNotice("Product deleted successfully.");
    } catch (err) {
      setError(err.message || "Unable to delete product.");
    } finally {
      setDeletingId("");
    }
  };

  const handleEditStart = (product) => {
    setEditingProduct(product._id);
    setEditForm({
      sku: product.sku,
      name: product.name,
      price: String(product.price),
      quantity: String(product.quantity),
      supplierName: product.supplierName || "",
    });
  };

  const handleEditChange = (event) => {
    setEditForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleEditSave = async (productId) => {
    try {
      setSavingId(productId);
      setError("");
      setNotice("");

      const response = await apiRequest(`/api/products/${productId}`, {
        method: "PATCH",
        body: JSON.stringify(editForm),
      });

      setProducts((current) =>
        current.map((product) =>
          product._id === productId ? response.data : product
        )
      );
      setEditingProduct(null);
      setNotice("Product updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update product.");
    } finally {
      setSavingId("");
    }
  };

  const changePage = (page) => {
    setLoading(true);
    setPagination((current) => ({ ...current, page }));
  };

  return (
    <main className="page-container">
      <div className="page-heading">
        <div>
          <h1>Product Catalog</h1>
          <p>View and manage products imported into your account.</p>
        </div>
        <Link to="/dashboard" className="back-link">Back to Dashboard</Link>
      </div>

      {error && <p className="error-message">{error}</p>}
      {notice && <p className="success-message">{notice}</p>}

      <section className="history-card">
        <form className="product-search" onSubmit={handleSearch}>
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by SKU, product or supplier"
            aria-label="Search products"
          />
          <button className="refresh-button" type="submit">Search</button>
          <button
            className="close-button"
            type="button"
            onClick={() => {
              setSearchInput("");
              if (search || pagination.page !== 1) {
                setLoading(true);
                setSearch("");
                setPagination((current) => ({ ...current, page: 1 }));
              }
            }}
          >
            Clear
          </button>
        </form>

        <div className="details-heading">
          <h2>Products ({pagination.totalProducts})</h2>
          <Link to="/upload" className="action-link">Import CSV</Link>
        </div>

        {loading ? (
          <p>Loading products...</p>
        ) : products.length === 0 ? (
          <p>No products found. Upload a product CSV file to get started.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product Name</th>
                  <th>Price</th>
                  <th>Quantity</th>
                  <th>Supplier</th>
                  <th>Created</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product._id}>
                    <td>{editingProduct === product._id ? <input name="sku" value={editForm.sku} onChange={handleEditChange} /> : product.sku}</td>
                    <td>{editingProduct === product._id ? <input name="name" value={editForm.name} onChange={handleEditChange} /> : product.name}</td>
                    <td>{editingProduct === product._id ? <input name="price" inputMode="decimal" value={editForm.price} onChange={handleEditChange} /> : Number(product.price).toFixed(2)}</td>
                    <td>{editingProduct === product._id ? <input name="quantity" inputMode="numeric" value={editForm.quantity} onChange={handleEditChange} /> : product.quantity}</td>
                    <td>{editingProduct === product._id ? <input name="supplierName" value={editForm.supplierName} onChange={handleEditChange} /> : product.supplierName || "—"}</td>
                    <td>{product.createdAt ? new Date(product.createdAt).toLocaleDateString() : "—"}</td>
                    <td>
                      {editingProduct === product._id ? (
                        <div className="table-actions">
                          <button
                            className="view-button"
                            onClick={() => handleEditSave(product._id)}
                            disabled={savingId === product._id}
                          >
                            {savingId === product._id ? "Saving..." : "Save"}
                          </button>
                          <button className="close-button" onClick={() => setEditingProduct(null)}>Cancel</button>
                        </div>
                      ) : (
                        <div className="table-actions">
                          <button className="view-button" onClick={() => handleEditStart(product)}>Edit</button>
                          <button
                            className="close-button"
                            onClick={() => handleDelete(product._id)}
                            disabled={deletingId === product._id}
                          >
                            {deletingId === product._id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="pagination-controls">
            <button
              className="view-button"
              onClick={() => changePage(pagination.page - 1)}
              disabled={pagination.page <= 1 || loading}
            >
              Previous
            </button>
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <button
              className="view-button"
              onClick={() => changePage(pagination.page + 1)}
              disabled={pagination.page >= pagination.totalPages || loading}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

export default Products;
