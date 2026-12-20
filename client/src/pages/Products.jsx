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

  useEffect(() => {
    let ignore = false;

    setLoading(true);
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
    setPagination((current) => ({ ...current, page: 1 }));
    setSearch(searchInput.trim());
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

  const changePage = (page) => {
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
              setSearch("");
              setPagination((current) => ({ ...current, page: 1 }));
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
                    <td>{product.sku}</td>
                    <td>{product.name}</td>
                    <td>{Number(product.price).toFixed(2)}</td>
                    <td>{product.quantity}</td>
                    <td>{product.supplierName || "—"}</td>
                    <td>{product.createdAt ? new Date(product.createdAt).toLocaleDateString() : "—"}</td>
                    <td>
                      <button
                        className="close-button"
                        onClick={() => handleDelete(product._id)}
                        disabled={deletingId === product._id}
                      >
                        {deletingId === product._id ? "Deleting..." : "Delete"}
                      </button>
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
