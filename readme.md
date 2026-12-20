# VeriBatch

VeriBatch is a Smart Data Validation and Bulk Import Management Platform built with the MERN stack.

It helps an authenticated user upload product CSV files, review validation issues, correct or skip records, import approved products into MongoDB, and track previous import batches.

## Core workflow

1. Register or log in.
2. Upload a product CSV file.
3. Review valid and invalid rows.
4. Edit invalid rows and revalidate, or skip rows that should not be imported.
5. Import the remaining approved rows.
6. View the product catalog and import history.

## AI Data Quality Assistant

Invalid or failed import rows can be sent to the Groq-powered AI assistant for a plain-language explanation and possible next steps.

- The endpoint is authenticated and verifies that the batch and row belong to the signed-in user.
- The assistant receives only the selected row's product fields and validation/import errors.
- AI suggestions are advisory. They are never saved automatically.
- A user can load a suggested value into the existing edit form, review it, save it, and run the normal server-side validation again.
- The existing JavaScript validation rules remain authoritative; AI cannot approve or import a row.
- Row values are sent to Groq for inference. Do not send confidential supplier or customer information unless permitted by your data policy.
- The API key stays on the backend and must never be placed in the React client.

Configure these values in the private `server/.env` file:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

Restart the backend after changing environment variables. The AI panel reports a configuration error when the key is missing.

## CSV format

Required columns:

- `sku`
- `name`
- `price`
- `quantity`

Optional column:

- `supplierName`

Example:

```csv
sku,name,price,quantity,supplierName
SKU001,Laptop,55000,10,Tech Supplies
SKU002,Keyboard,1200.50,25,ABC Traders
SKU003,Mouse,650,40,Tech Supplies
```

The header names are matched without regard to case. Unsupported columns are rejected.

Sample files for Hoppscotch testing are available in the [samples folder](https://github.com/pavannerpagare/veribatch/tree/feature/product-import-system/samples):

- `products-valid.csv`: valid records and decimal prices.
- `products-mixed-invalid.csv`: missing names, negative prices and decimal quantities.
- `products-duplicate-skus.csv`: duplicate SKUs within one upload.
- `products-unsupported-column.csv`: an unsupported `city` column.
- `products-missing-column.csv`: missing required `quantity` column.

## Business validation rules

- SKU is required and normalized to uppercase.
- Product name is required.
- Price must be a finite, non-negative number.
- Quantity must be a non-negative integer.
- Duplicate SKUs within one CSV are invalid.
- SKUs already present in the current user's product catalog are invalid.
- SKU uniqueness is enforced by a MongoDB compound unique index on user and SKU.
- Only valid rows can be imported.
- Rows can be skipped during review.
- A completed batch cannot be imported again.
- Batch, row and product queries are scoped to the authenticated user.

## Technology stack

### Frontend

- React
- Vite
- React Router DOM
- Fetch API
- Existing responsive CSS

### Backend

- Node.js
- Express
- MongoDB and Mongoose
- JWT authentication
- bcryptjs
- Multer
- csv-parser
- Helmet
- CORS

### Testing

- Jest
- Supertest
- Hoppscotch for manual API testing

## Project structure

```text
veribatch/
  client/
    src/
      components/
      pages/
      services/
  server/
    src/
      config/
      controllers/
      middleware/
      models/
      routes/
      services/
      utils/
    tests/
```

## Database models

- **User**: account identity and authentication data.
- **ImportBatch**: uploaded file, status and batch statistics.
- **ImportRow**: original row data, corrected data, validation errors and processing status.
- **Product**: final product records successfully imported for a user.

Legacy `ImportRecord` documents from the earlier name/email/age CSV version are retained for historical access. They are not converted into Product documents.

## API endpoints

All endpoints below require a valid bearer token unless marked public.

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |

### Import batches

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/imports/upload` | Upload and validate a product CSV |
| GET | `/api/imports/me` | List the current user's import history |
| GET | `/api/imports/:batchId` | View a batch and its rows |
| PATCH | `/api/imports/:batchId/rows/:rowId` | Edit a row and revalidate its batch |
| PATCH | `/api/imports/:batchId/rows/:rowId/skip` | Skip a row |
| POST | `/api/imports/:batchId/revalidate` | Revalidate all non-skipped, non-imported rows |
| POST | `/api/imports/:batchId/commit` | Import approved products |
| POST | `/api/imports/:batchId/rows/:rowId/ai-assist` | Explain a row's errors and suggest possible corrections |

### Products

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/products` | List and search the current user's products |
| GET | `/api/products/:id` | View one product |
| PATCH | `/api/products/:id` | Update a product |
| DELETE | `/api/products/:id` | Delete a product |

## Local setup

### 1. Clone the repository

```bash
git clone https://github.com/pavannerpagare/veribatch.git
cd veribatch
git switch feature/product-import-system
```

### 2. Configure the backend

```bash
cd server
npm install
npm install multer
```

Create `server/.env` using `server/.env.example` as a reference:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/veribatch
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace_with_a_long_random_secret
```

Use a private, sufficiently long JWT secret. Never commit the real `.env` file.

### 3. Start the backend

```bash
npm run dev
```

### 4. Start the frontend

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

## Automated tests

Install the backend test dependencies:

```bash
cd server
npm install --save-dev jest supertest
```

Run:

```bash
npm test
```

The automated suite covers product validation rules, AI response sanitization, and basic authentication protection for protected endpoints. It does not yet make live Groq requests. Database-backed import workflows still require integration testing with a dedicated test MongoDB database.

## Manual workflow testing

Use Hoppscotch with the backend running:

1. Register or log in and copy the JWT.
2. Upload a CSV as multipart form data with the field name `file` to `POST /api/imports/upload`.
3. Send the JWT using `Authorization: Bearer <token>`.
4. Inspect the returned batch ID and row IDs.
5. Use the edit, skip and revalidate endpoints during review.
6. Commit the batch when no invalid rows remain.
7. Call `GET /api/products` and verify imported products.
8. Try the same commit again and verify that a completed batch is rejected.
9. Use a second user account to verify data isolation.

## Security notes

- Passwords are hashed before storage.
- Protected API routes require JWT authentication.
- Import batches, rows and products are queried using the authenticated user ID.
- Product SKU uniqueness is enforced at the database level per user.
- Environment files and dependency folders are excluded by Git ignore rules.
- Do not expose JWT secrets or MongoDB credentials in source code or logs.

## Current development status

The product-based import workflow, row review APIs, product APIs, React review/catalog screens, and optional Groq-powered AI row assistant are being developed on `feature/product-import-system`.

Run the local checks and complete the manual database-backed workflow, including a real AI request with a private Groq API key, before describing those features as fully tested or production-ready.
